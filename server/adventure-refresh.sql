begin;
-- Run after town-layouts.sql. Retain level encoded in adventure_xp, rescale only partial progress.
create table if not exists zero_respawn(
 rid uuid references online_adventure_rooms(id) on delete cascade, f int, eid text,
 due bigint not null, seed jsonb, primary key(rid,f,eid));
create index if not exists zero_respawn_due on zero_respawn(rid,f,due);
create table if not exists zero_daily(
 cid uuid references online_characters(id) on delete cascade,f int,day date not null,
 rid uuid not null, credited bigint not null,primary key(cid,f));
create or replace function zero_day() returns date language sql stable as $$
 select ((statement_timestamp() at time zone 'Asia/Tokyo')-interval '5 hours')::date
$$;
create or replace function zero_reset_ms() returns bigint language sql stable set search_path=public,pg_temp as $$
 select (extract(epoch from ((zero_day()+1+time '05:00') at time zone 'Asia/Tokyo'))*1000)::bigint
$$;
do $$
begin
 if online_xp_needed(1)=20 then
  update online_characters set xp_progress=xp_progress*(online_xp_needed(1+adventure_xp/20)+200)*10/online_xp_needed(1+adventure_xp/20) where xp_progress>0;
 end if;
end $$;
create or replace function online_xp_needed(lv integer) returns bigint language sql immutable strict as $$
 select 10*(220+4*(lv::bigint-1)+(lv::bigint-1)*(lv::bigint-1)/10)
$$;
create or replace function zero_refresh(s jsonb,rid uuid,floor_no int,stamp bigint) returns jsonb
language plpgsql set search_path=public,pg_temp as $$
declare q zero_respawn; e jsonb; x0 int;y0 int; spot record; pending jsonb:='[]'; cfg jsonb;
begin
 for q in select * from zero_respawn z where z.rid=$2 and z.f=floor_no and z.due<=stamp+2000 order by z.due for update loop
  if q.seed is null then
   if q.due>stamp or s->>'stairs' is distinct from 'true' then continue;end if;
   s:=(s-'bossReplay'-'replayChestOpened'-'brokenFloors'-'iceWallUsed'-'iceWallUntil'-'elementRageAt'-'sakuraRageAt'-'turn')
    ||jsonb_build_object('stairs',false,'exitUnlocked',true,'bossEncounter',jsonb_build_object('phase','waiting','at',stamp),
      'telegraphs','[]'::jsonb,'enemies',coalesce((select jsonb_agg(v order by n) from jsonb_array_elements(s->'enemies') with ordinality a(v,n)
       where v->>'id'<>q.eid and v->>'retainer' is distinct from 'true' and v->>'escort' is distinct from 'true'),'[]'::jsonb));
   if floor_no=1 then
    select v into e from online_adventure_config,jsonb_array_elements(data->'enemies') v where id='floor1' and v->>'id'=q.eid;
    s:=jsonb_set(s,'{enemies}',s->'enemies'||jsonb_build_array(e||'{"hp":0,"x":50,"y":5}'::jsonb));
    s:=s||'{"brokenFloors":[]}';
   elsif floor_no=2 then s:=s||'{"iceWalls":[]}';elsif floor_no=5 then s:=s||'{"darkBossPhase":1,"darkEclipsesDone":1,"darkBraziers":{}}';
   elsif floor_no=6 then s:=s||'{"sakuraRage":false}';elsif floor_no>=7 then s:=s||'{"elementRage":false}';end if;
  else
   if cfg is null then select data into cfg from online_adventure_config where id='floor'||floor_no;end if;
   select v into e from jsonb_array_elements(cfg->'enemies') v where v->>'id'=q.eid;
   if e is null then
    e:=(q.seed-array['contributors','attackBeat','nextMoveAt','nextAttackAt','nextAreaAt','stunnedUntil','slowUntil','target','targetId'])||jsonb_build_object('hp',q.seed->'max');
   end if;
   x0:=(q.seed->>'x')::int;y0:=(q.seed->>'y')::int;
   if q.eid='guardian' and floor_no=1 then
    s:=s||jsonb_build_object('guardianPortal',jsonb_build_object('x',x0,'y',y0));
   end if;
   select a.x,b.y into spot from generate_series(x0-1,x0+1)a(x) cross join generate_series(y0-1,y0+1)b(y)
    where (q.eid<>'guardian' or (a.x,b.y)<>(x0,y0)) and not exists(select 1 from online_adventure_members m where m.room_id=$2 and m.floor=floor_no and m.finished_at is null and m.x=a.x and m.y=b.y)
    and not exists(select 1 from jsonb_array_elements(s->'enemies') v where (v->>'hp')::int>0 and (v->>'x')::int=a.x and (v->>'y')::int=b.y)
    and not online_adventure_blocked(a.x,b.y,floor_no,s)
    order by abs(a.x-x0)+abs(b.y-y0),a.x,b.y limit 1;
   if not found then update zero_respawn z set due=stamp+4000 where z.rid=$2 and z.f=floor_no and z.eid=q.eid;continue;end if;
   if q.due>stamp then
    pending:=pending||jsonb_build_array(jsonb_build_object('x',spot.x,'y',spot.y,'due',q.due));continue;
   end if;
   e:=e||jsonb_build_object('x',spot.x,'y',spot.y,'nextAttackAt',stamp+1200,'nextMoveAt',stamp+600);
   s:=jsonb_set(s,'{enemies}',coalesce((select jsonb_agg(v order by n) from jsonb_array_elements(s->'enemies') with ordinality a(v,n) where v->>'id'<>q.eid),'[]'::jsonb)||jsonb_build_array(e));
  end if;
  delete from zero_respawn z where z.rid=$2 and z.f=floor_no and z.eid=q.eid;
  delete from online_adventure_xp_awards where room_id=$2 and enemy_id=case when floor_no=1 then '' else floor_no||':' end||q.eid;
 end loop;
 if pending<>'[]'::jsonb then return s||jsonb_build_object('respawning',pending);end if;
 return s-'respawning';
