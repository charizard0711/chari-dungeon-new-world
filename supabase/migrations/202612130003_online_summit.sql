-- Extend ZERO from 20 to 30 floors without replacing any room, character or reward rows.
begin;
set local lock_timeout='5s';

-- Fail the entire migration if a required hook changed upstream. Normalize
-- CRLF because SQL editor uploads and prior releases can use different EOLs.
create function pg_temp.summit_patch(fn regprocedure, variadic pairs text[]) returns void
language plpgsql as $body$
declare src text:=replace(pg_get_functiondef(fn),chr(13),'');i int;hook text;
begin
 if cardinality(pairs)%2<>0 then raise exception 'Invalid patch pairs: %',fn;end if;
 for i in 1..cardinality(pairs) by 2 loop
  hook:=replace(pairs[i],chr(13),'');
  if strpos(src,hook)=0 then raise exception 'Missing summit hook in %: %',fn,hook;end if;
  src:=replace(src,hook,replace(pairs[i+1],chr(13),''));
 end loop;
 execute src;
end$body$;

select pg_temp.summit_patch('public.online_deep_rail_prefix(int)',
 $a$when 20 then 'scales_' end$a$,$b$when 20 then 'scales_'
  when 21 then 'steam_'
  when 22 then 'aurora_'
  when 23 then 'torrent_'
  when 24 then 'cinder_'
  when 25 then 'chime_'
  when 26 then 'abyss_'
  when 27 then 'solar_'
  when 28 then 'blizzard_'
  when 29 then 'umbra_'
  when 30 then 'prism_' end$b$);
select pg_temp.summit_patch('public.online_area_boss_id(int)',
 $a$when 20 then 'scales_justia' end$a$,$b$when 20 then 'scales_justia'
  when 21 then 'steam_salamandra'
  when 22 then 'aurora_skoll'
  when 23 then 'torrent_raiju'
  when 24 then 'cinder_garuda'
  when 25 then 'chime_seraph'
  when 26 then 'abyss_kraken'
  when 27 then 'solar_sol'
  when 28 then 'blizzard_hresvelgr'
  when 29 then 'umbra_vlad'
  when 30 then 'prism_iris' end$b$);
select pg_temp.summit_patch('public.online_boss_chest_id(int)',
 $a$when 20 then 'scales_reward' end$a$,$b$when 20 then 'scales_reward'
  when 21 then 'steam_reward'
  when 22 then 'aurora_reward'
  when 23 then 'torrent_reward'
  when 24 then 'cinder_reward'
  when 25 then 'chime_reward'
  when 26 then 'abyss_reward'
  when 27 then 'solar_reward'
  when 28 then 'blizzard_reward'
  when 29 then 'umbra_reward'
  when 30 then 'prism_reward' end$b$);
-- The explicit lists constrain each edit to a known branch in that RPC.
do $extend$
declare fn regprocedure;
begin
 foreach fn in array array[
  'public.online_element_plan(int)'::regprocedure,
  'public.online_element_state(uuid,int)'::regprocedure,
  'public.online_dungeon_walk(jsonb)'::regprocedure,
  'public.online_combat_pulse()'::regprocedure,
  'public.online_motion_state(uuid)'::regprocedure,
  'public.online_adventure_blocked(int,int,int,jsonb)'::regprocedure,
  'public.online_frame_blocked(int,int,int,jsonb,jsonb,jsonb)'::regprocedure,
  'public.online_spirit_skill_blocked(int,jsonb,jsonb,jsonb,boolean,int,int)'::regprocedure,
  'public.online_boss_chest_gear(int,boolean)'::regprocedure,
  'public.online_world_pre_worn_gear(text,jsonb)'::regprocedure,
  'public.online_world_v7(text,jsonb)'::regprocedure
 ] loop
  perform pg_temp.summit_patch(fn,'between 7 and 20','between 7 and 30');
 end loop;
end$extend$;

