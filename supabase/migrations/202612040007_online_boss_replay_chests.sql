begin;
set local lock_timeout='5s';

create function public.online_defeated_area_boss(floor_no int,s jsonb) returns jsonb
language sql immutable parallel safe set search_path=public,pg_temp as $$
 select e from jsonb_array_elements(coalesce(s->'enemies','[]')) e
 where e->>'id'=online_area_boss_id(floor_no) and (e->>'hp')::int<=0
  and jsonb_typeof(e->'x')='number' and jsonb_typeof(e->'y')='number'
 limit 1
$$;

-- Replay display and opening use the current encounter. First-clear receipts
-- still control equipment grants, including rewards that are awaiting a claim.
create function public.online_boss_chest_state(rid uuid,floor_no int,cid uuid,s jsonb) returns jsonb
language plpgsql stable set search_path=public,pg_temp as $$
declare prop jsonb;defeated jsonb;receipt online_boss_chest_claims;can_open boolean;opened boolean;pending_reward boolean;
begin
 if s->>'stairs' is distinct from 'true' or s#>>'{bossEncounter,phase}' in ('waiting','opening','battle','returning')
  or not online_room_boss_cleared(rid,floor_no) then return null;end if;
 select * into receipt from online_boss_chest_claims where room_id=rid and floor=floor_no and character_id=cid;
 if s->>'bossReplay' is distinct from 'true' then
  prop:=online_boss_chest_position(rid,floor_no);
  if prop is null then return null;end if;
  return prop||jsonb_build_object('eligible',receipt.character_id is not null,'opened',receipt.claimed_at is not null);
 end if;
 defeated:=online_defeated_area_boss(floor_no,s);
 if defeated is null then return null;end if;
 opened:=coalesce(s->'replayChestOpened','[]')?cid::text;
 pending_reward:=receipt.character_id is not null and receipt.claimed_at is null;
 can_open:=opened or receipt.character_id is not null or coalesce(defeated->'contributors','{}')?cid::text
  or exists(select 1 from online_adventure_members m
   join online_adventure_config c on c.id='floor'||floor_no
   where m.room_id=rid and m.floor=floor_no and m.character_id=cid and m.finished_at is null
    and m.rail_trip is null and online_spirit_skill_in_arena(floor_no,c.data,m.x,m.y));
 return jsonb_build_object('id',online_boss_chest_id(floor_no),'x',defeated->'x','y',defeated->'y',
  'eligible',can_open,'opened',opened,'rewardPending',pending_reward);
end$$;

create or replace function public.online_boss_chest_snapshot(rid uuid,floor_no int,cid uuid,s jsonb) returns jsonb
language plpgsql stable set search_path=public,pg_temp as $$
declare chest jsonb;used jsonb;keytext text;
begin
 chest:=online_boss_chest_state(rid,floor_no,cid,s);
 if chest is null then return s-'bossChest';end if;
 keytext:=chest->>'id';
 used:=coalesce(s#>array['personalChests',cid::text],'[]');
 if chest->>'opened'='true' and not (used?keytext) then
  s:=s||jsonb_build_object('personalChests',coalesce(s->'personalChests','{}')||
   jsonb_build_object(cid::text,used||jsonb_build_array(keytext)));
 elsif s->>'bossReplay'='true' and chest->>'opened'='false' and used?keytext then
  s:=jsonb_set(s,array['personalChests',cid::text],used-keytext);
 end if;
 return s||jsonb_build_object('bossChest',chest);
end$$;

create or replace function public.online_pending_boss_chest_position(rid uuid,floor_no int,cid uuid,s jsonb)
returns jsonb language plpgsql stable set search_path=public,pg_temp as $$
declare chest jsonb:=online_boss_chest_state(rid,floor_no,cid,s);
begin
 if chest->>'eligible'='true' and chest->>'opened'='false' then return chest;end if;
 return null;
end$$;

create or replace function public.online_boss_chest_open(uid uuid,keytext text) returns void
language plpgsql set search_path=public,pg_temp as $$
declare m online_adventure_members;p online_presence;s jsonb;chest jsonb;gift online_catalog;paid boolean;
begin
 perform online_lock_action('interact');
 select * into p from online_presence where user_id=uid and location='dungeon';
 select * into m from online_adventure_members where character_id=p.character_id and finished_at is null;
 if m.id is null or m.rail_trip is not null or not exists(
   select 1 from online_characters where id=m.character_id and user_id=uid and hp>0)
 then raise exception '今は宝箱を開けません。';end if;
 s:=online_boss_chest_floor_state(m.room_id,m.floor);
 chest:=online_boss_chest_state(m.room_id,m.floor,m.character_id,s);
 if chest is null or chest->>'id' is distinct from keytext then
  raise exception 'この層のボスを倒すと宝箱が出現します。';end if;
 if abs(m.x-(chest->>'x')::int)+abs(m.y-(chest->>'y')::int)>2 then raise exception '宝箱に近づいてください。';end if;
 if chest->>'opened'='true' then raise exception 'この宝箱は開封済みです。';end if;
 if chest->>'eligible'='false' then raise exception 'この宝箱はボス戦に参加した人が開けられます。';end if;

 update online_boss_chest_claims set claimed_at=clock_timestamp()
 where room_id=m.room_id and floor=m.floor and character_id=m.character_id and claimed_at is null;
 paid:=found;
 if s->>'bossReplay'='true' then
  s:=jsonb_set(s,'{replayChestOpened}',coalesce(s->'replayChestOpened','[]')||jsonb_build_array(m.character_id));
  case m.floor
   when 1 then update online_adventure_rooms set snapshot=s where id=m.room_id;
   when 2 then perform online_snow_save(m.room_id,s);
   when 3 then perform online_magma_save(m.room_id,s);
   when 4 then perform online_storm_save(m.room_id,s);
   when 5 then perform online_dark_save(m.room_id,s);
  end case;
 elsif not paid then
  raise exception 'この宝箱は開封済みです。';
 end if;
 if not paid then return;end if;

 case m.floor
  when 1 then gift:=online_floor_gear(true);when 2 then gift:=online_snow_gear(true);
  when 3 then gift:=online_magma_gear(true);when 4 then gift:=online_storm_gear(true);
  when 5 then gift:=online_dark_gear(true);
 end case;
 if gift.key is null then raise exception '宝箱の報酬を準備できませんでした。';end if;
 perform online_give_equipment(m.character_id,gift.key,random()<.01);
end$$;

do $$
declare source text;hook constant text:=$old$s:=s||'{"bossReplay":true}'::jsonb;$old$;
begin
 source:=pg_get_functiondef('public.online_rearm_boss_for_test(uuid,int,jsonb)'::regprocedure);
 if strpos(source,hook)=0 then raise exception 'Boss replay chest reset hook missing';end if;
 execute replace(source,hook,$new$s:=(s-'replayChestOpened')||'{"bossReplay":true}'::jsonb;$new$);
end$$;

revoke all on function public.online_defeated_area_boss(int,jsonb),
 public.online_boss_chest_state(uuid,int,uuid,jsonb),public.online_boss_chest_snapshot(uuid,int,uuid,jsonb),
 public.online_pending_boss_chest_position(uuid,int,uuid,jsonb),public.online_boss_chest_open(uuid,text)
 from public,anon,authenticated;

commit;
