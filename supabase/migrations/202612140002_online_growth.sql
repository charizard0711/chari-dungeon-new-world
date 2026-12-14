begin;
set local lock_timeout='5s';
-- STR, DEX, VIT, DEF, INT, LUK. Points are derived, including levels earned before this release.
alter table public.online_characters add column growth int[] not null default '{0,0,0,0,0,0}'
 check (array_dims(growth)='[1:6]' and array_position(growth,null) is null and 0<=all(growth) and 100>=all(growth));
create function public.online_growth_hp(xp int,g int[]) returns int language sql immutable as $$
 select xp/20+3*g[3]
$$;
create function public.online_growth_hit(amount int,g int[],skill boolean) returns int language sql immutable as $$
 select round(amount*(1+g[1]*.005)*(case when skill then 1+g[5]*.007 else 1 end))::int
$$;
create function public.online_growth_guard(amount int,g int[]) returns int language sql immutable as $$
 select case when amount>0 then greatest(1,round(amount*(1-g[4]*.002))::int) else amount end
$$;
create function public.online_allocate_growth(a text,p jsonb) returns void
language plpgsql set search_path=public,pg_temp as $$
declare c online_characters; loc text; g int[]; i int; cost int:=0; lv int; total int:=0;
begin
 if auth.uid() is null or coalesce((auth.jwt()->>'is_anonymous')::boolean,true) then raise exception 'ログインしてください。';end if;
 perform online_lock_action(a);
 select character_id,location into c.id,loc from online_presence where user_id=auth.uid() for update;
 select * into c from online_characters where id=c.id and user_id=auth.uid() for update;
 if c.id is null or c.id::text is distinct from p->>'id' or c.hp<=0 then raise exception 'キャラクターを確認してください。';end if;
 if to_jsonb(c.growth) is distinct from p->'previous' then raise exception '割り振りが更新されました。開き直してください。';end if;
 lv:=1+c.adventure_xp/20;
 if a='growth_reset' then
  if loc is distinct from 'town' or c.gold<1000 or c.growth='{0,0,0,0,0,0}' then raise exception '振り直しには町で1,000Gが必要です。';end if;
  cost:=1000;g:='{0,0,0,0,0,0}';
 else
  if jsonb_typeof(p->'points') is distinct from 'array' or jsonb_array_length(p->'points')<>6 then raise exception 'ポイントが不正です。';end if;
  for i in 1..6 loop
   if coalesce(p->'points'->>(i-1),'') !~ '^[0-9]{1,3}$' then raise exception 'ポイントが不正です。';end if;
   g[i]:=(p->'points'->>(i-1))::int;
   if g[i]<c.growth[i] or g[i]>100 then raise exception '割り振りの範囲外です。';end if;
   total:=total+g[i];
  end loop;
  if total>3*(lv-1)+5*(lv/10) then raise exception 'ポイントが不足しています。';end if;
 end if;
 update online_characters set growth=g,gold=gold-cost,
 hp=least(hp,online_equipment_hp(gear)+online_growth_hp(adventure_xp,g)) where id=c.id;
end$$;
revoke all on function online_allocate_growth(text,jsonb),online_growth_hp(int,int[]),online_growth_hit(int,int[],boolean),online_growth_guard(int,int[]) from public,anon,authenticated;