select pg_temp.summit_patch('public.online_element_advance(online_adventure_members)',
 'm.floor between 7 and 19','m.floor between 7 and 29');
select pg_temp.summit_patch('public.online_world_pre_exploration(text,jsonb)',
 'm.floor between 7 and 20','m.floor between 7 and 30',
 'm.floor between 3 and 20','m.floor between 3 and 30');

-- These RPCs dispatch on floor numbers, with floor 6 kept separate for Sakura.
do $extend$
declare fn regprocedure;
begin
 foreach fn in array array[
  'public.online_boss_chest_collect(uuid,text)'::regprocedure,
  'public.online_rearm_boss_for_test(uuid,int,jsonb)'::regprocedure,
  'public.online_place_panel(text)'::regprocedure,
  'public.online_weapon_echo_tick(jsonb,uuid,int,bigint)'::regprocedure,
  'public.online_world_pre_board(text,jsonb)'::regprocedure,
  'public.online_world_adventures(text,jsonb)'::regprocedure
 ] loop
  perform pg_temp.summit_patch(fn,'when 7,8,9,10,11,12,13,14,15,16,17,18,19,20 then',
    'when 7,8,9,10,11,12,13,14,15,16,17,18,19,20,21,22,23,24,25,26,27,28,29,30 then');
 end loop;
end$extend$;
select pg_temp.summit_patch('public.online_place_panel(text)',
 'member.floor not between 1 and 20','member.floor not between 1 and 30');
select pg_temp.summit_patch('public.online_weapon_echo_tick(jsonb,uuid,int,bigint)',
 'floor_no between 7 and 20','floor_no between 7 and 30');
select pg_temp.summit_patch('public.online_group_boss_test_warp()',
 'actor.floor not between 1 and 20','actor.floor not between 1 and 30');
select pg_temp.summit_patch('public.online_floor_kill(uuid,int,uuid,jsonb)',
 'floor_no between 7 and 20','floor_no between 7 and 30',
 'floor_no not between 1 and 20','floor_no not between 1 and 30',
 'floor_no between 5 and 20','floor_no between 5 and 30',
 'if boss and not retainer and enemy',$b$-- Replaying the encounter must not farm gold or items from escorts.
 if enemy->>'escort'='true' then return;end if;
 if boss and not retainer and enemy$b$);
select pg_temp.summit_patch('public.online_element_dynamite(online_adventure_members)',
 $a$*.10)::int else hp end;$a$,
 $b$*.10)::int
    when e->>'escort'='true' then ceil((e->>'max')::int*.30)::int else hp end;$b$);
select pg_temp.summit_patch('public.online_reserve_boss_chest_egg(uuid,int,uuid,jsonb)',
 $a$when floor_no between 11 and 20$a$,
 $b$when floor_no=30 and boss->>'id'=online_area_boss_id(30) then
    (array['fire','ice','thunder','wind','water','dark','light'])[1+floor(random()*7)::int]
   when floor_no between 21 and 29 and boss->>'id'=online_area_boss_id(floor_no) then
    online_element_plan(floor_no)->>(case when random()<.5 then 'element' else 'secondary' end)
   when floor_no between 11 and 20$b$);
select pg_temp.summit_patch('public.online_board_listing(online_adventure_rooms)',
 'r.recruit_floor between 7 and 20','r.recruit_floor between 7 and 30',
 'r.recruit_floor between 3 and 20','r.recruit_floor between 3 and 30');
select pg_temp.summit_patch('public.online_board_room_floor(jsonb)',
 'generate_series(2,20)','generate_series(2,30)');
