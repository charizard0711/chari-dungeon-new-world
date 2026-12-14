begin;
create function public.online_sell_batch(p jsonb) returns void
language plpgsql set search_path=public,pg_temp as $$
declare c online_characters; picks jsonb:=p->'items'; s text; kept jsonb; keys jsonb;
 sold int:=0; cost int:=0; n int; subtotal int; invalid boolean;
begin
 perform online_lock_action('sell_equipment');
 select ch.* into c from online_characters ch join online_presence r on r.character_id=ch.id
 where r.user_id=auth.uid() and ch.user_id=r.user_id and r.location='town'
 and abs(r.x-18)+abs(r.y-4)<=2 for update of ch,r;
 if not found then raise exception '商人ミラに近づいてください。';end if;
 if jsonb_typeof(picks) is distinct from 'object' or picks='{}'::jsonb then raise exception '売却する装備を選択してください。';end if;
 foreach s in array array['weapon','armor','shield','necklace','boots','gloves'] loop
  if coalesce(jsonb_array_length(c.instances->s),0)=0 then continue;end if;
  with items as (
   select v,ord,v->>'key' k,picks->(v->>'id') pick
   from jsonb_array_elements(c.instances->s) with ordinality t(v,ord)
  )
  select jsonb_agg(v order by ord) filter(where pick is null),jsonb_agg(k order by ord) filter(where pick is null),
   count(pick),sum(case cat.grade when 'D' then 10 when 'C' then 25 when 'B' then 50 when 'A' then 100 when 'S' then 200 when 'SS' then 400 when 'SSS' then 800 end) filter(where pick is not null),
   bool_or(cat.grade is null or pick->>'slot' is distinct from s or pick->>'key' is distinct from k
    or (pick->>'plus')::int is distinct from coalesce((v->>'plus')::int,0)
    or (c.gear->>s='true' and coalesce(c.gear->>(s||'_instance_id')=v->>'id',c.gear->>(s||'_key')=k))
    or (c.equipment->s->>(ord::int-1)) is distinct from k) filter(where pick is not null)
   into kept,keys,n,subtotal,invalid from items
   left join online_catalog cat on pick is not null and cat.key=online_gear_catalog_key(s,k);
  if invalid then raise exception '装備中または変更された品が含まれます。選び直してください。';end if;
  if n>0 then
   c.instances:=jsonb_set(c.instances,array[s],coalesce(kept,'[]'));
   c.equipment:=jsonb_set(c.equipment,array[s],coalesce(keys,'[]'));
   sold:=sold+n;cost:=cost+subtotal;
  end if;
 end loop;
 if sold<>(select count(*) from jsonb_object_keys(picks)) or cost is distinct from (p->>'total')::int then
  raise exception '売却内容が変わりました。一覧を確認してください。';
 end if;
 update online_characters set gold=gold+cost,instances=c.instances,equipment=c.equipment where id=c.id;
 perform online_sync_instances(c.id);
end$$;
revoke all on function public.online_sell_batch(jsonb) from public,anon,authenticated;
do $$
declare d text:=pg_get_functiondef('public.online_world(text,jsonb)'::regprocedure);
begin
 if strpos(d,'if action=''forge_scroll'' then perform')=0 then raise exception 'missing sale hook';end if;
 d:=replace(d,'''growth_reset'',''forge_scroll''','''growth_reset'',''forge_scroll'',''sell_batch''');
 d:=replace(d,'if action=''forge_scroll'' then perform','if action=''sell_batch'' then perform online_sell_batch(payload);elsif action=''forge_scroll'' then perform');
 execute d;
end$$;
commit;
