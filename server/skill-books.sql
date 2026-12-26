-- After common-skills.sql. Each weapon records the draws it has already spent.
begin;
set local search_path=public,pg_temp;
alter table online_characters add column if not exists weapon_skills jsonb not null default '{}';

insert into online_catalog(key,category,grade,shop_price,gacha_pool)
select 'book_'||k,'item','D',price,false from (values
 ('heal',300),('burst',600),('line',600),('nova',1200),('pierce',900),('surge',900),('great_heal',1500)
) prices(k,price) on conflict(key) do update set shop_price=excluded.shop_price;

create or replace function zero_master_new() returns jsonb language sql volatile as $$
 select '{"wake":0,"bar":["base","",""],"traits":["force","guard","grace"]}'::jsonb
$$;

create or replace function zero_master_six_weapon(w jsonb) returns jsonb
language plpgsql volatile set search_path=public,pg_temp as $$
declare m jsonb:=coalesce(w->'master',zero_master_new()); f text; pool text[]; variants jsonb;
begin
 select case when starts_with(key,'w_hammer_') then 'hammer' else weapon_type end into f
  from online_catalog where key=regexp_replace(w->>'key','^star_','') and category='weapon';
 pool:=zero_master_six_pool(f);
 if pool is null then raise exception 'Unknown weapon %',w->>'key';end if;
 pool:=array['second','ultimate']||pool;
 variants:=m->'variants';
 if variants is null then
  select coalesce(jsonb_agg(k),'[]') into variants from unnest(array['base']||pool) k where random()<.1;
 end if;
 return w||jsonb_build_object('master',m||jsonb_build_object('family',f,'variants',variants,'six',coalesce(m->'six',to_jsonb(pool))));
end$$;

create or replace function zero_master_assign_six() returns trigger language plpgsql set search_path=public,pg_temp as $$
declare w jsonb; m jsonb; f text; k text; draws jsonb; weapons jsonb:='[]'; bar jsonb;
 i int; lv int; hit int; pool text[]; changed boolean:=false;
