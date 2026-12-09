begin;
set local lock_timeout='5s';

-- D and C keep the original odds. B through SS keep the relative weights of eligible effects.
-- SSS uses its own distribution so that red effects remain rare.
create function public.online_roll_weapon_passive(roll int default floor(random()*10000)::int,grade text default null)
returns jsonb language sql immutable set search_path=public,pg_temp as $$
 select jsonb_build_object('code',chr(64+ord::int),'level',1)
 from (
  select ord,sum(weight) over(order by ord) as ceiling,sum(weight) over() as total
  from unnest(case when grade='SSS' then
    array[0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,5500,2500,1500,400,100]
   else array[4000,1200,900,700,600,500,400,350,300,250,140,120,100,85,70,60,50,40,32,25,18,16,14,12,10,8] end)
  with ordinality as weights(weight,ord)
  where ord>=case grade when 'B' then 5 when 'A' then 5 when 'S' then 11 when 'SS' then 16 when 'SSS' then 22 else 1 end
 ) bands where greatest(0,least(9999,roll))*total<ceiling*10000 order by ord limit 1
$$;

create function public.online_weapon_passive_instances(items jsonb)
returns jsonb language sql volatile set search_path=public,pg_temp as $$
 select coalesce(jsonb_agg(case when jsonb_typeof(item->'passive')='object' then item
  else item||jsonb_build_object('passive',online_roll_weapon_passive(grade=>catalog.grade)) end order by ord),'[]')
 from jsonb_array_elements(coalesce(items,'[]')) with ordinality as entries(item,ord)
 left join online_catalog catalog on catalog.key=regexp_replace(item->>'key','^star_','') and catalog.category='weapon'
$$;

create function public.online_weapon_drop_passive()
returns trigger language plpgsql set search_path=public,pg_temp as $$
declare strength integer; weapon_grade text;
begin
 if new.category='weapon' and jsonb_typeof(new.equipment_state->'passive') is distinct from 'object' then
  select dur_max,grade into strength,weapon_grade from online_catalog where key=regexp_replace(new.kind,'^star_','') and category='weapon';
  new.equipment_state:=coalesce(new.equipment_state,jsonb_build_object('id',gen_random_uuid(),'key',new.kind,
   'dur',coalesce(strength,0),'max',coalesce(strength,0)))
   ||jsonb_build_object('passive',online_roll_weapon_passive(grade=>weapon_grade));
 end if;
 return new;
end$$;

create trigger online_town_weapon_passive before insert or update of equipment_state
 on public.online_ground_items for each row execute function public.online_weapon_drop_passive();
create trigger online_dungeon_weapon_passive before insert or update of equipment_state
 on public.online_adventure_loot for each row execute function public.online_weapon_drop_passive();

do $install$
declare definition text; needle text;
begin
 definition:=replace(pg_get_functiondef('public.online_rebuild_instances(uuid)'::regprocedure),chr(13),'');
 needle:=$old$'max',coalesce(cat.dur_max,0));$old$;
 if array_length(string_to_array(definition,needle),1)<>2 then raise exception 'Weapon instance rebuild hook changed';end if;
 execute replace(definition,needle,$new$'max',coalesce(cat.dur_max,0))
    ||case when s='weapon' then jsonb_build_object('passive',
     case when jsonb_typeof(item->'passive')='object' then item->'passive' else online_roll_weapon_passive(grade=>cat.grade) end)
    else '{}'::jsonb end;$new$);

 definition:=replace(pg_get_functiondef('public.online_world_equipment(text,jsonb)'::regprocedure),chr(13),'');
 needle:=$old$perform public.online_give_equipment(c.id,payload->>'key',coalesce((payload->>'starred')::boolean,false));$old$;
 if array_length(string_to_array(definition,needle),1)<>2 then raise exception 'Weapon claim hook changed';end if;
 execute replace(definition,needle,$new$
  if payload ? 'passiveCode' then
   if not exists(select 1 from online_catalog where key=payload->>'key' and category='weapon')
    or coalesce(payload->>'passiveCode','') !~ '^[A-Z]$' then raise exception '武器パッシブを選んでください。';end if;
  end if;
  perform public.online_give_equipment(c.id,payload->>'key',coalesce((payload->>'starred')::boolean,false));
  if payload ? 'passiveCode' then
   update online_characters set instances=jsonb_set(instances,array['weapon',(jsonb_array_length(instances->'weapon')-1)::text,'passive'],
    jsonb_build_object('code',payload->>'passiveCode','level',1)) where id=c.id;
  end if;$new$);
end$install$;

update public.online_characters set instances=jsonb_set(instances,'{weapon}',online_weapon_passive_instances(instances->'weapon'))
 where jsonb_array_length(coalesce(instances->'weapon','[]'))>0;
update public.online_characters set warehouse=jsonb_set(warehouse,'{instances,weapon}',online_weapon_passive_instances(warehouse#>'{instances,weapon}'))
 where jsonb_array_length(coalesce(warehouse#>'{instances,weapon}','[]'))>0;
select online_sync_instances(id) from public.online_characters
 where jsonb_array_length(coalesce(equipment->'weapon','[]'))<>jsonb_array_length(coalesce(instances->'weapon','[]'));
update public.online_ground_items set equipment_state=equipment_state where category='weapon';
update public.online_adventure_loot set equipment_state=equipment_state where category='weapon';

revoke all on function public.online_roll_weapon_passive(int,text),public.online_weapon_passive_instances(jsonb),
 public.online_weapon_drop_passive() from public,anon,authenticated;

commit;
