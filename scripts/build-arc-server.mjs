import {readFileSync,writeFileSync} from 'node:fs'
const get=f=>JSON.parse(readFileSync('src/online/adventure/'+f+'.json','utf8'))
const plans=[{floor:3,...get('floor3-magma')},...get('arcMaps').slice(0,20)]
const specs=get('arcSpecs').slice(0,20)
const patterns=readFileSync('design/arc50/themes.txt','utf8').trim().split(/\r?\n/).map(l=>l.split('|').at(-1))
const list=fn=>specs.map(fn).join('\n')
const changes=[]
function replace(fn,from,to){
 changes.push("select pg_temp.arc_change('online_"+fn+"',$before$"+from+"$before$,$after$"+to+"$after$);")
}
const cases=(fn,last,field)=>replace(fn,"when 30 then '"+last+"' end","when 30 then '"+last+"'\n"+list(s=>"when "+s.floor+" then '"+field(s)+"'")+" end")
cases('area_boss_id','prism_iris',s=>s.boss)
cases('boss_chest_id','prism_reward',s=>s.prefix+'_reward')
cases('deep_rail_prefix','prism_',s=>s.prefix+'_')
replace('world_pre_board',"'prism_reward')","'prism_reward',"+specs.map(s=>"'"+s.prefix+"_reward'").join(',')+")")
replace('board_room_floor','generate_series(2,30)','generate_series(2,50)')
replace('element_advance','between 7 and 29','between 7 and 49')
replace('adventure_board','case when online_element_plan(30) is not null then online_room_boss_cleared(r.id,30)','case when online_element_plan(50) is not null then online_room_boss_cleared(r.id,50)')
for(const [a,b] of [['online_element_plan(30)','online_element_plan(50)'],['online_room_boss_cleared(room.id,30)','online_room_boss_cleared(room.id,50)'],['第30層','第50層']])replace('world_adventures',a,b)
replace('impact_warning','f between 21 and 29','(f between 21 and 29 or f between 31 and 50)')
replace('reserve_boss_chest_egg','floor_no between 21 and 29','(floor_no between 21 and 29 or floor_no between 31 and 50)')
replace('element_tick','when 30 then (array',list(s=>"when "+s.floor+" then (array['"+s.skill+"','"+s.device+"の一閃','"+s.quest+"'])[pattern+1]")+'\n       when 30 then (array')
replace('element_tick',"when 'prism_whelp'",list(s=>"when '"+s.scout+"' then '"+s.low+"撃' when '"+s.guard+"' then '"+s.high+"撃'")+"\n      when 'prism_whelp'")
replace('summit_pattern','when pattern=0 then u+v<=1 or case f','when pattern=0 then u+v<=1 or case f\n'+list((s,i)=>'when '+s.floor+' then '+patterns[i]))
replace('summit_pattern','when pattern=2 then case f','when pattern=2 then case f\n'+list((s,i)=>'when '+s.floor+' then '+['u+v<=3 or u+v=6','u*v=0 and u+v<=6 or u=v and u<=2','greatest(u,v)<=2 or u=v and u<=6','u+v<=1 or u*u+v*v between 8 and 18','u+v<=2 or a=b or u+v=5'][i%5]))
replace('magma_blocked(jsonb,jsonb,integer,integer,jsonb)',"in ('#','M') or online_deep_rail_passage",`in ('#','M') or exists(select 1 from jsonb_array_elements(cfg->'bridges') bridge
 where online_magma_in_area(bridge,x,y) and s->>'magmaGateOpen' is distinct from 'true'
 and not (coalesce(s->'magmaValves','{}')?(bridge->>'id'))) or online_deep_rail_passage`)
replace('magma_interact',"if s->>'magmaMidbossDown' is distinct from 'true' then","if keytext='magma_valve_east' and s->>'magmaMidbossDown' is distinct from 'true' then")
replace('magma_interact','stamp+45000','9007199254740991::bigint')
replace('magma_interact',"gate:=not exists(select 1 from jsonb_array_elements(cfg->'valves')","gate:=coalesce((s->>'magmaMidbossDown')::boolean,false) and not exists(select 1 from jsonb_array_elements(cfg->'valves')")
replace('magma_tick',"pattern:=coalesce((enemy->>'pattern')::int,0)%3;",`pattern:=coalesce((enemy->>'pattern')::int,0)%3;
    if (enemy->>'hp')::int*10<=(enemy->>'max')::int*3 and not enemy?'collapseUsed' then
     pattern:=3;enemy:=enemy||'{"collapseUsed":true}'::jsonb;
    end if;`)
