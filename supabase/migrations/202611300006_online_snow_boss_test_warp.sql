begin;

-- Called only by the existing SUPER operation while holding the caller lock.
create or replace function public.online_snow_boss_test_warp(m public.online_adventure_members)
returns void language plpgsql set search_path=public,pg_temp as $function$
declare
 cfg jsonb:=online_snow_plan();
 s jsonb;
 dest record;
 stamp bigint:=online_adventure_now_ms();
begin
 perform pg_advisory_xact_lock(hashtextextended('online-room:'||m.room_id::text,0));
 select * into m from online_adventure_members current_member
 where current_member.id=m.id and current_member.floor=2 and current_member.finished_at is null for update;
 if not found then raise exception 'ダンジョン内で使用してください。';end if;
 if m.rail_trip is not null then raise exception '乗車中は使用できません。';end if;
 if not exists(select 1 from online_characters where id=m.character_id and hp>0) then
  raise exception '復活してから使用してください。';
 end if;
 s:=online_snow_state(m.room_id);
 if s#>>'{bossEncounter,phase}' in ('opening','battle','returning') then
  raise exception '戦闘・演出中は使用できません。';
 end if;
 s:=(s-'snowHealing'-'snowHealed'-'iceWallUsed'-'iceWallUntil')||jsonb_build_object(
  'snowCore',true,'snowGateOpen',true,'stairs',false,'iceWalls','[]'::jsonb,
  'bossEncounter',jsonb_build_object('phase','waiting','at',stamp),
  'enemies',coalesce((
   select jsonb_agg(enemy order by ord) from jsonb_array_elements(s->'enemies') with ordinality e(enemy,ord)
   where enemy->>'boss' is distinct from 'true' and enemy->>'retainer' is distinct from 'true'
  ),'[]'::jsonb),
  'telegraphs',coalesce((
   select jsonb_agg(warning order by ord) from jsonb_array_elements(s->'telegraphs') with ordinality w(warning,ord)
   where not exists(select 1 from jsonb_array_elements(warning->'tiles') t
    where online_snow_arena((t->>'x')::int,(t->>'y')::int))
  ),'[]'::jsonb)
 );
 select cell.x,cell.y into dest
 from (values(35,23,0),(34,23,1),(36,23,2),(35,24,3),(34,24,4)) cell(x,y,priority)
 where not online_snow_blocked(cfg,s,cell.x,cell.y,m.rail_gates)
   and not online_snow_enemy_at(s,cell.x,cell.y)
   and not exists(
    select 1 from online_adventure_members other
    join online_presence p on p.character_id=other.character_id
    where other.room_id=m.room_id and other.floor=2 and other.id<>m.id and other.finished_at is null
    and other.rail_trip is null and other.x=cell.x and other.y=cell.y and p.location='dungeon'
    and p.seen_at>clock_timestamp()-interval '30 seconds'
   )
 order by cell.priority limit 1;
 if not found then raise exception 'ボス部屋の転送先が埋まっています。';end if;
 perform online_snow_save(m.room_id,s);
 update online_adventure_members set x=dest.x,y=dest.y,dir='up' where id=m.id;
 update online_presence set dir='up',seen_at=clock_timestamp() where user_id=auth.uid();
 perform online_explore_step(m.room_id,2,dest.x,dest.y,cfg);
end$function$;
revoke all on function public.online_snow_boss_test_warp(public.online_adventure_members) from public,anon,authenticated;

do $migration$
declare
 definition text:=pg_get_functiondef('public.online_world_pre_worn_gear(text,jsonb)'::regprocedure);
 hook text:='if m.floor<>1 then';
begin
 if strpos(definition,'perform online_snow_boss_test_warp(m)')>0 then return;end if;
 if strpos(definition,hook)=0 then raise exception 'SUPER boss warp hook missing';end if;
 execute replace(definition,hook,$patch$
if m.floor=2 then
 if coalesce((auth.jwt()->>'is_anonymous')::boolean,true) then raise exception 'スーパーアカウント専用です。';end if;
 perform online_snow_boss_test_warp(m);
 return online_world_pre_boss_test_warp('poll','{}');
end if;
if m.floor<>1 then$patch$);
end$migration$;

commit;
