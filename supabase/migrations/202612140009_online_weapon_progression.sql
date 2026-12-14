begin;
set local lock_timeout='5s';
insert into public.online_catalog(key,category,grade,dur_max,attack_min,attack_max,attack_range,weapon_type,shop_price,gacha_pool,skill) values
('w_forged_greatsword_ss','weapon','SS',275,34,65,1,'greatsword',null,true,'{"type":"greatsword","name":"旋風斬り","description":"周囲8マスを斬り、敵を1マス押し戻す。命中したモンスター1体につきHP10回復","color":16740978,"chargeSteps":100,"range":1,"multiplier":1.45,"sound":"skillGreatsword"}'),
('w_forged_lance_ss','weapon','SS',275,23,45,2,'lance',null,true,'{"type":"lance","name":"貫通突き","description":"東西南北各2マスを攻撃・攻撃力20%低下を3ターン","color":15779678,"chargeSteps":100,"range":2,"multiplier":1.35,"sound":"skillLance"}'),
('w_forged_dagger_ss','weapon','SS',275,15,29,1,'dagger',null,true,'{"type":"dagger","name":"零刻領域","description":"5ターン時間停止。終了時に正面を攻撃。背後なら先に敵最大HPの5%固定ダメージ、その後に通常攻撃2倍","color":12094719,"chargeSteps":100,"range":3,"multiplier":0,"sound":"clockTick"}'),
('w_forged_bow_ss','weapon','SS',275,26,51,7,'bow',null,true,'{"type":"bow","name":"穿ち矢","description":"前方7マス以内の敵1体を攻撃し、2ターンスタン","color":7657610,"chargeSteps":100,"range":7,"multiplier":1.8,"sound":"skillBow"}'),
('w_forged_handgun_c','weapon','C',175,5,12,2,'handgun',null,true,'{"type":"handgun","name":"五連射","description":"前方3マス以内の敵1体へ5発・生存時に防御10%低下を3ターン","color":16755808,"chargeSteps":100,"range":3,"multiplier":0.65,"sound":"skillHandgun"}'),
('w_forged_handgun_a','weapon','A',225,9,18,2,'handgun',null,true,'{"type":"handgun","name":"五連射","description":"前方3マス以内の敵1体へ5発・生存時に防御10%低下を3ターン","color":16755808,"chargeSteps":100,"range":3,"multiplier":0.65,"sound":"skillHandgun"}'),
('w_forged_handgun_ss','weapon','SS',275,14,27,2,'handgun',null,true,'{"type":"handgun","name":"五連射","description":"前方3マス以内の敵1体へ5発・生存時に防御10%低下を3ターン","color":16755808,"chargeSteps":100,"range":3,"multiplier":0.65,"sound":"skillHandgun"}'),
('w_forged_dual_sword_d','weapon','D',150,3,7,1,'dual_sword',null,true,'{"type":"dual_sword","name":"十字絶閃","description":"前方5マスを貫通する斬撃を3連発・各発は通常攻撃の1.5倍","color":16753135,"chargeSteps":100,"range":5,"multiplier":1.5,"sound":"skillDual"}'),
('w_forged_dual_sword_c','weapon','C',175,4,9,1,'dual_sword',null,true,'{"type":"dual_sword","name":"十字絶閃","description":"前方5マスを貫通する斬撃を3連発・各発は通常攻撃の1.5倍","color":16753135,"chargeSteps":100,"range":5,"multiplier":1.5,"sound":"skillDual"}'),
('w_forged_dual_sword_b','weapon','B',200,5,11,1,'dual_sword',null,true,'{"type":"dual_sword","name":"十字絶閃","description":"前方5マスを貫通する斬撃を3連発・各発は通常攻撃の1.5倍","color":16753135,"chargeSteps":100,"range":5,"multiplier":1.5,"sound":"skillDual"}'),
('w_forged_dual_sword_a','weapon','A',225,7,14,1,'dual_sword',null,true,'{"type":"dual_sword","name":"十字絶閃","description":"前方5マスを貫通する斬撃を3連発・各発は通常攻撃の1.5倍","color":16753135,"chargeSteps":100,"range":5,"multiplier":1.5,"sound":"skillDual"}'),
('w_forged_dual_sword_ss','weapon','SS',275,10,21,1,'dual_sword',null,true,'{"type":"dual_sword","name":"十字絶閃","description":"前方5マスを貫通する斬撃を3連発・各発は通常攻撃の1.5倍","color":16753135,"chargeSteps":100,"range":5,"multiplier":1.5,"sound":"skillDual"}'),
('w_forged_twin_daggers_d','weapon','D',150,3,6,1,'twin_daggers',null,true,'{"type":"dual_sword","name":"十字絶閃","description":"前方5マスを貫通する斬撃を3連発・各発は通常攻撃の1.5倍","color":16753135,"chargeSteps":100,"range":5,"multiplier":1.5,"sound":"skillDual"}'),
('w_forged_twin_daggers_c','weapon','C',175,4,8,1,'twin_daggers',null,true,'{"type":"dual_sword","name":"十字絶閃","description":"前方5マスを貫通する斬撃を3連発・各発は通常攻撃の1.5倍","color":16753135,"chargeSteps":100,"range":5,"multiplier":1.5,"sound":"skillDual"}'),
('w_forged_twin_daggers_b','weapon','B',200,5,10,1,'twin_daggers',null,true,'{"type":"dual_sword","name":"十字絶閃","description":"前方5マスを貫通する斬撃を3連発・各発は通常攻撃の1.5倍","color":16753135,"chargeSteps":100,"range":5,"multiplier":1.5,"sound":"skillDual"}'),
('w_forged_twin_daggers_a','weapon','A',225,6,12,1,'twin_daggers',null,true,'{"type":"dual_sword","name":"十字絶閃","description":"前方5マスを貫通する斬撃を3連発・各発は通常攻撃の1.5倍","color":16753135,"chargeSteps":100,"range":5,"multiplier":1.5,"sound":"skillDual"}'),
('w_forged_twin_daggers_s','weapon','S',250,7,15,1,'twin_daggers',null,true,'{"type":"dual_sword","name":"十字絶閃","description":"前方5マスを貫通する斬撃を3連発・各発は通常攻撃の1.5倍","color":16753135,"chargeSteps":100,"range":5,"multiplier":1.5,"sound":"skillDual"}'),
('w_forged_twin_daggers_ss','weapon','SS',275,9,18,1,'twin_daggers',null,true,'{"type":"dual_sword","name":"十字絶閃","description":"前方5マスを貫通する斬撃を3連発・各発は通常攻撃の1.5倍","color":16753135,"chargeSteps":100,"range":5,"multiplier":1.5,"sound":"skillDual"}')
on conflict(key) do nothing;
update online_catalog c set grade=v.grade, attack_min=v.lo, attack_max=v.hi,element=v.element from (values
('w_katana_iron','D',6,13,null),
('w_katana_mist','C',8,16,null),
('w_katana_moon','B',10,21,null),
('w_katana_sun','A',13,26,null),
('w_katana_dragon','S',16,31,null),
('w_katana_sky','SS',20,38,null),
('w_katana_divine','SSS',24,46,null),
('w_katana_fire','B',10,21,'fire'),
('w_katana_water','B',10,21,'water'),
('w_katana_thunder','B',10,21,'thunder'),
('w_katana_ice','B',10,21,'ice'),
('w_secret_ember','S',17,33,'fire'),
('w_secret_tide','S',21,42,'water'),
('w_secret_storm','S',19,37,'thunder'),
('w_secret_frost','S',12,24,'ice'),
('w_secret_solar','S',11,22,'fire'),
('w_hero_sword','SSS',42,80,null),
('w_dagger_fire','B',8,16,'fire'),
('w_dagger_water','B',8,16,'water'),
('w_dagger_thunder','B',8,16,'thunder'),
('w_dagger_ice','B',8,16,'ice'),
('w_longsword_fire','B',11,22,'fire'),
('w_longsword_water','B',11,22,'water'),
('w_longsword_thunder','B',11,22,'thunder'),
('w_longsword_ice','B',11,22,'ice'),
('w_bow_fire','A',17,34,'fire'),
('w_bow_water','A',17,34,'water'),
('w_bow_thunder','A',17,34,'thunder'),
('w_bow_ice','A',17,34,'ice'),
('w_dual_sword_fire','S',8,17,'fire'),
('w_dual_sword_water','S',8,17,'water'),
('w_dual_sword_thunder','S',8,17,'thunder'),
('w_dual_sword_ice','S',8,17,'ice'),
('w_handgun_fire','B',7,15,'fire'),
('w_handgun_water','B',7,15,'water'),
('w_handgun_thunder','B',7,15,'thunder'),
('w_handgun_ice','B',7,15,'ice'),
('w_iron_dagger','D',4,10,null),
('w_shadow_stiletto','C',6,13,null),
('w_sawtooth_dirk','B',8,16,null),
('w_moon_fang','A',10,20,null),
('w_assassin_requiem','S',12,24,null),
('w_soldier_blade','D',6,14,null),
('w_knight_sword','C',8,17,null),
('w_rune_saber','B',11,22,null),
('w_paladin_edge','A',14,27,null),
('w_black_oath','S',17,33,null),
('w_iron_pike','D',7,15,null),
('w_royal_spear','C',9,19,null),
('w_bone_lance','B',12,24,null),
('w_drill_lance','A',15,30,null),
('w_dragon_lance','S',19,37,null),
('w_hunter_bow','D',8,17,null),
('w_composite_bow','C',10,21,null),
('w_blackwood_bow','B',13,27,null),
('w_royal_bow','A',17,34,null),
('w_siege_arbalest','S',21,42,null),
('w_blackpowder_handgun','D',4,9,null),
('w_rusted_greatsword','D',9,19,null),
('w_executioner_blade','C',12,24,null),
('w_titan_cleaver','B',16,32,null),
('w_holy_greatsword','A',21,41,null),
('w_grand_breaker','S',27,52,null),
('w_hw_candy','C',8,17,null),
('w_hw_lantern','B',12,24,'ice'),
('w_hw_bat','A',17,34,null),
('w_hw_coffin','A',21,41,'fire'),
('w_hw_harvest','S',17,33,'fire'),
('w_hw_emedral','SSS',32,63,'ice'),
('w_light_katana_c','A',13,26,'light'),
('w_dark_katana_c','A',13,26,'dark'),
('w_light_katana_b','B',10,21,'light'),
('w_dark_katana_b','B',10,21,'dark'),
('w_light_longsword_s','S',17,33,'light'),
('w_dark_longsword_s','S',17,33,'dark'),
('w_light_bow_s','S',21,42,'light'),
('w_dark_bow_s','S',21,42,'dark'),
('w_light_lance_s','S',19,37,'light'),
('w_dark_lance_s','S',19,37,'dark'),
('w_light_dagger_s','S',12,24,'light'),
('w_dark_dagger_s','S',12,24,'dark'),
('w_light_handgun_s','S',11,22,'light'),
('w_dark_handgun_s','S',11,22,'dark'),
('w_light_dagger_d','B',8,16,'light'),
('w_dark_dagger_d','B',8,16,'dark'),
('w_light_longsword_c','A',14,27,'light'),
('w_dark_longsword_c','A',14,27,'dark'),
('w_light_longsword_b','B',11,22,'light'),
('w_dark_longsword_b','B',11,22,'dark'),
('w_light_bow_a','A',17,34,'light'),
('w_dark_bow_a','A',17,34,'dark'),
('w_light_dual_sword_s','S',8,17,'light'),
('w_dark_dual_sword_s','S',8,17,'dark'),
('w_light_handgun_c','A',9,18,'light'),
('w_dark_handgun_c','A',9,18,'dark'),
('w_light_handgun_b','B',7,15,'light'),
('w_dark_handgun_b','B',7,15,'dark'),
('w_light_lance_b','B',12,24,'light'),
('w_dark_lance_b','B',12,24,'dark'),
('w_light_greatsword_a','A',21,41,'light'),
('w_dark_greatsword_a','A',21,41,'dark'),
('w_light_bow_sss','SSS',32,63,'light'),
('w_dark_bow_sss','SSS',32,63,'dark'),
('w_wind_d','B',11,22,'wind'),
('w_wind_c','A',14,27,'wind'),
('w_wind_b','B',11,22,'wind'),
('w_wind_a','A',14,27,'wind'),
('w_wind_s','S',17,33,'wind'),
('w_wind_ss','SS',21,40,'wind'),
('w_wind_sss','SSS',26,49,'wind'),
('w_astral_dagger','SSS',18,35,null),
('w_astral_lance','SSS',29,55,null),
('w_astral_handgun','SSS',17,33,null),
('w_astral_dual_sword','SSS',13,26,null),
('w_astral_twin_daggers','SSS',11,22,null),
('w_forged_greatsword_ss','SS',34,65,null),
('w_forged_lance_ss','SS',23,45,null),
('w_forged_dagger_ss','SS',15,29,null),
('w_forged_bow_ss','SS',26,51,null),
('w_forged_handgun_c','C',5,12,null),
('w_forged_handgun_a','A',9,18,null),
('w_forged_handgun_ss','SS',14,27,null),
('w_forged_dual_sword_d','D',3,7,null),
('w_forged_dual_sword_c','C',4,9,null),
('w_forged_dual_sword_b','B',5,11,null),
('w_forged_dual_sword_a','A',7,14,null),
('w_forged_dual_sword_ss','SS',10,21,null),
('w_forged_twin_daggers_d','D',3,6,null),
('w_forged_twin_daggers_c','C',4,8,null),
('w_forged_twin_daggers_b','B',5,10,null),
('w_forged_twin_daggers_a','A',6,12,null),
('w_forged_twin_daggers_s','S',7,15,null),
('w_forged_twin_daggers_ss','SS',9,18,null)) v(key,grade,lo,hi,element) where c.key=v.key and c.category='weapon';


