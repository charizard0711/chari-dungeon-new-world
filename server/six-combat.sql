-- Run after six-book.sql. Keep damage, loot and boss phase changes in the
-- existing server-authoritative adventure loop. A realtime turn is one second.
begin;
set local search_path = public,pg_temp;

alter table online_adventure_members
 add column if not exists six_barrier integer not null default 0,
 add column if not exists six_mirror integer not null default 0;

-- Only enemy damage consumes these buffs. Apply before clamping lethal damage.
create or replace function zero_six_guard(rid uuid,cid uuid,n int)
returns int language plpgsql set search_path=public,pg_temp as $$
declare shield int; mirror int; net int;
begin
 if n<=0 then return n;end if;
 select six_barrier,six_mirror into shield,mirror from online_adventure_members
 where room_id=rid and character_id=cid and finished_at is null and (six_barrier>0 or six_mirror>0) for update;
 if not found then return n;end if;
 net:=round(n*(100-mirror)/100.0)::int;
 update online_adventure_members set six_barrier=greatest(0,shield-net),six_mirror=0
 where room_id=rid and character_id=cid;
 return greatest(0,net-shield);
end $$;

create or replace function zero_six_atk(e jsonb,stamp bigint)
returns int language sql immutable as $$
 select case when (e->>'sixWeakenUntil')::bigint>stamp
  then greatest(1,round((e->>'atk')::numeric*(100-(e->>'sixWeaken')::int)/100)::int)
  else (e->>'atk')::int end
$$;

create or replace function zero_six_def(e jsonb,stamp bigint,fx jsonb)
returns numeric language sql immutable as $$
 select coalesce((e->>'def')::numeric,0)
  *case when (e->>'sixBreakUntil')::bigint>stamp then (100-(e->>'sixBreak')::numeric)/100 else 1 end
  *case when fx->>'code'='rail_cannon' then case when fx->>'variant'='true' then .72 else .75 end else 1 end
$$;

create or replace function zero_six_clear(me online_adventure_members,s jsonb,x int,y int)
returns boolean language sql stable set search_path=public,pg_temp as $$
 select not exists(select from generate_series(1,greatest(abs(x),abs(y))) step
 where online_adventure_blocked(me.x+round(x*step::numeric/greatest(abs(x),abs(y)))::int,
 me.y+round(y*step::numeric/greatest(abs(x),abs(y)))::int,me.floor,s))
$$;

-- Select from the pre-hit snapshot, so a kill or knockback cannot retarget a
-- later iteration. Never trust a client-supplied victim, range, or colour.
create or replace function zero_six_aim(fx jsonb,me online_adventure_members,s jsonb,dx int,dy int)
returns jsonb language plpgsql stable set search_path=public,pg_temp as $$
declare k text:=fx->>'code'; t text:=fx->>'family'; reach int; farthest boolean;
 first_foe jsonb; dist int; bounces jsonb;
begin
 reach:=case k when 'base' then case t when 'bow' then 7 when 'handgun' then 3 when 'dagger' then 3 end
  when 'flash_point' then 3 when 'glacier_pike' then 5 when 'shadow_pin' then 3 when 'phantom_fang' then 4
  when 'frost_bloom' then 7 when 'fallen_star' then 7 when 'thunder_trio' then 6
  when 'ricochet' then 5 when 'incendiary' then 5 end;
 if reach is null then return fx;end if;
 farthest:=k in ('glacier_pike','fallen_star');
 select e,r into first_foe,dist from jsonb_array_elements(s->'enemies') e
 cross join lateral (select (e->>'x')::int-me.x x,(e->>'y')::int-me.y y) a
 cross join lateral (select a.x*dx+a.y*dy r) b
 where (e->>'hp')::int>0 and r between 1 and reach and a.x*dy=a.y*dx
 and (me.floor<>5 or online_dark_targetable(s,e,online_adventure_now_ms()))
 and zero_six_clear(me,s,a.x,a.y)
 order by case when farthest then -r else r end,e->>'id' limit 1;
 if not found then return fx;end if;
 if k='ricochet' then
  select jsonb_agg(foe_id) into bounces from (
   select e->>'id' foe_id from jsonb_array_elements(s->'enemies') e
   cross join lateral (select (e->>'x')::int-me.x x,(e->>'y')::int-me.y y) a
   where (e->>'hp')::int>0 and e->>'id'<>first_foe->>'id' and greatest(abs(x-dx*dist),abs(y-dy*dist))<=2
   and (me.floor<>5 or online_dark_targetable(s,e,online_adventure_now_ms()))
   and zero_six_clear(me,s,x,y)
   order by abs(x-dx*dist)+abs(y-dy*dist),foe_id limit 2
  ) nearby;
 end if;
 return fx||jsonb_build_object('focus',first_foe->>'id','distance',dist,'bounces',coalesce(bounces,'[]'));
