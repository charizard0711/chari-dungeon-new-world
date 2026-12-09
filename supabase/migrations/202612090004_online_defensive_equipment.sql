begin;
set local lock_timeout='5s';

-- Physical defence is separate from armor HP, movement speed, attack speed and skill power.
create function public.online_equipment_grade_defence(category text,grade text)
returns int language sql immutable set search_path=public,pg_temp as $$
 select coalesce((case category
   when 'armor' then array[1,2,3,4,5,6,7]
   when 'shield' then array[2,4,6,8,10,13,16]
   when 'boots' then array[1,1,2,2,3,3,4]
   when 'gloves' then array[1,1,2,2,3,3,4]
   when 'necklace' then array[1,1,2,2,3,3,4]
  end)[array_position(array['D','C','B','A','S','SS','SSS'],grade)],0)
$$;

create or replace function public.online_adventure_defence_pre_maze(cid uuid)
returns int language sql stable security definer set search_path=public,pg_temp as $$
 select 3+coalesce(sum(online_equipment_grade_defence(catalog.category,catalog.grade)),0)::int
 from online_characters c
 cross join lateral (values
  ('armor','armor_'||regexp_replace(regexp_replace(coalesce(c.gear->>'armor_key','leather'),'^star_',''),'^pumpkin_(male|female)$','pumpkin')),
  ('shield',regexp_replace(c.gear->>'shield_key','^star_','')),
  ('boots',regexp_replace(c.gear->>'boots_key','^star_','')),
  ('gloves',regexp_replace(c.gear->>'gloves_key','^star_','')),
  ('necklace',regexp_replace(c.gear->>'necklace_key','^star_',''))
 ) equipped(slot,key)
 join online_catalog catalog on catalog.key=equipped.key and catalog.category=equipped.slot
 where c.id=cid and c.gear->>equipped.slot='true'
$$;

-- Suspend recipe actions while retaining the existing levels and material balances.
create or replace function public.online_weapon_fusion(cid uuid,action text,payload jsonb)
returns void language plpgsql set search_path=public,pg_temp as $$
begin
 raise exception '武器の合成・分解は現在休止中です。';
end$$;

revoke all on function public.online_equipment_grade_defence(text,text),public.online_weapon_fusion(uuid,text,jsonb)
 from public,anon,authenticated;

commit;