-- The grade roll is independent of the number of weapons in a grade.
create or replace function public.online_weapon_reward(f int,boss boolean)
returns online_catalog language plpgsql set search_path=public,pg_temp as $$
declare r float:=random(); item online_catalog; tier text;
begin
 tier:=case
 when f<=3 then case when r<(case when boss then .10 else .02 end) then 'B' when r<.40 then 'C' else 'D' end
 when f<=6 then case when r<(case when boss then .10 else .02 end) then 'A' when r<.45 then 'B' else 'C' end
 when f<=10 then case when r<(case when boss then .10 else .02 end) then 'S' when r<.45 then 'A' else 'B' end
 when f<=15 then case when r<(case when boss then .08 else .015 end) then 'SS' when r<.45 then 'S' else 'A' end
 when f<=25 then case when r<(case when boss then .01 else .001 end) then 'SSS' when r<.35 then 'SS' else 'S' end
 else case when r<(case when boss then .03 else .005 end) then 'SSS' else 'SS' end end;
 select * into strict item from online_catalog where category='weapon' and grade=tier and gacha_pool order by random() limit 1;
 return item;
end$$;
revoke all on function online_weapon_reward(int,boolean) from public,anon,authenticated;

create or replace function public.online_signature_crit(k text)
returns int language sql immutable set search_path=public,pg_temp as $$
 select case when k='w_wind_d' then 1 when k='w_wind_c' then 2 when k='w_forged_handgun_a' then 3 when k='w_forged_twin_daggers_b' then 2
 when k='w_secret_tide' then 4 when k in ('w_handgun_fire','w_handgun_water','w_handgun_thunder','w_handgun_ice','w_secret_solar') then 8 else 0 end
