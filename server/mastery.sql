begin;
set local search_path=public,pg_temp;
alter table online_characters add column if not exists learned_skills jsonb not null default '[]';
alter table online_characters add column if not exists mastery_ranks jsonb not null default '[]';
-- Hammers share the two-handed heavy rig and shield restriction.
insert into online_catalog(key,category,grade,dur_max,attack_min,attack_max,attack_range,weapon_type,shop_price,gacha_pool,skill)
select 'w_hammer_'||i,'weapon',g,150+least(6,i)*25,lo,hi,1,'greatsword',price,true,
 '{"type":"greatsword","name":"地砕き","color":16755488,"chargeSteps":100,"range":1,"multiplier":1.6,"sound":"skillGreatsword"}'::jsonb
from (values (0,'D',9,19,180),(1,'C',12,24,650),(2,'B',16,32,1800),(3,'A',21,41,null),
 (4,'S',27,52,null),(5,'SS',34,65,null),(6,'SSS',42,80,null),(7,'SSS',42,80,null),(8,'SSS',42,80,null)) h(i,g,lo,hi,price)
on conflict(key) do nothing;

create or replace function zero_master_level(m jsonb) returns int language sql immutable as $$
 select least(100,1+floor(sqrt(coalesce((m->>'xp')::numeric,0)/20))::int)
$$;
create or replace function zero_master_new() returns jsonb language sql volatile as $$
 select jsonb_build_object('xp',0,'wake',0,'bar','["base","second","heal"]'::jsonb,
 'traits','["force","guard","grace"]'::jsonb,
 'roll',jsonb_build_array(case when random()<.5 then 'burst' else 'line' end,case when random()<.5 then 'nova' else 'pierce' end,
 case when random()<.5 then 'drain' else 'surge' end,case when random()<.05 then 'eclipse' else 'starfall' end))