begin
 if not exists(select from jsonb_array_elements(new.instances->'weapon')
   where value#>'{master,draws}' is null or jsonb_array_length(value#>'{master,draws}')<least(5,coalesce((value->>'plus')::int,0)/10))
 then return new;end if;
 for w in select value from jsonb_array_elements(new.instances->'weapon') loop
  hit:=least(5,coalesce((w->>'plus')::int,0)/10);
  if w#>'{master,draws}' is null or jsonb_array_length(w#>'{master,draws}')<hit then
   changed:=true;
   w:=zero_master_six_weapon(w);m:=w->'master';f:=m->>'family';
   pool:=array['second','ultimate']||zero_master_six_pool(f);
   draws:=coalesce(m->'draws','[]');
   bar:=m->'bar';
   -- Grandfather weapon techniques once, before removing the obsolete EXP data.
   if m?'xp' then
    lv:=1+floor(sqrt((m->>'xp')::numeric/20))::int;
    for i in 0..4 loop
     k:=m->'six'->>i;
     if lv>=(array[5,15,30,50,100])[i+1] and k=any(pool) and not (new.weapon_skills? (f||'/'||k)) then
      new.weapon_skills:=new.weapon_skills||jsonb_build_object(f||'/'||k,1);
     end if;
    end loop;
    if m->>'autoE'='true' and bar->>1='second' then bar:=jsonb_set(bar,'{1}',m#>'{six,0}');end if;
   end if;
   while jsonb_array_length(draws)<hit loop
    k:=pool[1+floor(random()*5)::int];
    draws:=draws||jsonb_build_array(k);
    new.weapon_skills:=new.weapon_skills||jsonb_build_object(f||'/'||k,1+coalesce((new.weapon_skills->>(f||'/'||k))::int,0));
   end loop;
   for i in 0..2 loop
    k:=bar->>i;
    if not coalesce(k='base' or (zero_master_shareable(k) and new.learned_skills?k) or new.weapon_skills?(f||'/'||k),false) then
     bar:=jsonb_set(bar,array[i::text],'""');
    end if;
   end loop;
   if bar='["","",""]'::jsonb then
    bar:=jsonb_set(bar,'{0}','"base"');
   end if;
   -- Cached clients access roll.length until the next page reload.
   m:=(m-'xp'-'legacy'-'autoE')||jsonb_build_object('bar',bar,'draws',draws,'roll',coalesce(m->'roll','[]'));
   w:=jsonb_set(w,'{master}',m);
  end if;
  weapons:=weapons||jsonb_build_array(w);
 end loop;
 if changed then new.instances:=jsonb_set(new.instances,'{weapon}',weapons);end if;
 return new;
end$$;

create or replace function zero_master_gear() returns trigger language plpgsql set search_path=public,pg_temp as $$
declare w jsonb; m jsonb; n int; a int:=0; d int:=0; t jsonb; rank int;
begin
 if new.gear->>'weapon'='true' then
  select value into w from jsonb_array_elements(new.instances->'weapon') where value->>'id'=new.gear->>'weapon_instance_id';
  m:=w->'master';n:=coalesce((w->>'plus')::int,0);t:=m->'traits';
  a:=coalesce((m->>'wake')::int,0)*5+case when n>=10 and t?'force' then 4 else 0 end
     +case when n>=20 and w->>'key' like 'star_%' then 6 else 0 end;
  d:=case when n>=30 and t?'guard' then 5 else 0 end;
 end if;
 rank:=case when 72=any(new.xp_bosses) then 73 else least(72,greatest(new.xp_peak,1+cardinality(new.xp_bosses))) end;
 new.gear:=new.gear||jsonb_build_object('forgeAtk',coalesce((new.gear->>'forgeAtk')::int,0)+a,
 'forgeDef',coalesce((new.gear->>'forgeDef')::int,0)+d,'awakening',coalesce((m->>'wake')::int,0),
 'learnedSkills',new.learned_skills,'weaponSkills',new.weapon_skills,'rankClaims',new.mastery_ranks,
 'rank',(array['F','E','D','C','B','A','S','SS','SSS','ZERO'])[1+width_bucket(rank,array[2,4,7,10,15,20,25,30,73])]);
 return new;
end$$;

create or replace function zero_skill_known(w jsonb,known jsonb,ranks jsonb,k text) returns boolean language sql immutable as $$
 select coalesce(k='base' or (zero_master_shareable(k) and known?k) or
  (ranks->>((w#>>'{master,family}')||'/'||k))::int>0,false)
$$;

create or replace function zero_master_manage(p jsonb) returns void language plpgsql set search_path=public,pg_temp as $$
declare c online_characters; i int; w jsonb; m jsonb; k text:=p->>'skill'; op text:=p->>'op';
 pos int; stones int:=0; old text; idx int; item text:='book_'||k; qty int;
begin
 perform online_lock_action('forge_scroll');
 select ch.* into c from online_characters ch join online_presence r on r.character_id=ch.id where ch.user_id=auth.uid()
 and r.user_id=auth.uid() and ch.hp>0 and (r.location='town' or (op='read' and r.location='dungeon')) for update of ch;
 if c.id is null then raise exception '町で武器を選んでください。';end if;
 if op='rank' then
  if c.gear->>'rank' is distinct from p->>'rank' or coalesce(c.gear->>'rank','F')='F' or c.mastery_ranks?(p->>'rank') then raise exception '受取済みです。';end if;
  update online_characters set gold=gold+500,mastery_ranks=mastery_ranks||jsonb_build_array(p->>'rank'),gear=gear where id=c.id;
  return;
 elsif op='read' then
  qty:=coalesce((c.inventory->>item)::int,0);
  if not zero_master_shareable(k) or qty<1 then raise exception 'スキルの書がありません。';end if;
  if c.learned_skills?k then raise exception '習得済みです。';end if;
  update online_characters set learned_skills=learned_skills||jsonb_build_array(k),gear=gear,
   inventory=case when qty=1 then inventory-item else jsonb_set(inventory,array[item],to_jsonb(qty-1)) end where id=c.id;
  return;
 end if;
 select ordinality-1,value into i,w from jsonb_array_elements(c.instances->'weapon') with ordinality
  where value->>'id'=p->>'id' and value->>'id'=c.gear->>'weapon_instance_id' and c.gear->>'weapon'='true';
 if i is null then raise exception '町で武器を選んでください。';end if;
 m:=w->'master';
 if op='bind' then
  if not zero_skill_known(w,c.learned_skills,c.weapon_skills,k) then raise exception '未解放です。';end if;
  pos:=(p->>'slot')::int;
  if pos is null or pos not between 0 and 2 then raise exception 'スロットを選択してください。';end if;
  old:=m->'bar'->>pos;
  select ordinality-1 into idx from jsonb_array_elements_text(m->'bar') with ordinality where value=k;
  if idx is not null then m:=jsonb_set(m,array['bar',idx::text],to_jsonb(old));end if;
  m:=jsonb_set(m,array['bar',pos::text],to_jsonb(k));
 elsif op='wake' and (w->>'plus')::int>=50 and (m->>'wake')::int<3 then
  stones:=5*((m->>'wake')::int+1);m:=m||jsonb_build_object('wake',stones/5);
 else raise exception '武器を確認してください。';end if;
 if c.gold<stones*1000 or coalesce((c.inventory->>'stone')::int,0)<stones then raise exception 'ゴールドまたは巻物が不足しています。';end if;
 update online_characters set instances=jsonb_set(instances,array['weapon',i::text,'master'],m),
 gold=gold-stones*1000,inventory=case when stones=0 then inventory when (inventory->>'stone')::int=stones then inventory-'stone'
 else jsonb_set(inventory,'{stone}',to_jsonb((inventory->>'stone')::int-stones)) end where id=c.id;
end$$;
-- Add a bonus book only after the chest's normal eligibility and capacity checks.
create or replace function zero_book_reward(cid uuid,chance numeric) returns void
language plpgsql set search_path=public,pg_temp as $$
declare item text;
begin
 if random()>=chance then return;end if;
 select 'book_'||k into item from online_characters c cross join unnest(array['heal','burst','line','nova','pierce','surge','great_heal']) k
 where c.id=cid and not c.learned_skills?k and coalesce((c.inventory->>('book_'||k))::int,0)=0 order by random() limit 1;
 if item is not null then perform online_give_equipment(cid,item,false);end if;
end$$;

do $apply$
declare d text; h regprocedure; hook text; owner_name name;
begin
 d:=pg_get_functiondef('zero_master_cast(online_characters,online_adventure_members,jsonb)'::regprocedure);
 if strpos(d,'zero_skill_known(')=0 then
  d:=split_part(d,'l:=zero_master_level(m);',1)||$q$l:=coalesce((w->>'plus')::int,0);
 k:=m->'bar'->>pos;
 if not zero_skill_known(w,c.learned_skills,c.weapon_skills,k) then$q$||split_part(d,'if not zero_master_available(w,c.learned_skills,k) then',2);
  d:=replace(d,$q$'wake',m->'wake'$q$,$q$'wake',m->'wake','skillLevel',coalesce((c.weapon_skills->>(family||'/'||k))::int,1)$q$);
  d:=replace(d,'30+l+c.growth','30+2*l+c.growth');
  if strpos(d,'skillLevel')=0 or strpos(d,'return fx;')=0 then raise exception 'Skill hook failed';end if;
  execute d;
 end if;
 d:=pg_get_functiondef('zero_six_scale(jsonb,jsonb,int,int,numeric)'::regprocedure);
 if strpos(d,'skillLevel')=0 then
  d:=replace(d,'return pct*(1+coalesce', $q$return pct*(1+.05*(coalesce((fx->>'skillLevel')::int,1)-1))*(1+coalesce$q$);
  if strpos(d,'skillLevel')=0 then raise exception 'Level hook failed';end if;
  execute d;
 end if;
 select oid::regprocedure into strict h from pg_proc where proname='online_distribute_xp' and pronamespace='public'::regnamespace;
 d:=pg_get_functiondef(h);
 execute replace(d,'perform zero_master_xp(c.id,10*gain);','');
 d:=pg_get_functiondef('online_world_equipment(text,jsonb)'::regprocedure);
 d:=replace(d,'{"xp":196020,"wake":3}','{"wake":3}');
 d:=replace(d,'{weapon,-1,master,roll}','{weapon,-1,master,draws}');
 execute d;
 d:=pg_get_functiondef('online_floor_chest(uuid,boolean)'::regprocedure);
 if strpos(d,'zero_book_reward')=0 then
  execute replace(d,'begin', 'begin perform zero_book_reward(cid,case when gold_chest then .25 else .10 end);');
 end if;
 for h in select oid::regprocedure from pg_proc where pronamespace='public'::regnamespace
  and proname in ('online_snow_interact','online_magma_interact','online_storm_interact','online_dark_interact','online_sakura_interact','online_element_interact')
 loop
  d:=pg_get_functiondef(h);
  if strpos(d,'zero_book_reward')>0 then continue;end if;
  hook:=$q$then raise exception 'この宝箱は開封済みです。';end if;$q$;
  if strpos(d,hook)=0 then raise exception 'Chest hook failed %',h;end if;
  execute replace(d,hook,hook||$q$
  perform zero_book_reward(m.character_id,case when prop->>'chestType' in ('rare','gold') then .25 else .10 end);$q$);
 end loop;
 d:=pg_get_functiondef('online_boss_chest_collect(uuid,text)'::regprocedure);
 if strpos(d,'zero_book_reward')=0 then
  hook:='update online_boss_chest_claims set reward_loot=bundle';
  if strpos(d,hook)=0 then raise exception 'Boss chest hook failed';end if;
  execute replace(d,hook,'perform zero_book_reward(m.character_id,.50); '||hook);
 end if;
 select pg_get_userbyid(proowner) into owner_name from pg_proc where oid='online_world(text,jsonb)'::regprocedure;
 foreach h in array array['zero_book_reward(uuid,numeric)'::regprocedure,'zero_skill_known(jsonb,jsonb,jsonb,text)'::regprocedure] loop
  execute format('alter function %s owner to %I',h,owner_name);
  execute format('revoke all on function %s from public,anon,authenticated',h);
 end loop;
end $apply$;
-- Older installs may have different owners for SECURITY DEFINER callers.
do $zero_book_callers$
declare caller name; helper regprocedure;
begin
 for caller in select distinct pg_get_userbyid(proowner) from pg_proc where pronamespace='public'::regnamespace
  and prosecdef and proname in ('online_world','online_world_adventures','online_world_pre_target_turns',
   'online_world_equipment','online_snow_interact','online_magma_interact','online_storm_interact',
   'online_dark_interact','online_sakura_interact','online_element_interact') loop
  if caller in ('anon','authenticated') then raise exception 'Unexpected owner';end if;
  foreach helper in array array['zero_book_reward(uuid,numeric)'::regprocedure,
   'zero_skill_known(jsonb,jsonb,jsonb,text)'::regprocedure,'zero_common_cast(online_adventure_members,jsonb,jsonb,text,jsonb)'::regprocedure] loop
   if not has_function_privilege(caller,helper,'execute') then execute format('grant execute on function %s to %I',helper,caller);end if;
  end loop;
 end loop;
end $zero_book_callers$;
drop function if exists zero_master_xp(uuid,bigint);
drop function if exists zero_master_available(jsonb,jsonb,text);
drop function if exists zero_master_collect(jsonb,jsonb);
drop function if exists zero_master_book(jsonb);
drop function if exists zero_master_level(jsonb);
update online_characters set instances=instances where not gear?'weaponSkills'
 or exists(select from jsonb_array_elements(instances->'weapon') where value#>'{master,draws}' is null);
commit;