$$;

-- Distinct state from the rolled A-Z passive. Follow-ups never recursively trigger on-hit effects.
create or replace function public.online_signature_hit(k text,typ text,enemy jsonb,amount int,runtime jsonb,first_hit boolean,
 stamp bigint,dist int,facing text,actor uuid,revision bigint,
 out damage int,out state jsonb,out target jsonb,out heal int,out pulses jsonb)
returns record language plpgsql set search_path=public,pg_temp as $$
declare
 hits int:=coalesce((runtime->>'sigHits')::int,0);
 chain int:=coalesce((runtime->>'sigChain')::int,0);
 boss boolean:=coalesce((enemy->>'boss')::boolean,false);
 back boolean:=enemy->>'dir'=facing;
 bonus int:=0;rate int:=0;area text;extra int:=0;each_hit jsonb;
begin
 state:=runtime;target:=enemy;damage:=amount;heal:=0;pulses:='[]';
 if amount<=0 then return;end if;
 if first_hit and (typ='handgun' or k in ('w_forged_dual_sword_a','w_astral_dual_sword','w_forged_greatsword_ss',
 'w_forged_bow_ss','w_forged_dual_sword_ss','w_katana_divine','w_light_bow_sss','w_hw_emedral','w_grand_breaker')) then
  hits:=(hits+1)%60;
  chain:=case when (k='w_astral_dual_sword' or runtime->>'sigTarget'=enemy->>'id')
    and stamp-coalesce((runtime->>'sigAt')::bigint,0)<=2000 then least(5,chain+1) else 0 end;
  state:=state||jsonb_build_object('sigHits',hits,'sigTarget',enemy->>'id','sigChain',chain,'sigAt',stamp);
 end if;
 if typ='dagger' and back then bonus:=25+case k when 'w_forged_dagger_ss' then 35 when 'w_secret_frost' then 15 else 0 end;
 elsif typ='bow' then bonus:=least(6,greatest(dist-1,0))*5;
 elsif typ='handgun' or k='w_forged_dual_sword_a' then bonus:=least(4,chain)*5;
 elsif k='w_forged_twin_daggers_s' and back then bonus:=20;
 elsif k='w_astral_lance' and not first_hit then bonus:=20;end if;
 damage:=round(amount*(1+bonus/100.0));
 if typ='twin_daggers' then
  rate:=case k when 'w_astral_twin_daggers' then 6 when 'w_forged_twin_daggers_ss' then 4 else 2 end;
  heal:=greatest(1,round(least(damage,(enemy->>'hp')::int)*rate/100.0)::int);
 elsif k='w_hero_sword' then heal:=10;end if;
 if k='w_dark_bow_sss' then
  if boss then target:=target||jsonb_build_object('weaponSlowUntil',stamp+1000,'weaponSlowPercent',30);
  else target:=target||jsonb_build_object('nextMoveAt',greatest(stamp+1000,(enemy->>'nextMoveAt')::bigint));end if;
 elsif k='w_hw_emedral' and hits%2=0 and not enemy?'iceSeal' then
  target:=target||jsonb_build_object('iceSeal',true,'sealUntil',stamp+5000,'nextMoveAt',greatest(stamp+1000,(enemy->>'nextMoveAt')::bigint),
    'nextAttackAt',greatest(stamp+1000,(enemy->>'nextAttackAt')::bigint));
 end if;
 each_hit:=jsonb_build_object('actor',actor,'target',enemy->>'id','warpRevision',revision,'x',enemy->'x','y',enemy->'y');
 if typ in ('dual_sword','twin_daggers') then
  pulses:=pulses||jsonb_build_array(each_hit||jsonb_build_object('id',gen_random_uuid(),'code','second','damage',damage,'due',stamp+110));
 end if;
 if k='w_forged_twin_daggers_a' then
  for i in 1..3 loop
   pulses:=pulses||jsonb_build_array(each_hit||jsonb_build_object('id',gen_random_uuid(),'code','poison','damage',greatest(1,round(damage*.15)),'due',stamp+i*500));
  end loop;
 elsif k='w_forged_greatsword_ss' and hits%3=0 then area:='shock';extra:=50;
 elsif k='w_forged_handgun_ss' and hits%5=0 then area:='blast';extra:=70;
 elsif k='w_forged_dual_sword_ss' and hits%6=0 then area:='cross';extra:=80;
 elsif k='w_katana_divine' and hits%5=0 then area:='tornado';extra:=80;
 elsif k='w_light_bow_sss' and hits%4=0 then area:='rain';extra:=100;
 elsif k='w_astral_handgun' and hits%6=0 then area:='meteor';extra:=90;
 elsif k='w_forged_bow_ss' and hits%4=0 then extra:=100;
 elsif k='w_astral_dagger' and random()<.25 then extra:=100;end if;
 if extra>0 then
  pulses:=pulses||jsonb_build_array(each_hit||jsonb_build_object('id',gen_random_uuid(),'code',coalesce(area,'follow'),
   'area',area is not null,'damage',greatest(1,round(damage*extra/100.0)),'due',stamp+180));
 end if;
