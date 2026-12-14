begin;
set local lock_timeout='5s';
create function public.online_forge_gear() returns trigger language plpgsql set search_path=public,pg_temp as $$
declare s text; stars int; atk int:=0; def int:=0;
begin
 foreach s in array array['weapon','armor','shield','necklace','boots','gloves'] loop
  if new.gear->>s='true' then
   select (value->>'plus')::int into stars from jsonb_array_elements(new.instances->s)
    where value->>'id'=new.gear->>(s||'_instance_id') limit 1;
   if s='weapon' then atk:=coalesce(stars,0);else def:=def+coalesce(stars,0);end if;
  end if;
 end loop;
 new.gear:=new.gear||jsonb_build_object('forgeAtk',atk,'forgeDef',def);
 return new;
end$$;
create trigger online_forge_gear before insert or update of gear,instances on public.online_characters
 for each row execute function public.online_forge_gear();

create function public.online_forge_chance(lv int) returns int language sql immutable as $$
 select greatest(10,90-lv*10)
$$;

create function public.online_forge_scroll(p jsonb) returns void language plpgsql set search_path=public,pg_temp as $$
declare c online_characters; s text:=p->>'slot'; k text; i int; lv int; qty int; next_lv int;
begin
 perform online_lock_action('forge_scroll');
 select ch.* into c from online_characters ch join online_presence r on r.character_id=ch.id
 where ch.user_id=auth.uid() and r.user_id=auth.uid() and ch.hp>0 for update of ch;
 if not found or s is null or s not in ('weapon','armor','shield','necklace','boots','gloves') then raise exception '装備を確認してください。';end if;
 k:=case when s='weapon' then 'stone' else 'shieldstone' end;
 select ordinality::int-1,coalesce((value->>'plus')::int,0) into i,lv from jsonb_array_elements(c.instances->s) with ordinality
 where value->>'id'=p->>'instanceId';
 qty:=coalesce((c.inventory->>k)::int,0);
 if i is null or lv not between 0 and 14 or lv is distinct from (p->>'level')::int or qty<1 or qty is distinct from (p->>'count')::int then
  raise exception '装備または巻物が変更されました。選び直してください。';
 end if;
 next_lv:=case when random()*100<online_forge_chance(lv) then lv+1 else greatest(0,lv-1) end;
 update online_characters set instances=jsonb_set(instances,array[s,i::text,'plus'],to_jsonb(next_lv)),
 inventory=case when qty=1 then inventory-k else jsonb_set(inventory,array[k],to_jsonb(qty-1)) end where id=c.id;
end$$;

create or replace function public.online_weapon_fusion(cid uuid,action text,payload jsonb) returns void language plpgsql set search_path=public,pg_temp as $$
declare c online_characters; items jsonb; b int; d int; lv int;
begin
 if action<>'weapon_fuse' then raise exception '分解は休止中です。';end if;
 if not exists(select 1 from online_presence where user_id=auth.uid() and character_id=cid and location='town' and abs(x-12)+abs(y-3)<=2) then
  raise exception '町の北側にいる闇の鍛冶屋に近づいてください。';
 end if;
 select * into c from online_characters where id=cid and user_id=auth.uid() for update;
 items:=c.instances->'weapon';
 select ordinality::int-1 into b from jsonb_array_elements(items) with ordinality where value->>'id'=payload->>'instanceId';
 select ordinality::int-1 into d from jsonb_array_elements(items) with ordinality where value->>'id'=payload->>'donorId';
 lv:=(items->b#>>'{passive,level}')::int;
 if b is null or d is null or b=d or lv is null or lv>=10 or lv is distinct from (payload->>'level')::int
 or items->b#>>'{passive,code}' is null or items->b#>>'{passive,code}' is distinct from items->d#>>'{passive,code}'
 or (c.gear->>'weapon'='true' and c.gear->>'weapon_instance_id'=payload->>'donorId') then
  raise exception '同じ追加効果の未装備の素材を選び直してください。';
 end if;
 update online_characters set instances=jsonb_set(instances,'{weapon}',jsonb_set(items,array[b::text,'passive','level'],to_jsonb(lv+1))-d),
 equipment=jsonb_set(equipment,'{weapon}',(equipment->'weapon')-d) where id=cid;
end$$;
revoke all on function public.online_forge_scroll(jsonb),public.online_forge_gear() from public,anon,authenticated;

do $$
declare f record; d text;
begin
 for f in select oid,proname from pg_proc where pronamespace='public'::regnamespace and proname in
 ('online_town_live','online_world','online_world_adventures','online_world_core','online_rebuild_instances','online_town_blocked','online_adventure_defence') loop
  d:=pg_get_functiondef(f.oid);
  case f.proname
   when 'online_town_blocked' then d:=replace(d,'case when x<-24','case when x between 11 and 13 and y between 1 and 3 then true when x<-24');
   when 'online_world' then
    d:=replace(d,'if action in (''growth_save'',''growth_reset'') then','if action in (''growth_save'',''growth_reset'',''forge_scroll'') then');
    d:=replace(d,'perform online_allocate_growth(action,payload);','if action=''forge_scroll'' then perform online_forge_scroll(payload);else perform online_allocate_growth(action,payload);end if;');
   when 'online_rebuild_instances' then d:=replace(d,'item:=jsonb_build_object(''id'',coalesce(item','item:=jsonb_build_object(''plus'',coalesce((item->>''plus'')::int,0),''id'',coalesce(item');
   when 'online_town_live' then
    d:=replace(d,'''weapon'',case when c.gear','''charged'',coalesce((c.gear->>''forgeAtk'')::int,0)>=10,''weapon'',case when c.gear');
   when 'online_world_core' then
    d:=replace(d,'end weapon,case when coalesce((q.gear','end weapon,coalesce((q.gear->>''forgeAtk'')::int,0)>=10 as charged,case when coalesce((q.gear');
    d:=replace(d,'online_growth_hit(training_damage,','online_growth_hit(training_damage+case when training_damage>0 then coalesce((c.gear->>''forgeAtk'')::int,0) else 0 end,');
   when 'online_world_adventures' then
    d:=replace(d,'''weapon'',case when coalesce((q.gear','''charged'',coalesce((q.gear->>''forgeAtk'')::int,0)>=10,''weapon'',case when coalesce((q.gear');
    d:=replace(d,'online_growth_hit(n,','online_growth_hit(n+case when action=''spirit_skill'' then 0 else coalesce((c.gear->>''forgeAtk'')::int,0) end,');
   when 'online_adventure_defence' then d:=replace(d,'online_adventure_defence_pre_panels(cid)*','(online_adventure_defence_pre_panels(cid)+coalesce((select (gear->>''forgeDef'')::int from online_characters where id=cid),0))*');
  end case;
  if d=pg_get_functiondef(f.oid) then raise exception 'missing forge hook %',f.proname;end if;
  execute d;
 end loop;
end$$;
commit;
