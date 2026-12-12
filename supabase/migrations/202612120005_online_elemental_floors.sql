-- One snapshot for each (adventure, floor); never replace a previous floor's progress.
begin;
set local lock_timeout='5s';

create table public.online_adventure_element (
 room_id uuid not null references public.online_adventure_rooms(id) on delete cascade,
 floor_no integer not null check (floor_no between 7 and 10),
 snapshot jsonb not null,
 primary key (room_id,floor_no)
);
alter table public.online_adventure_element enable row level security;
revoke all on public.online_adventure_element from public,anon,authenticated;

create function public.online_element_plan(floor_no int) returns jsonb
language sql stable set search_path=public,pg_temp as $$
 select data from online_adventure_config where id='floor'||floor_no and floor_no between 7 and 10
$$;

create function public.online_element_state(rid uuid,f int) returns jsonb
language sql stable set search_path=public,pg_temp as $$
 select coalesce((select snapshot from online_adventure_element where room_id=rid and floor_no=f),
  (select jsonb_build_object('version',1,'enemies',data->'enemies','keys','[]'::jsonb,'opened','[]'::jsonb,
    'discovered',jsonb_build_array('depth'||f),'events','[]'::jsonb,'messages','[]'::jsonb,
    'telegraphs','[]'::jsonb,'bossEncounter','{"phase":"waiting","at":0}'::jsonb,
    'effectPanels',coalesce(data->'effectPanels','[]'),'elementCrests','[]'::jsonb,
    'eventSteps','[]'::jsonb,'eventDone',false,'elementAlt',false,
    'elementGateOpen',false,'elementRage',false,'stairs',false,'seq',0,'tick',0,'trapDisabled',true)
    from online_adventure_config where id='floor'||f and f between 7 and 10))
$$;

create function public.online_element_save(rid uuid,f int,s jsonb) returns void
language sql set search_path=public,pg_temp as $$
 insert into online_adventure_element(room_id,floor_no,snapshot) values(rid,f,s)
 on conflict(room_id,floor_no) do update set snapshot=excluded.snapshot
$$;

create function public.online_element_blocked(cfg jsonb,s jsonb,x int,y int,opened_chests jsonb default null)
returns boolean language plpgsql stable set search_path=public,pg_temp as $$
declare
 tile text:=online_snow_tile(cfg,x,y);
 alt boolean:=coalesce((s->>'elementAlt')::boolean,false);