end$$;
revoke all on function online_signature_hit(text,text,jsonb,int,jsonb,boolean,bigint,int,text,uuid,bigint) from public,anon,authenticated;


-- Keep non-weapon rewards unchanged, including consumables, shields and egg reservations.
create or replace function public.online_ranked_reward(f int,previous_item online_catalog,boss boolean)
returns online_catalog language sql set search_path=public,pg_temp as $$
 select case when previous_item.category='weapon' then online_weapon_reward(f,boss) else previous_item end
$$;
revoke all on function online_ranked_reward(int,online_catalog,boolean) from public,anon,authenticated;

create function pg_temp.weapon_patch(fn text,needle text,sub text) returns void language plpgsql as $$
declare src text;
begin
 select pg_get_functiondef(oid) into strict src from pg_proc where pronamespace='public'::regnamespace and proname='online_'||fn;
 src:=replace(src,chr(13),'');
 needle:=replace(needle,chr(13),'');
 sub:=replace(sub,chr(13),'');
 if strpos(src,needle)=0 then raise exception 'Weapon migration: missing anchor in %: %',fn,needle;end if;
 execute replace(src,needle,sub);
end$$;

select pg_temp.weapon_patch('floor_kill','else reward:=online_floor_gear(false);end if;',
 'else reward:=online_floor_gear(false);end if; reward:=online_ranked_reward(floor_no,reward,false);');