select pg_temp.summit_patch('public.online_adventure_board()',
 'case when online_element_plan(20) is not null then online_room_boss_cleared(r.id,20)',
 'case when online_element_plan(30) is not null then online_room_boss_cleared(r.id,30)
       when online_element_plan(20) is not null then online_room_boss_cleared(r.id,20)');
select pg_temp.summit_patch('public.online_world_pre_board(text,jsonb)',
 $a$'scales_reward')$a$,$b$'scales_reward','steam_reward','aurora_reward','torrent_reward','cinder_reward','chime_reward','abyss_reward','solar_reward','blizzard_reward','umbra_reward','prism_reward')$b$,
 'm.floor between 2 and 20','m.floor between 2 and 30',
 'between 3 and 20','between 3 and 30',
 'between 7 and 20','between 7 and 30');
select pg_temp.summit_patch('public.online_world_adventures(text,jsonb)',
 'member.floor between 7 and 20','member.floor between 7 and 30',
 'member.floor between 2 and 20','member.floor between 2 and 30',
 $a$if action='room_finish' and online_element_plan(20) is not null$a$,
 $b$if action='room_finish' and online_element_plan(30) is not null and not online_room_boss_cleared(room.id,30)
     then raise exception '先に第30層のボスを倒してください。';end if;
   if action='room_finish' and online_element_plan(30) is null and online_element_plan(20) is not null$b$);