replace('magma_tick','tiles:=online_magma_pattern(cfg,pattern,px,py,target.x,target.y);',`if pattern=3 then
     select jsonb_agg(jsonb_build_object('x',ax,'y',ay)) into tiles
     from generate_series(29,57) ax cross join generate_series(5,25) ay
     where online_snow_tile(cfg,ax,ay) not in ('#','M') and not (ay between 12 and 14 and (ax between 34 and 36 or ax between 50 and 52));
    else tiles:=online_magma_pattern(cfg,pattern,px,py,target.x,target.y);end if;`)
replace('magma_tick',"降り注ぐ溶岩弾']","降り注ぐ溶岩弾','熔冠崩落']")
replace('magma_tick','1350,1550,1750]','1350,1550,1750,3000]')
replace('magma_tick',"cooldown:=greatest(cooldown,(v->>'resolvesAt')::bigint-stamp+420);",`cooldown:=greatest(cooldown,(v->>'resolvesAt')::bigint-stamp+case when pattern=3 then 5000 else 420 end);
    if pattern=3 then enemy:=enemy||jsonb_build_object('nextMoveAt',stamp+cooldown,'collapseAt',stamp+3000);end if;`)
// Reuse existing tradable equipment keys so the smithy, chest collector and character art agree.
replace('floor_kill','if floor_no not in (1,2) or reward.key is null then',`if floor_no=3 and random()<.95 then
   select * into reward from online_catalog where key=(select (case enemy->>'key'
    when 'magma_bat' then array['n_wine','n_stag']
    when 'magma_salamander' then array['w_royal_spear','w_bone_lance']
    when 'magma_golem' then array['s_flame_aegis','s_watchman_guard']
    when 'magma_sentinel' then array['armor_weave_heavy_c','armor_weave_heavy_b']
   end)[case when random()<.85 then 1 else 2 end]);
  end if;
  if floor_no not in (1,2,3) or reward.key is null then`)
replace('roll_boss_chest_loot','loot:=jsonb_build_array(jsonb_build_object(',`if floor_no=3 and random()<.95 then
   select * into strict gear from online_catalog where key=(select case when random()<.85 then 'w_executioner_blade' else 'w_titan_cleaver' end);
  end if;
  loot:=jsonb_build_array(jsonb_build_object(`)
// Lock the charge path when the tell starts. Stop short of players and solid objects.
replace('magma_tick','or distance<=1) then',"or (src='magma_sentinel' and (stamp>=coalesce((enemy->>\'dashAt\')::bigint,0)) and distance<=7 and (target.x=px or target.y=py)) or distance<=1) then")
replace('magma_tick',"v:=online_snow_cast(src,'灼熱の一撃',stamp,case when enemy->>'elite'='true' then 650 else 420 end,\n     (case when (enemy->>'sealUntil')::bigint>stamp then round(zero_six_atk(enemy,stamp)*.7)::int else zero_six_atk(enemy,stamp) end),jsonb_build_array(jsonb_build_object('x',target.x,'y',target.y)),0,'hit');",`if src='magma_sentinel' and stamp>=coalesce((enemy->>'dashAt')::bigint,0) then
     tiles:='[]';
     for n in 1..7 loop
      exit when online_magma_blocked(cfg,s,px+n*sign(target.x-px)::int,py+n*sign(target.y-py)::int);
      tiles:=tiles||jsonb_build_array(jsonb_build_object('x',px+n*sign(target.x-px)::int,'y',py+n*sign(target.y-py)::int));
     end loop;
     v:=online_snow_cast(src,'溶鉄突進',stamp,1350,zero_six_atk(enemy,stamp)+4,tiles,1,'magma');
     enemy:=enemy||jsonb_build_object('dashAt',stamp+6300);
     cooldown:=2300;
    else
    v:=online_snow_cast(src,'灼熱の一撃',stamp,case when enemy->>'elite'='true' then 650 else 420 end,
     (case when (enemy->>'sealUntil')::bigint>stamp then round(zero_six_atk(enemy,stamp)*.7)::int else zero_six_atk(enemy,stamp) end),jsonb_build_array(jsonb_build_object('x',target.x,'y',target.y)),0,'hit');end if;`)
