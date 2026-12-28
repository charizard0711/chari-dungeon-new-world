begin;
-- Per character, alongside the existing profile icon. The first two milestones
-- are one-time rewards; either title can be earned again on a replay.
alter table online_characters add column if not exists nox_marks jsonb not null default '{}',
 add column if not exists nox_title text, add column if not exists nox_replay boolean not null default false;
insert into online_catalog(key,category,grade,shop_price,gacha_pool)
 values ('ramil_pin','item','D',null,false) on conflict(key) do nothing;

create or replace function zero_nox_award(cid uuid,k text) returns boolean
 language plpgsql set search_path=public,pg_temp as $$
declare ch online_characters; lv int; progress bigint;
begin
 select * into strict ch from online_characters where id=cid for update;
 if ch.nox_marks?k then return false;end if;
 if k='xp' then
  lv:=1+ch.adventure_xp/20;progress:=ch.xp_progress+100;
  while progress>=online_xp_needed(lv) loop
   progress:=progress-online_xp_needed(lv);lv:=lv+1;
  end loop;
  update online_characters set xp_progress=progress,adventure_xp=(lv-1)*20+(progress*20/online_xp_needed(lv))::int where id=cid;
 elsif k='gold' then
  update online_characters set gold=least(2147483647,gold::bigint+1000) where id=cid;
 elsif k='pin' then
  update online_characters set inventory=inventory||'{"ramil_pin":1}'::jsonb where id=cid;
 elsif k not in ('resist','guardian') then raise exception 'Invalid milestone';end if;
 update online_characters set nox_marks=nox_marks||jsonb_build_object(k,true) where id=cid;
 return true;
end $$;

create or replace function zero_nox_active(n jsonb,cid uuid,ts bigint) returns boolean
 language sql immutable as $$
 select coalesce(n->'party'?cid::text and ts>=(n->>'start')::bigint and ts<(n->>'stop')::bigint,false)
$$;

-- Attackers never enter the ordinary enemy list. They cannot die, get moved,
-- trigger on-kill rewards, be hit by a delayed burn or affect boss completion.
create or replace function zero_nox_tick(rid uuid,n jsonb,ts bigint,ev jsonb)
 returns jsonb language plpgsql set search_path=public,pg_temp as $$
declare
 startms bigint:=(n->>'start')::bigint; endms bigint:=(n->>'stop')::bigint;
 prev bigint:=(n->>'last')::bigint; dt int; spent int;
 r jsonb:=n->'ramil'; hp int:=(r->>'hp')::int; rx int:=(r->>'x')::int;ry int:=(r->>'y')::int;
 who text:=ev->>'character_id'; kind text:=ev->>'action_kind'; fx jsonb:=ev->'mastery';
 role text; npc jsonb; tx int;ty int; ax int;ay int;dx int;dy int;px int;py int;
 len int; hit boolean; shield boolean; victim uuid; target record; me record;
 amount int; age int; step record; blast jsonb; earned jsonb;
