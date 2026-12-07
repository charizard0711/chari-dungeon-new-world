begin;
set local lock_timeout = '5s';

-- A placed panel shares the floor snapshot and normal movement path. Its uses
-- are separate from the permanent panels so a replacement can prune old IDs.
create function public.online_placed_panel_land(s jsonb, cid uuid, panel jsonb, floor_no int)
returns jsonb language plpgsql set search_path = public, pg_temp as $$
declare
 panel_id text := panel->>'id';
 kind text := panel->>'kind';
 used jsonb := coalesce(s#>array['panelPlacedUsed',cid::text],'[]');
 buffs jsonb;
begin
 if panel_id is null or panel->>'placed' is distinct from 'true'
    or panel->>'destroyed' = 'true' or used ? panel_id then return s; end if;

 if kind = 'heal' then
  update online_characters c
   set hp = case when floor_no=2 then online_character_hp_max(c.id)
             else least(online_character_hp_max(c.id),c.hp+25) end
   where c.id=cid and c.hp>0 and c.hp<online_character_hp_max(c.id);
  if not found then return s; end if;
 elsif kind in ('attack_up','defense_up') and s->>'stairs' is distinct from 'true' then
  buffs := coalesce(s->'panelBuffs','{}');
  s := s || jsonb_build_object('panelBuffs',buffs || jsonb_build_object(cid::text,
   coalesce(buffs->cid::text,'{}') || jsonb_build_object(kind,jsonb_build_object('source',panel_id,'rate',1.2,'placed',true))));
 else
  return s;
 end if;

 return s || jsonb_build_object('panelPlacedUsed',coalesce(s->'panelPlacedUsed','{}') ||
  jsonb_build_object(cid::text,used || jsonb_build_array(panel_id)));
end$$;

create function public.online_placed_panel_clear(s jsonb, removed jsonb)
returns jsonb language sql immutable set search_path = public, pg_temp as $$
 select case when removed='[]'::jsonb then s else
  s || jsonb_build_object(
   'panelPlacedUsed',coalesce((
    select jsonb_object_agg(person.key,live.ids)
    from jsonb_each(coalesce(s->'panelPlacedUsed','{}')) person
    cross join lateral (select jsonb_agg(id) ids from jsonb_array_elements_text(person.value) id where not (removed ? id)) live
    where live.ids is not null
   ),'{}')) end
$$;

create function public.online_place_panel(kind text)
returns jsonb language plpgsql set search_path = public, pg_temp as $$
declare
 uid uuid := auth.uid();
 member online_adventure_members;
 character online_characters;
 room online_adventure_rooms;
 s jsonb;
 cfg jsonb;
 panels jsonb;
 removed jsonb;
 seen_at_ms bigint;
 required_level int := case kind when 'heal' then 1 when 'attack_up' then 5 when 'defense_up' then 7 end;
 px int;
 py int;
 is_arena boolean;
 panel jsonb;
begin
 if uid is null or coalesce((auth.jwt()->>'is_anonymous')::boolean,true) then
  raise exception 'ログインしてください。';
 end if;
 if required_level is null then raise exception 'パネルを確認してください。'; end if;
 if not exists(select 1 from online_presence p where p.user_id=uid and p.location='dungeon') then
  raise exception 'ダンジョン内で使えます。';
 end if;

 -- This is a room-local action. Acquire the same user then room locks as moves
 -- and attacks, before reading coordinates, occupancy, or the cooldown.
 perform online_lock_action('use_item');
 select m.* into member from online_adventure_members m join online_presence p on p.character_id=m.character_id
  where p.user_id=uid and p.location='dungeon' and m.finished_at is null;
 if member.id is null or member.floor not between 1 and 5 then raise exception 'ダンジョン内で使えます。'; end if;
 select * into character from online_characters where id=member.character_id and user_id=uid;
 select * into room from online_adventure_rooms where id=member.room_id for update;
 if character.id is null or character.hp<=0 or member.rail_trip is not null
    or room.id is null or room.status='abandoned' then raise exception '今は設置できません。'; end if;
 if 1+character.adventure_xp/20<required_level then raise exception 'レベルが足りません。'; end if;
 seen_at_ms := online_adventure_now_ms();
 if coalesce((character.character_skill_ready->>'panel')::bigint,0)>seen_at_ms then
  raise exception 'パネルの再使用までお待ちください。';
 end if;

 select data into strict cfg from online_adventure_config where id='floor'||member.floor;
 s := case member.floor when 1 then room.snapshot when 2 then online_snow_state(room.id)
      when 3 then online_magma_state(room.id) when 4 then online_storm_state(room.id)
      when 5 then online_dark_state(room.id) end;
 is_arena := online_spirit_skill_in_arena(member.floor,cfg,member.x,member.y);
 if s#>>'{bossEncounter,phase}'='opening' and is_arena
    or coalesce((s#>>array['panelParalysis',character.id::text])::int,0)>0 then
  raise exception '今は設置できません。';
 end if;
 if member.floor=1 then
  perform online_panel_sync(room.id);
  select snapshot into s from online_adventure_rooms where id=room.id;
 end if;
 panels := coalesce(s->'effectPanels',cfg->'effectPanels','[]');

 select candidate.x,candidate.y into px,py
 from (values ('up',0,-1,1),('right',1,0,2),('down',0,1,3),('left',-1,0,4)) step(dir,dx,dy,priority)
 cross join lateral (select member.x+step.dx as x,member.y+step.dy as y) candidate
 cross join lateral (select jsonb_build_array(jsonb_build_object('x',candidate.x,'y',candidate.y)) as position) cell
 where not online_spirit_skill_blocked(member.floor,cfg,s,coalesce(member.rail_gates,'{}'),is_arena,candidate.x,candidate.y)
   and online_snow_tile(cfg,candidate.x,candidate.y) not in ('#','M','R','T','B','I','P','W')
   and not online_magma_in_area(cfg->'gate',candidate.x,candidate.y)
   and not online_magma_in_area(cfg#>'{cooperative,bridge}',candidate.x,candidate.y)
   and not exists (select 1 from jsonb_array_elements(coalesce(cfg->'gates','[]')) gate
    where online_magma_in_area(gate,candidate.x,candidate.y))
   and not exists (select 1 from jsonb_array_elements(coalesce(cfg#>'{railway,stations}','[]')) station
    where online_magma_in_area(station,candidate.x,candidate.y))
   and not coalesce(cfg#>'{railway,route}' @> cell.position,false)
   and not coalesce(cfg->'gateTiles' @> cell.position,false)
   and not coalesce(cfg->'hazards' @> cell.position,false)
   and not coalesce(cfg->'traps' @> cell.position,false)
   and not coalesce(cfg->'wind' @> cell.position,false)
   and not coalesce(cfg->'props' @> cell.position,false)
   and not coalesce(cfg->'objects' @> cell.position,false)
   and not coalesce(cfg->'decor' @> cell.position,false)
   and not coalesce(cfg->'spawn' @> (cell.position->0),false)
   and not coalesce(cfg->'bossPad' @> (cell.position->0),false)
   and not coalesce(panels @> cell.position,false)
   and not coalesce(s->'brokenFloors' @> cell.position,false)
   and not coalesce(s->'iceWalls' @> cell.position,false)
   and not coalesce(s->'webs' @> cell.position,false)
   and not exists (select 1 from jsonb_array_elements(coalesce(s->'telegraphs','[]')) hazard
    where hazard->'tiles' @> cell.position)
   and not (member.floor=1 and (candidate.x,candidate.y) in ((47,15),(92,39),(101,34)))
   and not coalesce(online_boss_chest_position(room.id,member.floor) @> (cell.position->0),false)
   and not exists (select 1 from jsonb_array_elements(coalesce(s->'enemies','[]')) enemy
    where (enemy->>'hp')::int>0 and (enemy->'x',enemy->'y')=(cell.position#>'{0,x}',cell.position#>'{0,y}'))
   and not exists (select 1 from online_adventure_members other join online_presence op on op.character_id=other.character_id
    where other.room_id=room.id and other.floor=member.floor and other.finished_at is null and other.rail_trip is null
     and op.location='dungeon' and op.seen_at>clock_timestamp()-interval '20 seconds'
     and (other.x,other.y)=(candidate.x,candidate.y))
   and not exists (select 1 from online_adventure_loot loot where loot.room_id=room.id and loot.floor=member.floor
    and (loot.x,loot.y)=(candidate.x,candidate.y) and (loot.expires_at is null or loot.expires_at>clock_timestamp()))
 order by (step.dir=member.dir) desc,step.priority limit 1;
 if px is null then raise exception '隣にパネルを置けるマスがありません。'; end if;

 -- Replacing an older panel and pruning panels abandoned by departing guests
 -- happens only after a valid target has been found. Failed casts change nothing.
 select coalesce(jsonb_agg(p.value->>'id') filter(where remove), '[]'),
        coalesce(jsonb_agg(p.value order by p.position) filter(where not remove), '[]')
 into removed,panels
 from jsonb_array_elements(panels) with ordinality p(value,position)
 cross join lateral (select p.value->>'placed'='true' and
  (p.value->>'ownerId'=character.id::text or not exists(
   select 1 from online_adventure_members owner where owner.room_id=room.id
    and owner.character_id::text=p.value->>'ownerId' and (owner.finished_at is null or owner.board_parked)
  )) as placed_remove) flag
 cross join lateral (select coalesce(flag.placed_remove,false) as remove) prune;

 panel := jsonb_build_object('id','placed_'||gen_random_uuid()::text,'kind',kind,'x',px,'y',py,
  'ownerId',character.id,'placed',true,'destroyed',false);
 s := online_placed_panel_clear(s,removed) || jsonb_build_object('effectPanels',panels || jsonb_build_array(panel));
 case member.floor
  when 1 then update online_adventure_rooms set snapshot=s where id=room.id;
  when 2 then perform online_snow_save(room.id,s);
  when 3 then perform online_magma_save(room.id,s);
  when 4 then perform online_storm_save(room.id,s);
  when 5 then perform online_dark_save(room.id,s);
 end case;
 update online_characters set character_skill_ready=jsonb_set(character_skill_ready,'{panel}',to_jsonb(seen_at_ms+12000))
  where id=character.id;
 return panel;
end$$;

-- Apply the effect only on a validated step, including batched movement, a
-- snow slide's intermediate landings, and floor 1's legacy single-step path.
do $install$
declare patch record; definition text;
begin
 for patch in select * from (values
  ('public.online_world_pre_shared_turns(text,jsonb)',
   $old$if kind='speed_up'then$old$,
   $new$if p->>'placed'='true' then s:=online_placed_panel_land(s,cid,p,1);elsif kind='speed_up'then$new$),
  ('public.online_dungeon_walk(jsonb)',
   $old$if kind='speed_up'then$old$,
   $new$if panel->>'placed'='true' then s:=online_placed_panel_land(s,c.id,panel,1);elsif kind='speed_up'then$new$),
  ('public.online_snow_panel_land(jsonb,uuid,int,int,bigint)',
   $old$kind:=panel->>'kind';pid:=panel->>'id';$old$,
   $new$if panel->>'placed'='true' then return online_placed_panel_land(s,cid,panel,2); end if;
 kind:=panel->>'kind';pid:=panel->>'id';$new$),
  ('public.online_panel_sync(uuid)',
   $old$if exists(select 1 from jsonb_array_elements(panels)p where p->>'id'=entry.value->>'source'and not coalesce((p->>'destroyed')::boolean,false))then$old$,
   $new$if entry.value->>'placed'='true' or exists(select 1 from jsonb_array_elements(panels)p where p->>'id'=entry.value->>'source'and not coalesce((p->>'destroyed')::boolean,false))then$new$),
  ('public.online_magma_walk(online_adventure_members,online_presence,uuid,int,jsonb)',
   $old$if panel->>'kind'='speed_up' then$old$,
   $new$if panel->>'placed'='true' then s:=online_placed_panel_land(s,m.character_id,panel,m.floor);
  elsif panel->>'kind'='speed_up' then$new$),
  ('public.online_storm_walk(online_adventure_members,online_presence,uuid,int,jsonb)',
   $old$if panel->>'kind'='speed_up' then$old$,
   $new$if panel->>'placed'='true' then s:=online_placed_panel_land(s,m.character_id,panel,m.floor);
  elsif panel->>'kind'='speed_up' then$new$),
  ('public.online_dark_walk(online_adventure_members,online_presence,uuid,int,jsonb)',
   $old$if panel->>'kind'='speed_up' then$old$,
   $new$if panel->>'placed'='true' then s:=online_placed_panel_land(s,m.character_id,panel,m.floor);
  elsif panel->>'kind'='speed_up' then$new$)
 ) changes(signature,needle,replacement)
 loop
  definition:=pg_get_functiondef(patch.signature::regprocedure);
  if array_length(string_to_array(definition,patch.needle),1)<>2 then
   raise exception 'Placed panel movement hook missing or ambiguous for %',patch.signature;
  end if;
  if patch.signature like '%walk(online_adventure_members,%' then
   if strpos(definition,$guard$if panel->>'kind' in ('attack_up','defense_up')$guard$)=0 then
    raise exception 'Placed panel buff guard missing for %',patch.signature;
   end if;
   definition:=replace(definition,$guard$if panel->>'kind' in ('attack_up','defense_up')$guard$,
    $skip$if panel->>'placed' is distinct from 'true' and panel->>'kind' in ('attack_up','defense_up')$skip$);
  end if;
  execute replace(definition,patch.needle,patch.replacement);
 end loop;
end$install$;

alter function public.online_world(text,jsonb) rename to online_world_pre_placed_panels;

create function public.online_world(action text,payload jsonb default '{}')
returns jsonb language plpgsql security definer set search_path = public, pg_temp as $$
declare result jsonb; placed jsonb; ready jsonb;
begin
 if action='cast_panel_skill' then
  placed:=online_place_panel(payload->>'kind');
  result:=online_world_pre_placed_panels('poll','{}') || jsonb_build_object('placedPanel',placed);
 else
  result:=online_world_pre_placed_panels(action,payload);
 end if;
 ready:=result#>'{active,skillReadyAt,panel}';
 if ready is not null then result:=jsonb_set(result,'{active,panelSkillReadyAt}',ready); end if;
 return result;
end$$;

revoke all on function public.online_placed_panel_land(jsonb,uuid,jsonb,int),
 public.online_placed_panel_clear(jsonb,jsonb),public.online_place_panel(text),
 public.online_world_pre_placed_panels(text,jsonb),public.online_world(text,jsonb) from public,anon,authenticated;
grant execute on function public.online_world(text,jsonb) to authenticated;
notify pgrst,'reload schema';
commit;