replace('magma_tick','with struck as materialized (',`if warning->>'source'='magma_sentinel' and warning->>'pattern'='1' then
   select ordinality-1 into idx from jsonb_array_elements(enemies) with ordinality where value->>'id'='magma_sentinel';
   enemy:=enemies->idx;
   for step in select * from jsonb_to_recordset(warning->'tiles') t(x int,y int) loop
    exit when online_magma_blocked(cfg,s,step.x,step.y)
      or exists(select from jsonb_to_recordset(people) p(x int,y int) where (p.x,p.y)=(step.x,step.y))
      or exists(select from jsonb_to_recordset(enemies) m(id text,x int,y int,hp int) where m.id<>'magma_sentinel' and m.hp>0 and (m.x,m.y)=(step.x,step.y));
    enemy:=enemy||jsonb_build_object('x',step.x,'y',step.y);
    if step.x in (125,131) and step.y in (64,68) then
     enemy:=enemy||jsonb_build_object('def',2,'quenchedUntil',stamp+6000,'nextMoveAt',stamp+1700,'nextAttackAt',stamp+1700);
     exit;
    end if;
   end loop;
   enemies:=jsonb_set(enemies,array[idx::text],enemy);
  end if;
  with struck as materialized (`)
replace('magma_tick',"src:=enemy->>'id';px:=",`src:=enemy->>'id';
  if src='magma_sentinel' and (enemy->>'quenchedUntil')::bigint<=stamp then
   enemy:=(enemy-'quenchedUntil')||'{"def":11}'::jsonb;
   enemies:=jsonb_set(enemies,array[idx::text],enemy);
  end if;
  px:=`)
replace('magma_tick',"if not exists(select 1 from jsonb_array_elements(enemies) e\n    where e->>'id'=warning->>'source'",`if warning->>'source'<>'forge_steam' and not exists(select 1 from jsonb_array_elements(enemies) e
    where e->>'id'=warning->>'source'`)
replace('magma_tick','for idx in 0..jsonb_array_length(enemies)-1 loop',`if stamp>=coalesce((s->>'steamAt')::bigint,0) and exists(select from jsonb_to_recordset(people) p(x int,y int) where p.x between 75 and 93 and p.y between 34 and 44) then
  select jsonb_agg(jsonb_build_object('x',ax,'y',ay)) into tiles
    from generate_series(81,87) ax cross join generate_series(37,41) ay
   where case when s->>'steamSide'='true' then ax in (81,87) else ay in (37,41) end;
  warnings:=warnings||jsonb_build_array(online_snow_cast('forge_steam','蒸気噴出',stamp,1250,18,tiles,2,'magma'));
  s:=s||jsonb_build_object('steamAt',stamp+3100,'steamSide',not coalesce((s->>'steamSide')::boolean,false));
 end if;
 for idx in 0..jsonb_array_length(enemies)-1 loop`)
