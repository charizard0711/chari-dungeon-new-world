begin;
set local lock_timeout='5s';

alter table public.online_characters add column weapon_passive_materials integer not null default 0
 check (weapon_passive_materials between 0 and 999999);

create function public.online_weapon_fusion(cid uuid, action text, payload jsonb) returns void
language plpgsql set search_path=public,pg_temp as $$
declare
 c online_characters; owned jsonb; item jsonb; donor jsonb;
 item_index int; donor_index int; level_no int; cost int;
begin
 select * into c from online_characters where id=cid for update;
 owned:=c.instances->'weapon';
 select value,ordinality::int-1 into item,item_index
  from jsonb_array_elements(owned) with ordinality where value->>'id'=payload->>'instanceId';
 if item is null or item#>>'{passive,code}' is null then raise exception '所持している武器を選んでください。';end if;
 if action='weapon_salvage' then
  if c.gear->>'weapon'='true' and c.gear->>'weapon_instance_id'=item->>'id' then raise exception '装備を外してから分解してください。';end if;
  if c.weapon_passive_materials>=999999 then raise exception '合成素材が上限です。';end if;
  update online_characters set equipment=jsonb_set(equipment,'{weapon}',(equipment->'weapon')-item_index),
   instances=jsonb_set(instances,'{weapon}',owned-item_index),weapon_passive_materials=weapon_passive_materials+1
  where id=c.id;
  return;
 end if;
 level_no:=(item#>>'{passive,level}')::int;
 if level_no>=10 then raise exception 'パッシブはLv.10に到達しています。';end if;
 cost:=level_no+1;
 if payload->>'donorId' is not null then
  select value,ordinality::int-1 into donor,donor_index
   from jsonb_array_elements(owned) with ordinality where value->>'id'=payload->>'donorId';
  if donor is null or donor_index=item_index or donor#>>'{passive,code}' is distinct from item#>>'{passive,code}'
   or (c.gear->>'weapon'='true' and c.gear->>'weapon_instance_id'=donor->>'id') then
   raise exception '同じパッシブを持つ、装備していない武器を選んでください。';
  end if;
  cost:=greatest(1,cost/2);
 end if;
 if c.weapon_passive_materials<cost then raise exception '合成素材が足りません（必要 %個）。',cost;end if;
 owned:=jsonb_set(owned,array[item_index::text,'passive','level'],to_jsonb(level_no+1));
 if donor_index is not null then owned:=owned-donor_index;end if;
 update online_characters set instances=jsonb_set(instances,'{weapon}',owned),
  equipment=case when donor_index is null then equipment else jsonb_set(equipment,'{weapon}',(equipment->'weapon')-donor_index) end,
  weapon_passive_materials=weapon_passive_materials-cost where id=c.id;
end$$;

do $fusion$
declare definition text; needle text;
begin
 definition:=replace(pg_get_functiondef('public.online_world_equipment(text,jsonb)'::regprocedure),chr(13),'');
 needle:=$old$if action in('gacha','buy') then$old$;
 if array_length(string_to_array(definition,needle),1)<>2 then raise exception 'Weapon fusion action hook changed';end if;
 execute replace(definition,needle,$new$if action in ('weapon_salvage','weapon_fuse') then
  if r.location is distinct from 'town' then raise exception '武器の分解と合成は町で行えます。';end if;
  perform online_weapon_fusion(c.id,action,payload);
 elsif action in('gacha','buy') then$new$);

 definition:=replace(pg_get_functiondef('public.online_character_extras(uuid)'::regprocedure),chr(13),'');
 needle:=$old$'instances',instances$old$;
 if array_length(string_to_array(definition,needle),1)<>2 then raise exception 'Weapon fusion inventory response hook changed';end if;
 execute replace(definition,needle,$new$'instances',instances,'weaponPassiveMaterials',weapon_passive_materials$new$);
end$fusion$;

revoke all on function public.online_weapon_fusion(uuid,text,jsonb) from public,anon,authenticated;

commit;