end $$;

-- Forward / side coordinates use the same cardinal transform in every heading.
create or replace function zero_six_hit(fx jsonb,e jsonb,x int,y int,dx int,dy int,orig boolean)
returns boolean language plpgsql immutable set search_path=public,pg_temp as $$
declare k text:=fx->>'code'; t text:=fx->>'family'; f int:=x*dx+y*dy; side int:=abs(x*dy-y*dx);
 r int:=greatest(abs(x),abs(y)); direct boolean:=coalesce(e->>'id'=fx->>'focus',false);
begin
 if r=0 then return false;end if;
 return case
 when k='base' and t in ('bow','handgun','dagger') or k in ('shadow_pin','thunder_trio','phantom_fang') then direct
 when k='ricochet' then direct or coalesce((fx->'bounces')?(e->>'id'),false)
 when k in ('frost_bloom','fallen_star','incendiary') then side<=1 and coalesce(abs(f-(fx->>'distance')::int)<=1,false)
 when k in ('mirror_tide','crimson_oath') then r=1
 when k in ('time_maelstrom','tidal_return','gale_dance','bell_chime') then r<=2
 when k in ('thunder_cross','flame_cross') then (x=0 or y=0) and r<=3
 when k in ('flash_point','dawn_blade','mountain_split','haze_double','thunder_draw','glacier_pike','rail_cannon')
 then side=0 and f between 1 and case k when 'flash_point' then 3 when 'mountain_split' then 4 when 'haze_double' then 4
  when 'thunder_draw' then 6 when 'rail_cannon' then 7 else 5 end
 when k in ('frost_heave','lance_shower','ice_knives','black_feathers','thunder_maul')
 then side<=1 and f between 1 and case k when 'frost_heave' then 3 when 'lance_shower' then 5 when 'thunder_maul' then 2 else 4 end
 when k='inferno_fall' then side<=1 and f between 0 and 2
 when k='tectonic_crash' then side<=1 and f between 2 and 4
 when k='ibis_return' then f=1 and side<=1
 else zero_master_hit(k,t,x,y,dx,dy,orig) end;
end $$;

-- Resolve simultaneous strikes in a single damage roll and award a kill once.
-- Unique skills are percentages of normal damage, never multiples of the
-- weapon's level-1 special. Retain legacy shared-skill scaling.
create or replace function zero_six_scale(fx jsonb,e jsonb,f int,side int,base_multiplier numeric)
returns numeric language plpgsql immutable set search_path=public,pg_temp as $$
declare
 k text:=fx->>'code'; t text:=fx->>'family'; v int:=case when fx->>'variant'='true' then 1 else 0 end;
 r int:=greatest(abs(f),side); direct boolean:=e->>'id'=fx->>'focus'; pct numeric;