const sql=`begin;
lock table online_adventure_members in share row exclusive mode;
-- Do not change coordinates under an occupied room. Drain existing third-floor runs first.
do $$begin
 if exists(select 1 from online_adventure_members where floor=3 and finished_at is null) then
  raise exception '3F is occupied. Finish active third-floor rooms before installing.';
 end if;
end$$;
insert into online_adventure_config(id,data) values
${plans.map(p=>"('floor"+p.floor+"',$map$"+JSON.stringify(p)+"$map$::jsonb)").join(',\n')}
on conflict(id) do update set data=excluded.data;
-- Add dead ends only. Validate the source cells so a changed layout cannot silently be overwritten.
do $vaults$
declare v jsonb; cfg jsonb; line jsonb; key text; current_row text; new_row text;
begin
 for v in select * from jsonb_array_elements($data$${JSON.stringify(get('arcAnnex').map((a,i)=>({...a,floor:i+4})))}$data$::jsonb) loop
  key:='floor'||(v->>'floor');
  select data into strict cfg from online_adventure_config where id=key for update;
  for line in select * from jsonb_array_elements(v->'changes') loop
   current_row:=cfg->'rows'->>((line->>'i')::int);
   new_row:=line->>'row';
   if current_row is null or length(current_row)<>length(new_row) or exists(
    select from generate_series(1,length(new_row)) pos where substr(current_row,pos,1)<>substr(new_row,pos,1)
     and (substr(current_row,pos,1) not in ('M','#') or substr(new_row,pos,1) not in ('.','#'))
   ) then raise exception 'Incompatible layout % %',key,line->>'i';end if;
   cfg:=jsonb_set(cfg,array['rows',line->>'i'],line->'row');
  end loop;
  update online_adventure_config set data=cfg||jsonb_build_object(
   'areas',(cfg->'areas')||jsonb_build_array(v->'area'),'props',(cfg->'props')||jsonb_build_array(v->'chest')) where id=key;
 end loop;
end$vaults$;
update online_side_event_layouts set candidates='[{"nodes":{"mimic":{"x":54,"y":68},"reward":{"x":54,"y":68}}},{"nodes":{"mimic":{"x":23,"y":62},"reward":{"x":23,"y":62}}},{"nodes":{"mimic":{"x":18,"y":70},"reward":{"x":18,"y":70}}}]'::jsonb where floor=3;
-- Retire spawn timers only for the replaced population. Keep the dragon reset and relocate the sentinel.
delete from zero_respawn where f=3 and seed is not null
 and not exists(select from jsonb_array_elements(online_magma_plan()->'enemies') e where e->>'id'=eid);
update zero_respawn z set seed=e from jsonb_array_elements(online_magma_plan()->'enemies') e
 where z.f=3 and z.seed is not null and z.eid=e->>'id';
update online_room_boss_clears set defeat_x=43,defeat_y=11 where floor=3;
update online_adventure_loot set x=21,y=97 where floor=3;
update online_adventure_maps set tiles=decode(repeat('00',(152*116+7)/8),'hex'),revision=revision+1 where floor=3;
-- Keep opened chests, reward claims and clear status. Panels on the old layout have no matching tiles.
update online_adventure_magma set snapshot=(snapshot-array['placedPanels','respawning'])||jsonb_build_object(
 'effectPanels',online_magma_plan()->'effectPanels','telegraphs','[]'::jsonb,
 'enemies',(select coalesce(jsonb_agg(e),'[]') from jsonb_array_elements(online_magma_plan()->'enemies') e
   where e->>'id'<>'magma_sentinel' or snapshot->>'magmaMidbossDown' is distinct from 'true'),
 'bossEncounter',jsonb_build_object('phase',case when snapshot->>'stairs'='true' then 'cleared' else 'waiting' end,'at',0),
 'magmaValves',case when snapshot->>'magmaGateOpen'='true' then '{"magma_valve_west":9007199254740991,"magma_valve_east":9007199254740991}'::jsonb else '{}'::jsonb end);
create function pg_temp.arc_change(fname text,old_src text,new_src text) returns void language plpgsql as $patch$
declare fn regprocedure; code text;
begin
 if strpos(fname,'(')>0 then fn:=fname::regprocedure;
 else select oid::regprocedure into strict fn from pg_proc where pronamespace='public'::regnamespace and proname=fname;end if;
 code:=replace(pg_get_functiondef(fn),chr(13),'');
 if strpos(code,old_src)=0 then raise exception 'Missing hook % %',fname,old_src;end if;
 execute replace(code,old_src,new_src);
end$patch$;
-- Only extend the known floor dispatchers. Keep name limits, guild caps and the special 30F battle intact.
do $extend$
declare fn record;code text;
begin
 for fn in select oid,proname from pg_proc where pronamespace='public'::regnamespace and proname=any(string_to_array(
 'online_adventure_blocked online_board_listing online_boss_chest_collect online_boss_chest_gear online_combat_pulse online_dungeon_walk online_element_plan online_element_state online_floor_kill online_frame_blocked online_motion_state online_place_panel online_rearm_boss_for_test online_room_frame online_spirit_skill_blocked online_weapon_echo_tick online_world_adventures online_world_pre_board online_world_pre_exploration online_world_pre_worn_gear online_world_v7 online_group_boss_test_warp online_distribute_xp',' ')) loop
  code:=pg_get_functiondef(fn.oid);
  code:=regexp_replace(code,'between ([2357]) and 30\\M','between \\1 and 50','g');
  if fn.proname in ('online_floor_kill','online_place_panel','online_group_boss_test_warp','online_distribute_xp') then
   code:=replace(code,'between 1 and 30','between 1 and 50');
  end if;
  code:=replace(code,'27,28,29,30 then','27,28,29,30,${specs.map(s=>s.floor).join(',')} then');
  execute code;
 end loop;
end$extend$;
${changes.join('\n')}
alter table online_adventure_element drop constraint online_adventure_element_floor_no_check, add constraint online_adventure_element_floor_no_check check(floor_no between 7 and 50);
alter table online_adventure_rooms drop constraint online_adventure_rooms_recruit_floor_check, add constraint online_adventure_rooms_recruit_floor_check check(recruit_floor between 1 and 50);
alter table online_room_boss_clears drop constraint online_room_boss_clears_floor_check, add constraint online_room_boss_clears_floor_check check(floor between 1 and 50);
drop function pg_temp.arc_change(text,text,text);
commit;
`
writeFileSync('server/arc50.sql',sql)
