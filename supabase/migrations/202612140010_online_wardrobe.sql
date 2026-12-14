begin;
set local lock_timeout='5s';
insert into public.online_catalog(key,category,grade,dur_max,def_bonus,gacha_pool) values
('armor_weave_heavy_d','armor','D',0,2,true),
('armor_weave_light_d','armor','D',0,1,true),
('armor_weave_wa_d','armor','D',0,1,true),
('armor_weave_special_d','armor','D',0,1,true),
('armor_weave_heavy_c','armor','C',0,4,true),
('armor_weave_light_c','armor','C',0,3,true),
('armor_weave_wa_c','armor','C',0,3,true),
('armor_weave_special_c','armor','C',0,3,true),
('armor_weave_heavy_b','armor','B',0,6,true),
('armor_weave_light_b','armor','B',0,5,true),
('armor_weave_wa_b','armor','B',0,5,true),
('armor_weave_special_b','armor','B',0,5,true),
('armor_weave_heavy_a','armor','A',0,9,true),
('armor_weave_light_a','armor','A',0,8,true),
('armor_weave_wa_a','armor','A',0,8,true),
('armor_weave_special_a','armor','A',0,8,true),
('armor_weave_heavy_s','armor','S',0,13,true),
('armor_weave_light_s','armor','S',0,12,true),
('armor_weave_wa_s','armor','S',0,12,true),
('armor_weave_special_s','armor','S',0,12,true),
('armor_weave_heavy_ss','armor','SS',0,13,true),
('armor_weave_light_ss','armor','SS',0,12,true),
('armor_weave_wa_ss','armor','SS',0,12,true),
('armor_weave_special_ss','armor','SS',0,12,true),
('armor_weave_heavy_sss','armor','SSS',0,17,true),
('armor_weave_light_sss','armor','SSS',0,16,true),
('armor_weave_wa_sss','armor','SSS',0,16,true),
('armor_weave_special_sss','armor','SSS',0,16,true)
on conflict(key) do update set grade=excluded.grade,def_bonus=excluded.def_bonus,gacha_pool=excluded.gacha_pool;

-- The gear field omits armor_ and retains star_ for variants.
create function public.online_woven_style(g jsonb) returns text
language sql immutable parallel safe set search_path=public,pg_temp as $$
 select case when g->>'armor'='true' then substring(g->>'armor_key' from '^(?:star_)?weave_(heavy|light|wa|special)_(?:d|c|b|a|s|ss|sss)$') end
$$;

-- Keep existing character rows, equipment instances and forging bonuses intact.
do $$
declare src text;fn text;
begin
 foreach fn in array array['online_character_attack_ms','online_move_step_ms','online_world_adventures','online_world_core'] loop
  select pg_get_functiondef(oid) into strict src from pg_proc where proname=fn and pronamespace='public'::regnamespace;
  if fn in ('online_character_attack_ms','online_move_step_ms') then
   if strpos(src,'/(online_equipment_haste(')=0 then raise exception 'Missing equipment haste in %',fn;end if;
   src:=replace(src,'/(online_equipment_haste(',
    $a$/(case when online_woven_style(c.gear)='light' then 1.02 else 1 end)/(online_equipment_haste($a$);
  else
   if strpos(src,'+c.growth[6]*.15')=0 then raise exception 'Missing critical chance in %',fn;end if;
   src:=replace(src,'+c.growth[6]*.15',$a$+c.growth[6]*.15+case when online_woven_style(c.gear)='wa' then 2 else 0 end$a$);
   if fn='online_world_adventures' then
    if strpos(src,'passive_heal:=passive_heal+sig.heal;')=0 then raise exception 'Missing weapon progression';end if;
    src:=replace(src,'passive_heal:=passive_heal+sig.heal;',
     $a$passive_heal:=passive_heal+sig.heal;
      if online_woven_style(c.gear)='special' then
       passive_heal:=passive_heal+greatest(1,round(least(n,(enemy->>'hp')::int)*.02)::int);
      end if;$a$);
   end if;
  end if;
  execute src;
 end loop;
end$$;
commit;
