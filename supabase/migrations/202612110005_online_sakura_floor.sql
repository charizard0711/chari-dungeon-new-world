begin;
set local lock_timeout='5s';

create table public.online_adventure_sakura (
 room_id uuid primary key references public.online_adventure_rooms(id) on delete cascade,
 snapshot jsonb not null
);
alter table public.online_adventure_sakura enable row level security;
revoke all on public.online_adventure_sakura from public, anon, authenticated;

create function public.online_sakura_plan() returns jsonb
language sql stable set search_path=public,pg_temp as $$
 select data from online_adventure_config where id='floor6'
$$;

create function public.online_sakura_state(rid uuid) returns jsonb
language sql stable set search_path=public,pg_temp as $$
 select coalesce((select snapshot from online_adventure_sakura where room_id=rid),
  jsonb_build_object('version',1,'enemies',coalesce(online_sakura_plan()->'enemies','[]'),
   'keys','[]'::jsonb,'opened','[]'::jsonb,'discovered','["depth6"]'::jsonb,'events','[]'::jsonb,
   'messages','[]'::jsonb,'telegraphs','[]'::jsonb,'bossEncounter','{"phase":"waiting","at":0}'::jsonb,
   'effectPanels',coalesce(online_sakura_plan()->'effectPanels','[]'),'sakuraCrests','[]'::jsonb,
   'sakuraGateOpen',false,'sakuraRage',false,'stairs',false,'seq',0,'tick',0,'trapDisabled',true))
$$;

create function public.online_sakura_save(rid uuid,s jsonb) returns void
language sql set search_path=public,pg_temp as $$
 insert into online_adventure_sakura(room_id,snapshot) values(rid,s)
 on conflict(room_id) do update set snapshot=excluded.snapshot
$$;