-- Modify the installed handlers in place without replacing newer floor logic.
do $patch$
declare f record; d text; patched int:=0; guards int:=0;
begin
 for f in select oid,proname from pg_proc where pronamespace='public'::regnamespace
 and proname like 'online_%' and (prosrc like '%online_equipment_hp(%' or prosrc like '%hp-online_weapon_guard_damage(%'
 or proname in ('online_world','online_town_metadata','online_character_attack_ms','online_world_pre_railway','online_dark_walk','online_storm_walk','online_side_event_mimic_tick')) loop
  d:=pg_get_functiondef(f.oid);
  if f.proname='online_allocate_growth' then continue;end if;
  if d like '%online_equipment_hp(%' then
   patched:=patched+1;
   d:=replace(d,'online_equipment_hp((select gear from online_characters where id=cid))','(select online_equipment_hp(gear)+online_growth_hp(adventure_xp,growth) from online_characters where id=cid)');
   d:=regexp_replace(d,'online_equipment_hp\((c|new|ch)\.gear\)','(online_equipment_hp(\1.gear)+online_growth_hp(\1.adventure_xp,\1.growth))','g');
   d:=replace(d,'online_equipment_hp(new_gear)','(online_equipment_hp(new_gear)+online_growth_hp(c.adventure_xp,c.growth))');
   if f.proname<>'online_character_hp_max' then
    d:=regexp_replace(d,'online_equipment_hp\(gear(\|\|jsonb_build_object\([^()]*\))?\)','(\&+online_growth_hp(adventure_xp,growth))','g');
   end if;
  end if;
  if d like '%hp-online_weapon_guard_damage(%' then
   guards:=guards+1;
   d:=replace(replace(d,'hp-online_weapon_guard_damage(','hp-online_growth_guard(online_weapon_guard_damage('),'weapon_passive,weapon_passive_state))','weapon_passive,weapon_passive_state),growth))');
  end if;
  case f.proname
   when 'online_room_hud_roster' then
    d:=replace(d,'''floor'',m.floor',$a$ 'floor',m.floor,'spiritElement',c.spirit_element,
    'invulnerableUntil',coalesce(extract(epoch from c.invulnerable_until)*1000,0)::bigint,
    'invisibleUntil',coalesce(extract(epoch from c.invisible_until)*1000,0)::bigint$a$);
   when 'online_world' then
    d:=replace(d,'if action=''cast_panel_skill'' then',$a$if action in ('growth_save','growth_reset') then
     perform online_allocate_growth(action,payload);
     result:=online_world_pre_placed_panels('poll','{}');
     if result#>>'{active,id}' is null then raise exception '通信中です。もう一度お試しください。';end if;
    elsif action='cast_panel_skill' then$a$);
    d:=replace(d,'return result;',$a$if result#>>'{active,id}' is not null then
      result:=jsonb_set(result,'{active,growth}',(select to_jsonb(growth) from online_characters where id=(result#>>'{active,id}')::uuid));
    end if;
    return result;$a$);
   when 'online_town_metadata' then d:=replace(d,'''location'', ''town'', ''warehouse''','''growth'',character.growth,''location'', ''town'', ''warehouse''');
   when 'online_character_attack_ms' then d:=replace(d,'*1.15/','*1.15/(1+c.growth[2]*.003)/');
   when 'online_world_core' then
    d:=replace(d,'if not is_skill and hit_target and training_damage>0','training_damage:=online_growth_hit(training_damage,c.growth,is_skill); if not is_skill and hit_target and training_damage>0');
    d:=replace(d,'online_critical_chance(combat.weapon_type,c.weapon_passive);','online_critical_chance(combat.weapon_type,c.weapon_passive)+c.growth[6]*.15;');
   when 'online_world_adventures' then
    d:=replace(d,'passive_echo:=0;','n:=online_growth_hit(n,c.growth,action in (''skill'',''spirit_skill'')); passive_echo:=0;');
    d:=replace(d,'online_critical_chance(cat.weapon_type,c.weapon_passive);','online_critical_chance(cat.weapon_type,c.weapon_passive)+c.growth[6]*.15;');
   when 'online_world_pre_railway' then d:=replace(replace(d,'hp-online_wind_received_damage(','hp-online_growth_guard(online_wind_received_damage('),'online_enemy_attack_element(e),gear))where id=c.id','online_enemy_attack_element(e),gear),growth))where id=c.id');
   when 'online_dark_walk','online_storm_walk' then d:=regexp_replace(d,'hp-(online_spirit_damage\([^()]+\))','hp-online_growth_guard(\1,growth)','g');
   when 'online_side_event_mimic_tick' then d:=replace(d,'c.hp-8)','c.hp-online_growth_guard(8,c.growth))');
   else null;
  end case;
  if d=pg_get_functiondef(f.oid) then raise exception 'Growth patch missing %',f.proname;end if;
  execute d;
 end loop;
 if patched<17 or guards<9 then raise exception 'Missing growth rules % %',patched,guards;end if;
end $patch$;
commit;
