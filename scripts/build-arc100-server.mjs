import {readFileSync,writeFileSync} from 'node:fs'
const get=f=>JSON.parse(readFileSync('src/online/adventure/'+f+'.json','utf8'))
import {extraSpecs as specs} from './arc100-worlds.mjs'
const plans=get('arcMaps').filter(p=>p.floor>50&&p.floor<=100)
if(plans.length!==50)throw Error("Run build-arc50 first")
const patterns=specs.map(s=>s.pattern)
const list=fn=>specs.map(fn).join('\n')
const changes=[]
function replace(fn,from,to){
 changes.push("select pg_temp.arc_change('online_"+fn+"',$before$"+from+"$before$,$after$"+to+"$after$);")
}
const cases=(fn,last,field)=>replace(fn,"when 50 then '"+last+"' end","when 50 then '"+last+"'\n"+list(s=>"when "+s.floor+" then '"+field(s)+"'")+" end")
cases('area_boss_id','umbriel_lord',s=>s.boss)
cases('boss_chest_id','umbriel_reward',s=>s.prefix+'_reward')
cases('deep_rail_prefix','umbriel_',s=>s.prefix+'_')
replace('world_pre_board',"'umbriel_reward')","'umbriel_reward',"+specs.map(s=>"'"+s.prefix+"_reward'").join(',')+")")
replace('board_room_floor','generate_series(2,50)','generate_series(2,100)')
replace('element_advance','between 7 and 49','between 7 and 99')
replace('adventure_board','case when online_element_plan(50) is not null then online_room_boss_cleared(r.id,50)','case when online_element_plan(100) is not null then online_room_boss_cleared(r.id,100)')
for(const [a,b] of [['online_element_plan(50)','online_element_plan(100)'],['online_room_boss_cleared(room.id,50)','online_room_boss_cleared(room.id,100)'],['第50層','第100層']])replace('world_adventures',a,b)
replace('impact_warning','f between 31 and 50','f between 31 and 100')
replace('reserve_boss_chest_egg','floor_no between 31 and 50','floor_no between 31 and 100')
replace('element_tick','when 30 then (array',list(s=>"when "+s.floor+" then (array['"+s.skill+"','"+s.device+"の一閃','"+s.quest+"'])[pattern+1]")+'\n       when 30 then (array')
replace('element_tick',"when 'prism_whelp'",list(s=>"when '"+s.scout+"' then '"+s.low+"撃' when '"+s.guard+"' then '"+s.high+"撃'")+"\n      when 'prism_whelp'")
replace('summit_pattern','when pattern=0 then u+v<=1 or case f','when pattern=0 then u+v<=1 or case f\n'+list((s,i)=>'when '+s.floor+' then '+patterns[i]))
replace('summit_pattern','when pattern=2 then case f','when pattern=2 then case f\n'+list((s,i)=>'when '+s.floor+' then '+['u+v<=3 or u+v=6','u*v=0 and u+v<=6 or u=v and u<=2','greatest(u,v)<=2 or u=v and u<=6','u+v<=1 or u*u+v*v between 8 and 18','u+v<=2 or a=b or u+v=5'][i%5]))
const sql=`begin;
insert into online_adventure_config(id,data) values
${plans.map(p=>"('floor"+p.floor+"',$map$"+JSON.stringify(p)+"$map$::jsonb)").join(',\n')}
on conflict(id) do update set data=excluded.data;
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
  code:=regexp_replace(code,'between ([2357]) and 50\\M','between \\1 and 100','g');
  if fn.proname in ('online_floor_kill','online_place_panel','online_group_boss_test_warp','online_distribute_xp') then
   code:=replace(code,'between 1 and 50','between 1 and 100');
  end if;
  code:=replace(code,'47,48,49,50 then','47,48,49,50,${specs.map(s=>s.floor).join(',')} then');
  execute code;
 end loop;
end$extend$;
${changes.join('\n')}
alter table online_adventure_element drop constraint online_adventure_element_floor_no_check, add constraint online_adventure_element_floor_no_check check(floor_no between 7 and 100);
alter table online_adventure_rooms drop constraint online_adventure_rooms_recruit_floor_check, add constraint online_adventure_rooms_recruit_floor_check check(recruit_floor between 1 and 100);
alter table online_room_boss_clears drop constraint online_room_boss_clears_floor_check, add constraint online_room_boss_clears_floor_check check(floor between 1 and 100);
drop function pg_temp.arc_change(text,text,text);
commit;
`
writeFileSync('server/arc100.sql',sql)