create function public.online_sakura_blocked(cfg jsonb,s jsonb,x int,y int,opened_chests jsonb default null)
returns boolean language sql stable set search_path=public,pg_temp as $$
 select online_snow_tile(cfg,x,y) in ('#','M','W') or
  ((online_snow_tile(cfg,x,y)='R' or online_magma_in_area(cfg->'gate',x,y))
   and (s->>'sakuraGateOpen' is distinct from 'true' or s#>>'{bossEncounter,phase}' in ('opening','battle'))) or
  exists(select 1 from jsonb_to_recordset(cfg->'props') as prop(id text,kind text,x int,y int)
    where (prop.x,prop.y)=($3,$4) and (prop.kind='portal' or prop.kind='chest' and prop.id<>'sakura_reward'
      and not coalesce(opened_chests?prop.id,false) or prop.kind='stairs' and s->>'stairs'='true'))
$$;

create function public.online_sakura_occupied(rid uuid,cid uuid,px int,py int) returns boolean
language sql stable set search_path=public,pg_temp as $$
 select exists(select 1 from online_adventure_members m join online_presence p on p.character_id=m.character_id
  where m.room_id=rid and m.floor=6 and m.character_id<>cid and m.finished_at is null and m.rail_trip is null
   and (m.x,m.y)=(px,py) and p.location='dungeon' and p.seen_at>statement_timestamp()-interval '5 seconds')
$$;

create function public.online_sakura_landing(cfg jsonb,s jsonb,rid uuid,cid uuid,px int,py int)
returns table(x integer,y integer) language sql stable set search_path=public,pg_temp as $$
 select candidate.x,candidate.y
 from generate_series(px-2,px+2) gx(x) cross join generate_series(py-2,py+2) gy(y)
 cross join lateral (select gx.x,gy.y,abs(gx.x-px)+abs(gy.y-py) distance) candidate
 where not online_sakura_blocked(cfg,s,candidate.x,candidate.y)
  and not online_snow_enemy_at(s,candidate.x,candidate.y)
  and not online_sakura_occupied(rid,cid,candidate.x,candidate.y)
 order by candidate.distance,candidate.y,candidate.x limit 1
$$;

create function public.online_sakura_enter(mid uuid) returns void
language plpgsql set search_path=public,pg_temp as $$
declare member online_adventure_members;cfg jsonb:=online_sakura_plan();landing record;
begin
 if cfg is null then raise exception '第6層の準備中です。';end if;
 select * into strict member from online_adventure_members where id=mid and finished_at is null;
 select * into landing from online_sakura_landing(cfg,online_sakura_state(member.room_id),member.room_id,member.character_id,
   (cfg#>>'{spawn,x}')::int,(cfg#>>'{spawn,y}')::int);
 if landing.x is null then raise exception '転送先が混み合っています。';end if;
 update online_adventure_members set floor=6,x=landing.x,y=landing.y,dir='down',rail_trip=null where id=mid;
 perform online_explore_step(member.room_id,6,landing.x,landing.y,cfg);
end$$;

create function public.online_sakura_at_entrance(px int,py int) returns boolean
language sql stable set search_path=public,pg_temp as $$
 select exists(select 1 from jsonb_to_recordset(online_sakura_plan()->'props') as prop(id text,x int,y int)
  where prop.id='entry_crystal' and abs(px-prop.x)+abs(py-prop.y)<=2)
$$;

create function public.online_sakura_advance_from_dark(m online_adventure_members) returns void
language plpgsql set search_path=public,pg_temp as $$
begin
 if m.floor is distinct from 5 then raise exception '第5層の階段の近くで操作してください。';end if;
 perform online_dark_interact(m,'dark_exit');
 update online_adventure_rooms r set snapshot=jsonb_set(r.snapshot,'{discovered}',
  coalesce(r.snapshot->'discovered','[]')||'["depth6"]'::jsonb)
 where r.id=m.room_id and not coalesce(r.snapshot->'discovered'?'depth6',false);
 perform online_sakura_enter(m.id);
 update online_presence set location='dungeon',seen_at=clock_timestamp() where character_id=m.character_id;
end$$;

create function public.online_sakura_progress(s jsonb,enemy jsonb,stamp bigint) returns jsonb
language sql immutable as $$
 select case when enemy->>'id'='sakura_oboro' and (enemy->>'hp')::int between 1 and (enemy->>'max')::int/2
  and not coalesce((s->>'sakuraRage')::boolean,false)
  then s||jsonb_build_object('sakuraRage',true,'sakuraRageAt',stamp) else s end
$$;

create function public.online_sakura_after_kill(s jsonb,enemy jsonb,stamp bigint) returns jsonb
language sql immutable as $$
 select case when enemy->>'id'='sakura_oboro' then (s-'panelBuffs')||
  jsonb_build_object('stairs',true,'telegraphs',coalesce((select jsonb_agg(warning) from jsonb_array_elements(s->'telegraphs') warning
    where warning->>'source'<>'sakura_oboro'),'[]'),
   'bossEncounter',coalesce(s->'bossEncounter','{}')||jsonb_build_object('phase','cleared','at',stamp)) else s end
$$;

create function public.online_sakura_pattern(cfg jsonb,pattern int,ex int,ey int,tx int,ty int,heading text)
returns jsonb language sql immutable set search_path=public,pg_temp as $$
 with direction as (select case heading when 'right' then 1 when 'left' then -1 else 0 end dx,
   case heading when 'down' then 1 when 'up' then -1 else 0 end dy),
 tiles as (
  select ex+dx*f+dy*side x,ey+dy*f-dx*side y,f rank
  from direction cross join generate_series(1,case when pattern=0 then 3 else 8 end) f
  cross join lateral generate_series(case when pattern=0 then 1-f else 0 end,case when pattern=0 then f-1 else 0 end) side
  where pattern=0 or pattern=1 and not exists(select 1 from generate_series(1,f) n
   where online_snow_tile(cfg,ex+dx*n,ey+dy*n) not in ('.','A','B'))
  union all
  select tx+ox,ty+oy,abs(ox)+abs(oy) from generate_series(-2,2) ox,generate_series(-2,2) oy
  where pattern=2 and abs(ox)+abs(oy)<=2
 )
 select coalesce(jsonb_agg(jsonb_build_object('x',x,'y',y) order by rank,y,x),'[]') from tiles
 where online_snow_tile(cfg,x,y) in ('.','A','B') and online_magma_in_area(cfg->'arena',x,y)
$$;

create function public.online_sakura_interact(m online_adventure_members,keytext text) returns void
language plpgsql set search_path=public,pg_temp as $$
declare
 cfg jsonb:=online_sakura_plan();s jsonb:=online_sakura_state(m.room_id);
 prop jsonb;used jsonb;gold_chest boolean;roll numeric;gear online_catalog;
begin
 if not exists(select 1 from online_characters where id=m.character_id and hp>0) then raise exception '今は操作できません。';end if;
 select item into prop from jsonb_array_elements(cfg->'props') item where item->>'id'=keytext;
 if prop is null or abs(m.x-(prop->>'x')::int)+abs(m.y-(prop->>'y')::int)>2 then
  raise exception '対象の近くで操作してください。';end if;
 if keytext='sakura_exit' then
  if s->>'stairs' is distinct from 'true' then raise exception '先に桜守の大鹿 オボロを倒してください。';end if;
  update online_presence set location='town',seen_at=clock_timestamp() where character_id=m.character_id;
 elsif keytext='sakura_start' then
  if s->>'sakuraGateOpen' is distinct from 'true' then raise exception '岸辺から順番に、三つの花紋を踏んでください。';end if;
  raise exception 'ボス開始パネルを踏むと、桜守の大鹿が現れます。';
 elsif keytext='sakura_gate' then
  if s->>'sakuraGateOpen' is distinct from 'true' then raise exception '岸辺から順番に、三つの花紋を踏んでください。';end if;
 elsif prop->>'kind'='chest' and keytext<>'sakura_reward' then
  used:=coalesce(s#>array['personalChests',m.character_id::text],'[]');
  if used?keytext then raise exception 'この宝箱は開封済みです。';end if;
  gold_chest:=prop->>'chestType' in ('rare','gold');
  roll:=random();
  if roll<(case when gold_chest then .30 else .08 end) then
   gear:=online_boss_chest_gear(6,true);
   perform online_give_equipment(m.character_id,gear.key,random()<.01);
  elsif roll<(case when gold_chest then .40 else .12 end) then
   perform online_give_equipment(m.character_id,online_floor_rare_item(),false);
  else
   perform online_give_equipment(m.character_id,online_floor_consumable(),false);
  end if;
  perform online_sakura_save(m.room_id,s||jsonb_build_object('personalChests',
    coalesce(s->'personalChests','{}')||jsonb_build_object(m.character_id::text,used||jsonb_build_array(keytext))));
 end if;
end$$;

create function public.online_sakura_dynamite(m online_adventure_members) returns void
language plpgsql set search_path=public,pg_temp as $$
declare s jsonb:=online_sakura_state(m.room_id);cfg jsonb:=online_sakura_plan();
 e jsonb;es jsonb:=s->'enemies';i int;hp int;amount int;stamp bigint:=online_adventure_now_ms();
begin
 update online_characters set inventory=jsonb_set(inventory,'{dynamite}',to_jsonb((inventory->>'dynamite')::int-1))
 where id=m.character_id and hp>0 and coalesce((inventory->>'dynamite')::int,0)>0;
 if not found then raise exception 'ダイナマイトを持っていません。';end if;
 for i in 0..jsonb_array_length(es)-1 loop
  e:=es->i;hp:=(e->>'hp')::int;
  if hp<=0 or online_magma_in_area(cfg->'arena',m.x,m.y)<>online_magma_in_area(cfg->'arena',(e->>'x')::int,(e->>'y')::int)
     or greatest(abs(m.x-(e->>'x')::int),abs(m.y-(e->>'y')::int))>2 then continue;end if;
  amount:=case when e->>'boss'='true' then ceil((e->>'max')::int*.10)::int else hp end;
  e:=e||jsonb_build_object('hp',greatest(0,hp-amount),'contributors',
   coalesce(e->'contributors','{}')||jsonb_build_object(m.character_id::text,true));
  es:=jsonb_set(es,array[i::text],e);s:=online_sakura_progress(s,e,stamp);
  if (e->>'hp')::int=0 then
   perform online_floor_kill(m.room_id,6,m.character_id,e);
   s:=online_sakura_after_kill(s,e,stamp);
  end if;
 end loop;
 perform online_sakura_save(m.room_id,s||jsonb_build_object('enemies',es,'blasts',
  jsonb_build_array(jsonb_build_object('at',stamp,'x',m.x,'y',m.y,'floor',6,'actor',m.character_id))));
end$$;

create function public.online_sakura_tick(rid uuid) returns void
language plpgsql security definer set search_path=public,pg_temp as $$
declare
 cfg jsonb;s jsonb;previous jsonb;stamp bigint:=online_adventure_now_ms();
 phase text;arena jsonb;people jsonb;enemies jsonb;participants jsonb;
 warnings jsonb:='[]';warning jsonb;enemy jsonb;target record;step record;landing record;
 idx int;src text;px int;py int;distance int;heading text;
 pattern int;tiles jsonb;delay_ms int;cooldown int;rage boolean;is_boss boolean;
begin
 if not pg_try_advisory_xact_lock(hashtextextended('online-room:'||rid::text,0)) then return;end if;
 s:=online_sakura_state(rid);
 if stamp-coalesce((s->>'realtimeAt')::bigint,0)<105 and not exists(
  select 1 from jsonb_array_elements(s->'telegraphs') due where (due->>'resolvesAt')::bigint<=stamp) then return;end if;
 cfg:=online_sakura_plan();
 if cfg is null then return;end if;
 previous:=s;
 s:=online_weapon_echo_tick(s,rid,6,stamp);
 phase:=s#>>'{bossEncounter,phase}';arena:=cfg->'arena';enemies:=s->'enemies';
 select coalesce(jsonb_agg(jsonb_build_object('id',m.character_id,'x',m.x,'y',m.y,
  'hidden',coalesce(c.invisible_until>clock_timestamp(),false))),'[]') into people
 from online_adventure_members m join online_presence p on p.character_id=m.character_id
 join online_characters c on c.id=m.character_id
 where m.room_id=rid and m.floor=6 and m.finished_at is null and m.rail_trip is null and p.location='dungeon'
   and p.seen_at>clock_timestamp()-interval '8 seconds' and c.hp>0;

 for warning in select value from jsonb_array_elements(s->'telegraphs') loop
  select ordinality::int-1,value into idx,enemy from jsonb_array_elements(enemies) with ordinality
   where value->>'id'=warning->>'source' and (value->>'hp')::int>0;
  if not found then continue;end if;
  if (warning->>'resolvesAt')::bigint>stamp then warnings:=warnings||jsonb_build_array(warning);continue;end if;
  if stamp-(warning->>'resolvesAt')::bigint>2500 then continue;end if;
  for target in select p.id from jsonb_to_recordset(people) p(id uuid,x int,y int)
   where warning->'tiles' @> jsonb_build_array(jsonb_build_object('x',p.x,'y',p.y)) order by p.id
  loop
   update online_characters set hp=greatest(0,hp-online_weapon_guard_damage(online_wind_warning_damage(
    greatest(1,(warning->>'damage')::int-online_adventure_defence(id)),spirit_element,warning,enemies,gear),
    warning->>'source',weapon_passive,weapon_passive_state))
   where id=target.id and hp>0 and coalesce(invulnerable_until,'epoch')<=clock_timestamp();
  end loop;
  if warning->>'kind'='sakura_charge' then
   -- Find the last open tile before the first occupied cell. Never charge through allies or props.
   select tile.x,tile.y into landing
   from jsonb_array_elements(warning->'tiles') with ordinality as route(cell,position)
   cross join lateral (select (cell->>'x')::int x,(cell->>'y')::int y) tile
   where not exists(
    select 1 from jsonb_array_elements(warning->'tiles') with ordinality as before_route(before_cell,before_position)
    cross join lateral (select (before_cell->>'x')::int x,(before_cell->>'y')::int y) before_tile
    where before_position<=position and (online_sakura_blocked(cfg,s,before_tile.x,before_tile.y)
      or exists(select 1 from jsonb_to_recordset(people) p(x int,y int) where (p.x,p.y)=(before_tile.x,before_tile.y))
      or exists(select 1 from jsonb_to_recordset(enemies) e(id text,x int,y int,hp int)
       where e.hp>0 and e.id<>'sakura_oboro' and (e.x,e.y)=(before_tile.x,before_tile.y))))
   order by position desc limit 1;
   if found then enemies:=jsonb_set(enemies,array[idx::text],enemy||jsonb_build_object(
     'x',landing.x,'y',landing.y,'previousX',enemy->'x','previousY',enemy->'y','movedAt',stamp));end if;
  end if;
 end loop;

 for target in select m.id,m.character_id from online_adventure_members m
  join online_characters c on c.id=m.character_id
  where m.room_id=rid and m.floor=6 and m.finished_at is null and c.hp<=0 order by m.character_id
 loop
  select * into landing from online_sakura_landing(cfg,s,rid,target.character_id,(cfg#>>'{spawn,x}')::int,(cfg#>>'{spawn,y}')::int);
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
  select coalesce(jsonb_agg(value),'[]') into enemies from jsonb_array_elements(enemies) where value->>'id'<>'sakura_oboro';
  select coalesce(jsonb_agg(value),'[]') into warnings from jsonb_array_elements(warnings) where value->>'source'<>'sakura_oboro';
  s:=(s-'sakuraRageAt')||jsonb_build_object('bossEncounter',jsonb_build_object('phase',phase,'at',stamp),'sakuraRage',false);
 elsif phase='opening' and stamp>=coalesce((s#>>'{bossEncounter,at}')::bigint,0)+2800 then
  phase:='battle';
  px:=(cfg#>>'{boss,x}')::int;py:=(cfg#>>'{boss,y}')::int;
  select * into landing from online_sakura_landing(cfg,s,rid,gen_random_uuid(),px,py);
  enemies:=enemies||jsonb_build_array(cfg->'boss'||jsonb_build_object('x',coalesce(landing.x,px),'y',coalesce(landing.y,py),
   'nextAttackAt',stamp+1700,'nextMoveAt',stamp+650));
  s:=s||jsonb_build_object('bossEncounter',jsonb_build_object('phase',phase,'at',stamp,'participants',participants));
 end if;

 for idx in 0..jsonb_array_length(enemies)-1 loop
  enemy:=enemies->idx;
  if (enemy->>'hp')::int<=0 or stamp<coalesce((enemy->>'nextMoveAt')::bigint,0)
    and stamp<coalesce((enemy->>'nextAttackAt')::bigint,0) then continue;end if;
  src:=enemy->>'id';px:=(enemy->>'x')::int;py:=(enemy->>'y')::int;
  is_boss:=src='sakura_oboro';rage:=is_boss and s->>'sakuraRage'='true';
  if exists(select 1 from jsonb_array_elements(warnings) w where w->>'source'=src) then continue;end if;
  select p.* into target from jsonb_to_recordset(people) p(id uuid,x int,y int,hidden boolean)
  where not p.hidden and online_magma_in_area(arena,p.x,p.y)=online_magma_in_area(arena,px,py)
   and (is_boss or abs(p.x-px)+abs(p.y-py)<=8 and p.y<(cfg#>>'{spawn,y}')::int-1)
   and (is_boss or abs(p.x-px)+abs(p.y-py)<=2 or not exists(
    select 1 from generate_series(1,greatest(abs(p.x-px),abs(p.y-py))-1) sight(n)
    where online_sakura_blocked(cfg,s,px+round((p.x-px)*n::numeric/greatest(abs(p.x-px),abs(p.y-py)))::int,
     py+round((p.y-py)*n::numeric/greatest(abs(p.x-px),abs(p.y-py)))::int)))
  order by abs(p.x-px)+abs(p.y-py),p.id limit 1;
  if not found then continue;end if;
  distance:=abs(target.x-px)+abs(target.y-py);
  heading:=case when abs(target.x-px)>abs(target.y-py) then case when target.x>px then 'right' else 'left' end
   when target.y>=py then 'down' else 'up' end;
  pattern:=coalesce((enemy->>'pattern')::int,0)%3;
  if stamp>=coalesce((enemy->>'nextAttackAt')::bigint,0) and
    (not is_boss and distance<=1 or is_boss and distance<=(array[4,8,10])[pattern+1]) then
   if is_boss then
    tiles:=online_sakura_pattern(cfg,pattern,px,py,target.x,target.y,heading);
    delay_ms:=(array[1210,1370,1720])[pattern+1]-case when rage then 240 else 0 end;
    cooldown:=delay_ms+case when rage then 750 else 1100 end;
    warning:=online_snow_cast(src,(array['枝角のなぎ払い','花霞の突進','花紋踏み'])[pattern+1],stamp,delay_ms,
      (enemy->>'atk')::int+(array[0,8,13])[pattern+1]+case when rage then 7 else 0 end,
      tiles,pattern,(array['sakura_sweep','sakura_charge','sakura_stomp'])[pattern+1]);
    enemy:=enemy||jsonb_build_object('pattern',pattern+1);
   else
    cooldown:=coalesce((enemy->>'attackIntervalMs')::int,900);
    warning:=online_snow_cast(src,case enemy->>'key' when 'sakura_fox' then '飛びかかり'
      when 'sakura_lantern' then '吊り灯の一撃' else '花守の斬撃' end,stamp,460,(enemy->>'atk')::int,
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
    and (is_boss or tile.y<(cfg#>>'{spawn,y}')::int-1) and not online_sakura_blocked(cfg,s,tile.x,tile.y)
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
 if s is distinct from previous then perform online_sakura_save(rid,s||jsonb_build_object('realtimeAt',stamp));end if;
end$$;

create function public.online_sakura_walk(m online_adventure_members,p online_presence,session uuid,seq int,payload jsonb)
returns jsonb language plpgsql set search_path=public,pg_temp as $$
declare
 cfg jsonb:=online_sakura_plan();s jsonb;previous jsonb;stamp timestamptz:=clock_timestamp();nowms bigint:=online_adventure_now_ms();
 credit_at timestamptz;ms int;available int;step jsonb;panel jsonb;used jsonb;path jsonb:='[]';ack jsonb;
 opened_chests jsonb;pending_chest jsonb;crest jsonb;crests jsonb;progress int;
 accepted int:=0;stopped boolean:=false;nx int;ny int;dx int;dy int;
begin
 perform online_sakura_tick(m.room_id);
 select * into m from online_adventure_members where id=m.id;
 s:=online_sakura_state(m.room_id);previous:=s;
 ms:=online_speed_panel_step(online_move_step_ms(m.character_id),s,m.character_id,nowms);
 credit_at:=greatest(p.moved_at,stamp-make_interval(secs=>3*ms/1000.0));
 available:=greatest(0,least(3,floor(extract(epoch from(stamp-credit_at))*1000/ms)::int));
 opened_chests:=s#>array['personalChests',m.character_id::text];
 pending_chest:=online_pending_boss_chest_position(m.room_id,6,m.character_id,s);
 crests:=coalesce(s->'sakuraCrests','[]');
 progress:=jsonb_array_length(crests);
 for step in select value from jsonb_array_elements(payload->'steps') limit available loop
  if m.rail_trip is not null or s#>>'{bossEncounter,phase}'='opening' and online_magma_in_area(cfg->'arena',m.x,m.y) then
   stopped:=true;exit;end if;
  nx:=(step->>'x')::int;ny:=(step->>'y')::int;dx:=nx-m.x;dy:=ny-m.y;
  if nx is null or ny is null or abs(dx)+abs(dy)<>1 or online_sakura_blocked(cfg,s,nx,ny,opened_chests)
   or online_chest_blocks_at(pending_chest,nx,ny) or online_boss_entry_blocked(6,cfg,s,m.x,m.y,nx,ny)
   or s#>>'{bossEncounter,phase}'='battle' and online_magma_in_area(cfg->'arena',m.x,m.y) and not online_magma_in_area(cfg->'arena',nx,ny)
   or online_snow_enemy_at(s,nx,ny) or online_sakura_occupied(m.room_id,m.character_id,nx,ny) then stopped:=true;exit;end if;
  update online_adventure_members set x=nx,y=ny,
   dir=case when dx<0 then 'left' when dx>0 then 'right' when dy<0 then 'up' else 'down' end
  where id=m.id returning * into m;
  accepted:=accepted+1;
  path:=path||jsonb_build_array(jsonb_build_object('x',nx,'y',ny));
  perform online_explore_step(m.room_id,6,nx,ny,cfg);
  if s->>'sakuraGateOpen' is distinct from 'true' then
   select item into crest from jsonb_array_elements(cfg->'crests') item
    where (item->>'order')::int=progress+1 and (nx,ny)=((item->>'x')::int,(item->>'y')::int);
   if found then
    progress:=progress+1;
    crests:=crests||jsonb_build_array(crest->>'id');
    s:=s||jsonb_build_object('sakuraCrests',crests,'sakuraCrestAt',nowms,'sakuraGateOpen',progress=jsonb_array_length(cfg->'crests'));
   end if;
  end if;
  select item into panel from jsonb_array_elements(s->'effectPanels') item where (item->>'x',item->>'y')=(nx::text,ny::text);
  if panel->>'placed'='true' then s:=online_placed_panel_land(s,m.character_id,panel,6);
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
    and s->>'sakuraGateOpen'='true' and s#>>'{bossEncounter,phase}'='waiting' then
   s:=s||jsonb_build_object('bossEncounter',jsonb_build_object('phase','opening','at',nowms), 'sakuraRage',false);
   stopped:=true;exit;
  end if;
 end loop;
 if accepted>0 then
  update online_characters set skill_steps_remaining=greatest(0,skill_steps_remaining-accepted),
   spirit_skill_steps_remaining=greatest(0,spirit_skill_steps_remaining-accepted)
  where id=m.character_id and (skill_steps_remaining>0 or spirit_skill_steps_remaining>0);
  if s is distinct from previous then perform online_sakura_save(m.room_id,s);end if;
 end if;
 update online_presence set seen_at=stamp,moved_at=case when accepted=0 then moved_at
  else credit_at+make_interval(secs=>accepted*ms/1000.0) end where user_id=p.user_id;
 ack:=jsonb_build_object('ack',jsonb_build_object('sequence',seq,'accepted',accepted,'route',path,'stopped',stopped,
  'retryAfterMs',case when available=0 then greatest(1,ms-floor(extract(epoch from(stamp-credit_at))*1000)::int) else 0 end));
 insert into online_motion_channels values(m.character_id,session,seq,ack)
 on conflict(character_id) do update set session_id=excluded.session_id,sequence=excluded.sequence,reply=excluded.reply;
 return online_motion_state(m.character_id)||ack;
end$$;

create function public.online_sakura_boss_test_warp(m online_adventure_members) returns void
language plpgsql set search_path=public,pg_temp as $$
declare cfg jsonb:=online_sakura_plan();s jsonb:=online_sakura_state(m.room_id);landing record;crests jsonb;
begin
 if s#>>'{bossEncounter,phase}' in ('opening','battle') then raise exception '戦闘・演出中は使用できません。';end if;
 select * into landing from online_sakura_landing(cfg,s,m.room_id,m.character_id,
  (cfg#>>'{bossPad,x}')::int,(cfg#>>'{bossPad,y}')::int+1);
 if landing.x is null then raise exception 'ボス部屋の転送先が埋まっています。';end if;
 select coalesce(jsonb_agg(item->>'id' order by (item->>'order')::int),'[]') into crests
 from jsonb_array_elements(cfg->'crests') item;
 perform online_sakura_save(m.room_id,s||jsonb_build_object('sakuraGateOpen',true,'sakuraCrests',crests));
 update online_adventure_members set x=landing.x,y=landing.y,dir='up',rail_trip=null where id=m.id;
end$$;

-- Extend the established ordinary and compact RPC paths. Each hook fails
-- transactionally if a different server definition no longer has its anchor.
create function pg_temp.sakura_patch(fn regprocedure, variadic pieces text[]) returns void
language plpgsql as $$
declare source text:=replace(pg_get_functiondef(fn),chr(13),'');i int;
begin
 for i in 1..cardinality(pieces) by 2 loop
  if strpos(source,pieces[i])=0 then raise exception 'Missing Sakura hook in %: %',fn,pieces[i];end if;
  source:=replace(source,pieces[i],pieces[i+1]);
 end loop;
 execute source;
end$$;

select pg_temp.sakura_patch('public.online_dungeon_walk(jsonb)',
 $a$if m.floor=5 then return online_dark_walk(m,p,session,seq,payload);end if;$a$,
 $b$if m.floor=6 then return online_sakura_walk(m,p,session,seq,payload);end if;if m.floor=5 then return online_dark_walk(m,p,session,seq,payload);end if;$b$);
select pg_temp.sakura_patch('public.online_combat_pulse()',
 $a$if m.floor=5 then perform online_dark_tick(m.room_id);$a$,
 $b$if m.floor=6 then perform online_sakura_tick(m.room_id);elsif m.floor=5 then perform online_dark_tick(m.room_id);$b$);
select pg_temp.sakura_patch('public.online_motion_state(uuid)',
 $a$elsif m.floor=5 then$a$,
 $b$elsif m.floor=6 then s:=online_sakura_state(m.room_id)||jsonb_build_object('messages',coalesce(s->'messages','[]'));m.rail_gates:='{}';
  elsif m.floor=5 then$b$);
select pg_temp.sakura_patch('public.online_adventure_blocked(int,int,int,jsonb)',
 $a$when f=5 then online_dark_blocked_at(px,py,s)$a$,
 $b$when f=6 then online_sakura_blocked(online_sakura_plan(),s,px,py) when f=5 then online_dark_blocked_at(px,py,s)$b$);
select pg_temp.sakura_patch('public.online_frame_blocked(int,int,int,jsonb,jsonb,jsonb)',
 $a$elsif f=5 then return online_dark_blocked_at(px,py,s);$a$,
 $b$elsif f=6 then return online_sakura_blocked(online_sakura_plan(),s,px,py,opened_chests);elsif f=5 then return online_dark_blocked_at(px,py,s);$b$);
select pg_temp.sakura_patch('public.online_spirit_skill_blocked(int,jsonb,jsonb,jsonb,boolean,int,int)',
 $a$when 5 then online_dark_blocked(cfg,s,x,y)$a$,
 $b$when 5 then online_dark_blocked(cfg,s,x,y) when 6 then online_sakura_blocked(cfg,s,x,y)$b$);
select pg_temp.sakura_patch('public.online_spirit_imprint(text,text,jsonb)',
 $a$when 5 then online_dark_state(m.room_id)$a$,
 $b$when 5 then online_dark_state(m.room_id) when 6 then online_sakura_state(m.room_id)$b$);
select pg_temp.sakura_patch('public.online_weapon_echo_tick(jsonb,uuid,int,bigint)',
 $a$when 4 then online_storm_plan() when 5 then online_dark_plan() else$a$,
 $b$when 4 then online_storm_plan() when 5 then online_dark_plan() when 6 then online_sakura_plan() else$b$,
 $a$if floor_no=5 then s:=online_dark_progress(s,enemy);end if;$a$,
 $b$if floor_no=5 then s:=online_dark_progress(s,enemy);elsif floor_no=6 then s:=online_sakura_progress(s,enemy,stamp);end if;$b$,
 $a$when 5 then s:=online_dark_after_kill(s,enemy,stamp);$a$,
 $b$when 6 then s:=online_sakura_after_kill(s,enemy,stamp);when 5 then s:=online_dark_after_kill(s,enemy,stamp);$b$);

select pg_temp.sakura_patch('public.online_world_adventures(text,jsonb)',
 $a$when 5 then entry_cfg:=online_dark_plan();entry_state:=online_dark_state(room.id);$a$,
 $b$when 5 then entry_cfg:=online_dark_plan();entry_state:=online_dark_state(room.id);
    when 6 then entry_cfg:=online_sakura_plan();entry_state:=online_sakura_state(room.id);$b$,
 $a$if member.floor=5 then s:=online_dark_state(member.room_id);elsif$a$,
 $b$if member.floor=6 then s:=online_sakura_state(member.room_id);elsif member.floor=5 then s:=online_dark_state(member.room_id);elsif$b$,
 $a$if member.floor=5 then
      s:=online_dark_state(member.room_id);$a$,
 $b$if member.floor=6 then
      s:=online_sakura_state(member.room_id);
      if s#>>'{bossEncounter,phase}'='opening' and online_magma_in_area(online_sakura_plan()->'arena',member.x,member.y)
      then raise exception '登場演出中は行動できません。';end if;
     elsif member.floor=5 then
      s:=online_dark_state(member.room_id);$b$,
 $a$when 4 then online_storm_plan() when 5 then online_dark_plan() else cfg end;$a$,
 $b$when 4 then online_storm_plan() when 5 then online_dark_plan() when 6 then online_sakura_plan() else cfg end;$b$,
 $a$if member.floor=5 then s:=online_dark_progress(s,enemy);end if;$a$,
 $b$if member.floor=5 then s:=online_dark_progress(s,enemy);elsif member.floor=6 then s:=online_sakura_progress(s,enemy,online_adventure_now_ms());end if;$b$,
 $a$if member.floor=5 then s:=online_dark_after_kill(s,enemy,online_adventure_now_ms());$a$,
 $b$if member.floor=6 then s:=online_sakura_after_kill(s,enemy,online_adventure_now_ms());elsif member.floor=5 then s:=online_dark_after_kill(s,enemy,online_adventure_now_ms());$b$,
 $a$if member.floor=5 and action in('attack','skill','spirit_skill','wait') then perform online_dark_save(room.id,s);$a$,
 $b$if member.floor=6 and action in('attack','skill','spirit_skill','wait') then perform online_sakura_save(room.id,s);
     elsif member.floor=5 and action in('attack','skill','spirit_skill','wait') then perform online_dark_save(room.id,s);$b$,
 $a$member.floor between 2 and 5 and payload->'compactAttack'$a$,
 $b$member.floor between 2 and 6 and payload->'compactAttack'$b$,
 $a$when 5 then perform online_dark_tick(room.id);$a$,
 $b$when 5 then perform online_dark_tick(room.id);when 6 then perform online_sakura_tick(room.id);$b$,
 $a$if member.floor=5 then perform online_dark_tick(member.room_id);$a$,
 $b$if member.floor=6 then perform online_sakura_tick(member.room_id);elsif member.floor=5 then perform online_dark_tick(member.room_id);$b$);

select pg_temp.sakura_patch('public.online_world_pre_board(text,jsonb)',
 $a$payload->>'id' in('vesper_reward','snow_reward','magma_reward','storm_reward','dark_reward')$a$,
 $b$payload->>'id' in('vesper_reward','snow_reward','magma_reward','storm_reward','dark_reward','sakura_reward')$b$,
 $a$when 5 then reconnect_cfg:=online_dark_plan();s:=online_dark_state(m.room_id);$a$,
 $b$when 5 then reconnect_cfg:=online_dark_plan();s:=online_dark_state(m.room_id);
    when 6 then reconnect_cfg:=online_sakura_plan();s:=online_sakura_state(m.room_id);$b$,
 $a$target_floor in (3,4,5) or p.location='dungeon' and m.floor in (2,3,4,5)$a$,
 $b$target_floor in (3,4,5,6) or p.location='dungeon' and m.floor in (2,3,4,5,6)$b$,
 $a$when 5 then walked:=online_dark_walk(m,p,gen_random_uuid(),1,payload);$a$,
 $b$when 5 then walked:=online_dark_walk(m,p,gen_random_uuid(),1,payload);
     when 6 then walked:=online_sakura_walk(m,p,gen_random_uuid(),1,payload);$b$,
 $a$perform online_dark_interact(m,case when action='room_stairs' then 'dark_exit' else payload->>'id' end);$a$,
 $b$if payload->'nextFloor'='6'::jsonb and (action='room_stairs' or payload->>'id'='dark_exit') then
      perform online_sakura_advance_from_dark(m);
     else
      perform online_dark_interact(m,case when action='room_stairs' then 'dark_exit' else payload->>'id' end);
     end if;$b$,
 $a$or m.floor=5 and not online_dark_at_entrance(m.x,m.y))$a$,
 $b$or m.floor=5 and not online_dark_at_entrance(m.x,m.y) or m.floor=6 and not online_sakura_at_entrance(m.x,m.y))$b$,
 $a$if target_floor=5 then$a$,
 $b$if p.location='dungeon' and m.floor=6 then
    s:=online_sakura_state(rid);
    if online_magma_in_area(online_sakura_plan()->'arena',m.x,m.y) and
     (s#>>'{bossEncounter,phase}'='opening' or s#>>'{bossEncounter,phase}'='battle' and
      (action in ('room_return','room_finish','room_teleport','room_enter') or action='use_item' and payload->>'kind'='warp'))
    then raise exception 'ボス戦中はここから移動できません。';end if;
    if action='interact' or action='room_stairs' then
     perform online_sakura_interact(m,case when action='room_stairs' then 'sakura_exit' else payload->>'id' end);
     action:='poll';payload:='{}';
    elsif action='use_item' and payload->>'kind'='dynamite' then
     perform online_sakura_dynamite(m);action:='poll';payload:='{}';
    elsif action='move' then
     perform online_sakura_walk(m,p,gen_random_uuid(),1,jsonb_build_object('steps',jsonb_build_array(payload)));
     action:='poll';payload:='{}';
    end if;
   end if;
   if target_floor=6 then
    if p.location not in ('town','dungeon') then raise exception '町かダンジョンから開始してください。';end if;
    if p.location='dungeon' and (m.floor=1 and abs(m.x-49)+abs(m.y-74)>2
     or m.floor=2 and abs(m.x-35)+abs(m.y-68)>2 or m.floor=3 and not online_deep_at_entrance(3,m.x,m.y)
     or m.floor=4 and not online_storm_at_entrance(m.x,m.y) or m.floor=5 and not online_dark_at_entrance(m.x,m.y)
     or m.floor=6 and not online_sakura_at_entrance(m.x,m.y))
    then raise exception '入口クリスタルの近くで操作してください。';end if;
    if not exists(select 1 from online_adventure_rooms where id=rid and snapshot->'discovered'?'depth6')
    then raise exception 'その層にはまだ到達していません。';end if;
    if p.location='town' and abs(p.x-3)+abs(p.y-9)>3 then raise exception '町の冒険掲示板に近づいてください。';end if;
    perform online_sakura_enter(m.id);
    update online_presence set location='dungeon',seen_at=clock_timestamp() where user_id=auth.uid();
    action:='poll';payload:='{}';
   elsif target_floor=5 then$b$,
 $a$result#>>'{adventure,floor}' in ('3','4','5')$a$,
 $b$result#>>'{adventure,floor}' in ('3','4','5','6')$b$);

select pg_temp.sakura_patch('public.online_world_v7(text,jsonb)',
 $a$from jsonb_array_elements(online_dark_plan()->'props') where value->>'id'='entry_crystal';$a$,
 $b$from jsonb_array_elements(online_dark_plan()->'props') where value->>'id'='entry_crystal';
   elsif m.floor=6 then
    select (value->>'x')::int,(value->>'y')::int into cx,cy
    from jsonb_array_elements(online_sakura_plan()->'props') where value->>'id'='entry_crystal';$b$);

select pg_temp.sakura_patch('public.online_world_pre_exploration(text,jsonb)',
 $a$end if;quantity:=coalesce$a$,
 $b$end if;if m.floor=6 then
   s:=online_sakura_state(m.room_id);
   if online_magma_in_area(online_sakura_plan()->'arena',m.x,m.y) and s#>>'{bossEncounter,phase}' in ('opening','battle')
   then raise exception 'ボス戦中はここから移動できません。';end if;
  end if;quantity:=coalesce$b$,
 $a$(online_dark_plan()#>>'{spawn,x}')::int else 5 end$a$,
 $b$(online_dark_plan()#>>'{spawn,x}')::int when m.floor=6 then (online_sakura_plan()#>>'{spawn,x}')::int else 5 end$b$,
 $a$(online_dark_plan()#>>'{spawn,y}')::int else 8 end$a$,
 $b$(online_dark_plan()#>>'{spawn,y}')::int when m.floor=6 then (online_sakura_plan()#>>'{spawn,y}')::int else 8 end$b$,
 $a$m.floor in(1,3,4,5) and exists$a$,$b$m.floor in(1,3,4,5,6) and exists$b$,
 $a$elsif m.floor=5 then perform online_explore_step(m.room_id,5,spot.x,spot.y,online_dark_plan());end if;$a$,
 $b$elsif m.floor=5 then perform online_explore_step(m.room_id,5,spot.x,spot.y,online_dark_plan());
   elsif m.floor=6 then perform online_explore_step(m.room_id,6,spot.x,spot.y,online_sakura_plan());end if;$b$);

alter table public.online_adventure_rooms drop constraint online_adventure_rooms_recruit_floor_check,
 add constraint online_adventure_rooms_recruit_floor_check check(recruit_floor between 1 and 6);
alter table public.online_room_boss_clears drop constraint online_room_boss_clears_floor_check,
 add constraint online_room_boss_clears_floor_check check(floor between 1 and 6);

select pg_temp.sakura_patch('public.online_board_room_floor(jsonb)',
 $a$case when s->'discovered' ? 'depth5' then 5$a$,
 $b$case when s->'discovered' ? 'depth6' then 6 when s->'discovered' ? 'depth5' then 5$b$);
select pg_temp.sakura_patch('public.online_board_listing(online_adventure_rooms)',
 $a$if r.recruit_floor=5 then$a$,
 $b$if r.recruit_floor=6 then
     select snapshot#>>'{bossEncounter,phase}' into phase from online_adventure_sakura where room_id=r.id;
    elsif r.recruit_floor=5 then$b$,
 $a$r.recruit_floor in (3,4,5)$a$,$b$r.recruit_floor in (3,4,5,6)$b$);
select pg_temp.sakura_patch('public.online_adventure_board()',
 $a$'completed',online_room_boss_cleared(r.id,5) or exists(select 1 from online_adventure_dark f where f.room_id=r.id and f.snapshot->>'stairs'='true')$a$,
 $b$'completed',case when online_board_room_floor(r.snapshot)>=5 and online_sakura_plan() is not null then online_room_boss_cleared(r.id,6)
       else online_room_boss_cleared(r.id,5) or exists(select 1 from online_adventure_dark f where f.room_id=r.id and f.snapshot->>'stairs'='true') end$b$);
select pg_temp.sakura_patch('public.online_world_adventures(text,jsonb)',
 $a$if action='room_finish' and room.status<>'cleared' and$a$,
 $b$if action='room_finish' and online_board_room_floor(s)>=5 and online_sakura_plan() is not null
      and not online_room_boss_cleared(room.id,6) then
    raise exception '先に第6層のボスを倒してください。';end if;
   if action='room_finish' and room.status<>'cleared' and$b$);

select pg_temp.sakura_patch('public.online_area_boss_id(int)',
 $a$when 5 then 'dark_lord' end$a$,$b$when 5 then 'dark_lord' when 6 then 'sakura_oboro' end$b$);
select pg_temp.sakura_patch('public.online_boss_chest_id(int)',
 $a$when 5 then 'dark_reward' end$a$,$b$when 5 then 'dark_reward' when 6 then 'sakura_reward' end$b$);
select pg_temp.sakura_patch('public.online_boss_chest_floor_state(uuid,int)',
 $a$when 5 then (select snapshot from online_adventure_dark where room_id=rid) end$a$,
 $b$when 5 then (select snapshot from online_adventure_dark where room_id=rid)
  when 6 then (select snapshot from online_adventure_sakura where room_id=rid) end$b$);
select pg_temp.sakura_patch('public.online_boss_chest_gear(int,boolean)',
 $a$when 5 then online_dark_gear(weapon_only)$a$,$b$when 5 then online_dark_gear(weapon_only) when 6 then online_dark_gear(weapon_only)$b$);
select pg_temp.sakura_patch('public.online_boss_chest_collect(uuid,text)',
 $a$when 5 then perform online_dark_save(m.room_id,s);$a$,
 $b$when 5 then perform online_dark_save(m.room_id,s);when 6 then perform online_sakura_save(m.room_id,s);$b$);
select pg_temp.sakura_patch('public.online_floor_kill(uuid,int,uuid,jsonb)',
 $a$case when boss and floor_no=5 then 900$a$,$b$case when boss and floor_no=6 then 1100 when boss and floor_no=5 then 900$b$,
 $a$floor_no not in(1,2,3,4,5)$a$,$b$floor_no not in(1,2,3,4,5,6)$b$,
 $a$if floor_no=5 then reward:=online_dark_gear(false);$a$,$b$if floor_no in(5,6) then reward:=online_dark_gear(false);$b$);

select pg_temp.sakura_patch('public.online_panel_rate(uuid,text)',
 $a$when 5 then (select snapshot from online_adventure_dark where room_id=m.room_id)$a$,
 $b$when 5 then (select snapshot from online_adventure_dark where room_id=m.room_id)
  when 6 then (select snapshot from online_adventure_sakura where room_id=m.room_id)$b$);
select pg_temp.sakura_patch('public.online_place_panel(text)',
 $a$member.floor not between 1 and 5$a$,$b$member.floor not between 1 and 6$b$,
 $a$when 5 then online_dark_state(room.id) end;$a$,
 $b$when 5 then online_dark_state(room.id) when 6 then online_sakura_state(room.id) end;$b$,
 $a$when 5 then perform online_dark_save(room.id,s);$a$,
 $b$when 5 then perform online_dark_save(room.id,s);when 6 then perform online_sakura_save(room.id,s);$b$);

select pg_temp.sakura_patch('public.online_group_boss_test_warp()',
 $a$actor.floor not between 1 and 5$a$,$b$actor.floor not between 1 and 6$b$,
 $a$when 5 then online_dark_plan()$a$,$b$when 5 then online_dark_plan() when 6 then online_sakura_plan()$b$,
 $a$when 5 then online_dark_state(actor.room_id)$a$,
 $b$when 5 then online_dark_state(actor.room_id) when 6 then online_sakura_state(actor.room_id)$b$);
select pg_temp.sakura_patch('public.online_world_pre_worn_gear(text,jsonb)',
 $a$end if;if m.floor<>1 then raise exception 'この階層にはまだボス部屋がありません。';end if;$a$,
 $b$end if;if m.floor=6 then
     perform online_sakura_boss_test_warp(m);
     return online_world_pre_boss_test_warp('poll','{}');
    end if;if m.floor<>1 then raise exception 'この階層にはまだボス部屋がありません。';end if;$b$);
select pg_temp.sakura_patch('public.online_rearm_boss_for_test(uuid,int,jsonb)',
 $a$when 5 then perform online_dark_save(rid,s||'{"darkBossPhase":1,"darkEclipsesDone":1,"darkBraziers":{}}'::jsonb);$a$,
 $b$when 5 then perform online_dark_save(rid,s||'{"darkBossPhase":1,"darkEclipsesDone":1,"darkBraziers":{}}'::jsonb);
  when 6 then perform online_sakura_save(rid,(s-'sakuraRageAt')||'{"sakuraRage":false}'::jsonb);$b$);

revoke all on function public.online_sakura_plan(),public.online_sakura_state(uuid),public.online_sakura_save(uuid,jsonb),
 public.online_sakura_blocked(jsonb,jsonb,int,int,jsonb),public.online_sakura_occupied(uuid,uuid,int,int),
 public.online_sakura_landing(jsonb,jsonb,uuid,uuid,int,int),public.online_sakura_enter(uuid),public.online_sakura_at_entrance(int,int),
 public.online_sakura_advance_from_dark(online_adventure_members),public.online_sakura_progress(jsonb,jsonb,bigint),
 public.online_sakura_after_kill(jsonb,jsonb,bigint),public.online_sakura_pattern(jsonb,int,int,int,int,int,text),
 public.online_sakura_interact(online_adventure_members,text),public.online_sakura_dynamite(online_adventure_members),
 public.online_sakura_tick(uuid),public.online_sakura_walk(online_adventure_members,online_presence,uuid,int,jsonb),
 public.online_sakura_boss_test_warp(online_adventure_members) from public,anon,authenticated;

drop function pg_temp.sakura_patch(regprocedure,text[]);
commit;
