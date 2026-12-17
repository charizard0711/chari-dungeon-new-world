-- Keep the legacy slot and first style IDs so ownership, upgrades and variants survive.
insert into public.online_catalog (key,category,grade,dur_max,attack_min,attack_max,attack_range,weapon_type,shop_price,gacha_pool,skill,def_bonus)
select styles.new_key,c.category,c.grade,c.dur_max,c.attack_min,c.attack_max,c.attack_range,c.weapon_type,c.shop_price,c.gacha_pool,c.skill,c.def_bonus
from public.online_catalog c join (values
  ('n_amber','n_ash'),
  ('n_jade','n_wine'),
  ('n_sapphire','n_stag'),
  ('n_amethyst','n_wolf'),
  ('n_ruby','n_moon'),
  ('n_opal','n_emperor'),
  ('n_celestial','n_fallen')
) styles(old_key,new_key) on c.key=styles.old_key and c.category='necklace'
on conflict (key) do nothing;