select pg_temp.weapon_patch('roll_boss_chest_loot','online_boss_chest_gear(floor_no,true)','online_weapon_reward(floor_no,true)');
select pg_temp.weapon_patch('roll_boss_chest_loot','online_boss_chest_gear(floor_no,false)','online_ranked_reward(floor_no,online_boss_chest_gear(floor_no,false),true)');
select pg_temp.weapon_patch('floor_chest','online_floor_gear(true)','online_weapon_reward(1,false)');
select pg_temp.weapon_patch('snow_interact','online_snow_gear(true)','online_weapon_reward(2,false)');
select pg_temp.weapon_patch('magma_interact','online_magma_gear(true)','online_weapon_reward(3,false)');
select pg_temp.weapon_patch('storm_interact','online_storm_gear(true)','online_weapon_reward(4,false)');
select pg_temp.weapon_patch('dark_interact','online_dark_gear(true)','online_weapon_reward(5,false)');
select pg_temp.weapon_patch('sakura_interact','online_boss_chest_gear(6,true)','online_weapon_reward(6,false)');
select pg_temp.weapon_patch('element_interact','online_boss_chest_gear(m.floor,true)','online_weapon_reward(m.floor,false)');

select pg_temp.weapon_patch('critical_chance',$a$weapon_type='dagger'$a$,$a$weapon_type in ('dagger','katana')$a$);
select pg_temp.weapon_patch('world_core','online_critical_chance(combat.weapon_type,c.weapon_passive)','online_critical_chance(combat.weapon_type,c.weapon_passive)+online_signature_crit(combat.key)');
select pg_temp.weapon_patch('world_core','if training_critical then training_damage:=online_critical_damage(training_damage,combat.weapon_type);end if;',
 $a$training_damage:=case when training_critical then online_critical_damage(training_damage,combat.weapon_type) else training_damage end
 +case when combat.weapon_type in ('dual_sword','twin_daggers') then training_damage else 0 end;$a$);