end$$;
revoke all on function zero_refresh(jsonb,uuid,int,bigint) from public;
create or replace function zero_receipt() returns trigger language plpgsql set search_path=public,pg_temp as $$
begin
 insert into zero_daily values(new.character_id,new.floor,zero_day(),new.room_id,txid_current())
 on conflict(cid,f) do update set day=excluded.day,rid=excluded.rid,credited=excluded.credited where zero_daily.day<excluded.day;
 if not found then return null;end if;
 return new;
end$$;
drop trigger if exists zero_receipt_guard on online_boss_chest_claims;
create trigger zero_receipt_guard before insert on online_boss_chest_claims for each row execute function zero_receipt();
-- Existing rooms retain their exits. Only arm a timer for real clears.
insert into zero_respawn select room_id,floor,online_area_boss_id(floor),zero_reset_ms(),null from online_room_boss_clears where defeat_x is not null
 and online_boss_chest_floor_state(room_id,floor)->>'stairs'='true' on conflict do nothing;

do $patch$
declare d text; fn record;
begin
 d:=pg_get_functiondef('online_distribute_xp(uuid,int,uuid,jsonb)'::regprocedure);
 d:=replace(d,'progress:=c.xp_progress+gain;','progress:=c.xp_progress+10*gain;');
 d:=replace(d,'b.character_id=ch.id)','b.character_id=ch.id and exists(select 1 from zero_daily z where z.cid=ch.id and z.f=f and z.rid=rid and z.credited=txid_current()))');
 d:=replace(d,'z.f=f and z.rid=rid','z.f=$2 and z.rid=$1');
 if d not like '%+10*gain%' or d not like '%zero_daily%' then raise exception 'Unexpected XP function';end if;
 execute d;
 d:=pg_get_functiondef('online_floor_kill(uuid,int,uuid,jsonb)'::regprocedure);
 if d not like '%zero_respawn%' then
 d:=replace(d,$old$if not found then return;end if;
  perform online_boss_chest_record$old$,$new$if not found and (exists(select 1 from zero_respawn z where z.rid=$1 and z.f=floor_no and z.seed is null)
   or online_boss_chest_floor_state(rid,floor_no)->>'bossReplay'='true') then return;end if;
  insert into zero_respawn values(rid,floor_no,enemy->>'id',zero_reset_ms(),null) on conflict do nothing;
  update online_room_boss_clears set defeat_x=px,defeat_y=py where room_id=rid and floor=floor_no;
  delete from online_boss_chest_claims where room_id=rid and floor=floor_no and claimed_at is not null;
  perform online_boss_chest_record$new$);
 d:=replace(d,' update online_characters c set gold=', $new$ if not retainer and enemy->>'id'<>online_area_boss_id(floor_no) and (enemy->>'max')::int>0 then
  insert into zero_respawn values(rid,floor_no,enemy->>'id',online_adventure_now_ms()+case
   when enemy->>'midBoss'='true' or enemy->>'id' in ('guardian','snow-bear','magma_sentinel','storm_conductor','dark_warden') then 3600000
   when enemy->>'rare'='true' then 1800000 when elite then 300000 else 180000 end,enemy)
   on conflict do nothing;
 end if;
 update online_characters c set gold=$new$);
 d:=replace(d,'where c.id=killer or','where (enemy->>''id''<>online_area_boss_id(floor_no) or exists(select 1 from zero_daily z where z.cid=c.id and z.f=floor_no and z.rid=$1 and z.credited=txid_current())) and (c.id=killer or');
 d:=replace(d,'m.finished_at is null));','m.finished_at is null)));');
 if d not like '%zero_reset_ms%' or d not like '%zero_daily%' then raise exception 'Unexpected kill function';end if;
 execute d;
 end if;
 d:=pg_get_functiondef('online_weapon_echo_tick(jsonb,uuid,int,bigint)'::regprocedure);
 if d not like '%zero_refresh%' then
 execute replace(d,'if echoes is null then return s;', 's:=zero_refresh(s,rid,floor_no,stamp);enemies:=s->''enemies'';if echoes is null then return s;');
 end if;
 d:=pg_get_functiondef('online_boss_chest_snapshot(uuid,int,uuid,jsonb)'::regprocedure);
 if d not like '%bossDue%' then
 execute replace(d,'chest:=online_boss_chest_state', $new$if s->>'stairs'='true' then
 s:=s||jsonb_build_object('bossDue',(select z.due from zero_respawn z where z.rid=$1 and z.f=floor_no and z.seed is null));
 end if;
 chest:=online_boss_chest_state$new$);
 end if;
 for fn in select oid,proname from pg_proc where pronamespace='public'::regnamespace and proname in
 ('online_weapon_fusion','online_sell_batch','online_world_pre_target_turns','online_dungeon_walk','online_boss_chest_collect','online_world_adventures','online_snow_interact','online_magma_interact','online_storm_interact',
 'online_dark_interact','online_element_interact','online_sakura_interact','online_element_advance','online_world_equipment',
 'online_town_commerce','online_world_pre_resale','online_world_warehouse','online_world_pre_arena_update') loop
  d:=pg_get_functiondef(fn.oid);
  d:=regexp_replace(d,'abs\(((?:m|member|r|p|pres)\.x-[^;+\n]+)\)\+abs\(((?:m|member|r|p|pres)\.y-[^;\n]+?)\)>2 then','greatest(abs(\1),abs(\2))>1 then','g');
  d:=replace(d,'abs(x-2)+abs(y-21)<=2','greatest(abs(x-2),abs(y-21))<=1');
  d:=replace(d,'町の北側にいる闇の鍛冶屋','闇の鍛冶屋');
  d:=replace(d,'abs(r.x-3)+abs(r.y-14)<=2','greatest(abs(r.x-3),abs(r.y-14))<=1');
  if fn.proname in ('online_world_adventures','online_dungeon_walk') and d not like '%guardianPortal%' then
   d:=replace(d,$old$and exists(select 1 from jsonb_array_elements(s->'enemies') mob
         where mob->>'id'='guardian' and (mob->>'hp')::int<=0
         and ((mob->>'x')::int,(mob->>'y')::int)=(nx,ny)) then$old$,
     $new$and (exists(select 1 from jsonb_array_elements(s->'enemies') mob
         where mob->>'id'='guardian' and (mob->>'hp')::int<=0
         and ((mob->>'x')::int,(mob->>'y')::int)=(nx,ny))
        or ((s#>>'{guardianPortal,x}')::int,(s#>>'{guardianPortal,y}')::int)=(nx,ny)) then$new$);
  end if;
  if d not like '%exitUnlocked%' then
   if fn.proname='online_world_adventures' then
    d:=replace(d,'not(s->>''stairs'')::boolean','not(coalesce((s->>''stairs'')::boolean,false) or coalesce((s->>''exitUnlocked'')::boolean,false))');
   elsif fn.proname='online_element_advance' then
    d:=replace(d,'online_element_state(m.room_id,m.floor)->>''stairs'' is distinct from ''true''','(online_element_state(m.room_id,m.floor)->>''stairs'' is distinct from ''true'' and online_element_state(m.room_id,m.floor)->>''exitUnlocked'' is distinct from ''true'')');
   elsif fn.proname like '%_interact' then
    d:=replace(d,'if s->>''stairs'' is distinct from ''true'' then raise','if s->>''stairs'' is distinct from ''true'' and s->>''exitUnlocked'' is distinct from ''true'' then raise');
   end if;
  end if;
  if fn.proname='online_world_adventures' then
    d:=replace(d,$old$s:=s||'{"stairs":true,"telegraphs":[]}'::jsonb;update online_adventure_rooms set status='cleared' where id=room.id;$old$,
      $new$s:=s||jsonb_build_object('stairs',true,'telegraphs','[]'::jsonb,'bossEncounter',jsonb_build_object('phase','cleared','at',online_adventure_now_ms()));$new$);
  end if;
  execute d;
 end loop;
end $patch$;
update online_adventure_rooms r set status='active' where status='cleared' and snapshot->>'stairs'='true'
 and exists(select 1 from online_adventure_members m where m.room_id=r.id and m.finished_at is null);
commit;