begin
 if k='base' or zero_master_shareable(k) then
  pct:=case t when 'dagger' then 200+v*10 when 'handgun' then 325
   when 'dual_sword' then 450+v*21 when 'twin_daggers' then 450+v*21
   when 'hammer' then 160+v*8 when 'bow' then 180+v*9 else coalesce(base_multiplier,1.5)*100 end;
  return pct*zero_master_scale(fx)/100;
 end if;
 pct:=case k
 when 'second' then round(zero_master_scale(fx-'wake')*(100+5*v))
 when 'ultimate' then 320+16*v
 when 'mirror_tide' then 150
 when 'flash_point' then 175+case when direct then 45+10*v else 0 end
 when 'dawn_blade' then 215
 when 'mountain_split' then 185
 when 'frost_heave' then 160+8*v
 when 'inferno_fall' then case when f=1 and side=0 then 270+14*v else 145 end
 when 'ibis_return' then 90+110+10*v
 when 'haze_double' then 140+75+10*v
 when 'thunder_draw' then case when (e->>'hp')::int=(e->>'max')::int then 280+14*v else 235 end
 when 'shadow_pin' then 180+9*v
 when 'crimson_oath' then 165
 when 'time_maelstrom' then 190+10*v
 when 'glacier_pike' then 170+9*v
 when 'thunder_cross' then 180+case when r=1 then 50+10*v else 0 end
 when 'lance_shower' then 3*(65+3*v)
 when 'frost_bloom' then case when direct then 185 else 105+7*v end
 when 'thunder_trio' then 60+70+90+11*v
 when 'fallen_star' then case when direct then 255+13*v else 130 end
 when 'ricochet' then case when direct then 165 else 95+6*v end
 when 'incendiary' then 150
 when 'rail_cannon' then 220
 when 'tidal_return' then 145+case when r=1 then 55+10*v else 0 end
 when 'flame_cross' then 190+case when f>0 and side=0 then 60+12*v else 0 end
 when 'gale_dance' then 4*(50+3*v)
 when 'ice_knives' then case when side=0 then 190+10*v else 125 end
 when 'phantom_fang' then 2*(105+5*v)
 when 'black_feathers' then case when (e->>'hp')::numeric*2<=(e->>'max')::int then 245+12*v else 180 end
 when 'bell_chime' then 145
 when 'thunder_maul' then 195+10*v
 when 'tectonic_crash' then case when f=3 and side=0 then 260+13*v else 155 end
 end;
 if pct is null then raise exception 'Unsupported weapon skill %',k;end if;
 return pct*(1+coalesce((fx->>'wake')::int,0)*.1)/100;
end $$;

create or replace function zero_six_status(fx jsonb,e jsonb,stamp bigint,side int)
returns jsonb language plpgsql immutable as $$
declare k text:=fx->>'code'; t text:=fx->>'family'; v int:=case when fx->>'variant'='true' then 1 else 0 end;
 stun int; root int;
begin
 if k='base' and t='lance' then
  return e||jsonb_build_object('sixWeaken',20+2*v,'sixWeakenUntil',stamp+3000);
 elsif k='mountain_split' or k='base' and t='handgun' then
  return e||jsonb_build_object('sixBreak',case k when 'mountain_split' then 12 else 10 end+2*v,
   'sixBreakUntil',stamp+case k when 'mountain_split' then 2000 else 3000 end);
 end if;
 stun:=case when k='base' and t='bow' then 2 when k='base' and t='dagger' then 5
  when k='thunder_maul' and side=0 or k='glacier_pike' and fx->>'focus'=e->>'id' then 1 else 0 end;
 root:=case k when 'shadow_pin' then 2 when 'frost_heave' then 1 else 0 end;
 if stun+root=0 then return e;end if;
 e:=e||jsonb_build_object('nextMoveAt',greatest((e->>'nextMoveAt')::bigint,stamp+1000*greatest(root,stun)));
 if stun>0 then
  return e||jsonb_build_object('stunnedUntil',greatest((e->>'stunnedUntil')::bigint,stamp+1000*stun),
   'nextAttackAt',greatest((e->>'nextAttackAt')::bigint,stamp+1000*stun),
   'nextTraitAt',greatest((e->>'nextTraitAt')::bigint,stamp+1000*stun),
   'nextAreaAt',greatest((e->>'nextAreaAt')::bigint,stamp+1000*stun));
 end if;
 return e;
end $$;

-- Check the live array to avoid moving two enemies into the same tile.
create or replace function zero_six_displace(me online_adventure_members,s jsonb,items jsonb,e jsonb,push int)
returns jsonb language plpgsql stable set search_path=public,pg_temp as $$
declare x0 int:=(e->>'x')::int; y0 int:=(e->>'y')::int;
 nx int:=x0+push*sign(x0-me.x)::int; ny int:=y0+push*sign(y0-me.y)::int;