-- Plan each warning in the arena only. The client draws exactly the cells below.
-- At the summit the seven breaths intersect the three attack cycles independently.
create function public.online_summit_pattern(cfg jsonb,pattern int,ex int,ey int,tx int,ty int,heading text,tone int)
returns jsonb language sql immutable set search_path=public,pg_temp as $$
 with arena as (
  select (cfg->>'floor')::int f,(cfg#>>'{arena,x}')::int x0,(cfg#>>'{arena,y}')::int y0,
   (cfg#>>'{arena,w}')::int w,(cfg#>>'{arena,h}')::int h,
   case heading when 'right' then 1 when 'left' then -1 else 0 end dx,
   case heading when 'down' then 1 when 'up' then -1 else 0 end dy
 ), cells as (
  select f,x,y,abs(x-tx) u,abs(y-ty) v,abs(x-ex) a,abs(y-ey) b,
   (x-ex)*dx+(y-ey)*dy ahead,abs((x-ex)*dy-(y-ey)*dx) across
  from arena,generate_series(x0,x0+w-1) gx(x),generate_series(y0,y0+h-1) gy(y)
 ), footprint as (
  select x,y,u+v dist from cells
  where case
   when f=30 then
    -- Fire breath, ice stars, staggered lightning, slicing winds,
    -- tide rings, a dark eye, and the final solar cross.
    u+v<=1 or case tone
     when 0 then ahead between 1 and 10 and across<=1+ahead/2
     when 1 then greatest(u,v)<=6 and (u=v or u=0 or v=0)
     when 2 then v<=6 and u<=8 and (u+(y%3))%4=0
     when 3 then ahead between 0 and 10 and across in (0,3,6)
     when 4 then u*u+v*v between 13 and 33 or u+v<=2
     when 5 then a+b in (3,4,7) or u*u+v*v<=6
     when 6 then a=b or (v<=1 and u<=8) or u=0
     else false end
   when pattern=0 then u+v<=1 or case f
    when 21 then u*u+v*v between 12 and 25 or u*v=0 and greatest(u,v)<=8
    when 22 then v<=5 and (u=v or u=7-v or u=8-v)
    when 23 then v<=6 and (u=0 or u=4 or u=8 or v=0)
    when 24 then ahead between 0 and 10 and (across<=1 or abs(2*across-ahead)<=1)
    when 25 then u+v in (3,5,7) or (a=0 and b<8)
    when 26 then u+v<=9 and (abs(2*(x-tx)-(y-ty))<=2 or abs((x-tx)+2*(y-ty))<=2)
    when 27 then a=b or a*b=0 or a*a+b*b between 16 and 25
    when 28 then v in (0,4) or u<=8 and u=(y%4)+2
    when 29 then u+v<=9 and (a=b or u in (1,5) or v=3)
    else false end
   when pattern=1 then ahead between 1 and 5 and across<=ahead
   when pattern=2 then case f
    when 21 then u*u+v*v<=10
    when 22 then u+v<=4 or a+b<=2
    when 23 then u<=3 and (u=0 or v<=1)
    when 24 then u<=5 and (v=0 or v=u)
    when 25 then u+v<=1 or greatest(u,v)=3
    when 26 then u*v=0 and greatest(u,v)<=5 or u+v=4
    when 27 then u*u+v*v<=6 or u=v and u<=5
    when 28 then v<=4 and (u=0 or u=v or v=0)
    when 29 then u+v<=5 and (u<=1 or v<=1 or u=v)
    else false end
   else false end
 )
 select coalesce(jsonb_agg(jsonb_build_object('x',x,'y',y) order by dist,y,x),'[]')
 from footprint t
 where online_snow_tile(cfg,t.x,t.y) in ('.','A','B','H')
  and (pattern<>0 or not exists(select 1 from jsonb_to_recordset(cfg->'shelters') safe(x int,y int)
        where abs(t.x-safe.x)+abs(t.y-safe.y)<=1))
$$;
revoke all on function public.online_summit_pattern(jsonb,int,int,int,int,int,text,int) from public,anon,authenticated;

select pg_temp.summit_patch('public.online_element_pattern(jsonb,int,int,int,int,int,text)',
 $a$select case when (cfg->>'floor')::int>=11$a$,
 $b$select case when (cfg->>'floor')::int>=21 then online_summit_pattern(cfg,pattern,ex,ey,tx,ty,heading,0)
        when (cfg->>'floor')::int>=11$b$);

-- Escort references must also disappear on a party wipe, on a boss replay and
-- on indirect kills. Apply after damage loops have finished using enemy indexes.
select pg_temp.summit_patch('public.online_element_save(uuid,int,jsonb)',
 $a$values(rid,f,s)$a$,
 $b$values(rid,f,case when f>=21 and s#>>'{bossEncounter,phase}' in ('waiting','cleared')
     and s->>'escortSpawned'='true' then
    (s-'escortSpawned')||jsonb_build_object(
      'enemies',coalesce((select jsonb_agg(e order by ord) from jsonb_array_elements(s->'enemies')
         with ordinality m(e,ord) where e->>'escort' is distinct from 'true'),'[]'),
      'telegraphs',coalesce((select jsonb_agg(w order by ord) from jsonb_array_elements(s->'telegraphs')
         with ordinality m(w,ord) where w->>'escort' is distinct from 'true'),'[]'))
   else s end)$b$);

select pg_temp.summit_patch('public.online_element_tick(uuid,int)',
 $a$is_boss boolean;$a$,$b$is_boss boolean;escort jsonb;tone int;$b$,
 $a$if f in (15,20) and warning->>'source'$a$,
 $b$if f between 21 and 29 and warning->>'source'=cfg#>>'{boss,id}' then
    warning:=warning||jsonb_build_object('element',case
     when (target.x<(warning->>'originX')::int)<>(warning->>'reversed'='true')
      then cfg->>'element' else cfg->>'secondary' end);
   elsif f in (15,20) and warning->>'source'$b$,
 $a$'nextAttackAt',stamp+1700,'nextMoveAt',stamp+650));$a$,
 $b$'nextAttackAt',stamp+1700,'nextMoveAt',stamp+650));
  if f>=21 and jsonb_array_length(cfg->'minions')>0 then
   -- Reserve each spawn against players, the boss and earlier escorts.
   for escort in select value from jsonb_array_elements(cfg->'minions') loop
    select * into landing from online_element_landing(cfg,jsonb_set(s,'{enemies}',enemies),rid,gen_random_uuid(),
     (escort->>'x')::int,(escort->>'y')::int);
    if found and online_magma_in_area(arena,landing.x,landing.y) then
     enemies:=enemies||jsonb_build_array(escort||jsonb_build_object(
       'x',landing.x,'y',landing.y,'nextAttackAt',stamp+1150,'nextMoveAt',stamp+320));
    end if;
   end loop;
   s:=s||jsonb_build_object('escortSpawned',true);
  end if;$b$,
 $a$not p.hidden and (e.item->>'boss'='true'$a$,
 $b$not p.hidden and (e.item->>'boss'='true' or e.item->>'escort'='true'$b$,
 $a$and (is_boss or abs(p.x-px)$a$,
 $b$and (is_boss or enemy->>'escort'='true' or abs(p.x-px)$b$,
 $a$or is_boss and distance<=(array[11,3,11])[pattern+1]$a$,
 $b$or is_boss and distance<=case when f=30 then 12 when f>=21 and pattern=1 then 5 else (array[11,3,11])[pattern+1] end$b$,
 $a$tiles:=online_element_pattern(cfg,pattern,px,py,target.x,target.y,heading);$a$,
 $b$tone:=coalesce((enemy->>'tone')::int,0)%7;
    tiles:=case when f=30 then online_summit_pattern(cfg,pattern,px,py,target.x,target.y,heading,tone)
           else online_element_pattern(cfg,pattern,px,py,target.x,target.y,heading) end;$b$,
 $a$cooldown:=delay_ms+case when rage then 710 else 1050 end;$a$,
 $b$if f=30 then delay_ms:=case when rage then 1370 else 1730 end;end if;
    cooldown:=delay_ms+case when f>=21 then greatest(530,(enemy->>'attackIntervalMs')::int-
      case when rage then 600 else 280 end) when rage then 710 else 1050 end;$b$,
 $a$else (array['氷焔の双息'$a$,
 $b$when 21 then (array['沸騰する間欠泉','火蜥蜴の尾','灼熱の飛沫'])[pattern+1]
       when 22 then (array['極夜の氷牙','黒狼爪','薄明の凍気'])[pattern+1]
       when 23 then (array['逆巻く雷瀑','水雷爪','轟く落雷'])[pattern+1]
       when 24 then (array['焦土の熱風','紅蓮翼','焔風の爪痕'])[pattern+1]
       when 25 then (array['銀鐘の残響','白銀の翼','氷光結界'])[pattern+1]
       when 26 then (array['渦巻く悪夢','触腕払い','深淵の目'])[pattern+1]
       when 27 then (array['太陽の王冠','炎獅子の爪','日輪の輝き'])[pattern+1]
       when 28 then (array['白嵐の気流','氷の翼刃','吹雪の追い風'])[pattern+1]
       when 29 then (array['黒雷の檻','雷帝の剣','封印の鎖'])[pattern+1]
       when 30 then (array['七煌・紅蓮の息吹','七煌・氷結星','七煌・雷光の雨','七煌・風の三刃','七煌・水環','七煌・闇の瞳','七煌・光の十字'])[tone+1]
       else (array['氷焔の双息'$b$,
 $a$enemy:=enemy||jsonb_build_object('pattern',pattern+1);$a$,
 $b$if f=30 then
     warning:=warning||jsonb_build_object('element',(array['fire','ice','thunder','wind','water','dark','light'])[tone+1]);
     enemy:=enemy||jsonb_build_object('tone',(tone+1)%7);
    end if;
    enemy:=enemy||jsonb_build_object('pattern',pattern+1);$b$,
 $a$when 'twin_lizard' then$a$,
 $b$when 'steam_newt' then '火の粉' when 'steam_crab' then '水鉗'
      when 'aurora_owl' then '氷の嘴' when 'aurora_bear' then '夜爪'
      when 'torrent_eel' then '水の牙' when 'torrent_kappa' then '雷撃掌'
      when 'cinder_hawk' then '疾風爪' when 'cinder_lion' then '火焔牙'
      when 'chime_bell' then '光響' when 'chime_armor' then '氷剣'
      when 'abyss_angler' then '闇の牙' when 'abyss_siren' then '潮騒'
      when 'solar_scarab' then '灼熱の角' when 'solar_priest' then '光槍'
      when 'blizzard_hare' then '氷蹴り' when 'blizzard_yak' then '嵐の頭突き'
      when 'umbra_imp' then '紫電' when 'umbra_knight' then '黒雷剣'
      when 'prism_whelp' then '光牙' when 'prism_sentinel' then '夜の剣'
      when 'twin_lizard' then$b$,
 $a$jsonb_build_array(jsonb_build_object('x',target.x,'y',target.y)),0,'hit');$a$,
 $b$jsonb_build_array(jsonb_build_object('x',target.x,'y',target.y)),0,'hit');
    if f>=21 then
     warning:=warning||jsonb_build_object('element',enemy->>'element','escort',coalesce((enemy->>'escort')::boolean,false));
    end if;$b$);

-- Each room owns the event sequence, so simultaneous participants progress
-- the same challenge. Repeated pads (echo) and re-entering a timed route work.
create function public.online_summit_step(s jsonb,cfg jsonb,pad jsonb,alt boolean,stamp bigint)
returns jsonb language plpgsql immutable set search_path=public,pg_temp as $$
declare
 kind text:=cfg->>'event';steps jsonb:=coalesce(s->'eventSteps','[]');pos int;
 route int[]:=case kind
  when 'sequence' then array[1,2,3]
  when 'reverse' then array[3,2,1]
  when 'timed' then array[1,2]
  when 'alternate' then array[1,2]
  when 'echo' then array[1,2,1]
  when 'still' then array[1,2]
  when 'surge' then array[1,2,3]
  when 'pendulum' then array[2,1,3]
  when 'eclipse' then array[1,2,3]
  when 'prism' then array[1,2,3,4,5,6,7] end;
begin
 if kind='timed' and (stamp>coalesce((s->>'eventAt')::bigint,0)+12000 or pad->>'order'='1') then
  steps:='[]';s:=s||jsonb_build_object('eventSteps',steps);
 end if;
 pos:=jsonb_array_length(steps)+1;
 if route[pos] is distinct from (pad->>'order')::int
  or (kind='alternate' and alt<>(pos=1))
  or (kind='still' and alt) or (kind='surge' and not alt)
  or (kind='eclipse' and alt<>(pos=2)) then return s;end if;
 steps:=steps||jsonb_build_array(pad->>'id');
 return s||jsonb_build_object('eventSteps',steps,'eventAt',stamp,'eventDone',pos=cardinality(route));
end $$;
revoke all on function public.online_summit_step(jsonb,jsonb,jsonb,boolean,bigint) from public,anon,authenticated;

select pg_temp.summit_patch('public.online_element_walk(online_adventure_members,online_presence,uuid,int,jsonb)',
 $a$if m.floor in (11,15) and$a$,
 $b$if (m.floor in (11,15) or cfg->>'order'='true') and$b$,
 $a$if found and (m.floor not in (7,9) or alt)$a$,
 $b$if found and m.floor>=21 then
    s:=online_summit_step(s,cfg,event_pad,alt,nowms);
    event_steps:=s->'eventSteps';
   elsif found and (m.floor not in (7,9) or alt)$b$);

-- Take the metadata locks only after checking all of the required RPC anchors.
alter table public.online_adventure_element drop constraint online_adventure_element_floor_no_check,
 add constraint online_adventure_element_floor_no_check check(floor_no between 7 and 30);
alter table public.online_adventure_rooms drop constraint online_adventure_rooms_recruit_floor_check,
 add constraint online_adventure_rooms_recruit_floor_check check(recruit_floor between 1 and 30);
alter table public.online_room_boss_clears drop constraint online_room_boss_clears_floor_check,
 add constraint online_room_boss_clears_floor_check check(floor between 1 and 30);
drop function pg_temp.summit_patch(regprocedure,text[]);
commit;