begin
 if n is null or n?'done' or ts<startms then return n;end if;
 if ts>=endms+24000 then return n||'{"done":true}'::jsonb;end if;
 dt:=greatest(0,least(endms,ts)-greatest(startms,prev));
 if dt<85 and ev is null and ts<endms then return n;end if;
 spent:=least(ts,endms)-startms;
 if who is not null and zero_nox_active(n,who::uuid,ts) then
  select * into me from online_adventure_members m where m.room_id=rid and m.character_id=who::uuid
   and m.finished_at is null and m.floor=1;
  if found then
   px:=(ev->>'origin_x')::int;py:=(ev->>'origin_y')::int;
   dx:=case ev->>'dir' when 'left' then -1 when 'right' then 1 else 0 end;
   dy:=case ev->>'dir' when 'up' then -1 when 'down' then 1 else 0 end;
   if fx->>'code'='great_heal' and hp between 1 and 119 and abs(me.x-rx)+abs(me.y-ry)<=6 then
    amount:=least(120-hp,45);hp:=hp+amount;
    r:=r||jsonb_build_object('healed',ts,'amount',amount);
    if zero_nox_award(me.character_id,'guardian') then
     n:=jsonb_set(n,array['party',who,'earned','guardian'],to_jsonb(ts));
    end if;
   elsif fx->>'code'='pierce' and fx->>'focus'='ramil' then
    rx:=px+dx;ry:=py+dy;r:=r||jsonb_build_object('x',rx,'y',ry,'pulled',ts);
   end if;
   if kind in ('attack','skill','spirit_skill') then
    for role in select unnest(array['onyx','scarlet']) loop
     npc:=n->role;ax:=(npc->>'x')::int-px;ay:=(npc->>'y')::int-py;
     len:=case when kind='attack' then coalesce((ev->>'noxReach')::int,1) else 1 end;
     hit:=ax*dx+ay*dy between 1 and len and ax*dy=ay*dx;
     if kind='skill' then
      hit:=case fx->>'code' when 'pierce' then fx->>'focus'=role
       when 'burst' then ax between -5 and 4 and ay between -5 and 4
       when 'surge' then greatest(abs(ax),abs(ay)) between 1 and 2
       when 'nova' then false when 'line' then false
       else zero_six_hit(fx,npc,ax,ay,dx,dy,case fx->>'family'
        when 'longsword' then ax*dx+ay*dy=1 and abs(ax*dy-ay*dx)<=1
        when 'greatsword' then greatest(abs(ax),abs(ay))=1
        when 'lance' then (ax=0 or ay=0) and abs(ax)+abs(ay)<=2 else hit end) end;
     elsif kind='spirit_skill' then
      hit:=ev->'hit_tiles' @> jsonb_build_array(jsonb_build_object('x',px+ax,'y',py+ay));
     end if;
     if hit then
      n:=jsonb_set(n,array[role,'immune'],to_jsonb(ts));
      if not n?'firstHit' then n:=n||jsonb_build_object('firstHit',ts);end if;
     end if;
    end loop;
   end if;
  end if;
 end if;

 -- Count time with a live connection inside the arena, not time spent offline.
 for target in select m.character_id cid,m.x,m.y,c.hp,online_character_hp_max(c.id) cap
  from online_adventure_members m join online_presence p using(character_id)
  join online_characters c on c.id=m.character_id
  where m.room_id=rid and m.floor=1 and m.finished_at is null and p.location='dungeon'
   and n->'party'?m.character_id::text and c.hp>0 and online_in_boss_room(m.x,m.y)
   and p.seen_at>clock_timestamp()-interval '4 seconds' order by m.character_id loop
  who:=target.cid::text;
  age:=(n#>>array['party',who,'ms'])::int+least(dt,1500);
  earned:=n#>array['party',who,'earned'];
  if age>=10000 and (n#>>array['party',who,'ms'])::int<10000 then
   if zero_nox_award(target.cid,'xp') then earned:=earned||jsonb_build_object('xp',ts);end if;
  end if;
  if age>=20000 and (n#>>array['party',who,'ms'])::int<20000 then
   if zero_nox_award(target.cid,'gold') then earned:=earned||jsonb_build_object('gold',ts);end if;
  end if;
  if ts>=endms then
   if hp>0 and age>=30000 and endms-startms=30000 and zero_nox_award(target.cid,'resist') then
    earned:=earned||jsonb_build_object('resist',ts);
   end if;
  end if;
  n:=jsonb_set(n,array['party',who],jsonb_build_object('ms',age,'earned',earned));
 end loop;
 if ts<endms then
  -- Ramil heals the most wounded player while the pair is closing in.
  if ts>=coalesce((r->>'cast')::bigint+5500,startms+3500) then
   select c.id,c.hp,online_character_hp_max(c.id) cap,m.x,m.y into target
    from online_characters c join online_adventure_members m on m.character_id=c.id
    where m.room_id=rid and m.floor=1 and m.finished_at is null and n->'party'?c.id::text
    and c.hp between 1 and online_character_hp_max(c.id)-1 and online_in_boss_room(m.x,m.y)
    order by c.hp::numeric/online_character_hp_max(c.id) limit 1;
   if found then
    amount:=least(target.cap-target.hp,ceil(target.cap*.24)::int);
    update online_characters set hp=online_characters.hp+amount where id=target.id;
    r:=r||jsonb_build_object('cast',ts,'tx',target.x,'ty',target.y,'power',amount);
   end if;
  end if;
  for role in select unnest(array['onyx','scarlet']) loop
   npc:=n->role; ax:=(npc->>'x')::int;ay:=(npc->>'y')::int;
   blast:=npc->'warn';
   if blast is not null then
    if ts<(blast->>'due')::bigint then continue;end if;
    -- Resolve the telegraphed lane, stopping at the FIRST body in its path.
    dx:=(blast->>'dx')::int;dy:=(blast->>'dy')::int;
    for len in 1..(blast->>'range')::int loop
     tx:=ax+dx*len;ty:=ay+dy*len;
     select m.character_id into victim from online_adventure_members m join online_presence p using(character_id)
      where m.room_id=rid and m.finished_at is null and m.floor=1 and m.x=tx and m.y=ty
       and n->'party'?m.character_id::text and p.location='dungeon' and p.seen_at>clock_timestamp()-interval '4 seconds'
      order by m.character_id limit 1;
     exit when victim is not null or (tx,ty)=(rx,ry);
    end loop;
    select exists(select from online_adventure_members d where d.room_id=rid and d.finished_at is null
     and d.nova_floor=1 and d.nova_until>ts and abs(tx-d.nova_x)<=1 and abs(ty-d.nova_y)<=1) into shield;
    amount:=0;
    if victim is not null then
     if not shield then
      amount:=ceil(online_character_hp_max(victim)*case when role='onyx' then .36 else .28 end)::int;
      update online_characters set hp=greatest(1,online_characters.hp-amount) where id=victim and online_characters.hp>0;
     end if;
    elsif (tx,ty)=(rx,ry) and not shield then
     amount:=case when role='onyx' then 23 else 18 end;hp:=greatest(0,hp-amount);
    end if;
    npc:=(npc-'warn')||jsonb_build_object('hit',ts,'tx',tx,'ty',ty,'damage',amount,'blocked',shield,
     'covered',victim is not null and (ax+dx*(blast->>'range')::int,ay+dy*(blast->>'range')::int)=(rx,ry),
     'ready',ts+case when role='onyx' then 1800 else 1400 end,'move',ts+480);
   elsif ts>=coalesce((npc->>'move')::bigint,0) then
    tx:=rx;ty:=ry;
    if spent<10000 then
     select x,y into target from online_adventure_members m where m.room_id=rid and m.floor=1 and m.finished_at is null
      and n->'party'?m.character_id::text and online_in_boss_room(x,y)
      order by abs(x-ax)+abs(y-ay),m.character_id limit 1;
     if found then tx:=target.x;ty:=target.y;end if;
    end if;
    dx:=sign(tx-ax);dy:=sign(ty-ay);len:=abs(tx-ax)+abs(ty-ay);
    if (dx=0 or dy=0) and len between 1 and (case when role='onyx' then 2 else 12 end) then
     if ts>=coalesce((npc->>'ready')::bigint,0) then
      npc:=npc||jsonb_build_object('warn',jsonb_build_object('dx',dx,'dy',dy,'range',len,'due',ts+1050));
     end if;
    else
     select x,y into step from (values (ax+1,ay),(ax-1,ay),(ax,ay-1),(ax,ay+1)) p(x,y)
      where online_in_boss_room(x,y) and (x,y)<>(rx,ry)
       and (x,y)<>((n#>>'{onyx,x}')::int,(n#>>'{onyx,y}')::int)
       and (x,y)<>((n#>>'{scarlet,x}')::int,(n#>>'{scarlet,y}')::int)
       and not exists(select from online_adventure_members m where m.room_id=rid and m.floor=1 and m.finished_at is null and m.x=p.x and m.y=p.y)
      order by case when role='scarlet' then least(abs(x-tx),abs(y-ty))*5 else 0 end+abs(x-tx)+abs(y-ty),y,x limit 1;
     if found then npc:=npc||jsonb_build_object('x',step.x,'y',step.y,'move',ts+340);end if;
    end if;
   end if;
   n:=jsonb_set(n,array[role],npc);
   exit when hp<=0;
  end loop;
 end if;
 n:=n||jsonb_build_object('last',ts,'ramil',r||jsonb_build_object('hp',hp));
 if ts>=endms or hp<=0 then
  n:=n||jsonb_build_object('done',true,'stop',least(endms,ts));
  for who in select jsonb_object_keys(n->'party') loop
   update online_characters set hp=online_character_hp_max(id) where id=who::uuid and online_characters.hp>0
    and exists(select from online_adventure_members m where m.character_id=who::uuid and m.room_id=rid and m.floor=1 and m.finished_at is null);
  end loop;
 end if;
 return n;
end $$;

create or replace function zero_nox_block(b jsonb,cid uuid,ts bigint,x int,y int)
 returns boolean language sql immutable as $$
 select coalesce(zero_nox_active(b->'nox',cid,ts) and
  (not online_in_boss_room(x,y) or exists(select from jsonb_each(b->'nox') a
   where a.key in ('ramil','onyx','scarlet') and a.value @> jsonb_build_object('x',x,'y',y))),false)
$$;

-- Change only the timeline for newly cleared fights. A pre-update scene
-- still finishes with its original clock. No client-supplied reward flags.
create or replace function zero_ramil_locked(s jsonb,cid uuid,stamp bigint) returns boolean
language sql immutable set search_path=public,pg_temp as $$
 select coalesce(s#>>'{bossEncounter,phase}'='cleared' and stamp<(s#>>'{bossEncounter,untilMs}')::bigint
  and (s#>'{bossEncounter,captives}') @> jsonb_build_array(jsonb_build_object('id',cid))
  and not zero_nox_active(s#>'{bossEncounter,nox}',cid,stamp),false)
$$;

do $patch$
declare rec record;d text;idx int;actor name;f regprocedure;
begin
 for rec in select * from (values
 ('zero_ramil_scene',array[
  'guided boolean; stamp bigint;', 'duel_state jsonb; role text; spot record; ev jsonb; guided boolean; stamp bigint;',
  $a$if party is not null then
   boss:=boss||jsonb_build_object('captives',party,'untilMs',(boss->>'at')::bigint+case when guided then 33000 else 22000 end);
  end if;$a$,
  $a$if party is not null and (guided or exists(select from online_characters where id=new.creator and nox_replay)) then
   stamp:=(boss->>'at')::bigint;
   duel_state:=jsonb_build_object('start',stamp+24000,'stop',stamp+54000,'last',stamp+24000,
    'party',(select jsonb_object_agg(p->>'id','{"ms":0,"earned":{}}'::jsonb) from jsonb_array_elements(party) p));
   foreach role in array array['ramil','onyx','scarlet'] loop
    select x,y into strict spot from generate_series(44,56) xs(x),generate_series(8,18) ys(y)
     where not exists(select from online_adventure_members m where m.room_id=new.id and m.floor=1 and m.finished_at is null and m.x=xs.x and m.y=ys.y)
      and not exists(select from jsonb_each(duel_state) j where j.value @> jsonb_build_object('x',x,'y',y))
      and not online_adventure_blocked(x,y,1,new.snapshot)
     order by abs(x-case role when 'ramil' then 49 else 55 end)+abs(y-case role when 'onyx' then 10 else 14 end),x,y limit 1;
    duel_state:=jsonb_set(duel_state,array[role],jsonb_build_object('id',role,'x',spot.x,'y',spot.y,'hp',case role when 'ramil' then 120 else 999999 end));
   end loop;
   update online_characters set nox_replay=false where id=new.creator and nox_replay;
   boss:=boss||jsonb_build_object('captives',party,'untilMs',stamp+78000,'nox',duel_state);
  end if;$a$,
  $a$boss:=prev;$a$,
  $a$boss:=prev;
  duel_state:=prev->'nox';
  if duel_state is not null and not duel_state?'settled' then
   stamp:=online_adventure_now_ms();
   if new.snapshot->>'seq' is distinct from old.snapshot->>'seq'
    and new.snapshot#>>'{events,-1,id}'=new.snapshot->>'seq' then ev:=new.snapshot#>'{events,-1}';end if;
   duel_state:=zero_nox_tick(new.id,duel_state,stamp,ev);
   if duel_state?'done' and not ((prev->'nox')?'done') then
    select jsonb_agg(p||jsonb_build_object('x',coalesce(m.x,(p->>'x')::int),'y',coalesce(m.y,(p->>'y')::int)) order by pos)
     into party from jsonb_array_elements(prev->'captives') with ordinality a(p,pos)
     left join online_adventure_members m on m.room_id=new.id and m.character_id=(p->>'id')::uuid and m.floor=1 and m.finished_at is null;
    boss:=boss||jsonb_build_object('captives',party,'untilMs',(duel_state->>'stop')::bigint+24000);
   end if;
   if stamp>=(boss->>'untilMs')::bigint then
    for role in select jsonb_object_keys(duel_state->'party') loop
     if zero_nox_award(role::uuid,'pin') then
      duel_state:=jsonb_set(duel_state,array['party',role,'earned','pin'],to_jsonb(stamp));
     end if;
    end loop;
    duel_state:=duel_state||'{"settled":true}'::jsonb;
   end if;
   boss:=jsonb_set(boss,'{nox}',duel_state);
  end if;$a$]),
 ('online_dungeon_walk',array[
  'nx:=(step->>''x'')::int;ny:=(step->>''y'')::int;',
  $a$nx:=(step->>'x')::int;ny:=(step->>'y')::int;
  if m.floor=1 and zero_nox_block(s->'bossEncounter',c.id,nowms,nx,ny) then stopped:=true;exit;end if;$a$]),
 ('online_world',array[
  $a$if action='drop_item' and payload->>'kind'='back_key_1'$a$,
  $a$if action in ('drop_item','use_item','claim_item') and (payload->>'kind'='ramil_pin' or payload->>'key'='ramil_pin') then
   raise exception '大切なものです。';end if;
  if action in ('use_item','interact','room_stairs','room_teleport','room_return','room_finish','room_abandon',
     'room_enter','drop_item','drop_equipment','cast_panel_skill','drop_weapon','drop_gold') and exists(
   select from online_presence p join online_adventure_members m using(character_id)
    join online_adventure_rooms r on r.id=m.room_id
   where p.user_id=auth.uid() and p.location='dungeon' and m.floor=1 and m.finished_at is null
    and r.snapshot#>'{bossEncounter,nox,party}'?m.character_id::text
    and (r.snapshot#>>'{bossEncounter,untilMs}')::bigint>online_adventure_now_ms()
  ) then action:='poll';end if;
  if action='drop_item' and payload->>'kind'='back_key_1'$a$]),
 ('online_world_adventures',array[
  'if nx is null or ny is null or abs(nx-member.x)+abs(ny-member.y)<>1 or (',
  'if nx is null or ny is null or abs(nx-member.x)+abs(ny-member.y)<>1 or (member.floor=1 and zero_nox_block(s->''bossEncounter'',c.id,online_adventure_now_ms(),nx,ny)) or (',
  'mastery_fx:=zero_six_aim(mastery_fx,member,s,dx,dy);',
  $a$if member.floor=1 and zero_nox_active(s#>'{bossEncounter,nox}',c.id,passive_at) then
      mastery_fx:=zero_six_aim(mastery_fx,member,jsonb_set(s,'{enemies}',jsonb_build_array(
       s#>'{bossEncounter,nox,onyx}',s#>'{bossEncounter,nox,scarlet}')),dx,dy);
     else mastery_fx:=zero_six_aim(mastery_fx,member,s,dx,dy);end if;$a$,
  $a$'attack_ms',swing_ms,'mastery',mastery_fx$a$,
  $a$'attack_ms',swing_ms,'noxReach',reach,'mastery',mastery_fx$a$]),
 ('zero_master_cast',array[
  'if jsonb_array_length(fx->''heals'')=0 then',
  $a$if k='great_heal' and me.floor=1 and exists(select from online_adventure_rooms a
    cross join lateral (select a.snapshot#>'{bossEncounter,nox}' n) b
    where a.id=me.room_id and zero_nox_active(n,c.id,nowms)
     and (n#>>'{ramil,hp}')::int between 1 and 119
     and abs((n#>>'{ramil,x}')::int-me.x)+abs((n#>>'{ramil,y}')::int-me.y)<=6) then
    fx:=fx||'{"ramilHeal":true}'::jsonb;
  elsif jsonb_array_length(fx->'heals')=0 then$a$]),
 ('zero_common_cast',array[
  $a$-- The first occupied square$a$,
  $a$if me.floor=1 and zero_nox_active(s#>'{bossEncounter,nox}',me.character_id,stamp) then
    if (nx,ny)=((s#>>'{bossEncounter,nox,ramil,x}')::int,(s#>>'{bossEncounter,nox,ramil,y}')::int) then
     if k='pierce' then fx:=fx||jsonb_build_object('focus','ramil','ally','ramil');end if;exit;
    elsif (nx,ny)=((s#>>'{bossEncounter,nox,onyx,x}')::int,(s#>>'{bossEncounter,nox,onyx,y}')::int) then
     if k='pierce' then fx:=fx||jsonb_build_object('focus','onyx');end if;exit;
    elsif (nx,ny)=((s#>>'{bossEncounter,nox,scarlet,x}')::int,(s#>>'{bossEncounter,nox,scarlet,y}')::int) then
     if k='pierce' then fx:=fx||jsonb_build_object('focus','scarlet');end if;exit;
    end if;
   end if;
   -- The first occupied square$a$]),
 ('online_friend_icons',array[
  $a$if action='save' then$a$,
  $a$if action='title' then
   update online_characters set nox_title=icon where id=active.id and user_id=uid
    and (icon is null or (icon in ('guardian','resist') and nox_marks?icon)) returning * into active;
   if not found then raise exception '未解放です。';end if;
  elsif action='replay' then
   update online_characters set nox_replay=(icon='on') where id=active.id and user_id=uid
    and icon in ('on','off') and 1=any(xp_bosses) returning * into active;
   if not found then raise exception '未解放です。';end if;
  elsif action='save' then$a$,
  'icons jsonb;', 'icons jsonb; titles jsonb;',
  'into icons from online_friendships f', $a$,coalesce(jsonb_object_agg(f.id,chosen.nox_title) filter(where chosen.nox_title is not null),'{}')
  into icons,titles from online_friendships f$a$,
  'select c.friend_icon from online_characters c','select c.friend_icon,c.nox_title from online_characters c',
  $a$'friends',icons$a$,
  $a$'friends',icons,'titles',titles,'title',active.nox_title,'marks',active.nox_marks,
   'cleared',1=any(active.xp_bosses),'replay',active.nox_replay$a$])
 ) changes(fn,edits)
 loop
  select replace(pg_get_functiondef(oid),chr(13),'') into strict d from pg_proc
   where pronamespace='public'::regnamespace and proname=rec.fn;
  if strpos(d,'/* nox_defense_v1 */')>0 then continue;end if;
  for idx in 1..array_length(rec.edits,1) by 2 loop
   if strpos(d,rec.edits[idx])=0 then raise exception 'Nox hook mismatch %: %',rec.fn,rec.edits[idx];end if;
   d:=replace(d,rec.edits[idx],rec.edits[idx+1]);
  end loop;
  execute replace(d,'AS $function$','AS $function$ /* nox_defense_v1 */');
 end loop;
 for f in select oid::regprocedure from pg_proc where pronamespace='public'::regnamespace and starts_with(proname,'zero_nox_') loop
  execute format('revoke all on function %s from public,anon,authenticated',f);
  for actor in select distinct pg_get_userbyid(proowner) from pg_proc where pronamespace='public'::regnamespace
   and proname in ('online_world','online_world_adventures','online_adventure_tick','online_dungeon_walk','zero_ramil_scene','zero_master_cast','zero_common_cast','zero_ramil_locked') loop
   if actor in ('anon','authenticated') then raise exception 'Unexpected game owner';end if;
   if not has_function_privilege(actor,f,'execute') then execute format('grant execute on function %s to %I',f,actor);end if;
  end loop;
 end loop;
end $patch$;
commit;
