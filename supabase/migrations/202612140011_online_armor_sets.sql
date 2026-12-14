insert into public.online_catalog(key,category,grade,def_bonus,dur_max,shop_price,gacha_pool) values
('boots_weave_heavy_d','boots','D',1,0,null,true),
('boots_weave_light_d','boots','D',1,0,null,true),
('boots_weave_wa_d','boots','D',1,0,null,true),
('boots_weave_special_d','boots','D',1,0,null,true),
('boots_weave_heavy_c','boots','C',2,0,null,true),
('boots_weave_light_c','boots','C',2,0,null,true),
('boots_weave_wa_c','boots','C',2,0,null,true),
('boots_weave_special_c','boots','C',2,0,null,true),
('boots_weave_heavy_b','boots','B',3,0,null,true),
('boots_weave_light_b','boots','B',3,0,null,true),
('boots_weave_wa_b','boots','B',3,0,null,true),
('boots_weave_special_b','boots','B',3,0,null,true),
('boots_weave_heavy_a','boots','A',4,0,null,true),
('boots_weave_light_a','boots','A',4,0,null,true),
('boots_weave_wa_a','boots','A',4,0,null,true),
('boots_weave_special_a','boots','A',4,0,null,true),
('boots_weave_heavy_s','boots','S',6,0,null,true),
('boots_weave_light_s','boots','S',6,0,null,true),
('boots_weave_wa_s','boots','S',6,0,null,true),
('boots_weave_special_s','boots','S',6,0,null,true),
('boots_weave_heavy_ss','boots','SS',8,0,null,true),
('boots_weave_light_ss','boots','SS',8,0,null,true),
('boots_weave_wa_ss','boots','SS',8,0,null,true),
('boots_weave_special_ss','boots','SS',8,0,null,true),
('boots_weave_heavy_sss','boots','SSS',10,0,null,true),
('boots_weave_light_sss','boots','SSS',10,0,null,true),
('boots_weave_wa_sss','boots','SSS',10,0,null,true),
('boots_weave_special_sss','boots','SSS',10,0,null,true),
('gloves_weave_heavy_d','gloves','D',1,0,null,true),
('gloves_weave_light_d','gloves','D',1,0,null,true),
('gloves_weave_wa_d','gloves','D',1,0,null,true),
('gloves_weave_special_d','gloves','D',1,0,null,true),
('gloves_weave_heavy_c','gloves','C',2,0,null,true),
('gloves_weave_light_c','gloves','C',2,0,null,true),
('gloves_weave_wa_c','gloves','C',2,0,null,true),
('gloves_weave_special_c','gloves','C',2,0,null,true),
('gloves_weave_heavy_b','gloves','B',3,0,null,true),
('gloves_weave_light_b','gloves','B',3,0,null,true),
('gloves_weave_wa_b','gloves','B',3,0,null,true),
('gloves_weave_special_b','gloves','B',3,0,null,true),
('gloves_weave_heavy_a','gloves','A',4,0,null,true),
('gloves_weave_light_a','gloves','A',4,0,null,true),
('gloves_weave_wa_a','gloves','A',4,0,null,true),
('gloves_weave_special_a','gloves','A',4,0,null,true),
('gloves_weave_heavy_s','gloves','S',6,0,null,true),
('gloves_weave_light_s','gloves','S',6,0,null,true),
('gloves_weave_wa_s','gloves','S',6,0,null,true),
('gloves_weave_special_s','gloves','S',6,0,null,true),
('gloves_weave_heavy_ss','gloves','SS',8,0,null,true),
('gloves_weave_light_ss','gloves','SS',8,0,null,true),
('gloves_weave_wa_ss','gloves','SS',8,0,null,true),
('gloves_weave_special_ss','gloves','SS',8,0,null,true),
('gloves_weave_heavy_sss','gloves','SSS',10,0,null,true),
('gloves_weave_light_sss','gloves','SSS',10,0,null,true),
('gloves_weave_wa_sss','gloves','SSS',10,0,null,true),
('gloves_weave_special_sss','gloves','SSS',10,0,null,true)
on conflict(key) do nothing;

create or replace function public.online_armor_set_rank(g jsonb) returns integer
language sql immutable set search_path=public,pg_temp as $$
 select case when g->>'armor'='true' and g->>'boots'='true' and g->>'gloves'='true'
  and regexp_replace(g->>'boots_key','^star_','')='boots_'||pair
  and regexp_replace(g->>'gloves_key','^star_','')='gloves_'||pair
 then case suit
  when 'leather' then 1
  when 'chain' then 2
  when 'plate' then 3
  when 'arcane' then 4
  when 'dragon' then 5
  when 'dawn' then 6
  when 'aqua' then 7
  when 'crimson' then 7
  when 'pumpkin' then 4
  when 'weave_heavy_d' then 1
  when 'weave_light_d' then 1
  when 'weave_wa_d' then 1
  when 'weave_special_d' then 1
  when 'weave_heavy_c' then 2
  when 'weave_light_c' then 2
  when 'weave_wa_c' then 2
  when 'weave_special_c' then 2
  when 'weave_heavy_b' then 3
  when 'weave_light_b' then 3
  when 'weave_wa_b' then 3
  when 'weave_special_b' then 3
  when 'weave_heavy_a' then 4
  when 'weave_light_a' then 4
  when 'weave_wa_a' then 4
  when 'weave_special_a' then 4
  when 'weave_heavy_s' then 5
  when 'weave_light_s' then 5
  when 'weave_wa_s' then 5
  when 'weave_special_s' then 5
  when 'weave_heavy_ss' then 6
  when 'weave_light_ss' then 6
  when 'weave_wa_ss' then 6
  when 'weave_special_ss' then 6
  when 'weave_heavy_sss' then 7
  when 'weave_light_sss' then 7
  when 'weave_wa_sss' then 7
  when 'weave_special_sss' then 7
  else 0 end else 0 end
 from (select regexp_replace(regexp_replace(g->>'armor_key','^star_',''),'^pumpkin_(male|female)$','pumpkin') suit) a
 cross join lateral (select case when suit='pumpkin' then 'pumpkin_knight' else suit end pair) b
$$;
revoke execute on function public.online_armor_set_rank(jsonb) from public,anon,authenticated;

do $$
declare src text;
begin
 src:=pg_get_functiondef('public.online_equipment_hp(jsonb)'::regprocedure);
 if position('online_armor_set_rank' in src)=0 then
  if position('select 100+' in src)=0 then raise exception 'equipment HP function changed';end if;
  execute replace(src,'select 100+','select 100+5*online_armor_set_rank(g)+');
 end if;
 src:=pg_get_functiondef('public.online_adventure_defence_pre_maze(uuid)'::regprocedure);
 if position('online_armor_set_rank' in src)=0 then
  if position('select 3+' in src)=0 then raise exception 'adventure defence function changed';end if;
  execute replace(src,'select 3+','select 3+coalesce(max(online_armor_set_rank(c.gear)),0)+');
 end if;
end$$;
notify pgrst,'reload schema';