begin
 if tile in ('#','M','W','T') or tile='X' and not alt or tile='Y' and alt then return true;end if;
 if (tile='R' or online_magma_in_area(cfg->'gate',x,y) or online_magma_in_area(cfg#>'{railway,rear}',x,y))
  and (s->>'elementGateOpen' is distinct from 'true' or s#>>'{bossEncounter,phase}' in ('opening','battle'))
 then return true;end if;
 -- No props in most cells. Avoid expanding the props list on every ray and AI step.
 if not (cfg->'props' @> jsonb_build_array(jsonb_build_object('x',x,'y',y))) then return false;end if;
 return exists(select 1 from jsonb_to_recordset(cfg->'props') as prop(id text,kind text,x int,y int)
   where (prop.x,prop.y)=($3,$4) and (prop.kind='portal' or prop.kind='chest' and
    not coalesce(opened_chests?prop.id,false) or prop.kind='stairs' and s->>'stairs'='true'));
end$$;

create function public.online_element_occupied(rid uuid,cid uuid,f int,px int,py int) returns boolean
language sql stable set search_path=public,pg_temp as $$
 select exists(select 1 from online_adventure_members m join online_presence p on p.character_id=m.character_id
  where m.room_id=rid and m.floor=f and m.character_id is distinct from cid and m.finished_at is null and m.rail_trip is null
   and (m.x,m.y)=(px,py) and p.location='dungeon' and p.seen_at>statement_timestamp()-interval '5 seconds')
$$;

create function public.online_element_landing(cfg jsonb,s jsonb,rid uuid,cid uuid,px int,py int)
returns table(x integer,y integer) language sql stable set search_path=public,pg_temp as $$
 select candidate.x,candidate.y
 from generate_series(px-2,px+2) gx(x) cross join generate_series(py-2,py+2) gy(y)
 cross join lateral (select gx.x,gy.y,abs(gx.x-px)+abs(gy.y-py) distance) candidate
 where not online_element_blocked(cfg,s,candidate.x,candidate.y)
  and not online_snow_enemy_at(s,candidate.x,candidate.y)
  and not online_element_occupied(rid,cid,(cfg->>'floor')::int,candidate.x,candidate.y)
 order by candidate.distance,candidate.y,candidate.x limit 1
$$;

create function public.online_element_enter(mid uuid,f int) returns void
language plpgsql set search_path=public,pg_temp as $$
declare member online_adventure_members;cfg jsonb:=online_element_plan(f);landing record;
begin
 if cfg is null then raise exception 'この階層は準備中です。';end if;
 select * into strict member from online_adventure_members where id=mid and finished_at is null;
 -- Persist a fresh layout only once, before any member's first movement.
 insert into online_adventure_element(room_id,floor_no,snapshot)
  select member.room_id,f,online_element_state(member.room_id,f)
  where not exists(select 1 from online_adventure_element where room_id=member.room_id and floor_no=f)
  on conflict(room_id,floor_no) do nothing;
 select * into landing from online_element_landing(cfg,online_element_state(member.room_id,f),member.room_id,member.character_id,
   (cfg#>>'{spawn,x}')::int,(cfg#>>'{spawn,y}')::int);
 if landing.x is null then raise exception '転送先が混み合っています。';end if;
 update online_adventure_members set floor=f,x=landing.x,y=landing.y,dir='down',rail_trip=null where id=mid;
 perform online_explore_step(member.room_id,f,landing.x,landing.y,cfg);
end$$;

create function public.online_element_advance(m online_adventure_members) returns void
language plpgsql set search_path=public,pg_temp as $$
declare
 f int:=m.floor+1;
begin
 if m.floor=6 then
  perform online_sakura_interact(m,'sakura_exit');
 elsif m.floor between 7 and 9 then
  if online_element_state(m.room_id,m.floor)->>'stairs' is distinct from 'true'
   or not exists(select 1 from jsonb_to_recordset(online_element_plan(m.floor)->'props') as prop(id text,kind text,x int,y int)
      where prop.kind='stairs' and abs(prop.x-m.x)+abs(prop.y-m.y)<=2)
  then raise exception 'ボスを倒した後、階段に近づいてください。';end if;
 else raise exception '階段の行き先を確認してください。';end if;
 update online_adventure_rooms r set snapshot=jsonb_set(r.snapshot,'{discovered}',
  coalesce(r.snapshot->'discovered','[]')||jsonb_build_array('depth'||f))
 where r.id=m.room_id and not coalesce(r.snapshot->'discovered'?('depth'||f),false);
 perform online_element_enter(m.id,f);
 update online_presence set location='dungeon',seen_at=clock_timestamp() where character_id=m.character_id;
end$$;

create function public.online_element_progress(s jsonb,enemy jsonb,stamp bigint) returns jsonb
language sql immutable as $$
 select case when enemy->>'boss'='true' and (enemy->>'hp')::int between 1 and (enemy->>'max')::int/2
  and not coalesce((s->>'elementRage')::boolean,false)
  then s||jsonb_build_object('elementRage',true,'elementRageAt',stamp) else s end
$$;

create function public.online_element_after_kill(s jsonb,enemy jsonb,stamp bigint) returns jsonb
language sql immutable as $$
 select case when enemy->>'boss'='true' then (s-'panelBuffs')||
  jsonb_build_object('stairs',true,'telegraphs',coalesce((select jsonb_agg(warning) from jsonb_array_elements(s->'telegraphs') warning
    where warning->>'source'<>enemy->>'id'),'[]'),
   'bossEncounter',coalesce(s->'bossEncounter','{}')||jsonb_build_object('phase','cleared','at',stamp)) else s end
$$;

-- All shapes use the same local axes as the four-direction sprite sheets.
-- The cast carries the exact threatened tiles; shelters are holes in that set.
create function public.online_element_pattern(cfg jsonb,pattern int,ex int,ey int,tx int,ty int,heading text)
returns jsonb language sql immutable set search_path=public,pg_temp as $$
 with direction as (
  select case heading when 'right' then 1 when 'left' then -1 else 0 end dx,
   case heading when 'down' then 1 when 'up' then -1 else 0 end dy,
   (cfg->>'floor')::int f
 ), rays as (
  select ex+dx*n+dy*offset_x x,ey+dy*n-dx*offset_x y,n,slope from direction,
   generate_series(1,9) n,(values(-1.6),(-.92),(-.29),(.29),(.92),(1.6)) ray(slope),
   lateral (select round(n*slope)::int offset_x) angle
  where pattern=0 and f=8
 ), ray_limits as (
  select r.slope,min(r.n) stop_at from rays r join jsonb_to_recordset(cfg->'shelters') safe(x int,y int)
   on abs(r.x-safe.x)<=1 and r.y between safe.y and safe.y+2 group by r.slope
 ), tiles as (
  select ex+dx*n+dy*k x,ey+dy*n-dx*k y,n rank from direction,
   generate_series(1,3) n cross join lateral generate_series(-n,n) k where pattern=1
  union all
  select tx+ox,ty+oy,abs(ox)+abs(oy) from direction,generate_series(-4,4) ox,generate_series(-4,4) oy
  where pattern=2 and case f when 7 then abs(ox)+abs(oy)<=3 when 8 then ox=0 or oy=0 or abs(ox)=abs(oy)
    when 9 then ox*ox+oy*oy<=9 else abs(ox)<=2 and abs(oy)<=2 end
    or pattern=0 and f=9 and ox*ox+oy*oy<=16
  union all
  select tx+off_x,ty+off_y,off_x from direction,generate_series(-8,8) off_x,generate_series(-3,3,3) off_y
  where pattern=0 and f=7
  union all
  select distinct x,y,n from rays left join ray_limits using(slope)
  where n<coalesce(stop_at,10)
  union all
  select ex+dx*n+dy*k,ey+dy*n-dx*k,n from direction,generate_series(1,9) n
    cross join lateral generate_series(-n-1,n+1) k
  where pattern=0 and f=10 and abs(k)>=2
 )
 select coalesce(jsonb_agg(jsonb_build_object('x',x,'y',y) order by rank,y,x),'[]') from tiles, direction
 where online_magma_in_area(cfg->'arena',x,y) and online_snow_tile(cfg,x,y) in ('.','A','B','H')
  and (pattern<>0 or not exists(select 1 from jsonb_to_recordset(cfg->'shelters') safe(x int,y int)
    where case f
     when 7 then tiles.y=safe.y and tiles.x between safe.x-3 and safe.x
     when 8 then abs(tiles.x-safe.x)<=1 and tiles.y between safe.y and safe.y+2
     when 9 then abs(tiles.x-safe.x)+abs(tiles.y-safe.y)<=1
     else false end))
$$;

create function public.online_element_interact(m online_adventure_members,keytext text) returns void
language plpgsql set search_path=public,pg_temp as $$
declare
 cfg jsonb:=online_element_plan(m.floor);s jsonb:=online_element_state(m.room_id,m.floor);
 prop jsonb;used jsonb;gold_chest boolean;roll numeric;gear online_catalog;
begin
 if not exists(select 1 from online_characters where id=m.character_id and hp>0) then raise exception '今は操作できません。';end if;
 if online_deep_rail_action(m,cfg,keytext) then return;end if;
 select item into prop from jsonb_array_elements(cfg->'props') item where item->>'id'=keytext;
 if prop is null or abs(m.x-(prop->>'x')::int)+abs(m.y-(prop->>'y')::int)>2 then
  raise exception '対象の近くで操作してください。';end if;
 if prop->>'kind'='stairs' then
  if s->>'stairs' is distinct from 'true' then raise exception '先にこの層のボスを倒してください。';end if;
  update online_presence set location='town',seen_at=clock_timestamp() where character_id=m.character_id;
 elsif prop->>'kind'='start' then
  if s->>'elementGateOpen' is distinct from 'true' then raise exception '各地の仕掛けをすべて起動してください。';end if;
  raise exception 'ボス開始パネルを踏むと、ボスが現れます。';
 elsif prop->>'kind'='gate' then
  if s->>'elementGateOpen' is distinct from 'true' then raise exception '各地の仕掛けをすべて起動してください。';end if;
 elsif prop->>'kind'='chest' then
  if prop->>'event'='true' and s->>'eventDone' is distinct from 'true' then
   raise exception '寄り道の仕掛けを解くと開きます。';end if;
  used:=coalesce(s#>array['personalChests',m.character_id::text],'[]');
  if used?keytext then raise exception 'この宝箱は開封済みです。';end if;
  gold_chest:=prop->>'chestType' in ('rare','gold');
  roll:=random();
  if roll<(case when gold_chest then .30 else .08 end) then
   gear:=online_boss_chest_gear(m.floor,true);
   perform online_give_equipment(m.character_id,gear.key,random()<.01);
  elsif roll<(case when gold_chest then .40 else .12 end) then
   perform online_give_equipment(m.character_id,online_floor_rare_item(),false);
  else
   perform online_give_equipment(m.character_id,online_floor_consumable(),false);
  end if;
  perform online_element_save(m.room_id,m.floor,s||jsonb_build_object('personalChests',
    coalesce(s->'personalChests','{}')||jsonb_build_object(m.character_id::text,used||jsonb_build_array(keytext))));
 end if;
end$$;

create function public.online_element_dynamite(m online_adventure_members) returns void
language plpgsql set search_path=public,pg_temp as $$
declare s jsonb:=online_element_state(m.room_id,m.floor);cfg jsonb:=online_element_plan(m.floor);
 e jsonb;es jsonb:=s->'enemies';i int;hp int;amount int;stamp bigint:=online_adventure_now_ms();
begin
 update online_characters set inventory=jsonb_set(inventory,'{dynamite}',to_jsonb((inventory->>'dynamite')::int-1))
 where id=m.character_id and online_characters.hp>0 and coalesce((inventory->>'dynamite')::int,0)>0;
 if not found then raise exception 'ダイナマイトを持っていません。';end if;
 for i in 0..jsonb_array_length(es)-1 loop
  e:=es->i;hp:=(e->>'hp')::int;
  if hp<=0 or online_magma_in_area(cfg->'arena',m.x,m.y)<>online_magma_in_area(cfg->'arena',(e->>'x')::int,(e->>'y')::int)
     or greatest(abs(m.x-(e->>'x')::int),abs(m.y-(e->>'y')::int))>2 then continue;end if;
  amount:=case when e->>'boss'='true' then ceil((e->>'max')::int*.10)::int else hp end;
  e:=e||jsonb_build_object('hp',greatest(0,hp-amount),'contributors',
   coalesce(e->'contributors','{}')||jsonb_build_object(m.character_id::text,true));
  es:=jsonb_set(es,array[i::text],e);s:=online_element_progress(s,e,stamp);
  if (e->>'hp')::int=0 then
   perform online_floor_kill(m.room_id,m.floor,m.character_id,e);
   s:=online_element_after_kill(s,e,stamp);
  end if;
 end loop;
 perform online_element_save(m.room_id,m.floor,s||jsonb_build_object('enemies',es,'blasts',
  jsonb_build_array(jsonb_build_object('at',stamp,'x',m.x,'y',m.y,'floor',m.floor,'actor',m.character_id))));
end$$;

create function public.online_element_tick(rid uuid,f int) returns void
language plpgsql security definer set search_path=public,pg_temp as $$
declare
 cfg jsonb;s jsonb;previous jsonb;stamp bigint:=online_adventure_now_ms();
 phase text;arena jsonb;people jsonb;enemies jsonb;participants jsonb;
 warnings jsonb:='[]';warning jsonb;enemy jsonb;target record;step record;landing record;
 idx int;src text;px int;py int;distance int;heading text;
 pattern int;tiles jsonb;lateral_offset int;delay_ms int;cooldown int;rage boolean;is_boss boolean;
begin
 if not pg_try_advisory_xact_lock(hashtextextended('online-room:'||rid::text,0)) then return;end if;
 s:=online_element_state(rid,f);
 if s is null then return;end if;
 if exists(select 1 from online_adventure_members where room_id=rid and floor=f and rail_trip is not null and finished_at is null)
 then perform online_deep_rail_arrivals(rid,f,online_element_plan(f),s,stamp);end if;
 if stamp-coalesce((s->>'realtimeAt')::bigint,0)<105 and not exists(
  select 1 from jsonb_array_elements(s->'telegraphs') due where (due->>'resolvesAt')::bigint<=stamp) then return;end if;
 cfg:=online_element_plan(f);
 if cfg is null then return;end if;
 previous:=s;
 s:=online_weapon_echo_tick(s,rid,f,stamp);
 phase:=s#>>'{bossEncounter,phase}';arena:=cfg->'arena';enemies:=s->'enemies';
 select coalesce(jsonb_agg(jsonb_build_object('id',m.character_id,'x',m.x,'y',m.y,
  'hidden',coalesce(c.invisible_until>clock_timestamp(),false))),'[]') into people
 from online_adventure_members m join online_presence p on p.character_id=m.character_id
 join online_characters c on c.id=m.character_id
 where m.room_id=rid and m.floor=f and m.finished_at is null and m.rail_trip is null and p.location='dungeon'
   and p.seen_at>clock_timestamp()-interval '8 seconds' and c.hp>0;

 for warning in select value from jsonb_array_elements(s->'telegraphs') loop
  select ordinality::int-1,value into idx,enemy from jsonb_array_elements(enemies) with ordinality
   where value->>'id'=warning->>'source' and (value->>'hp')::int>0;
  if not found then continue;end if;
  if (warning->>'resolvesAt')::bigint>stamp then warnings:=warnings||jsonb_build_array(warning);continue;end if;
  if stamp-(warning->>'resolvesAt')::bigint>2500 then continue;end if;
  -- The dragon reverses the two damaging cones in phase two. Resolve the
  -- effective element individually, so two players can take different damage.
  for target in select p.id,p.x,p.y from jsonb_to_recordset(people) p(id uuid,x int,y int)
   where warning->'tiles' @> jsonb_build_array(jsonb_build_object('x',p.x,'y',p.y)) order by p.id
  loop
   if warning->>'kind'='twin_breath' then
    lateral_offset:=case warning->>'dir'
     when 'down' then target.x-(warning->>'originX')::int
     when 'up' then (warning->>'originX')::int-target.x
     when 'right' then (warning->>'originY')::int-target.y
     else target.y-(warning->>'originY')::int end;
    warning:=warning||jsonb_build_object('element',case when (lateral_offset<0)<>(warning->>'reversed'='true')
       then 'fire' else 'ice' end);
   end if;
   update online_characters set hp=greatest(0,hp-online_weapon_guard_damage(online_wind_warning_damage(
    greatest(1,(warning->>'damage')::int-online_adventure_defence(id)),spirit_element,warning,enemies,gear),
    warning->>'source',weapon_passive,weapon_passive_state))
   where id=target.id and hp>0 and coalesce(invulnerable_until,'epoch')<=clock_timestamp();
  end loop;

  if warning->>'kind' in ('wind_gale','light_ray') then
   -- Using a pillar baits the wolf into a collision. The cathedral prisms
   -- reflect part of the light, leaving the final strike to the party.
   select anchor.x,anchor.y into landing
   from jsonb_to_recordset(people) p(id uuid,x int,y int)
    join jsonb_to_recordset(cfg->'shelters') anchor(x int,y int) on
      case when f=7 then p.y=anchor.y and p.x between anchor.x-3 and anchor.x
      else abs(p.x-anchor.x)<=1 and p.y between anchor.y and anchor.y+2 end
   where online_magma_in_area(arena,p.x,p.y)
   order by p.id limit 1;
   if found then
    if f=7 then
     select a.x,a.y into step from (values (landing.x+1,landing.y),(landing.x,landing.y-1),
       (landing.x,landing.y+1)) a(x,y)
     where online_magma_in_area(arena,a.x,a.y) and not online_element_blocked(cfg,s,a.x,a.y)
      and not online_element_occupied(rid,null,f,a.x,a.y)
      and not online_snow_enemy_at(s,a.x,a.y) limit 1;
     if found then enemy:=enemy||jsonb_build_object('previousX',enemy->'x','previousY',enemy->'y','x',step.x,'y',step.y,
       'movedAt',stamp,'dir','left');end if;
    else
     enemy:=enemy||jsonb_build_object('hp',greatest(1,(enemy->>'hp')::int-(enemy->>'max')::int/20));
     s:=online_element_progress(s,enemy,stamp);
    end if;
    enemies:=jsonb_set(enemies,array[idx::text],enemy||jsonb_build_object(
      'nextAttackAt',stamp+2300,'nextMoveAt',stamp+2100,'stunnedUntil',stamp+2100));
   end if;
  elsif warning->>'kind'='water_vortex' then
   -- Resolve a simultaneous pull in a deterministic order. Never pull a player
   -- off the arena or onto an enemy, a chest, a wall, or another player.
   px:=(warning->>'targetX')::int;py:=(warning->>'targetY')::int;
   for target in select p.* from jsonb_to_recordset(people) p(id uuid,x int,y int)
    join online_characters c on c.id=p.id and c.hp>0 and coalesce(c.invulnerable_until,'epoch')<=clock_timestamp()
    where online_magma_in_area(arena,p.x,p.y) and not exists(
      select 1 from jsonb_to_recordset(cfg->'shelters') safe(x int,y int)
      where abs(p.x-safe.x)+abs(p.y-safe.y)<=1)
    order by abs(p.x-px)+abs(p.y-py),p.id
   loop
    select a.x,a.y into step from (values(target.x-1,target.y),(target.x+1,target.y),
     (target.x,target.y-1),(target.x,target.y+1)) a(x,y)
    where abs(a.x-px)+abs(a.y-py)<abs(target.x-px)+abs(target.y-py)
     and online_magma_in_area(arena,a.x,a.y) and not online_element_blocked(cfg,s,a.x,a.y)
     and not online_element_occupied(rid,target.id,f,a.x,a.y)
     and not online_snow_enemy_at(s,a.x,a.y)
    order by (a.x-px)^2+(a.y-py)^2,a.x limit 1;
    if found then
     update online_adventure_members set x=step.x,y=step.y
      where room_id=rid and character_id=target.id and floor=f and finished_at is null;
     select jsonb_agg(case when value->>'id'=target.id::text then value||jsonb_build_object('x',step.x,'y',step.y)
      else value end) into people from jsonb_array_elements(people);
     perform online_explore_step(rid,f,step.x,step.y,cfg);
    end if;
   end loop;
  end if;
 end loop;

 for target in select m.id,m.character_id from online_adventure_members m
  join online_characters c on c.id=m.character_id
  where m.room_id=rid and m.floor=f and m.finished_at is null and c.hp<=0 order by m.character_id
 loop
  select * into landing from online_element_landing(cfg,s,rid,target.character_id,(cfg#>>'{spawn,x}')::int,(cfg#>>'{spawn,y}')::int);
  update online_adventure_members set x=coalesce(landing.x,(cfg#>>'{spawn,x}')::int),
   y=coalesce(landing.y,(cfg#>>'{spawn,y}')::int),dir='down' where id=target.id;
  update online_characters set hp=least(50,online_character_hp_max(id)) where id=target.character_id;
  s:=s||jsonb_build_object('deaths',coalesce(s->'deaths','{}')||
   jsonb_build_object(target.character_id::text,coalesce((s#>>array['deaths',target.character_id::text])::int,0)+1));
  select coalesce(jsonb_agg(value),'[]') into people from jsonb_array_elements(people) where value->>'id'<>target.character_id::text;
 end loop;

 select coalesce(jsonb_agg(p.id order by p.id),'[]') into participants from jsonb_to_recordset(people) p(id uuid,x int,y int)
 where online_magma_in_area(arena,p.x,p.y);
 if phase in ('opening','battle') and jsonb_array_length(participants)=0 then
  phase:='waiting';
  select coalesce(jsonb_agg(value),'[]') into enemies from jsonb_array_elements(enemies) where value->>'id'<>(cfg#>>'{boss,id}');
  select coalesce(jsonb_agg(value),'[]') into warnings from jsonb_array_elements(warnings) where value->>'source'<>(cfg#>>'{boss,id}');
  s:=(s-'elementRageAt')||jsonb_build_object('bossEncounter',jsonb_build_object('phase',phase,'at',stamp),'elementRage',false);
 elsif phase='opening' and stamp>=coalesce((s#>>'{bossEncounter,at}')::bigint,0)+2800 then
  phase:='battle';perform online_deep_rail_unlock(rid,f,arena,people);
  px:=(cfg#>>'{boss,x}')::int;py:=(cfg#>>'{boss,y}')::int;
  select * into landing from online_element_landing(cfg,s,rid,gen_random_uuid(),px,py);
  enemies:=enemies||jsonb_build_array(cfg->'boss'||jsonb_build_object('x',coalesce(landing.x,px),'y',coalesce(landing.y,py),
   'nextAttackAt',stamp+1700,'nextMoveAt',stamp+650));
  s:=s||jsonb_build_object('bossEncounter',jsonb_build_object('phase',phase,'at',stamp,'participants',participants));
 end if;

 -- Idle groups outside an actor's vision do not enter the pathfinding loop.
 -- Preserve array indexes when actors move or attack in the same tick.
 for idx,enemy in select e.position::int-1,e.item
  from jsonb_array_elements(enemies) with ordinality as e(item,position)
  where (e.item->>'hp')::int>0 and exists(
   select 1 from jsonb_to_recordset(people) p(x int,y int,hidden boolean)
    where not p.hidden and (e.item->>'boss'='true'
     or abs(p.x-(e.item->>'x')::int)+abs(p.y-(e.item->>'y')::int)<=8))
 loop
  if stamp<coalesce((enemy->>'nextMoveAt')::bigint,0)
    and stamp<coalesce((enemy->>'nextAttackAt')::bigint,0) then continue;end if;
  src:=enemy->>'id';px:=(enemy->>'x')::int;py:=(enemy->>'y')::int;
  is_boss:=src=(cfg#>>'{boss,id}');rage:=is_boss and s->>'elementRage'='true';
  if exists(select 1 from jsonb_array_elements(warnings) w where w->>'source'=src) then continue;end if;
  select p.* into target from jsonb_to_recordset(people) p(id uuid,x int,y int,hidden boolean)
  where not p.hidden and online_magma_in_area(arena,p.x,p.y)=online_magma_in_area(arena,px,py)
   and (is_boss or abs(p.x-px)+abs(p.y-py)<=8 and p.y<(cfg#>>'{spawn,y}')::int-1)
   and (is_boss or abs(p.x-px)+abs(p.y-py)<=2 or not exists(
    select 1 from generate_series(1,greatest(abs(p.x-px),abs(p.y-py))-1) sight(n)
    where online_element_blocked(cfg,s,px+round((p.x-px)*n::numeric/greatest(abs(p.x-px),abs(p.y-py)))::int,
     py+round((p.y-py)*n::numeric/greatest(abs(p.x-px),abs(p.y-py)))::int)))
  order by abs(p.x-px)+abs(p.y-py),p.id limit 1;
  if not found then continue;end if;
  distance:=abs(target.x-px)+abs(target.y-py);
  heading:=case when abs(target.x-px)>abs(target.y-py) then case when target.x>px then 'right' else 'left' end
   when target.y>=py then 'down' else 'up' end;
  pattern:=coalesce((enemy->>'pattern')::int,0)%3;
  if stamp>=coalesce((enemy->>'nextAttackAt')::bigint,0) and
    (not is_boss and distance<=1 or is_boss and distance<=(array[11,3,11])[pattern+1]) then
   if is_boss then
    tiles:=online_element_pattern(cfg,pattern,px,py,target.x,target.y,heading);
    delay_ms:=(array[1720,1060,1340])[pattern+1]-case when rage then 215 else 0 end;
    cooldown:=delay_ms+case when rage then 710 else 1050 end;
    warning:=online_snow_cast(src,
      case f when 7 then (array['疾風三連牙','風刃爪','嵐の牙'])[pattern+1]
       when 8 then (array['六翼の審判','聖剣','光十字'])[pattern+1]
       when 9 then (array['深淵の大渦','触手打ち','潮の爆発'])[pattern+1]
       else (array['氷焔の双息','双極の爪','融解の息吹'])[pattern+1] end,
      stamp,delay_ms,(enemy->>'atk')::int+(array[12,0,6])[pattern+1]+case when rage then 6 else 0 end,
      tiles,pattern,case pattern when 0 then (array['wind_gale','light_ray','water_vortex','twin_breath'])[f-6]
       when 1 then (cfg->>'prefix')||'_sweep' else (cfg->>'prefix')||'_burst' end)
      ||jsonb_build_object('reversed',rage,'element',case when f=10 and (pattern=2)<>rage then 'ice' else enemy->>'element' end);
    enemy:=enemy||jsonb_build_object('pattern',pattern+1);
   else
    cooldown:=coalesce((enemy->>'attackIntervalMs')::int,900);
    warning:=online_snow_cast(src,case enemy->>'key'
      when 'wind_fox' then '風切り' when 'wind_guard' then '翼の一撃'
      when 'light_eye' then '閃光' when 'light_knight' then '聖斬'
      when 'water_crab' then '珊瑚ばさみ' when 'water_jelly' then '水の針'
      when 'twin_lizard' then '熔岩の爪' else '氷角突き' end,stamp,460,(enemy->>'atk')::int,
      jsonb_build_array(jsonb_build_object('x',target.x,'y',target.y)),0,'hit');
   end if;
   if jsonb_array_length(warning->'tiles')>0 then
    warnings:=warnings||jsonb_build_array(warning||jsonb_build_object('dir',heading,'originX',px,'originY',py,
     'targetX',target.x,'targetY',target.y));
    enemy:=enemy||jsonb_build_object('dir',heading,'nextAttackAt',stamp+cooldown,'attackBeat',stamp,'target',target.id);
   end if;
  elsif stamp>=coalesce((enemy->>'nextMoveAt')::bigint,0) and distance>1 then
   select tile.x,tile.y into step from (values(px+1,py),(px-1,py),(px,py+1),(px,py-1)) tile(x,y)
   where online_magma_in_area(arena,tile.x,tile.y)=online_magma_in_area(arena,px,py)
    and (is_boss or tile.y<(cfg#>>'{spawn,y}')::int-1 and online_snow_tile(cfg,tile.x,tile.y) not in ('X','Y','P','H')) and not online_element_blocked(cfg,s,tile.x,tile.y)
    and abs(tile.x-target.x)+abs(tile.y-target.y)<=distance+1
    and (abs(tile.x-target.x)+abs(tile.y-target.y)<distance
         or (tile.x,tile.y) is distinct from (coalesce((enemy->>'previousX')::int,-1),coalesce((enemy->>'previousY')::int,-1)))
    and not exists(select 1 from jsonb_to_recordset(enemies) e(x int,y int,hp int) where e.hp>0 and (e.x,e.y)=(tile.x,tile.y))
    and not exists(select 1 from jsonb_to_recordset(people) p(x int,y int) where (p.x,p.y)=(tile.x,tile.y))
   order by abs(tile.x-target.x)+abs(tile.y-target.y),tile.y,tile.x limit 1;
   if found then enemy:=enemy||jsonb_build_object('x',step.x,'y',step.y,'previousX',px,'previousY',py,'movedAt',stamp,
     'dir',case when step.x<px then 'left' when step.x>px then 'right' when step.y<py then 'up' else 'down' end);end if;
   enemy:=enemy||jsonb_build_object('nextMoveAt',stamp+online_weapon_slow_interval(enemy,
    greatest(160,coalesce((enemy->>'moveIntervalMs')::int,350)-case when rage then 85 else 0 end),stamp));
  end if;
  enemies:=jsonb_set(enemies,array[idx::text],enemy);
 end loop;
 s:=s||jsonb_build_object('enemies',enemies,'telegraphs',warnings);
 if s is distinct from previous then perform online_element_save(rid,f,s||jsonb_build_object('realtimeAt',stamp));end if;
end$$;

create function public.online_element_walk(m online_adventure_members,p online_presence,session uuid,seq int,payload jsonb)
returns jsonb language plpgsql set search_path=public,pg_temp as $$
declare
 cfg jsonb:=online_element_plan(m.floor);s jsonb;previous jsonb;stamp timestamptz:=clock_timestamp();nowms bigint:=online_adventure_now_ms();
 credit_at timestamptz;ms int;available int;step jsonb;panel jsonb;used jsonb;path jsonb:='[]';ack jsonb;
 opened_chests jsonb;pending_chest jsonb;crest jsonb;crests jsonb;event_pad jsonb;event_steps jsonb;alt boolean;rail_side text;
 accepted int:=0;stopped boolean:=false;nx int;ny int;dx int;dy int;
begin
 perform online_element_tick(m.room_id,m.floor);
 select * into m from online_adventure_members where id=m.id;
 s:=online_element_state(m.room_id,m.floor);previous:=s;
 -- A disconnected passenger may reappear on a bridge that was retracted.
 -- Resynchronize that character at a safe entrance rather than stranding it.
 if online_snow_tile(cfg,m.x,m.y) in ('X','Y') and online_element_blocked(cfg,s,m.x,m.y) then
  perform online_element_enter(m.id,m.floor);
  select * into m from online_adventure_members where id=m.id;
  stopped:=true;
 end if;
 ms:=online_speed_panel_step(online_move_step_ms(m.character_id),s,m.character_id,nowms);
 credit_at:=greatest(p.moved_at,stamp-make_interval(secs=>3*ms/1000.0));
 available:=greatest(0,least(3,floor(extract(epoch from(stamp-credit_at))*1000/ms)::int));
 opened_chests:=s#>array['personalChests',m.character_id::text];
 pending_chest:=online_pending_boss_chest_position(m.room_id,m.floor,m.character_id,s);
 crests:=coalesce(s->'elementCrests','[]');
 event_steps:=coalesce(s->'eventSteps','[]');
 alt:=coalesce((s->>'elementAlt')::boolean,false);
 for step in select value from jsonb_array_elements(payload->'steps') limit available loop
  if stopped or m.rail_trip is not null or s#>>'{bossEncounter,phase}'='opening' and online_magma_in_area(cfg->'arena',m.x,m.y) then
   stopped:=true;exit;end if;
  nx:=(step->>'x')::int;ny:=(step->>'y')::int;dx:=nx-m.x;dy:=ny-m.y;
  if nx is null or ny is null or abs(dx)+abs(dy)<>1 or online_element_blocked(cfg,s,nx,ny,opened_chests)
   or online_chest_blocks_at(pending_chest,nx,ny) or online_deep_rail_gate(cfg,m.rail_gates,m.floor,nx,ny)
   or online_boss_entry_blocked(m.floor,cfg,s,m.x,m.y,nx,ny)
   or s#>>'{bossEncounter,phase}'='battle' and online_magma_in_area(cfg->'arena',m.x,m.y) and not online_magma_in_area(cfg->'arena',nx,ny)
   or online_snow_enemy_at(s,nx,ny) or online_element_occupied(m.room_id,m.character_id,m.floor,nx,ny) then stopped:=true;exit;end if;
  update online_adventure_members set x=nx,y=ny,
   dir=case when dx<0 then 'left' when dx>0 then 'right' when dy<0 then 'up' else 'down' end
  where id=m.id returning * into m;
  accepted:=accepted+1;
  path:=path||jsonb_build_array(jsonb_build_object('x',nx,'y',ny));
  perform online_explore_step(m.room_id,m.floor,nx,ny,cfg);
  select st->>'id' into rail_side from jsonb_array_elements(cfg#>'{railway,stations}') st
   where (nx,ny)=((st->>'padX')::int,(st->>'padY')::int);
  if rail_side is not null and m.rail_gates->>(online_deep_rail_prefix(m.floor)||rail_side)='true' then
   if exists(select 1 from online_characters where id=m.character_id and hp>0 and gold>=(cfg#>>'{railway,fare}')::int) then
    perform online_deep_rail_action(m,cfg,online_deep_rail_prefix(m.floor)||'board_'||rail_side);
   end if;
   stopped:=true;exit;
  end if;
  -- Switches are reusable. Never retract a causeway under another adventurer.
  select item into crest from jsonb_array_elements(cfg->'crests') item
    where (nx,ny)=((item->>'x')::int,(item->>'y')::int);
  if found then
   if not (crests?(crest->>'id')) then crests:=crests||jsonb_build_array(crest->>'id');end if;
   if not exists(
     select 1 from online_adventure_members mate join online_presence live on live.character_id=mate.character_id
     where mate.room_id=m.room_id and mate.floor=m.floor and mate.finished_at is null and mate.rail_trip is null
      and live.location='dungeon' and live.seen_at>clock_timestamp()-interval '10 seconds'
      and online_snow_tile(cfg,mate.x,mate.y) in ('X','Y'))
   then alt:=not alt;end if;
   s:=s||jsonb_build_object('elementCrests',crests,'elementCrestAt',nowms,'elementAlt',alt,
     'elementGateOpen',jsonb_array_length(crests)=jsonb_array_length(cfg->'crests'));
   if m.floor=9 and not alt and jsonb_array_length(event_steps)>0 then
    s:=s||jsonb_build_object('eventDone',true);
   end if;
   stopped:=true;
  end if;
  if s->>'eventDone' is distinct from 'true' then
   select item into event_pad from jsonb_array_elements(cfg->'eventPads') item
    where (nx,ny)=((item->>'x')::int,(item->>'y')::int);
   if found and (m.floor not in (7,9) or alt) then
    if (event_pad->>'order')::int=jsonb_array_length(event_steps)+1 then
     event_steps:=event_steps||jsonb_build_array(event_pad->>'id');
    elsif m.floor=8 then
     event_steps:=case when event_pad->>'order'='1' then jsonb_build_array(event_pad->>'id') else '[]'::jsonb end;
    end if;
    s:=s||jsonb_build_object('eventSteps',event_steps,'eventAt',nowms,
      'eventDone',m.floor<>9 and jsonb_array_length(event_steps)=jsonb_array_length(cfg->'eventPads'));
   end if;
  end if;
  select item into panel from jsonb_array_elements(s->'effectPanels') item where (item->>'x',item->>'y')=(nx::text,ny::text);
  if panel->>'placed'='true' then s:=online_placed_panel_land(s,m.character_id,panel,m.floor);
  elsif panel->>'kind'='speed_up' then s:=online_speed_panel_land(s,m.character_id,nowms);
  elsif panel->>'kind'='heal' then
   used:=coalesce(s#>array['panelHealUsed',m.character_id::text],'[]');
   if not used?(panel->>'id') then
    update online_characters set hp=case when online_magma_in_area(cfg->'arena',nx,ny) then online_character_hp_max(id)
      else least(online_character_hp_max(id),hp+25) end where id=m.character_id and hp<online_character_hp_max(id);
    if found then s:=s||jsonb_build_object('panelHealUsed',coalesce(s->'panelHealUsed','{}')||
     jsonb_build_object(m.character_id::text,used||jsonb_build_array(panel->>'id')));end if;
   end if;
  elsif panel->>'kind' in ('attack_up','defense_up') and panel->>'destroyed' is distinct from 'true' then
   s:=online_snow_panel_land(s,m.character_id,nx,ny,nowms);
  end if;
  if (nx,ny)=((cfg#>>'{bossPad,x}')::int,(cfg#>>'{bossPad,y}')::int)
    and s->>'elementGateOpen'='true' and s#>>'{bossEncounter,phase}'='waiting' then
   s:=s||jsonb_build_object('bossEncounter',jsonb_build_object('phase','opening','at',nowms), 'elementRage',false);
   stopped:=true;exit;
  end if;
  if stopped then exit;end if;
 end loop;
 if accepted>0 then
  update online_characters set skill_steps_remaining=greatest(0,skill_steps_remaining-accepted),
   spirit_skill_steps_remaining=greatest(0,spirit_skill_steps_remaining-accepted)
  where id=m.character_id and (skill_steps_remaining>0 or spirit_skill_steps_remaining>0);
  if s is distinct from previous then perform online_element_save(m.room_id,m.floor,s);end if;
 end if;
 update online_presence set seen_at=stamp,moved_at=case when accepted=0 then moved_at
  else credit_at+make_interval(secs=>accepted*ms/1000.0) end where user_id=p.user_id;
 ack:=jsonb_build_object('ack',jsonb_build_object('sequence',seq,'accepted',accepted,'route',path,'stopped',stopped,
  'retryAfterMs',case when available=0 then greatest(1,ms-floor(extract(epoch from(stamp-credit_at))*1000)::int) else 0 end));
 insert into online_motion_channels values(m.character_id,session,seq,ack)
 on conflict(character_id) do update set session_id=excluded.session_id,sequence=excluded.sequence,reply=excluded.reply;
 return online_motion_state(m.character_id)||ack;
end$$;

create function public.online_element_boss_test_warp(m online_adventure_members) returns void
language plpgsql set search_path=public,pg_temp as $$
declare cfg jsonb:=online_element_plan(m.floor);s jsonb:=online_element_state(m.room_id,m.floor);landing record;crests jsonb;
begin
 if s#>>'{bossEncounter,phase}' in ('opening','battle') then raise exception '戦闘・演出中は使用できません。';end if;
 select * into landing from online_element_landing(cfg,s,m.room_id,m.character_id,
  (cfg#>>'{bossPad,x}')::int,(cfg#>>'{bossPad,y}')::int+1);
 if landing.x is null then raise exception 'ボス部屋の転送先が埋まっています。';end if;
 select coalesce(jsonb_agg(item->>'id' order by (item->>'order')::int),'[]') into crests
 from jsonb_array_elements(cfg->'crests') item;
 perform online_element_save(m.room_id,m.floor,s||jsonb_build_object('elementGateOpen',true,'elementCrests',crests));
 update online_adventure_members set x=landing.x,y=landing.y,dir='up',rail_trip=null where id=m.id;
end$$;

-- Extend the established ordinary and compact RPC paths. Each hook fails
-- transactionally if a different server definition no longer has its anchor.
create function pg_temp.element_patch(fn regprocedure, variadic pieces text[]) returns void
language plpgsql as $$
declare source text:=replace(pg_get_functiondef(fn),chr(13),'');i int;
begin
 for i in 1..cardinality(pieces) by 2 loop
  -- The dashboard may send CRLF even when the stored function uses LF.
  pieces[i]:=replace(pieces[i],chr(13),'');
  pieces[i+1]:=replace(pieces[i+1],chr(13),'');
  if strpos(source,pieces[i])=0 then raise exception 'Missing elemental floors hook in %: %',fn,pieces[i];end if;
  source:=replace(source,pieces[i],pieces[i+1]);
 end loop;
 execute source;
end$$;

select pg_temp.element_patch('public.online_deep_rail_plan(int)',
 $a$when 5 then online_dark_plan() end$a$,
 $b$when 5 then online_dark_plan() else online_element_plan(floor_no) end$b$);
select pg_temp.element_patch('public.online_deep_rail_prefix(int)',
 $a$when 5 then 'dark_' end$a$,
 $b$when 5 then 'dark_'
   when 7 then 'wind_' when 8 then 'light_' when 9 then 'water_' when 10 then 'twin_' end$b$);
select pg_temp.element_patch('public.online_dungeon_walk(jsonb)',
 $a$if m.floor=6 then return online_sakura_walk$a$,
 $b$if m.floor between 7 and 10 then return online_element_walk(m,p,session,seq,payload);end if;if m.floor=6 then return online_sakura_walk$b$);
select pg_temp.element_patch('public.online_combat_pulse()',
 $a$if m.floor=6 then perform online_sakura_tick$a$,
 $b$if m.floor between 7 and 10 then perform online_element_tick(m.room_id,m.floor);elsif m.floor=6 then perform online_sakura_tick$b$);
select pg_temp.element_patch('public.online_motion_state(uuid)',
 $a$elsif m.floor=6 then$a$,
 $b$elsif m.floor between 7 and 10 then
   s:=online_element_state(m.room_id,m.floor)||jsonb_build_object('messages',coalesce(s->'messages','[]'));
   m.rail_gates:=jsonb_build_object(
   'entry',m.rail_gates->>(online_deep_rail_prefix(m.floor)||'entry') is not distinct from 'true',
   'boss',m.rail_gates->>(online_deep_rail_prefix(m.floor)||'boss') is not distinct from 'true');
  elsif m.floor=6 then$b$);
select pg_temp.element_patch('public.online_adventure_blocked(int,int,int,jsonb)',
 $a$when f=6 then$a$,
 $b$when f between 7 and 10 then online_element_blocked(online_element_plan(f),s,px,py) when f=6 then$b$);
select pg_temp.element_patch('public.online_frame_blocked(int,int,int,jsonb,jsonb,jsonb)',
 $a$elsif f=6 then$a$,
 $b$elsif f between 7 and 10 then return online_element_blocked(online_element_plan(f),s,px,py,opened_chests);elsif f=6 then$b$);
select pg_temp.element_patch('public.online_spirit_skill_blocked(int,jsonb,jsonb,jsonb,boolean,int,int)',
 $a$when 6 then online_sakura_blocked(cfg,s,x,y)$a$,
 $b$when 6 then online_sakura_blocked(cfg,s,x,y)
   else floor_no not between 7 and 10 or online_element_blocked(cfg,s,x,y) or online_deep_rail_gate(cfg,rail_gates,floor_no,x,y)$b$);
select pg_temp.element_patch('public.online_spirit_imprint(text,text,jsonb)',
 $a$when 5 then online_dark_state(m.room_id)$a$,
 $b$when 5 then online_dark_state(m.room_id)
    when 7 then online_element_state(m.room_id,7) when 8 then online_element_state(m.room_id,8)
    when 9 then online_element_state(m.room_id,9) when 10 then online_element_state(m.room_id,10)$b$);
select pg_temp.element_patch('public.online_weapon_echo_tick(jsonb,uuid,int,bigint)',
 $a$when 6 then online_sakura_plan() else$a$,
 $b$when 6 then online_sakura_plan()
       when 7 then online_element_plan(7) when 8 then online_element_plan(8)
       when 9 then online_element_plan(9) when 10 then online_element_plan(10) else$b$,
 $a$elsif floor_no=6 then s:=online_sakura_progress$a$,
 $b$elsif floor_no between 7 and 10 then s:=online_element_progress(s,enemy,stamp);elsif floor_no=6 then s:=online_sakura_progress$b$,
 $a$when 6 then s:=online_sakura_after_kill$a$,
 $b$when 7,8,9,10 then s:=online_element_after_kill(s,enemy,stamp);
     when 6 then s:=online_sakura_after_kill$b$);
select pg_temp.element_patch('public.online_world_adventures(text,jsonb)',
 $a$when 6 then entry_cfg:=online_sakura_plan();$a$,
 $b$when 7,8,9,10 then entry_cfg:=online_element_plan(member.floor);entry_state:=online_element_state(room.id,member.floor);
    when 6 then entry_cfg:=online_sakura_plan();$b$,
 $a$if member.floor=6 then s:=online_sakura_state(member.room_id);$a$,
 $b$if member.floor between 7 and 10 then s:=online_element_state(member.room_id,member.floor);elsif member.floor=6 then s:=online_sakura_state(member.room_id);$b$,
 $a$if member.floor=6 then
      s:=online_sakura_state(member.room_id);$a$,
 $b$if member.floor between 7 and 10 then
      s:=online_element_state(member.room_id,member.floor);
      if s#>>'{bossEncounter,phase}'='opening' and online_magma_in_area(online_element_plan(member.floor)->'arena',member.x,member.y)
      then raise exception '登場演出中は行動できません。';end if;
     elsif member.floor=6 then
      s:=online_sakura_state(member.room_id);$b$,
 $a$when 6 then online_sakura_plan() else cfg end;$a$,
 $b$when 6 then online_sakura_plan()
      when 7 then online_element_plan(7) when 8 then online_element_plan(8)
      when 9 then online_element_plan(9) when 10 then online_element_plan(10) else cfg end;$b$,
 $a$elsif member.floor=6 then s:=online_sakura_progress$a$,
 $b$elsif member.floor between 7 and 10 then s:=online_element_progress(s,enemy,online_adventure_now_ms());elsif member.floor=6 then s:=online_sakura_progress$b$,
 $a$if member.floor=6 then s:=online_sakura_after_kill$a$,
 $b$if member.floor between 7 and 10 then s:=online_element_after_kill(s,enemy,online_adventure_now_ms());elsif member.floor=6 then s:=online_sakura_after_kill$b$,
 $a$if member.floor=6 and action in('attack','skill','spirit_skill','wait')$a$,
 $b$if member.floor between 7 and 10 and action in('attack','skill','spirit_skill','wait') then perform online_element_save(room.id,member.floor,s);
     elsif member.floor=6 and action in('attack','skill','spirit_skill','wait')$b$,
 $a$member.floor between 2 and 6 and payload->'compactAttack'$a$,
 $b$member.floor between 2 and 10 and payload->'compactAttack'$b$,
 $a$when 6 then perform online_sakura_tick(room.id);$a$,
 $b$when 6 then perform online_sakura_tick(room.id);
     when 7,8,9,10 then perform online_element_tick(room.id,member.floor);$b$,
 $a$if member.floor=6 then perform online_sakura_tick(member.room_id);$a$,
 $b$if member.floor between 7 and 10 then perform online_element_tick(member.room_id,member.floor);elsif member.floor=6 then perform online_sakura_tick(member.room_id);$b$,
 $a$if action='room_finish' and online_board_room_floor(s)>=5 and online_sakura_plan() is not null$a$,
 $b$if action='room_finish' and online_element_plan(10) is not null and not online_room_boss_cleared(room.id,10)
     then raise exception '先に第10層のボスを倒してください。';end if;
   if action='room_finish' and online_element_plan(10) is null and online_board_room_floor(s)>=5 and online_sakura_plan() is not null$b$);
select pg_temp.element_patch('public.online_world_pre_board(text,jsonb)',
 $a$'dark_reward','sakura_reward')$a$,
 $b$'dark_reward','sakura_reward','wind_reward','light_reward','water_reward','twin_reward')$b$,
 $a$when 6 then reconnect_cfg:=online_sakura_plan();$a$,
 $b$when 7,8,9,10 then reconnect_cfg:=online_element_plan(m.floor);s:=online_element_state(m.room_id,m.floor);
    when 6 then reconnect_cfg:=online_sakura_plan();$b$,
 $a$target_floor in (3,4,5,6) or p.location='dungeon' and m.floor in (2,3,4,5,6)$a$,
 $b$target_floor between 3 and 10 or p.location='dungeon' and m.floor between 2 and 10$b$,
 $a$when 6 then walked:=online_sakura_walk$a$,
 $b$when 7,8,9,10 then walked:=online_element_walk(m,p,gen_random_uuid(),1,payload);
     when 6 then walked:=online_sakura_walk$b$,
 $a$perform online_sakura_interact(m,case when action='room_stairs' then 'sakura_exit' else payload->>'id' end);$a$,
 $b$if payload->'nextFloor'='7'::jsonb and (action='room_stairs' or payload->>'id'='sakura_exit') then
      perform online_element_advance(m);
     else
      perform online_sakura_interact(m,case when action='room_stairs' then 'sakura_exit' else payload->>'id' end);
     end if;$b$,
 $a$if target_floor=6 then$a$,
 $b$if p.location='dungeon' and m.floor between 7 and 10 then
    s:=online_element_state(rid,m.floor);
    if m.rail_trip is not null then
     perform online_deep_rail_arrivals(rid,m.floor,online_element_plan(m.floor),s,online_adventure_now_ms());
     select * into m from online_adventure_members where id=m.id;
     if m.rail_trip is not null then raise exception '乗車中です。到着までお待ちください。';end if;
    end if;
    if online_magma_in_area(online_element_plan(m.floor)->'arena',m.x,m.y) and
     (s#>>'{bossEncounter,phase}'='opening' or s#>>'{bossEncounter,phase}'='battle' and
      (action in ('room_return','room_finish','room_teleport','room_enter') or action='use_item' and payload->>'kind'='warp'))
    then raise exception 'ボス戦中はここから移動できません。';end if;
    if action='interact' or action='room_stairs' then
     if payload->'nextFloor'=to_jsonb(m.floor+1) and (action='room_stairs' or payload->>'id'=online_deep_rail_prefix(m.floor)||'exit') then
      perform online_element_advance(m);
     else
      perform online_element_interact(m,case when action='room_stairs' then online_deep_rail_prefix(m.floor)||'exit' else payload->>'id' end);
     end if;
     action:='poll';payload:='{}';
    elsif action='use_item' and payload->>'kind'='dynamite' then
     perform online_element_dynamite(m);action:='poll';payload:='{}';
    elsif action='move' then
     perform online_element_walk(m,p,gen_random_uuid(),1,jsonb_build_object('steps',jsonb_build_array(payload)));
     action:='poll';payload:='{}';
    end if;
   end if;
   if target_floor between 7 and 10 then
    if p.location not in ('town','dungeon') then raise exception '町かダンジョンから開始してください。';end if;
    if p.location='dungeon' and (m.floor=1 and abs(m.x-49)+abs(m.y-74)>2
     or m.floor=2 and abs(m.x-35)+abs(m.y-68)>2 or m.floor=3 and not online_deep_at_entrance(3,m.x,m.y)
     or m.floor=4 and not online_storm_at_entrance(m.x,m.y) or m.floor=5 and not online_dark_at_entrance(m.x,m.y)
     or m.floor=6 and not online_sakura_at_entrance(m.x,m.y))
    then raise exception '入口クリスタルの近くで操作してください。';end if;
    if not exists(select 1 from online_adventure_rooms where id=rid and snapshot->'discovered'?('depth'||target_floor))
    then raise exception 'その層にはまだ到達していません。';end if;
    if p.location='town' and abs(p.x-3)+abs(p.y-9)>3 then raise exception '町の冒険掲示板に近づいてください。';end if;
    perform online_element_enter(m.id,target_floor);
    update online_presence set location='dungeon',seen_at=clock_timestamp() where user_id=auth.uid();
    action:='poll';payload:='{}';
   elsif target_floor=6 then$b$,
 $a$or m.floor=6 and not online_sakura_at_entrance(m.x,m.y))$a$,
 $b$or m.floor=6 and not online_sakura_at_entrance(m.x,m.y)
     or m.floor between 7 and 10 and not online_deep_at_entrance(m.floor,m.x,m.y))$b$,
 $a$result#>>'{adventure,floor}' in ('3','4','5','6')$a$,
 $b$result#>>'{adventure,floor}' in ('3','4','5','6','7','8','9','10')$b$);
select pg_temp.element_patch('public.online_world_v7(text,jsonb)',
 $a$elsif m.floor=6 then$a$,
 $b$elsif m.floor between 7 and 10 then
    select (value->>'x')::int,(value->>'y')::int into cx,cy
    from jsonb_array_elements(online_element_plan(m.floor)->'props') where value->>'id'='entry_crystal';
   elsif m.floor=6 then$b$);
select pg_temp.element_patch('public.online_world_pre_exploration(text,jsonb)',
 $a$end if;quantity:=coalesce$a$,
 $b$end if;
  if m.floor between 7 and 10 then
   s:=online_element_state(m.room_id,m.floor);
   if m.rail_trip is not null or online_magma_in_area(online_element_plan(m.floor)->'arena',m.x,m.y)
      and s#>>'{bossEncounter,phase}' in ('opening','battle')
   then raise exception '今はここから移動できません。';end if;
  end if;quantity:=coalesce$b$,
 $a$when m.floor=6 then (online_sakura_plan()#>>'{spawn,x}')$a$,
 $b$when m.floor between 7 and 10 then (online_element_plan(m.floor)#>>'{spawn,x}')::int when m.floor=6 then (online_sakura_plan()#>>'{spawn,x}')$b$,
 $a$when m.floor=6 then (online_sakura_plan()#>>'{spawn,y}')$a$,
 $b$when m.floor between 7 and 10 then (online_element_plan(m.floor)#>>'{spawn,y}')::int when m.floor=6 then (online_sakura_plan()#>>'{spawn,y}')$b$,
 $a$m.floor in(1,3,4,5,6) and exists$a$,
 $b$m.floor in(1,3,4,5,6,7,8,9,10) and exists$b$,
 $a$elsif m.floor=6 then perform online_explore_step$a$,
 $b$elsif m.floor between 7 and 10 then perform online_explore_step(m.room_id,m.floor,spot.x,spot.y,online_element_plan(m.floor));
   elsif m.floor=6 then perform online_explore_step$b$);

alter table public.online_adventure_rooms drop constraint online_adventure_rooms_recruit_floor_check,
 add constraint online_adventure_rooms_recruit_floor_check check(recruit_floor between 1 and 10);
alter table public.online_room_boss_clears drop constraint online_room_boss_clears_floor_check,
 add constraint online_room_boss_clears_floor_check check(floor between 1 and 10);

select pg_temp.element_patch('public.online_board_room_floor(jsonb)',
 $a$case when s->'discovered' ? 'depth6' then 6$a$,
 $b$case when s->'discovered' ? 'depth10' then 10 when s->'discovered' ? 'depth9' then 9
  when s->'discovered' ? 'depth8' then 8 when s->'discovered' ? 'depth7' then 7 when s->'discovered' ? 'depth6' then 6$b$);
select pg_temp.element_patch('public.online_board_listing(online_adventure_rooms)',
 $a$if r.recruit_floor=6 then$a$,
 $b$if r.recruit_floor between 7 and 10 then
     select snapshot#>>'{bossEncounter,phase}' into phase from online_adventure_element where room_id=r.id and floor_no=r.recruit_floor;
    elsif r.recruit_floor=6 then$b$,
 $a$r.recruit_floor in (3,4,5,6)$a$,
 $b$r.recruit_floor between 3 and 10$b$);
select pg_temp.element_patch('public.online_adventure_board()',
 $a$'completed',case when online_board_room_floor$a$,
 $b$'completed',case when online_element_plan(10) is not null then online_room_boss_cleared(r.id,10)
       when online_board_room_floor$b$);
select pg_temp.element_patch('public.online_area_boss_id(int)',
 $a$when 6 then 'sakura_oboro' end$a$,
 $b$when 6 then 'sakura_oboro'
  when 7 then 'wind_verga' when 8 then 'light_luxia' when 9 then 'water_nereus' when 10 then 'twin_ignivel' end$b$);
select pg_temp.element_patch('public.online_boss_chest_id(int)',
 $a$when 6 then 'sakura_reward' end$a$,
 $b$when 6 then 'sakura_reward'
  when 7 then 'wind_reward' when 8 then 'light_reward' when 9 then 'water_reward' when 10 then 'twin_reward' end$b$);
select pg_temp.element_patch('public.online_boss_chest_floor_state(uuid,int)',
 $a$when 6 then (select snapshot from online_adventure_sakura where room_id=rid) end$a$,
 $b$when 6 then (select snapshot from online_adventure_sakura where room_id=rid)
  else (select snapshot from online_adventure_element e where e.room_id=rid and e.floor_no=$2) end$b$);
select pg_temp.element_patch('public.online_boss_chest_gear(int,boolean)',
 $a$when 6 then online_dark_gear(weapon_only)$a$,
 $b$when 6 then online_dark_gear(weapon_only)
   else case when floor_no between 7 and 10 then online_dark_gear(weapon_only) end$b$);
select pg_temp.element_patch('public.online_boss_chest_collect(uuid,text)',
 $a$when 6 then perform online_sakura_save(m.room_id,s);$a$,
 $b$when 6 then perform online_sakura_save(m.room_id,s);
   when 7,8,9,10 then perform online_element_save(m.room_id,m.floor,s);$b$);
select pg_temp.element_patch('public.online_floor_kill(uuid,int,uuid,jsonb)',
 $a$case when boss and floor_no=6 then$a$,
 $b$case when boss and floor_no between 7 and 10 then floor_no*200-100 when boss and floor_no=6 then$b$,
 $a$floor_no not in(1,2,3,4,5,6)$a$,
 $b$floor_no not between 1 and 10$b$,
 $a$if floor_no in(5,6) then reward$a$,
 $b$if floor_no between 5 and 10 then reward$b$);
select pg_temp.element_patch('public.online_reserve_boss_chest_egg(uuid,int,uuid,jsonb)',
 $a$when floor_no=5 and boss->>'id'='dark_lord' then 'dark'$a$,
 $b$when floor_no=5 and boss->>'id'='dark_lord' then 'dark'
  when floor_no=7 and boss->>'id'='wind_verga' then 'wind'
  when floor_no=8 and boss->>'id'='light_luxia' then 'light'
  when floor_no=9 and boss->>'id'='water_nereus' then 'water'
  when floor_no=10 and boss->>'id'='twin_ignivel' then case when random()<.5 then 'fire' else 'ice' end$b$);
select pg_temp.element_patch('public.online_panel_rate(uuid,text)',
 $a$when 6 then (select snapshot from online_adventure_sakura where room_id=m.room_id)$a$,
 $b$when 6 then (select snapshot from online_adventure_sakura where room_id=m.room_id)
  else (select snapshot from online_adventure_element e where e.room_id=m.room_id and e.floor_no=m.floor)$b$);
select pg_temp.element_patch('public.online_place_panel(text)',
 $a$member.floor not between 1 and 6$a$,
 $b$member.floor not between 1 and 10$b$,
 $a$when 6 then online_sakura_state(room.id) end;$a$,
 $b$when 6 then online_sakura_state(room.id) else online_element_state(room.id,member.floor) end;$b$,
 $a$when 6 then perform online_sakura_save(room.id,s);$a$,
 $b$when 6 then perform online_sakura_save(room.id,s);
  when 7,8,9,10 then perform online_element_save(room.id,member.floor,s);$b$,
 $a$and not coalesce(cfg->'decor' @> cell.position,false)$a$,
 $b$and not coalesce(cfg->'decor' @> cell.position,false)
   and not coalesce(cfg->'eventPads' @> cell.position,false)
   and not coalesce(cfg->'shelters' @> cell.position,false)
   and (member.floor<7 or online_snow_tile(cfg,candidate.x,candidate.y) not in ('X','Y'))$b$);
select pg_temp.element_patch('public.online_group_boss_test_warp()',
 $a$actor.floor not between 1 and 6$a$,
 $b$actor.floor not between 1 and 10$b$,
 $a$when 6 then online_sakura_plan()$a$,
 $b$when 6 then online_sakura_plan()
  when 7 then online_element_plan(7) when 8 then online_element_plan(8)
  when 9 then online_element_plan(9) when 10 then online_element_plan(10)$b$,
 $a$when 6 then online_sakura_state(actor.room_id)$a$,
 $b$when 6 then online_sakura_state(actor.room_id)
   when 7 then online_element_state(actor.room_id,7) when 8 then online_element_state(actor.room_id,8)
   when 9 then online_element_state(actor.room_id,9) when 10 then online_element_state(actor.room_id,10)$b$);
select pg_temp.element_patch('public.online_world_pre_worn_gear(text,jsonb)',
 $a$end if;if m.floor<>1 then raise exception 'この階層にはまだボス部屋がありません。';end if;$a$,
 $b$end if;if m.floor between 7 and 10 then
     perform online_element_boss_test_warp(m);
     return online_world_pre_boss_test_warp('poll','{}');
    end if;if m.floor<>1 then raise exception 'この階層にはまだボス部屋がありません。';end if;$b$);
select pg_temp.element_patch('public.online_rearm_boss_for_test(uuid,int,jsonb)',
 $a$when 6 then perform online_sakura_save(rid,$a$,
 $b$when 7,8,9,10 then perform online_element_save(rid,floor_no,(s-'elementRageAt')||'{"elementRage":false}'::jsonb);
  when 6 then perform online_sakura_save(rid,$b$);

revoke all on function public.online_element_plan(int),public.online_element_state(uuid,int),public.online_element_save(uuid,int,jsonb),
 public.online_element_blocked(jsonb,jsonb,int,int,jsonb),public.online_element_occupied(uuid,uuid,int,int,int),
 public.online_element_landing(jsonb,jsonb,uuid,uuid,int,int),public.online_element_enter(uuid,int),
 public.online_element_advance(online_adventure_members),public.online_element_progress(jsonb,jsonb,bigint),
 public.online_element_after_kill(jsonb,jsonb,bigint),public.online_element_pattern(jsonb,int,int,int,int,int,text),
 public.online_element_interact(online_adventure_members,text),public.online_element_dynamite(online_adventure_members),
 public.online_element_tick(uuid,int),public.online_element_walk(online_adventure_members,online_presence,uuid,int,jsonb),
 public.online_element_boss_test_warp(online_adventure_members) from public,anon,authenticated;

drop function pg_temp.element_patch(regprocedure,text[]);
commit;