begin
 if coalesce((e->>'boss')::boolean,false) or e->>'id'='guardian'
  or (me.floor=1 and (zero_entry(nx,ny) or online_in_boss_room(nx,ny)<>online_in_boss_room(x0,y0)))
  or online_adventure_blocked(nx,ny,me.floor,s)
  or exists(select from jsonb_array_elements(items) z where (z->>'hp')::int>0 and (z->>'x')::int=nx and (z->>'y')::int=ny)
  or exists(select from online_adventure_members m where m.room_id=me.room_id and m.floor=me.floor and m.finished_at is null and m.x=nx and m.y=ny)
 then return e;end if;
 return e||jsonb_build_object('x',nx,'y',ny);
end $$;

create or replace function zero_six_support(fx jsonb,me online_adventure_members,s jsonb,dx int,dy int)
returns void language plpgsql set search_path=public,pg_temp as $$
declare k text:=fx->>'code'; v int:=case when fx->>'variant'='true' then 1 else 0 end;
begin
 if k='mirror_tide' then
  update online_adventure_members set six_mirror=greatest(six_mirror,15+3*v) where id=me.id;
 elsif k='bell_chime' then
  update online_adventure_members m set six_barrier=greatest(m.six_barrier,45+5*v)
  from online_characters ch join online_presence p on p.character_id=ch.id
  where m.room_id=me.room_id and m.floor=me.floor and m.finished_at is null and m.rail_trip is null
   and m.character_id=ch.id and ch.hp>0 and p.location='dungeon' and p.seen_at>statement_timestamp()-interval '20 seconds'
   and greatest(abs(m.x-me.x),abs(m.y-me.y))<=2 and zero_six_clear(me,s,m.x-me.x,m.y-me.y);
 elsif k='dawn_blade' then
  update online_characters ch set hp=least(online_equipment_hp(ch.gear)+online_growth_hp(ch.adventure_xp,ch.growth),ch.hp+40+5*v)
  from online_adventure_members m join online_presence p on p.character_id=m.character_id
  where m.room_id=me.room_id and m.floor=me.floor and m.finished_at is null and m.rail_trip is null
   and m.character_id=ch.id and ch.hp>0 and p.location='dungeon' and p.seen_at>statement_timestamp()-interval '20 seconds'
   and (m.x-me.x)*dx+(m.y-me.y)*dy between 1 and 5 and (m.x-me.x)*dy=(m.y-me.y)*dx
   and zero_six_clear(me,s,m.x-me.x,m.y-me.y);
 end if;
end $$;

-- Incoming spells and physical attacks already funnel through growth_guard.
-- Wrap only these combat sites, not generic HP changes or revival scripts.
do $incoming$
declare h regprocedure; d text; a text; time_var text; attr text;
begin
 foreach h in array array[
  'online_adventure_tick(uuid)'::regprocedure,
  'online_enemy_step_cached(uuid,text,uuid,jsonb,jsonb)'::regprocedure,
  'online_snow_tick(uuid)'::regprocedure, 'online_magma_tick(uuid)'::regprocedure,
  'online_storm_tick(uuid)'::regprocedure, 'online_dark_tick(uuid)'::regprocedure,
  'online_sakura_tick(uuid)'::regprocedure, 'online_element_tick(uuid,int)'::regprocedure
 ] loop
  d:=pg_get_functiondef(h);
  if strpos(d,'zero_six_guard(')>0 or strpos(d,'zero_arsenal_guard(')>0 then continue;end if;
  a:=case when strpos(d,'ch.hp-online_growth_guard(')>0 then 'ch.' else '' end;
  d:=replace(d,'hp-online_growth_guard(','hp-zero_six_guard(rid,'||a||'id,online_growth_guard(');
  d:=replace(d,'),'||a||'gear),'||a||'growth))','),'||a||'gear),'||a||'growth)))');
  time_var:=case when strpos(d,'nowms bigint')>0 then 'nowms' else 'stamp' end;
  foreach attr in array array['e','enemy'] loop
   d:=replace(d,'('||attr||'->>''atk'')::int','zero_six_atk('||attr||','||time_var||')');
  end loop;
  if strpos(d,'zero_six_guard(')=0 or strpos(d,','||a||'growth)))')=0
    or (h<>'online_adventure_tick(uuid)'::regprocedure and strpos(d,'zero_six_atk(')=0)
   then raise exception 'Missing defensive combat site in %',h;end if;
  execute d;
 end loop;
end $incoming$;

do $outgoing$
declare d text:=pg_get_functiondef('online_world_adventures(text,jsonb)'::regprocedure);
 hook text;
