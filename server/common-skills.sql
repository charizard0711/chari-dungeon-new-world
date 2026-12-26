-- Apply after six-combat.sql. Existing weapon rolls and learned IDs remain stored.
begin;
set local search_path=public,pg_temp;

alter table online_adventure_members
 add column if not exists nova_x int,
 add column if not exists nova_y int,
 add column if not exists nova_floor int,
 add column if not exists nova_until bigint;

create or replace function zero_master_shareable(k text) returns boolean language sql immutable as $$
 select coalesce(k in ('heal','burst','line','nova','pierce','surge','great_heal'),false)
$$;
create or replace function zero_master_book(w jsonb) returns jsonb language sql immutable as $$
 select jsonb_build_object('base',1,'heal',5,'force',10,'guard',30,'grace',50,'surge',50,'great_heal',75)
 ||coalesce((select jsonb_object_agg(value,(array[5,15,30,50,100])[ordinality])
             from jsonb_array_elements_text(w#>'{master,six}') with ordinality),
            '{"second":5,"ultimate":100}'::jsonb)
 ||case when jsonb_array_length(w#>'{master,roll}')=3 then
   jsonb_build_object('burst',15,'line',20,w#>>'{master,roll,0}',30)
 else jsonb_build_object(w#>>'{master,roll,0}',15,w#>>'{master,roll,1}',30) end
 ||case when w->>'key' like 'star_%' then '{"prism":20}'::jsonb else '{}' end
 ||case when zero_master_shareable(w#>>'{master,legacy}') then jsonb_build_object(w#>>'{master,legacy}',1) else '{}' end
$$;
create or replace function zero_master_collect(known jsonb,weapons jsonb) returns jsonb language sql immutable as $$
 select coalesce(jsonb_agg(skill order by skill),'[]'::jsonb) from (
  select jsonb_array_elements_text(known) as skill
  union select 'surge' where known?'drain'
  union select 'great_heal' where known?|array['starfall','eclipse']
  union select s.key from jsonb_array_elements(weapons) as inventory(w)
   cross join lateral jsonb_each_text(zero_master_book(w)) s
   where zero_master_shareable(s.key) and s.value::int<=zero_master_level(w->'master')
 ) unlocked
$$;

-- Convert old bar slots once; avoid duplicates and retain original rolls.
do $bars$
declare ch record; weapons jsonb; w jsonb; bar jsonb; i int; k text; repl text; learned jsonb;
begin
 for ch in select id,instances,learned_skills from online_characters where instances?'weapon' or learned_skills<>'[]'::jsonb loop
  learned:=zero_master_collect(ch.learned_skills,ch.instances->'weapon');
  weapons:='[]';
  for w in select value from jsonb_array_elements(ch.instances->'weapon') loop
   bar:=w#>'{master,bar}';
   for i in 0..coalesce(jsonb_array_length(bar),0)-1 loop
    k:=bar->>i;
    if k in ('drain','starfall','eclipse') then
     repl:=case when k='drain' then 'surge' else 'great_heal' end;
     if bar?repl then
      select z into repl from unnest(array['base','heal','surge','great_heal','burst','line','nova','pierce']) z
       where not bar?z and zero_master_available(w,learned,z) limit 1;
     end if;
     bar:=jsonb_set(bar,array[i::text],to_jsonb(coalesce(repl,'base')));
    end if;
   end loop;
   if bar is not null then w:=jsonb_set(w,'{master,bar}',bar);end if;
   weapons:=weapons||jsonb_build_array(w);
  end loop;
  if ch.learned_skills is distinct from learned or weapons is distinct from coalesce(ch.instances->'weapon','[]') then
   update online_characters set learned_skills=learned,instances=jsonb_set(instances,'{weapon}',weapons) where id=ch.id;
  end if;
 end loop;
end $bars$;

-- Re-evaluate membership for every hit. The dome does not travel with the caster.
do $guard$
declare d text:=pg_get_functiondef('zero_six_guard(uuid,uuid,int)'::regprocedure);
begin
 if strpos(d,'nova_until')=0 then
  d:=replace(d,'if n<=0 then return n;end if;',$q$if n<=0 then return n;end if;
 if exists(select from online_adventure_members a join online_adventure_members dome on dome.room_id=a.room_id
  where a.room_id=rid and a.character_id=cid and a.finished_at is null and dome.finished_at is null
  and dome.nova_floor=a.floor and dome.nova_until>online_adventure_now_ms()
  and abs(a.x-dome.nova_x)<=1 and abs(a.y-dome.nova_y)<=1) then return 0;end if;$q$);
  if strpos(d,'nova_until')=0 then raise exception 'Missing guard hook';end if;
  execute d;
 end if;
end $guard$;

-- Already authenticated, equipped and cooldown-checked by zero_master_cast.
do $heal$
declare d text:=pg_get_functiondef('zero_master_cast(online_characters,online_adventure_members,jsonb)'::regprocedure);
begin
 if strpos(d,'great_heal')=0 then
  if strpos(d,'if k=''heal'' then')=0 or strpos(d,'if cd>0 then')=0 then raise exception 'Missing heal hook';end if;
  d:=split_part(d,'if k=''heal'' then',1)||$q$
 if k in ('heal','great_heal') then
  if k='great_heal' then cd:=30;end if;
  fx:=fx||jsonb_build_object('heals','[]'::jsonb);
  for target in
   select ch.id,b.x,b.y,online_equipment_hp(ch.gear)+online_growth_hp(ch.adventure_xp,ch.growth)-ch.hp missing
   from online_adventure_members b join online_characters ch on ch.id=b.character_id join online_presence r on r.character_id=ch.id
   where b.room_id=me.room_id and b.floor=me.floor and b.finished_at is null and b.rail_trip is null and r.location='dungeon'
    and (ch.id=c.id or (k='great_heal' and r.seen_at>statement_timestamp()-interval '20 seconds'
       and abs(b.x-me.x)+abs(b.y-me.y)<=6)) and ch.hp>0
   order by ch.id for update of ch
  loop
   if target.missing<=0 then continue;end if;
   amount:=least(target.missing,round((30+l+c.growth[5]*2)*(case when l>=50 and (m->'traits')?'grace' then 1.3 else 1 end))::int);
   update online_characters set hp=hp+amount where id=target.id;
   fx:=jsonb_set(fx,'{heals}',(fx->'heals')||jsonb_build_array(jsonb_build_object('id',target.id,'x',target.x,'y',target.y,'amount',amount)));
   if target.id=c.id then fx:=fx||jsonb_build_object('target',target.id,'amount',amount);end if;
  end loop;
  if jsonb_array_length(fx->'heals')=0 then
   if k='heal' then raise exception 'HPは満タンです。';end if;
   raise exception '回復が必要な味方がいません。';
  end if;
 end if;
 if cd>0 then$q$||split_part(d,'if cd>0 then',2);
  execute d;
 end if;
end $heal$;

-- Position and target changes run against the locked snapshot, before events are sent.
create or replace function zero_common_cast(me online_adventure_members,s jsonb,fx jsonb,heading text,cfg jsonb)
returns jsonb language plpgsql set search_path=public,pg_temp as $$
declare k text:=fx->>'code'; stamp bigint:=online_adventure_now_ms();
 dx int:=case heading when 'left' then -1 when 'right' then 1 else 0 end;
 dy int:=case heading when 'up' then -1 when 'down' then 1 else 0 end;
 j int; nx int; ny int; tx int; ty int; e jsonb; foes jsonb:=s->'enemies'; t int;
 marked jsonb:='[]'; plan jsonb;
begin
 if heading not in ('up','down','left','right') then raise exception '攻撃方向を確認してください。';end if;
 if k='nova' then
  update online_adventure_members set nova_x=me.x,nova_y=me.y,nova_floor=me.floor,nova_until=stamp+5000 where id=me.id;
  fx:=fx||jsonb_build_object('until',stamp+5000);
 elsif k='burst' then
  for j in 0..jsonb_array_length(foes)-1 loop
   e:=foes->j;nx:=(e->>'x')::int;ny:=(e->>'y')::int;
   if (e->>'hp')::int<=0 or nx-me.x not between -5 and 4 or ny-me.y not between -5 and 4
     or (me.floor=1 and online_in_boss_room(nx,ny)<>online_in_boss_room(me.x,me.y))
     or (me.floor=5 and not online_dark_targetable(s,e,stamp)) then continue;end if;
   foes:=jsonb_set(foes,array[j::text],(e-'returning')||jsonb_build_object('target',me.character_id,'hateId',me.character_id,'hateUntil',stamp+5000));
   marked:=marked||jsonb_build_array(jsonb_build_object('id',e->>'id','x',nx,'y',ny));
  end loop;
  s:=jsonb_set(s,'{enemies}',foes);
  fx:=fx||jsonb_build_object('marked',marked);
 elsif k in ('line','pierce') then
  if k='line' and (coalesce((s#>>array['roots',me.character_id::text])::int,0)>0 or coalesce((s#>>array['panelParalysis',me.character_id::text])::int,0)>0)
   then raise exception '今はスキルを使えません。';end if;
  plan:=case me.floor when 1 then cfg when 2 then online_snow_plan() when 3 then online_magma_plan()
   when 4 then online_storm_plan() when 5 then online_dark_plan() when 6 then online_sakura_plan() else online_element_plan(me.floor) end;
  for j in 1..(case k when 'line' then 4 else 7 end) loop
   nx:=me.x+j*dx;ny:=me.y+j*dy;
   exit when online_frame_blocked(nx,ny,me.floor,s,cfg,s#>array['personalChests',me.character_id::text])
    or online_chest_blocks_at(online_pending_boss_chest_position(me.room_id,me.floor,me.character_id,s),nx,ny)
    or (me.floor=1 and (zero_entry(nx,ny) or online_in_boss_room(nx,ny)<>online_in_boss_room(me.x,me.y)
      or online_side_event_tile_blocked(online_side_event_closed_tiles(me.room_id,1),nx,ny,nx-dx,ny-dy)
      or (nx,ny)=((s#>>'{ramil,x}')::int,(s#>>'{ramil,y}')::int)))
    or (me.floor>1 and online_spirit_skill_in_arena(me.floor,plan,me.x,me.y)<>online_spirit_skill_in_arena(me.floor,plan,nx,ny))
    or exists(select from online_adventure_members a where a.room_id=me.room_id and a.floor=me.floor and a.finished_at is null and a.x=nx and a.y=ny);
   select ordinality-1,value into t,e from jsonb_array_elements(foes) with ordinality
    where (value->>'hp')::int>0 and (value->>'x')::int=nx and (value->>'y')::int=ny limit 1;
   if found then
    if k='pierce' and j>1 and coalesce(e->>'boss','false')<>'true' and e->>'id'<>'guardian'
     and (me.floor<>5 or online_dark_targetable(s,e,stamp)) then
     e:=e||jsonb_build_object('x',me.x+dx,'y',me.y+dy,'chainAt',stamp,'nextMoveAt',greatest((e->>'nextMoveAt')::bigint,stamp+700));
     s:=jsonb_set(s,array['enemies',t::text],e);
     fx:=fx||jsonb_build_object('focus',e->>'id','distance',j);
    end if;
    exit;
   end if;
   if k='line' then tx:=nx;ty:=ny;end if;
  end loop;
  if k='line' then
   if tx is null then raise exception 'そこには移動できません。';end if;
   update online_adventure_members set x=tx,y=ty,dir=heading where id=me.id;
   update online_presence set moved_at=clock_timestamp() where character_id=me.character_id;
   perform online_explore_step(me.room_id,me.floor,tx,ty,plan);
   fx:=fx||jsonb_build_object('distance',abs(tx-me.x)+abs(ty-me.y));
  elsif not fx?'focus' then raise exception '引き寄せられる敵がいません。';end if;
 end if;
 return jsonb_build_object('state',s,'fx',fx);
end $$;

do $combat$
declare d text; h regprocedure; enemy text; priority text; hook text;
begin
 d:=pg_get_functiondef('online_world_adventures(text,jsonb)'::regprocedure);
 if strpos(d,'zero_common_cast(')=0 then
  hook:=$q$if mastery_fx->>'code'='heal' then$q$;
  if strpos(d,hook)=0 then raise exception 'Missing shared action branch';end if;
  d:=replace(d,hook,$q$if mastery_fx->>'code' in ('heal','great_heal','burst','line','pierce','nova') then
   kind:=coalesce(payload->>'dir',member.dir);
   six_moved:=zero_common_cast(member,s,mastery_fx,kind,cfg);
   s:=six_moved->'state';mastery_fx:=six_moved->'fx';$q$);
  d:=replace(d,$q$'action_kind','heal','damage',0,'dir',member.dir,'mastery',mastery_fx$q$,
   $q$'action_kind',case when mastery_fx->>'code' in ('heal','great_heal') then 'heal' else 'skill' end,
    'damage',0,'dir',kind,'mastery',mastery_fx,'origin_x',member.x,'origin_y',member.y$q$);
  d:=replace(d,$q$update online_adventure_members set attack_at=clock_timestamp() where id=member.id;$q$,
   $q$update online_adventure_members set attack_at=clock_timestamp(),dir=kind where id=member.id returning * into member;$q$);
  d:=replace(d,$q$elsif action='skill' then n:=case when attack_type='dagger'$q$,
   $q$elsif action='skill' and six_code<>'surge' then n:=case when attack_type='dagger'$q$);
  d:=replace(d,$q$body_hit:=zero_six_hit(mastery_fx,enemy,wx,wy,dx,dy,body_hit);$q$,
   $q$body_hit:=case when six_code='surge' then greatest(abs(wx),abs(wy)) between 1 and 2 else zero_six_hit(mastery_fx,enemy,wx,wy,dx,dy,body_hit) end;$q$);
  if strpos(d,'when six_code=''surge''')=0 or strpos(d,'''origin_x'',member.x,''origin_y'',member.y')=0 then raise exception 'Missing event hooks';end if;
  execute d;
 end if;
 -- Valid live targets only; retreat, room and stealth rules still apply.
 d:=pg_get_functiondef('online_turn_target(uuid,jsonb)'::regprocedure);
 if strpos(d,'hateUntil')=0 then
  priority:=$q$(e->>'hateId'=a.character_id::text and (e->>'hateUntil')::bigint>online_adventure_now_ms())$q$;
  hook:=$q$abs(a.x-(e->>'x')::int)+abs(a.y-(e->>'y')::int)<=9$q$;
  d:=replace(d,hook,'('||hook||' or '||priority||')');
  d:=replace(d,'order by case when e->>','order by case when '||priority||' then 0 else 1 end, case when e->>');
  if strpos(d,'then 0 else 1 end, case when e->>')=0 then raise exception 'Missing target hook';end if;
  execute d;
 end if;
 foreach h in array array['online_snow_tick(uuid)'::regprocedure,'online_magma_tick(uuid)'::regprocedure,
  'online_storm_tick(uuid)'::regprocedure,'online_dark_tick(uuid)'::regprocedure,
  'online_sakura_tick(uuid)'::regprocedure,'online_element_tick(uuid,int)'::regprocedure] loop
  d:=pg_get_functiondef(h);
  if strpos(d,'hateUntil')>0 then continue;end if;
  enemy:=case when h='online_snow_tick(uuid)'::regprocedure then 'e' else 'enemy' end;
  priority:='('||enemy||'->>''hateId''=p.id::text and ('||enemy||'->>''hateUntil'')::bigint>online_adventure_now_ms())';
  hook:='order by abs(p.x-px)+abs(p.y-py),p.id limit 1';
  if strpos(d,hook)=0 then raise exception 'Missing aggro hook %',h;end if;
  d:=replace(d,hook,'order by case when '||priority||' then 0 else 1 end, abs(p.x-px)+abs(p.y-py),p.id limit 1');
  d:=replace(d,'abs(p.x-px)+abs(p.y-py)<=8','(abs(p.x-px)+abs(p.y-py)<=8 or '||priority||')');
  execute d;
 end loop;
end $combat$;

revoke all on function zero_common_cast(online_adventure_members,jsonb,jsonb,text,jsonb) from public,anon,authenticated;
do $permissions$
declare caller name;
begin
 select pg_get_userbyid(proowner) into caller from pg_proc where oid='online_world_adventures(text,jsonb)'::regprocedure;
 if caller in ('anon','authenticated') then raise exception 'Invalid game role';end if;
 execute format('grant execute on function zero_common_cast(online_adventure_members,jsonb,jsonb,text,jsonb) to %I',caller);
end $permissions$;
commit;
