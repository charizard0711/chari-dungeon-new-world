begin;
set local lock_timeout='5s';

-- Add the same support effects to the deeper arenas, including saved rooms.
-- Only append missing panel IDs so consumption and other floor state survive.
do $migration$
declare
 entry record;
 panels jsonb;
 buffs jsonb;
 definition text;
 land_hook text:=$hook$if (nx,ny)=((cfg#>>'{bossPad,x}')::int,(cfg#>>'{bossPad,y}')::int)$hook$;
 clear_hook text:=$hook$then s||jsonb_build_object('stairs',true,'telegraphs','[]'::jsonb,$hook$;
begin
 for entry in select * from (values
  (3,'magma',28,11,39,11),
  (4,'storm',28,11,42,11),
  (5,'dark',30,12,40,12)
 ) as v(floor,theme,attack_x,attack_y,defense_x,defense_y) loop
  buffs:=jsonb_build_array(
   jsonb_build_object('id',entry.theme||'_panel_arena_attack','kind','attack_up','x',entry.attack_x,'y',entry.attack_y),
   jsonb_build_object('id',entry.theme||'_panel_arena_defense','kind','defense_up','x',entry.defense_x,'y',entry.defense_y)
  );
  select data->'effectPanels' into strict panels from online_adventure_config where id='floor'||entry.floor;
  if exists(select 1 from jsonb_array_elements(panels) p join jsonb_array_elements(buffs) b
    on (p->>'id'=b->>'id' or (p->>'x',p->>'y')=(b->>'x',b->>'y'))) then
   raise exception 'Conflicting % arena support panel',entry.theme;
  end if;
  update online_adventure_config set data=jsonb_set(data,'{effectPanels}',panels||buffs)
   where id='floor'||entry.floor;
  execute format($update$
   update public.%I set snapshot=jsonb_set(snapshot,'{effectPanels}',
    coalesce(snapshot->'effectPanels',$2)||coalesce((
     select jsonb_agg(b.value order by b.pos)
     from jsonb_array_elements($1) with ordinality b(value,pos)
     where not exists(select 1 from jsonb_array_elements(snapshot->'effectPanels') p where p->>'id'=b.value->>'id')
    ),'[]'::jsonb))
   where not coalesce(snapshot->'effectPanels' @> $1,false)
  $update$,'online_adventure_'||entry.theme) using buffs,panels;

  definition:=pg_get_functiondef(format('public.online_%s_walk(online_adventure_members,online_presence,uuid,int,jsonb)',entry.theme)::regprocedure);
  if strpos(definition,land_hook)=0 then raise exception 'Missing % panel landing hook',entry.theme;end if;
  -- Reuse the same one-use-per-person stats as the snow panels, preserving
  -- the speed and recovery amounts already used by the deeper floors.
  execute replace(definition,land_hook,$land$
  if panel->>'kind' in ('attack_up','defense_up') and panel->>'destroyed' is distinct from 'true' then
   s:=online_snow_panel_land(s,m.character_id,nx,ny,nowms);
  end if;
  $land$||land_hook);

  definition:=pg_get_functiondef(format('public.online_%s_after_kill(jsonb,jsonb,bigint)',entry.theme)::regprocedure);
  if strpos(definition,clear_hook)=0 then raise exception 'Missing % panel clear hook',entry.theme;end if;
  execute replace(definition,clear_hook,replace(clear_hook,'then s||','then (s-''panelBuffs'')||'));
 end loop;
end
$migration$;

create or replace function public.online_panel_rate(cid uuid,stat text) returns numeric
language sql stable security definer set search_path=public,pg_temp as $$
 select coalesce((select
  coalesce((current.snapshot#>>array['panelBuffs',cid::text,stat||'_up','rate'])::numeric,1)*
  coalesce((current.snapshot#>>array['panelBuffs',cid::text,stat||'_down','rate'])::numeric,1)
 from online_adventure_members m
 join online_presence p on p.character_id=m.character_id
 join online_adventure_rooms r on r.id=m.room_id
 cross join lateral (select case m.floor
  when 1 then case when r.status='active' then r.snapshot end
  when 2 then (select snapshot from online_adventure_snow where room_id=m.room_id)
  when 3 then (select snapshot from online_adventure_magma where room_id=m.room_id)
  when 4 then (select snapshot from online_adventure_storm where room_id=m.room_id)
  when 5 then (select snapshot from online_adventure_dark where room_id=m.room_id)
 end as snapshot) current
 where m.character_id=cid and m.finished_at is null and p.location='dungeon'
  and (m.floor=1 or current.snapshot->>'stairs' is distinct from 'true')),1)
$$;

commit;