begin
 if strpos(d,'zero_six_aim(')>0 then return;end if;
 if strpos(pg_get_functiondef('zero_master_cast(online_characters,online_adventure_members,jsonb)'::regprocedure),'''variant''')=0
 then raise exception 'Apply six-book.sql before six-combat.sql';end if;
 d:=replace(d,'mastery_fx jsonb;', 'mastery_fx jsonb; six_code text; six_family text; six_bonus int; six_charge int:=0; six_heal int:=0; six_moved jsonb; six_pulse jsonb;');
 hook:='passive_first:=true;passive_heal:=0;';
 d:=replace(d,hook,$q$if action='skill' then
     mastery_fx:=zero_six_aim(mastery_fx,member,s,dx,dy);
     six_code:=mastery_fx->>'code';six_family:=mastery_fx->>'family';
     six_bonus:=case when mastery_fx->>'variant'='true' then 1 else 0 end;
     perform zero_six_support(mastery_fx,member,s,dx,dy);
    end if;
    $q$||hook);
 d:=replace(d,$q$zero_master_hit(mastery_fx->>'code',mastery_fx->>'family',wx,wy,dx,dy,body_hit)$q$,
  $q$zero_six_hit(mastery_fx,enemy,wx,wy,dx,dy,body_hit)$q$);
 d:=replace(d,$q$floor((enemy->>'def')::int*case keytext$q$,
  $q$floor(zero_six_def(enemy,passive_at,mastery_fx)*case keytext$q$);
 d:=replace(d,$q$*4-coalesce((enemy->>'def')::int,0)$q$,
  $q$*4-floor(zero_six_def(enemy,passive_at,null))::int$q$);
 hook:=$q$if action='skill' then n:=case when attack_type='dagger' then n*2 when attack_type='handgun' then ceil(n*3.25)::int when attack_type in('dual_sword','twin_daggers') then ceil(n*4.5)::int else ceil(n*coalesce((cat.skill->>'multiplier')::numeric,1.5))::int end;end if;$q$;
 if strpos(d,hook)=0 then raise exception 'Missing original weapon damage';end if;
 -- Preserve legacy shared skills with their original two-step rounding.
 d:=replace(d,hook,$q$if action='skill' and not zero_master_shareable(six_code) then
      n:=ceil(n*zero_six_scale(mastery_fx,enemy,wx*dx+wy*dy,abs(wx*dy-wy*dx),(cat.skill->>'multiplier')::numeric))::int;
     elsif action='skill' then $q$||substr(hook,length('if action=''skill'' then ')+1));
 d:=replace(d,$q$if action='skill' then n:=round(n*zero_master_scale(mastery_fx));end if;$q$,
  $q$if action='skill' and zero_master_shareable(six_code) then n:=round(n*zero_master_scale(mastery_fx));end if;$q$);

 -- The finisher is evaluated as one hit in the same echo queue as delayed
 -- signatures. Burn ticks use the same contributor, death and phase checks.
 hook:='damage:=damage+n;hit:=true;';
 d:=replace(d,hook,$q$if action='skill' and n>0 then
       enemy:=zero_six_status(mastery_fx,enemy,passive_at,abs(wx*dy-wy*dx));
       if six_code='base' and six_family='greatsword' then six_heal:=six_heal+10+six_bonus;
       elsif six_code='crimson_oath' then
        six_heal:=six_heal+round(least(n,(enemy->>'hp')::int)*(12+2*six_bonus)/100.0)::int;
       end if;
       if six_code='base' and six_family='dagger' or six_code='incendiary' and n<(enemy->>'hp')::int then
        six_pulse:=jsonb_build_object('actor',c.id,'target',enemy->>'id','warpRevision',member.boss_warp_revision,
         'x',enemy->'x','y',enemy->'y','code',six_code);
        if six_code='base' then
         if jsonb_array_length(coalesce(s->'weaponEchoes','[]'))>=64 then raise exception '少し待ってください。';end if;
         six_pulse:=six_pulse||jsonb_build_object('id',gen_random_uuid(),'code','dagger_finish','due',passive_at+5000,
           'damage',n+case when enemy->>'dir'=kind then floor((enemy->>'max')::numeric*.05)::int else 0 end);
         s:=s||jsonb_build_object('weaponEchoes',coalesce(s->'weaponEchoes','[]')||jsonb_build_array(six_pulse));
         n:=0;
        elsif jsonb_array_length(coalesce(s->'weaponEchoes','[]'))<=62 then
         six_pulse:=six_pulse||jsonb_build_object('damage',greatest(1,round(n*(25+4*six_bonus)/150.0)::int));
         s:=s||jsonb_build_object('weaponEchoes',coalesce(s->'weaponEchoes','[]')||jsonb_build_array(
          six_pulse||jsonb_build_object('id',gen_random_uuid(),'due',passive_at+1000),
          six_pulse||jsonb_build_object('id',gen_random_uuid(),'due',passive_at+2000)));
        end if;
       end if;
      end if;
      $q$||hook);
 hook:=$q$enemy:=jsonb_set(enemy,'{hp}',to_jsonb(greatest(0,(enemy->>'hp')::int-n)));items:=jsonb_set(items,array[i::text],enemy);$q$;
 d:=replace(d,hook,$q$if action='skill' and n>0 and n<(enemy->>'hp')::int and
        (six_code='base' and six_family in ('greatsword','katana') or six_code in ('gale_dance','time_maelstrom')) then
       six_moved:=zero_six_displace(member,s,items,enemy,case six_code when 'time_maelstrom' then -1 else 1 end);
       if six_moved<>enemy and six_code='base' and six_family='katana' then six_charge:=six_charge+5+six_bonus;end if;
       enemy:=six_moved;
      end if;
      $q$||hook);
 d:=replace(d,$q$elsif mastery_fx->>'code'='drain' then$q$,
  $q$elsif six_code='crimson_oath' then
    update online_characters set hp=least(online_equipment_hp(gear)+online_growth_hp(adventure_xp,growth),hp+six_heal) where id=c.id;
   elsif mastery_fx->>'code'='drain' then$q$);
 d:=replace(d,'-passive_charge)/5.0','-passive_charge-six_charge)/5.0');
 d:=replace(d,$q$hp+case when attack_type='longsword' then 35 else 0 end$q$,
  $q$hp+six_heal+case when six_family='longsword' then 70+5*six_bonus else 0 end$q$);
 foreach hook in array array['six_code text','zero_six_aim(','zero_six_support(','zero_six_hit(','zero_six_def(',
  'zero_six_scale(','and zero_master_shareable(six_code)','zero_six_status(','zero_six_displace(',
  '70+5*six_bonus','-six_charge)/5.0','hp+six_heal)'] loop
  if strpos(d,hook)=0 then raise exception 'Missing six-combat hook: %',hook;end if;
 end loop;
 execute d;
end $outgoing$;

do $private$
declare h regprocedure; owner_name name; caller name;
begin
 select pg_get_userbyid(proowner) into owner_name from pg_proc where oid='online_world(text,jsonb)'::regprocedure;
 for h in select oid::regprocedure from pg_proc where pronamespace='public'::regnamespace and starts_with(proname,'zero_six_') loop
  execute format('alter function %s owner to %I',h,owner_name);
  execute format('revoke all on function %s from public,anon,authenticated',h);
  -- Existing SECURITY DEFINER ticks can have a different owner from online_world
  -- on installations that applied some migrations as the server administrator.
  for caller in
   select distinct pg_get_userbyid(proowner) from pg_proc
   where pronamespace='public'::regnamespace and prosecdef and proname in (
    'online_world_adventures','online_world','online_enemy_step_cached','online_adventure_tick',
    'online_snow_tick','online_magma_tick','online_storm_tick','online_dark_tick','online_sakura_tick','online_element_tick')
   and (proname in ('online_world','online_world_adventures') or h in
    ('zero_six_guard(uuid,uuid,int)'::regprocedure,'zero_six_atk(jsonb,bigint)'::regprocedure))
  loop
   if caller in ('anon','authenticated') then raise exception 'Unexpected game owner %',caller;end if;
   if not has_function_privilege(caller,h,'execute') then
    execute format('grant execute on function %s to %I',h,caller);
   end if;
  end loop;
  if has_function_privilege('authenticated',h,'execute') or has_function_privilege('anon',h,'execute')
  then raise exception 'Unsafe helper privilege for %',h;end if;
 end loop;
end $private$;
commit;
