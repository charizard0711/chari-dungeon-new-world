begin;
-- Keep adventure_xp as the legacy level + twentieth-of-a-level projection used by
-- HP, equipment, panel and growth checks. xp_progress is the exact remainder.
create function public.online_xp_needed(lv int) returns bigint language sql immutable strict as $$
 select 20 + 4*(lv::bigint-1) + (lv::bigint-1)*(lv::bigint-1)/10
$$;
alter table public.online_characters
 add column xp_progress bigint not null default 0,
 add column xp_peak int not null default 1,
 add column xp_bosses int[] not null default '{}';
update public.online_characters c set
 xp_progress=(adventure_xp%20)*online_xp_needed(1+adventure_xp/20)/20,
 xp_peak=greatest(1,(select max(floor) from online_adventure_members where character_id=c.id),
 (select max(floor) from online_boss_chest_claims where character_id=c.id)),
 xp_bosses=array(select distinct floor from online_boss_chest_claims where character_id=c.id);
alter table public.online_adventure_members add column xp_action_at timestamptz not null default now();

create function public.online_xp_visit() returns trigger language plpgsql set search_path=public,pg_temp as $$
begin
 new.xp_action_at:=clock_timestamp();
 if tg_op='INSERT' or new.floor is distinct from old.floor then
  update online_characters set xp_peak=new.floor where id=new.character_id and xp_peak<new.floor;
 end if;
 return new;
end$$;
create trigger online_xp_enter before insert on public.online_adventure_members
 for each row execute function public.online_xp_visit();
create trigger online_xp_walk before update of floor,x,y,attack_at on public.online_adventure_members
 for each row when ((old.floor,old.x,old.y) is distinct from (new.floor,new.x,new.y) or new.attack_at>old.attack_at)
 execute function public.online_xp_visit();

create function public.online_xp_weight(f int,e jsonb) returns int language sql stable set search_path=public,pg_temp as $$
 select case
 when e->>'id'=online_area_boss_id(f) then case when f=30 then 5000 when f%5=0 then 2500 else 1500 end
 when e->>'id' in ('snow-bear','magma_sentinel','storm_conductor','dark_warden') or e->>'midBoss'='true' then 800
 when e->>'rare'='true' then 500
 when e->>'elite'='true' then 300
 when e->>'key' ~ '_(golem|bear|ram|crab|sentinel|lion|armor|yak|giant_bull)$' then 150
 when e->>'key' ~ '_(wisp|ghost|raven|lantern|eye|priest|siren|spark|owl|bell|moth|drone|mage|archer|skel)$' or e->>'ranged'='true' then 120
 when e->>'key' ~ '_(bat|hare|imp|cap|newt|scarab)$' then 70
 else 100 end
$$;
create function public.online_xp_rate(gap int,peak boolean) returns int language sql immutable as $$
 select case when gap>=20 then 130 when gap>=10 then 115 when peak then 100
 when gap<=-50 then 20 when gap<=-30 then 40 when gap<=-20 then 60 when gap<=-10 then 80 else 100 end
$$;

create function public.online_distribute_xp(rid uuid,f int,killer uuid,e jsonb) returns void
language plpgsql set search_path=public,pg_temp as $$
declare
 boss boolean:=e->>'id'=online_area_boss_id(f);
 weight int:=online_xp_weight(f,e);
 enemy_lv int:=1+4*(f-1);
 ids uuid[]; share int; c record; lv int; progress bigint; gain bigint; first_clear boolean;
begin
 if f not between 1 and 30 or e->>'id' is null or e->>'escort'='true' then return;end if;
 insert into online_adventure_xp_awards(room_id,enemy_id)
 values(rid,case when f=1 then '' else f||':' end||(e->>'id')) on conflict do nothing;
 if not found then return;end if;
 select array_agg(m.character_id) into ids
 from online_adventure_members m join online_characters ch on ch.id=m.character_id
 join online_presence p on p.character_id=ch.id
 where m.room_id=rid and m.floor=f and m.finished_at is null and m.rail_trip is null
 and p.location='dungeon' and p.seen_at>statement_timestamp()-interval '20 seconds'
 and (m.character_id=killer or m.xp_action_at>statement_timestamp()-interval '60 seconds')
 and case when boss then exists(select 1 from online_boss_chest_claims b
   where b.room_id=rid and b.floor=f and b.character_id=ch.id)
 else ch.hp>0 and abs(m.x-(e->>'x')::int)+abs(m.y-(e->>'y')::int)<=12 end;
 if ids is null then return;end if;
 share:=case when boss then 100 else (array[100,80,70,65,60,55])[least(6,cardinality(ids))] end;
 for c in select id,adventure_xp,xp_progress,xp_peak,xp_bosses from online_characters
          where id=any(ids) order by id for update loop
  lv:=1+c.adventure_xp/20;
  first_clear:=boss and not(f=any(c.xp_bosses));
  gain:=greatest(1,round((4*f+4)::numeric*weight*share*online_xp_rate(enemy_lv-lv,f>=c.xp_peak)
          *(case when first_clear then 2 else 1 end)/1000000)::bigint);
  progress:=c.xp_progress+gain;
  while progress>=online_xp_needed(lv) loop
   progress:=progress-online_xp_needed(lv);lv:=lv+1;
  end loop;
  update online_characters set adventure_xp=(lv-1)*20+(progress*20/online_xp_needed(lv))::int,
   xp_progress=progress,xp_bosses=case when first_clear then array_append(xp_bosses,f) else xp_bosses end
   where id=c.id;
 end loop;
end$$;
revoke all on function public.online_distribute_xp(uuid,int,uuid,jsonb),public.online_xp_visit() from public,anon,authenticated;

-- Use the common server kill path, after the existing replay and reward guards.
drop trigger online_adventure_award_xp on public.online_adventure_rooms;
drop function public.online_award_adventure_xp();
do $$
declare fn record; d text; n int:=0;
begin
 for fn in select oid,proname from pg_proc where pronamespace='public'::regnamespace and proname in
 ('online_motion_state','online_town_metadata','online_world_pre_arena_update','online_floor_kill','online_world') loop
  d:=pg_get_functiondef(fn.oid);
  case fn.proname
   when 'online_floor_kill' then
    d:=replace(d,' /* boss_chest_loot */',' perform online_distribute_xp(rid,floor_no,killer,enemy); /* boss_chest_loot */');
   when 'online_world' then
    d:=replace(d,$a$return result;$a$,$b$if action in ('cast_panel_skill','use_item','interact') then
     update online_adventure_members m set xp_action_at=clock_timestamp() from online_presence p
     where p.user_id=auth.uid() and p.location='dungeon' and m.character_id=p.character_id and m.finished_at is null
     and m.xp_action_at<clock_timestamp()-interval '1 second';
    end if;
    return result;$b$);
   else d:=regexp_replace(d,'\.adventure_xp\s*%\s*20','.xp_progress','g');
  end case;
  if d=pg_get_functiondef(fn.oid) then raise exception 'missing xp hook %',fn.proname;end if;
  execute d;n:=n+1;
 end loop;
 if n<>5 then raise exception 'missing xp functions';end if;
end$$;
commit;