select pg_temp.weapon_patch('character_attack_ms','*1.15/', $a$*1.15/(case w.key when 'w_wind_sss' then 1.15 when 'w_forged_dual_sword_b' then 1.02
 when 'w_astral_dual_sword' then case when (c.weapon_passive_state->>'sigAt')::bigint>=online_adventure_now_ms()-2000 then
 1+.05*coalesce((c.weapon_passive_state->>'sigChain')::int,0) else 1 end else 1 end)/$a$);

select pg_temp.weapon_patch('world_adventures','declare uid uuid', 'declare sig record; uid uuid');
select pg_temp.weapon_patch('world_adventures',$a$cat.element='wind'$a$,'cat.element is not null');
select pg_temp.weapon_patch('world_adventures',$a$::int-(enemy->>'def')::int);end if;$a$,
 $a$::int-floor((enemy->>'def')::int*case keytext when 'w_forged_lance_ss' then .85 when 'w_secret_storm' then .92 else 1 end)::int);end if;$a$);
select pg_temp.weapon_patch('world_adventures','online_critical_chance(cat.weapon_type,c.weapon_passive)','online_critical_chance(cat.weapon_type,c.weapon_passive)+online_signature_crit(keytext)');
select pg_temp.weapon_patch('world_adventures',$a$if c.weapon_passive is not null and action in ('attack','skill') and n>0 then$a$,
 $a$if action='attack' and n>0 and cat.weapon_type is not null then
  select * into sig from online_signature_hit(keytext,attack_type,enemy,n,passive_runtime,passive_first,passive_at,
   abs(wx)+abs(wy),kind,c.id,member.boss_warp_revision);
  n:=sig.damage;enemy:=sig.target;passive_runtime:=sig.state;
  if keytext='w_grand_breaker' and (passive_runtime->>'sigHits')::int%3=0 and not coalesce((enemy->>'boss')::boolean,false)
   and not online_adventure_blocked(member.x+wx+dx,member.y+wy+dy,member.floor,s)
   and not exists(select 1 from jsonb_array_elements(items) z where (z->>'hp')::int>0 and (z->>'x')::int=member.x+wx+dx and (z->>'y')::int=member.y+wy+dy)
   then enemy:=enemy||jsonb_build_object('x',member.x+wx+dx,'y',member.y+wy+dy);end if;
 end if;
 if c.weapon_passive is not null and action in ('attack','skill') and n>0 then$a$);