$$;
create or replace function zero_master_book(w jsonb) returns jsonb language sql immutable as $$
 select jsonb_build_object('base',1,'second',5,'heal',5,'force',10,'guard',30,'grace',50,'ultimate',100)
 ||case when jsonb_array_length(w#>'{master,roll}')=3 then
   jsonb_build_object('burst',15,'line',20,w#>>'{master,roll,0}',30,w#>>'{master,roll,1}',50,w#>>'{master,roll,2}',75)
 else jsonb_build_object(w#>>'{master,roll,0}',15,w#>>'{master,roll,1}',30,w#>>'{master,roll,2}',50,w#>>'{master,roll,3}',75) end
 ||case when w->>'key' like 'star_%' then '{"prism":20}'::jsonb else '{}' end
 ||case when w#>>'{master,legacy}' is not null then jsonb_build_object(w#>>'{master,legacy}',1) else '{}' end
$$;

-- The permanent collection belongs to the character, independent of inventory and loadouts.
create or replace function zero_master_collect(known jsonb,weapons jsonb) returns jsonb language sql immutable as $$
 select coalesce(jsonb_agg(skill order by skill),'[]'::jsonb) from (
  select jsonb_array_elements_text(known) as skill
  union
  select s.key from jsonb_array_elements(weapons) as inventory(w)
  cross join lateral jsonb_each_text(zero_master_book(w)) s
  where s.key in ('heal','burst','line','nova','pierce','drain','surge','starfall','eclipse')
   and s.value::int<=zero_master_level(w->'master')
 ) unlocked
$$;
create or replace function zero_master_available(w jsonb,known jsonb,k text) returns boolean language sql immutable as $$
 select coalesce(known?k or (zero_master_book(w)->>k)::int<=zero_master_level(w->'master'),false)
$$;

create or replace function zero_master_gear() returns trigger language plpgsql set search_path=public,pg_temp as $$
declare w jsonb; m jsonb; l int; a int:=0; d int:=0; t jsonb; rank int;
begin
 if exists(select from jsonb_array_elements(new.instances->'weapon') where not (value?'master')) then
  new.instances:=jsonb_set(new.instances,'{weapon}',(select jsonb_agg(case when value?'master' then value else value||jsonb_build_object('master',zero_master_new()) end order by ordinality) from jsonb_array_elements(new.instances->'weapon') with ordinality));
 end if;
 if tg_op='INSERT' or new.instances->'weapon' is distinct from old.instances->'weapon' or not (new.gear?'learnedSkills') then
  new.learned_skills:=zero_master_collect(new.learned_skills,new.instances->'weapon');
 end if;
 if new.gear->>'weapon'='true' then
  select value into w from jsonb_array_elements(new.instances->'weapon') where value->>'id'=new.gear->>'weapon_instance_id';
  m:=w->'master'; l:=zero_master_level(m); t:=m->'traits';
  a:=(l-1)/4+coalesce((m->>'wake')::int,0)*5+case when l>=10 and t?'force' then 4 else 0 end
     +case when l>=20 and w->>'key' like 'star_%' then 6 else 0 end;
  d:=case when l>=30 and t?'guard' then 5 else 0 end;
 end if;
 rank:=case when 72=any(new.xp_bosses) then 73 else least(72,greatest(new.xp_peak,1+cardinality(new.xp_bosses))) end;
 new.gear:=new.gear||jsonb_build_object('forgeAtk',coalesce((new.gear->>'forgeAtk')::int,0)+a,
 'forgeDef',coalesce((new.gear->>'forgeDef')::int,0)+d,'awakening',coalesce((m->>'wake')::int,0),
 'learnedSkills',new.learned_skills,'rankClaims',new.mastery_ranks,'rank',(array['F','E','D','C','B','A','S','SS','SSS','ZERO'])[1+width_bucket(rank,array[2,4,7,10,15,20,25,30,73])]);
 return new;
end$$;
drop trigger if exists zero_master_gear on online_characters;
create trigger zero_master_gear before insert or update of instances,gear on online_characters for each row execute function zero_master_gear();

-- Refresh the badge on floor transitions, including when no weapon is equipped.
create or replace function zero_master_rank_refresh() returns trigger language plpgsql set search_path=public,pg_temp as $$
begin
 update online_characters set gear=gear where id=new.id;
 return null;
end$$;
drop trigger if exists zero_master_rank_refresh on online_characters;
create trigger zero_master_rank_refresh after update of xp_peak,xp_bosses on online_characters
for each row when (old.xp_peak is distinct from new.xp_peak or old.xp_bosses is distinct from new.xp_bosses)
execute function zero_master_rank_refresh();

create or replace function zero_master_xp(cid uuid,gain bigint) returns void language sql set search_path=public,pg_temp as $$
 update online_characters c set instances=jsonb_set(instances,array['weapon',
 (select (ordinality-1)::text from jsonb_array_elements(instances->'weapon') with ordinality where value->>'id'=gear->>'weapon_instance_id' limit 1),'master','xp'],
 to_jsonb(least(196020,gain+(select (value#>>'{master,xp}')::int from jsonb_array_elements(instances->'weapon') where value->>'id'=gear->>'weapon_instance_id' limit 1))))
 where id=cid and gear->>'weapon'='true' and exists(select from jsonb_array_elements(instances->'weapon') where value->>'id'=gear->>'weapon_instance_id' and (value#>>'{master,xp}')::int<196020)
$$;

create or replace function zero_master_manage(p jsonb) returns void language plpgsql set search_path=public,pg_temp as $$
declare c online_characters; i int; j int; w jsonb; m jsonb; donor jsonb; l int; k text:=p->>'skill'; op text:=p->>'op';
 b text; pos int; cost int:=0; stones int:=0; items jsonb; eq jsonb; old text; idx int;
begin
 perform online_lock_action('forge_scroll');
 select ch.* into c from online_characters ch join online_presence r on r.character_id=ch.id where ch.user_id=auth.uid()
 and r.user_id=auth.uid() and ch.hp>0 and r.location='town' for update of ch;
 if op='rank' then
  if c.id is null or c.gear->>'rank' is distinct from p->>'rank' or coalesce(c.gear->>'rank','F')='F' or c.mastery_ranks?(p->>'rank') then raise exception '受取済みです。';end if;
  update online_characters set gold=gold+500,mastery_ranks=mastery_ranks||jsonb_build_array(p->>'rank'),gear=gear where id=c.id;
  return;
 end if;
 items:=c.instances->'weapon'; eq:=c.equipment->'weapon';
 select ordinality-1,value into i,w from jsonb_array_elements(items) with ordinality where value->>'id'=p->>'id';
 if i is null then raise exception '町で武器を選んでください。';end if;
 m:=w->'master';l:=zero_master_level(m);
 if op='bind' then
  if not zero_master_available(w,c.learned_skills,k) or k='prism' then raise exception '未解放です。';end if;
  b:=case when k in ('force','guard','grace','prism') then 'traits' else 'bar' end;
  pos:=(p->>'slot')::int;
  if pos is null or pos<0 or pos>=3 or pos>=jsonb_array_length(m->b) then raise exception 'スロットを選択してください。';end if;
  -- Retire the legacy fourth binding on first edit. Unlocks live in the book.
  if b='bar' then m:=jsonb_set(m,'{bar}',(m->'bar')-3);end if;
  old:=m->b->>pos;
  select ordinality-1 into idx from jsonb_array_elements_text(m->b) with ordinality where value=k;
  if idx is not null then m:=jsonb_set(m,array[b,idx::text],to_jsonb(old));end if;
  m:=jsonb_set(m,array[b,pos::text],to_jsonb(k));
 elsif op='inherit' then
  select ordinality-1,value into j,donor from jsonb_array_elements(items) with ordinality where value->>'id'=p->>'donor';
  if j is null or i=j or (c.gear->>'weapon'='true' and c.gear->>'weapon_instance_id'=donor->>'id')
    or coalesce((zero_master_book(donor)->>k)::int,999)>zero_master_level(donor->'master')
    or k in ('base','second','ultimate','force','guard','grace','prism') or m?'legacy' then raise exception '素材とスキルを確認してください。';end if;
  m:=m||jsonb_build_object('xp',least(196020,(m->>'xp')::int+(donor#>>'{master,xp}')::int*4/5),'legacy',k);
 elsif op='feed' and l<100 then
  cost:=200;stones:=1;m:=m||jsonb_build_object('xp',least(196020,(m->>'xp')::int+500));
 elsif op='wake' and l=100 and (m->>'wake')::int<3 then
  stones:=5*((m->>'wake')::int+1);cost:=stones*1000;m:=m||jsonb_build_object('wake',stones/5);
 else raise exception '武器を確認してください。';end if;
 if c.gold<cost or coalesce((c.inventory->>'stone')::int,0)<stones then raise exception 'ゴールドまたは巻物が不足しています。';end if;
 items:=jsonb_set(items,array[i::text,'master'],m);
 if j is not null then items:=items-j;eq:=eq-j;end if;
 update online_characters set instances=jsonb_set(instances,'{weapon}',items),equipment=jsonb_set(equipment,'{weapon}',eq),
 gold=gold-cost,inventory=case when stones=0 then inventory when (inventory->>'stone')::int=stones then inventory-'stone'
 else jsonb_set(inventory,'{stone}',to_jsonb((inventory->>'stone')::int-stones)) end where id=c.id;
end$$;

alter table online_characters add column if not exists mastery_ready jsonb not null default '{}';

-- Execute inside the existing room lock, after movement and cinematic checks.
create or replace function zero_master_cast(c online_characters,me online_adventure_members,p jsonb) returns jsonb
language plpgsql set search_path=public,pg_temp as $$
declare w jsonb; m jsonb; l int; k text; pos int:=coalesce((p->>'masterSlot')::int,0);
 nowms bigint:=online_adventure_now_ms(); cd int; target record; amount int; fx jsonb; family text;
begin
 select value into w from jsonb_array_elements(c.instances->'weapon') where value->>'id'=c.gear->>'weapon_instance_id';
 if w is null or c.gear->>'weapon' is distinct from 'true' or c.hp<=0 or me.rail_trip is not null or pos not between 0 and 2
 or (p?'masterId' and p->>'masterId' is distinct from w->>'id') then raise exception '武器を確認してください。';end if;
 m:=w->'master';l:=zero_master_level(m);
 k:=m->'bar'->>pos;
 if not zero_master_available(w,c.learned_skills,k) then raise exception '未解放です。';end if;
 if k<>'base' and coalesce((c.mastery_ready->>k)::bigint,0)>nowms then raise exception 'チャージ中です。';end if;
 select case when key like 'w_hammer_%' then 'hammer' else weapon_type end into family from online_catalog where key=regexp_replace(w->>'key','^star_','');
 cd:=case k when 'base' then 0 when 'heal' then 12 when 'ultimate' then 60 when 'eclipse' then 35 when 'starfall' then 30 else 16 end;
 fx:=jsonb_build_object('code',k,'family',family,'wake',m->'wake','x',me.x,'y',me.y);
 if k='heal' then
  select ch.id,b.x,b.y,(online_equipment_hp(ch.gear)+online_growth_hp(ch.adventure_xp,ch.growth))-ch.hp missing into target
  from online_adventure_members b join online_characters ch on ch.id=b.character_id join online_presence r on r.character_id=ch.id
  where b.room_id=me.room_id and b.floor=me.floor and b.finished_at is null and b.rail_trip is null and r.location='dungeon'
   and r.seen_at>statement_timestamp()-interval '20 seconds' and abs(b.x-me.x)+abs(b.y-me.y)<=6 and ch.hp>0
   and ch.hp<(online_equipment_hp(ch.gear)+online_growth_hp(ch.adventure_xp,ch.growth))
  order by ch.hp::numeric/(online_equipment_hp(ch.gear)+online_growth_hp(ch.adventure_xp,ch.growth)),ch.id limit 1 for update of ch;
  if not found then raise exception '回復が必要な味方がいません。';end if;
  amount:=least(target.missing,round((30+l+c.growth[5]*2)*(case when l>=50 and (m->'traits')?'grace' then 1.3 else 1 end))::int);
  update online_characters set hp=hp+amount where id=target.id;
  fx:=fx||jsonb_build_object('target',target.id,'x',target.x,'y',target.y,'amount',amount);
 end if;
 if cd>0 then update online_characters set mastery_ready=mastery_ready||jsonb_build_object(k,nowms+cd*1000) where id=c.id;end if;
 return fx;
end$$;

create or replace function zero_master_hit(k text,typ text,x int,y int,dx int,dy int,orig boolean) returns boolean language sql immutable as $$
 select case
 when k in ('burst','nova','starfall','eclipse') then greatest(abs(x),abs(y)) between 1 and case k when 'burst' then 1 when 'nova' then 2 else 3 end
 when k in ('line','pierce') then x*dy=y*dx and x*dx+y*dy between 1 and case k when 'line' then 4 else 7 end
 when k='second' then case
  when typ in ('bow','handgun','lance') then x*dy=y*dx and x*dx+y*dy between 1 and case typ when 'bow' then 6 when 'handgun' then 5 else 4 end
  when typ in ('hammer','greatsword') then abs(x)+abs(y) between 1 and 2
  when typ in ('katana','longsword') then x*dx+y*dy between 1 and 2 and abs(x*dy-y*dx)<=1
  else greatest(abs(x),abs(y))=1 end
 when k='ultimate' then case
  when typ in ('bow','handgun','lance') then x*dx+y*dy between 1 and 7 and abs(x*dy-y*dx)<=1
  when typ in ('katana','dagger','dual_sword','twin_daggers') then abs(x)+abs(y) between 1 and 4
  when typ='hammer' then greatest(abs(x),abs(y)) between 1 and 3
  else greatest(abs(x),abs(y)) between 1 and 2 end
 else orig end
$$;
create or replace function zero_master_scale(fx jsonb) returns numeric language sql immutable as $$
 select (case fx->>'code' when 'second' then case fx->>'family' when 'hammer' then 1.55 when 'greatsword' then 1.6 when 'handgun' then 1.45 when 'lance' then 1.5 when 'bow' then 1.35 when 'katana' then 1.45 when 'longsword' then 1.4 when 'dagger' then 1.55 when 'dual_sword' then 1.35 else 1.4 end
 when 'ultimate' then 3.2 when 'burst' then .85 when 'line' then 1.1 when 'nova' then 1.3
 when 'pierce' then 1.45 when 'surge' then 1.9 when 'starfall' then 2 when 'eclipse' then 2.5 else 1 end)
 *(1+coalesce((fx->>'wake')::int,0)*.1)
$$;
revoke all on function zero_master_manage(jsonb),zero_master_cast(online_characters,online_adventure_members,jsonb),zero_master_xp(uuid,bigint),zero_master_gear() from public,anon,authenticated;

do $apply$
declare d text; hook text;
begin
 d:=pg_get_functiondef('online_rebuild_instances(uuid)'::regprocedure);
 if strpos(d,'zero_master_new')=0 then
  hook:=$q$jsonb_build_object('passive',$q$;
  if strpos(d,hook)=0 then raise exception 'master rebuild hook';end if;
  execute replace(d,hook,$q$jsonb_build_object('master',coalesce(item->'master',zero_master_new()),'passive',$q$);
 end if;
 d:=pg_get_functiondef('online_distribute_xp(uuid,int,uuid,jsonb)'::regprocedure);
 if strpos(d,'zero_master_xp')=0 then
  hook:='progress:=c.xp_progress+10*gain;';
  if strpos(d,hook)=0 then raise exception 'master xp hook';end if;
  execute replace(d,hook,'perform zero_master_xp(c.id,10*gain);'||hook);
 end if;
 d:=pg_get_functiondef('online_forge_scroll(jsonb)'::regprocedure);
 if strpos(d,'lv not between 0 and 14')>0 then
  d:=replace(d,'lv not between 0 and 14',$q$lv<0 or lv>=(case when s='weapon' then 50 else 15 end)$q$);
  d:=replace(d,'case when random()*100<online_forge_chance(lv) then lv+1 else greatest(0,lv-1) end','lv+1');
  if strpos(d,'next_lv:=lv+1')=0 then raise exception 'forge hook';end if;
  execute d;
 end if;
 d:=pg_get_functiondef('online_world(text,jsonb)'::regprocedure);
 if strpos(d,'zero_master_manage')=0 then
  hook:=$q$if action in ('growth_save','growth_reset','forge_scroll','sell_batch') then$q$;
  if strpos(d,hook)=0 then raise exception 'master world hook';end if;
  d:=replace(d,hook,$q$if action='mastery' then perform zero_master_manage(payload);action:='poll';end if;
  $q$||hook);
  d:=replace(d,$q$result:=jsonb_set(result,'{active,growth}',$q$,$q$result:=jsonb_set(result,'{active,masteryReady}',(select mastery_ready from online_characters where id=(result#>>'{active,id}')::uuid));
  result:=jsonb_set(result,'{active,growth}',$q$);
  execute d;
 end if;

 d:=pg_get_functiondef('online_world_adventures(text,jsonb)'::regprocedure);
 if strpos(d,'zero_master_cast')=0 then
  d:=replace(d,'sig record;','mastery_fx jsonb; sig record;');
  hook:=$q$if action='skill' and (cat.skill is null or zero_seconds(c.weapon_ready_at)>0)$q$;
  if strpos(d,hook)=0 then raise exception 'master skill hook';end if;
  d:=replace(d,hook,$q$if action='skill' then mastery_fx:=zero_master_cast(c,member,payload);end if;
  if mastery_fx->>'code'='heal' then
   seq:=coalesce((s->>'seq')::int,0)+1;
   events:=coalesce(s->'events','[]')||jsonb_build_array(jsonb_build_object('id',seq,'character_id',c.id,'action_kind','heal','damage',0,'dir',member.dir,'mastery',mastery_fx));
   if jsonb_array_length(events)>30 then events:=events-0;end if;
   s:=s||jsonb_build_object('seq',seq,'events',events);
   update online_adventure_members set attack_at=clock_timestamp() where id=member.id;
  else
  if action='skill' and (cat.skill is null or (mastery_fx->>'code'='base' and zero_seconds(c.weapon_ready_at)>0))$q$);
  d:=replace(d,$q$if body_hit and action<>'spirit_skill' then$q$,$q$if action='skill' then body_hit:=zero_master_hit(mastery_fx->>'code',mastery_fx->>'family',wx,wy,dx,dy,body_hit);end if;
  if body_hit and action<>'spirit_skill' then$q$);
  d:=replace(d,'n:=round(n*public.online_maze_buff(c.id))',$q$if action='skill' then n:=round(n*zero_master_scale(mastery_fx));end if;
  n:=round(n*public.online_maze_buff(c.id))$q$);
  -- Preserve both the original event shape and servers with a per-swing clock.
  hook:=$q$'skill_type',case when action='spirit_skill' then c.spirit_element when action='skill' then attack_type end$q$;
  if strpos(d,hook)=0 then raise exception 'skill event metadata hook';end if;
  d:=replace(d,hook,$q$'mastery',mastery_fx,$q$||hook);
  d:=replace(d,$q$elsif action='skill' then update online_characters set weapon_ready_at=$q$,$q$elsif mastery_fx->>'code'='drain' then
    update online_characters set hp=least(online_equipment_hp(gear)+online_growth_hp(adventure_xp,growth),hp+damage/5) where id=c.id;
   elsif action='skill' and mastery_fx->>'code'='base' then update online_characters set weapon_ready_at=$q$);
  hook:=$q$elsif action='chat' then$q$;
  if strpos(d,'zero_master_hit')=0 or strpos(d,'zero_master_scale')=0 or strpos(d,$q$'mastery',mastery_fx,'skill_type'$q$)=0
    or strpos(d,$q$mastery_fx->>'code'='drain'$q$)=0 or strpos(d,hook)=0 then raise exception 'master damage hook (hit %, scale %, event %, drain %, chat %)',strpos(d,'zero_master_hit'),strpos(d,'zero_master_scale'),strpos(d,'mastery_fx,''skill_type'''),strpos(d,'drain'),strpos(d,hook);end if;
  execute replace(d,hook,'end if; '||hook);
 end if;
 -- Run after the existing super-account check and item grant. Only the newly
 -- appended weapon is changed. Keep the roll, item ID and requested finish.
 d:=pg_get_functiondef('online_world_equipment(text,jsonb)'::regprocedure);
 if strpos(d,'maxWeapon')=0 then
  hook:=$q$jsonb_build_object('code',payload->>'passiveCode','level',1)) where id=c.id;$q$;
  if strpos(d,hook)=0 then raise exception 'maximum weapon grant hook';end if;
  execute replace(d,hook,hook||$q$
    if payload->'maxWeapon'='true'::jsonb then
     update online_characters set instances=jsonb_set(instances,'{weapon,-1}',
      (instances#>'{weapon,-1}')||jsonb_build_object(
       'plus',50,'dur',instances#>'{weapon,-1,max}',
       'passive',jsonb_build_object('code',payload->>'passiveCode','level',10),
       'master',(instances#>'{weapon,-1,master}')||'{"xp":196020,"wake":3}'::jsonb))
     where id=c.id and instances#>>'{weapon,-1,key}'=(case when coalesce((payload->>'starred')::boolean,false) then 'star_' else '' end)||(payload->>'key')
       and instances#>'{weapon,-1,master,roll}' is not null;
     if not found then raise exception '武器を確認してください。';end if;
    end if;$q$);
 end if;
end $apply$;
update online_characters set instances=instances where not (gear?'learnedSkills') or not (gear?'rank') or exists(select from jsonb_array_elements(instances->'weapon') where not(value?'master'));
-- Append AGI without renumbering any existing stat.
alter table online_characters drop constraint if exists online_characters_growth_check;
alter table online_characters alter column growth set default '{0,0,0,0,0,0,0}';
update online_characters set growth=array_append(growth,0) where cardinality(growth)=6;
alter table online_characters add constraint online_characters_growth_check check
 (array_dims(growth)='[1:7]' and array_position(growth,null) is null and 0<=all(growth) and 100>=all(growth));
do $growth$
declare d text; owner_name name; h regprocedure;
begin
 d:=pg_get_functiondef('online_allocate_growth(text,jsonb)'::regprocedure);
 d:=replace(replace(replace(d,'{0,0,0,0,0,0}','{0,0,0,0,0,0,0}'),'<>6 then','<>7 then'),'1..6 loop','1..7 loop');
 if strpos(d,'1..7 loop')=0 then raise exception 'growth hook';end if;
 execute d;
 d:=pg_get_functiondef('online_move_step_ms(uuid)'::regprocedure);
 if strpos(d,'growth[7]')=0 then
  d:=replace(d,'c.move_step_ms*1.25','c.move_step_ms*1.25/(1+c.growth[7]*.002)');
  if strpos(d,'growth[7]')=0 then raise exception 'speed hook';end if;
  execute d;
 end if;
 d:=pg_get_functiondef('online_floor_kill(uuid,int,uuid,jsonb)'::regprocedure);
 if strpos(d,'growth[6]')=0 then
  d:=replace(d,'boss or elite or random()<.10','boss or elite or random()<.10+coalesce((select growth[6]*.0005 from online_characters where id=killer),0)');
  if strpos(d,'growth[6]')=0 then raise exception 'loot hook';end if;
  execute d;
 end if;
 select pg_get_userbyid(proowner) into owner_name from pg_proc where oid='online_world(text,jsonb)'::regprocedure;
 for h in select oid::regprocedure from pg_proc where pronamespace='public'::regnamespace and proname like 'zero\_master\_%' loop
  execute format('alter function %s owner to %I',h,owner_name);
  execute format('revoke all on function %s from public,anon,authenticated',h);
 end loop;
end $growth$;
do $verify$
begin
 if (select count(*) from online_catalog where key ~ '^w_hammer_[0-8]$')<>9
  or exists(select from online_characters where cardinality(growth)<>7)
  or exists(select from online_characters c cross join lateral jsonb_array_elements(c.instances->'weapon') w where w#>'{master,roll}' is null)
  or strpos(pg_get_functiondef('online_world_adventures(text,jsonb)'::regprocedure),'zero_master_cast')=0
  or strpos(pg_get_functiondef('online_world_equipment(text,jsonb)'::regprocedure),'maxWeapon')=0
  or strpos(pg_get_functiondef('online_world(text,jsonb)'::regprocedure),'zero_master_manage')=0
  or has_function_privilege('authenticated','zero_master_manage(jsonb)','EXECUTE')
 then raise exception 'Mastery verification failed';end if;
end $verify$;
commit;