select pg_temp.weapon_patch('world_adventures','if n>0 and passive_echo>0 and c.weapon_passive',
 $a$if n>0 and action='attack' and cat.weapon_type is not null then
  passive_heal:=passive_heal+sig.heal;
  if sig.pulses<>'[]'::jsonb and jsonb_array_length(coalesce(s->'weaponEchoes','[]'))+jsonb_array_length(sig.pulses)<=64 then
   s:=s||jsonb_build_object('weaponEchoes',coalesce(s->'weaponEchoes','[]')||sig.pulses);
  end if;
 end if;
 if n>0 and passive_echo>0 and c.weapon_passive$a$);
select pg_temp.weapon_patch('weapon_echo_tick',$a$if code='S' then
    if enemy->>'id'=pulse->>'target' or$a$,
 $a$if code='S' or pulse->>'area'='true' then
    if code='cross' and x<>(pulse->>'x')::int and y<>(pulse->>'y')::int then continue;end if;
    if (code='S' and enemy->>'id'=pulse->>'target') or$a$);

-- Apply sword protection to combat damage only (not scripted HP changes).
create function public.online_blade_guard(n int,g jsonb) returns int language sql immutable set search_path=public,pg_temp as $$
 select case when n>0 and g->>'weapon'='true' and regexp_replace(g->>'weapon_key','^star_','') in ('w_secret_ember','w_longsword_fire','w_longsword_water','w_longsword_thunder','w_longsword_ice','w_soldier_blade','w_knight_sword','w_rune_saber','w_paladin_edge','w_black_oath','w_hw_candy','w_hw_harvest','w_light_longsword_s','w_dark_longsword_s','w_light_longsword_c','w_dark_longsword_c','w_light_longsword_b','w_dark_longsword_b','w_wind_d','w_wind_c','w_wind_b','w_wind_a','w_wind_s','w_wind_ss','w_wind_sss')
 then greatest(1,round(n*case when g->>'weapon_key' like '%w_secret_ember' then .90 else .95 end)::int) else n end
$$;
do $$
declare fn text; src text;
begin
 foreach fn in array array['enemy_step_cached','enemy_step_state','adventure_tick','snow_tick','magma_tick','storm_tick','dark_tick','sakura_tick','element_tick'] loop
  select pg_get_functiondef(oid) into strict src from pg_proc where pronamespace='public'::regnamespace and proname='online_'||fn;
  if fn like 'enemy_step%' then
   src:=replace(src,$a$(e->>'atk')::int$a$,$a$(case when (e->>'sealUntil')::bigint>nowms then round((e->>'atk')::int*.7)::int else (e->>'atk')::int end)$a$);
  elsif fn='snow_tick' then
   src:=replace(src,$a$(e->>'atk')::int$a$,$a$(case when (e->>'sealUntil')::bigint>stamp then round((e->>'atk')::int*.7)::int else (e->>'atk')::int end)$a$);
  else
   src:=replace(src,$a$(enemy->>'atk')::int$a$,$a$(case when (enemy->>'sealUntil')::bigint>stamp then round((enemy->>'atk')::int*.7)::int else (enemy->>'atk')::int end)$a$);
  end if;
  execute replace(replace(src,'online_growth_guard(online_weapon_guard_damage(','online_growth_guard(online_blade_guard(online_weapon_guard_damage('),'weapon_passive,weapon_passive_state),growth)','weapon_passive,weapon_passive_state),gear),growth)');
 end loop;
end$$;
commit;
