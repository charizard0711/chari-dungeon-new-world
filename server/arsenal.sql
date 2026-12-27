-- Applied after arc-slash. Effects are resolved only from the equipped skill.
begin;
set local search_path=public,pg_temp;
create or replace function zero_arsenal_kind(t text,k text) returns text language sql immutable as $$
 select case k
 when 'base' then (jsonb_build_object('longsword','drain','greatsword','push','katana','push','dagger','time',
 'lance','weak','bow','stun','handgun','break','dual_sword','bleed','twin_daggers','poison','hammer','stun')->>t)
 when 'second' then (jsonb_build_object('longsword','mark','greatsword','stun','katana','curse','dagger','poison',
 'lance','push','bow','slow','handgun','rift','dual_sword','drain','twin_daggers','clone','hammer','break')->>t)
 when 'ultimate' then (jsonb_build_object('longsword','sanctuary','greatsword','rift','katana','bloom','dagger','bind',
 'lance','relay','bow','burn','handgun','burn','dual_sword','shock','twin_daggers','clone','hammer','eruption')->>t)
 when 'mirror_tide' then 'mirror' when 'flash_point' then 'shock' when 'dawn_blade' then 'sanctuary'
 when 'mountain_split' then 'rift' when 'frost_heave' then 'wall' when 'inferno_fall' then 'burn'
 when 'ibis_return' then 'bleed' when 'haze_double' then 'clone' when 'thunder_draw' then 'shock'
 when 'shadow_pin' then 'bind' when 'crimson_oath' then 'drain' when 'time_maelstrom' then 'pull'
 when 'glacier_pike' then 'freeze' when 'thunder_cross' then 'relay' when 'lance_shower' then 'mark'
 when 'frost_bloom' then 'freeze' when 'thunder_trio' then 'shock' when 'fallen_star' then 'gravity'
 when 'ricochet' then 'shock' when 'incendiary' then 'burn' when 'rail_cannon' then 'relay'
 when 'tidal_return' then 'pull' when 'flame_cross' then 'cross' when 'gale_dance' then 'push'
 when 'ice_knives' then 'freeze' when 'phantom_fang' then 'clone' when 'black_feathers' then 'curse'
 when 'bell_chime' then 'bell' when 'thunder_maul' then 'shock' when 'tectonic_crash' then 'stone' end
$$;

create or replace function zero_arsenal_blocked(s jsonb,x int,y int) returns boolean language sql stable as $$
 select case when s?'arsenal' then exists(select from jsonb_array_elements(s->'arsenal') a
 where a->>'kind' in ('stone','wall') and a->'tiles' @> jsonb_build_array(jsonb_build_object('x',x,'y',y))
 and (a->>'until')::bigint>online_adventure_now_ms()) else false end
$$;

create or replace function zero_arsenal_status(e jsonb,k text,ts bigint) returns jsonb language plpgsql immutable as $$
declare stop_time bigint:=ts+case when k in ('relay','shock') then 900 when k='time' then 5000
 when k='bind' then 2000 when k='wall' then 1000 else 1400 end;
begin
 if k is null then return e;end if;
 if k in ('freeze','wall','stun','shock','relay','bind') and coalesce((e->>'boss')::boolean,false)=false then
  e:=e||jsonb_build_object('nextMoveAt',greatest((e->>'nextMoveAt')::bigint,stop_time));
  if k<>'bind' then
   e:=e||jsonb_build_object('stunnedUntil',greatest((e->>'stunnedUntil')::bigint,stop_time),
    'nextAttackAt',greatest((e->>'nextAttackAt')::bigint,stop_time),'nextAreaAt',greatest((e->>'nextAreaAt')::bigint,stop_time),
    'nextTraitAt',greatest((e->>'nextTraitAt')::bigint,stop_time));
  end if;
 elsif k in ('slow','curse') then
  e:=e||jsonb_build_object('weaponSlowPercent',greatest(35,case when (e->>'weaponSlowUntil')::bigint>ts then (e->>'weaponSlowPercent')::int end),
   'weaponSlowUntil',greatest(ts+2000,(e->>'weaponSlowUntil')::bigint),'nextMoveAt',greatest(ts+600,(e->>'nextMoveAt')::bigint));
 elsif k in ('rift','break') then
  e:=e||jsonb_build_object('sixBreak',greatest(10,(e->>'sixBreak')::int),'sixBreakUntil',greatest(ts+2000,(e->>'sixBreakUntil')::bigint));
 end if;
 if k in ('drain','push','pull','mirror','sanctuary','bell','stone','gravity') then return e; end if;
 return e||jsonb_build_object('affliction',k,'afflictionUntil',case when k in ('burn','cross','eruption','poison','bleed','weak') then ts+3000
 when k in ('slow','curse','rift','break') then ts+2000 when k in ('mark','bloom','clone') then ts+950
 else greatest(stop_time,(e->>'stunnedUntil')::bigint) end);
end $$;

-- Queue against the real victim id. Normal echo processing owns kill credit, phase locks and loot.
create or replace function zero_arsenal_hits(s jsonb,m online_adventure_members,e jsonb,k text,n int,ts bigint,code text default '',v int default 0)
returns jsonb language plpgsql as $$
declare pulses jsonb:=coalesce(s->'weaponEchoes','[]'); i int; count_hits int;delay_ms int;amount int;
begin
 count_hits:=case when k in ('poison','bleed','burn','cross','eruption') then 3
 when k='clone' and code='ultimate' then 4 else 1 end;
 if n<=0 or jsonb_array_length(pulses)+count_hits>128 then return s;end if;
 for i in 1..count_hits loop
  delay_ms:=case when k='clone' then 190+150*i when k='freeze' then 1400 when k='curse' then 1900
   when count_hits=3 then i*1000 when k in ('mirror','relay','stone','sanctuary') then 0 else 850 end;
  amount:=case when k='poison' then round(n*(4+4*i)/100.0)
   when k='bleed' then round(n*.1) when k in ('burn','cross','eruption') then round(n*(25+4*v)/150.0)
   when k='clone' then round(n*case code when 'ultimate' then .14 when 'phantom_fang' then 1 when 'haze_double' then (75+10*v)/140.0 else .55 end)
   when k='curse' then round(n*(.22+.35*(1-(e->>'hp')::numeric/greatest(1,(e->>'max')::int))))
   when k in ('mirror','relay','stone','sanctuary') then n else round(n*.3) end;
  pulses:=pulses||jsonb_build_array(jsonb_build_object('actor',m.character_id,'target',e->>'id','warpRevision',m.boss_warp_revision,
   'id',gen_random_uuid(),'code',case when k='cross' then 'burn' else k end,'due',ts+delay_ms,'damage',greatest(1,amount),
   'x',e->'x','y',e->'y'));
 end loop;
 return s||jsonb_build_object('weaponEchoes',pulses);
end $$;

-- Only one hop from a primary victim. Secondary shock hits cannot chain recursively.
create or replace function zero_arsenal_chain(fx jsonb,m online_adventure_members,s jsonb,dx int,dy int)
returns jsonb language plpgsql stable as $$
declare primary_cells jsonb;targets jsonb;
begin
 if fx->>'effect'<>'shock' or fx->>'code'='ricochet' then return fx;end if;
 select jsonb_agg(e) into primary_cells from jsonb_array_elements(s->'enemies') e
 where (e->>'hp')::int>0 and zero_six_hit(fx,e,(e->>'x')::int-m.x,(e->>'y')::int-m.y,dx,dy,false)
 and zero_six_clear(m,s,(e->>'x')::int-m.x,(e->>'y')::int-m.y)
 and (m.floor<>5 or online_dark_targetable(s,e,online_adventure_now_ms()));
 if primary_cells is null then return fx;end if;
 select jsonb_agg(e->>'id') into targets from jsonb_array_elements(s->'enemies') e
 where (e->>'hp')::int>0 and exists(select from jsonb_array_elements(primary_cells) p
 where abs((e->>'x')::int-(p->>'x')::int)+abs((e->>'y')::int-(p->>'y')::int)=1)
 and not exists(select from jsonb_array_elements(primary_cells) p where p->>'id'=e->>'id');
 return fx||jsonb_build_object('chain',coalesce(targets,'[]'));
end $$;

-- The same hit test shapes both the strike and the lingering ground. Never wall in an occupied tile.
create or replace function zero_arsenal_field(s jsonb,m online_adventure_members,fx jsonb,dx int,dy int,ts bigint,power int)
returns jsonb language plpgsql as $$
declare k text:=fx->>'effect';code text:=fx->>'code';fields jsonb:=coalesce(s->'arsenal','[]');cells jsonb:='[]';cell record;
 cx int:=m.x;cy int:=m.y; reach int:=case when code='ultimate' and fx->>'family' in ('lance','bow','handgun') or code='rail_cannon' then 7
 when code='incendiary' then coalesce((fx->>'distance')::int,0)+1 when code='second' then 6 else 5 end;
 dist int:=case when k='stone' then 3 when k='gravity' then coalesce((fx->>'distance')::int,4)
 when k='relay' and code<>'thunder_cross' then 3 else 0 end; lifespan int:=case k when 'stone' then 2200 when 'rift' then 1500 else 3200 end;
begin
 if k not in ('stone','wall','relay','rift','gravity','slow','bell','burn','cross','eruption','sanctuary','mirror','pull') or k is null then return s;end if;
 while dist>0 and not zero_six_clear(m,s,dist*dx,dist*dy) loop dist:=dist-1;end loop;
 cx:=cx+dist*dx;cy:=cy+dist*dy;
 for cell in select x,y from generate_series(-reach,reach) x cross join generate_series(-reach,reach) y where
 case when k='stone' then x=dist*dx and y=dist*dy
 when k='wall' then x*dx+y*dy=1 and abs(x*dy-y*dx)<=1
 when k='gravity' then greatest(abs(x-dist*dx),abs(y-dist*dy))<=2
 when k='mirror' then x=0 and y=0
 else zero_six_hit(fx,'{}',x,y,dx,dy,false) or (x=0 and y=0 and k in ('bell','sanctuary','relay') and code<>'dawn_blade') end
 loop
  if not zero_six_clear(m,s,cell.x,cell.y) or (m.floor=1 and (zero_entry(m.x+cell.x,m.y+cell.y)
   or online_in_boss_room(m.x,m.y)<>online_in_boss_room(m.x+cell.x,m.y+cell.y))) then continue;end if;
  if k in ('stone','wall') and (exists(select from jsonb_array_elements(s->'enemies') e where (e->>'hp')::int>0 and
   (e->>'x')::int=m.x+cell.x and (e->>'y')::int=m.y+cell.y) or exists(select from online_adventure_members a
   where a.room_id=m.room_id and a.floor=m.floor and a.finished_at is null and a.x=m.x+cell.x and a.y=m.y+cell.y)) then continue;end if;
  cells:=cells||jsonb_build_array(jsonb_build_object('x',m.x+cell.x,'y',m.y+cell.y));
 end loop;
 if cells='[]'::jsonb then return s;end if;
 if jsonb_array_length(fields)>=20 then fields:=fields-0;end if;
 return s||jsonb_build_object('arsenal',fields||jsonb_build_array(jsonb_build_object('kind',k,'code',code,'actor',m.character_id,
  'rev',m.boss_warp_revision,'born',ts,'until',ts+lifespan,'next',ts+case k when 'stone' then 2000 when 'rift' then 800 else 950 end,
  'tiles',cells,'x',cx,'y',cy,'power',power,'bonus',case when fx->>'variant'='true' then 1 else 0 end)));
end $$;

-- Carry a reflected bolt into the next authoritative tick instead of mutating the
-- room snapshot from inside the enemy damage UPDATE (which would be overwritten).
alter table online_adventure_members add column if not exists arsenal_bolt jsonb;
create or replace function zero_arsenal_guard(rid uuid,cid uuid,src text,n int)
returns int language plpgsql as $$
declare m online_adventure_members;
begin
 if src is not null and n>0 then
  select * into m from online_adventure_members where room_id=rid and character_id=cid and finished_at is null and six_mirror>0 for update;
  if found then
   update online_adventure_members set six_mirror=0,arsenal_bolt=jsonb_build_object('at',online_adventure_now_ms(),
    'floor',m.floor,'rev',m.boss_warp_revision,'id',src,'damage',round(n*case when m.six_mirror>15 then 1.2 else 1 end))
    where id=m.id;
   return 0;
  end if;
 end if;
 return zero_six_guard(rid,cid,n);
end $$;

create or replace function zero_arsenal_tick(s jsonb,rid uuid,f int,ts bigint) returns jsonb language plpgsql as $$
declare a jsonb;active_fields jsonb:='[]';m online_adventure_members;center online_adventure_members;
 es jsonb:=s->'enemies';e jsonb;idx int;k text;amount int;on_tile boolean;v int;cx int;cy int;
begin
 for m in select * from online_adventure_members where room_id=rid and floor=f and finished_at is null and arsenal_bolt is not null loop
  if (m.arsenal_bolt->>'at')::bigint>ts-2000 and (m.arsenal_bolt->>'rev')::bigint=m.boss_warp_revision and (m.arsenal_bolt->>'floor')::int=f then
   s:=zero_arsenal_hits(s,m,m.arsenal_bolt,'mirror',(m.arsenal_bolt->>'damage')::int,ts);
  end if;
  update online_adventure_members set arsenal_bolt=null where id=m.id;
 end loop;
 if not s?'arsenal' then return s;end if;
 for a in select value from jsonb_array_elements(s->'arsenal') loop
  if (a->>'until')::bigint<=ts or s#>>'{bossEncounter,phase}' in ('opening','returning') then continue;end if;
  if (a->>'next')::bigint>ts then active_fields:=active_fields||jsonb_build_array(a);continue;end if;
  select z.* into m from online_adventure_members z join online_characters c on c.id=z.character_id
   join online_presence p on p.character_id=c.id where z.room_id=rid and z.floor=f and z.finished_at is null and z.rail_trip is null
   and z.character_id=(a->>'actor')::uuid and z.boss_warp_revision=(a->>'rev')::bigint and c.hp>0 and p.location='dungeon';
  if not found then continue;end if;
  k:=a->>'kind';v:=(a->>'bonus')::int;cx:=(a->>'x')::int;cy:=(a->>'y')::int;
  amount:=greatest(1,round((a->>'power')::int*.35)::int);
  if k='bell' then
   update online_adventure_members z set six_barrier=greatest(z.six_barrier,45+5*v)
   where z.room_id=rid and z.floor=f and z.finished_at is null and z.rail_trip is null and
    a->'tiles' @> jsonb_build_array(jsonb_build_object('x',z.x,'y',z.y));
  elsif k='sanctuary' then
   update online_characters c set hp=least(online_equipment_hp(c.gear)+online_growth_hp(c.adventure_xp,c.growth),c.hp+10+v)
    from online_adventure_members z join online_presence p on p.character_id=z.character_id
    where z.room_id=rid and z.floor=f and z.finished_at is null and z.rail_trip is null and c.id=z.character_id and c.hp>0
     and p.location='dungeon' and a->'tiles' @> jsonb_build_array(jsonb_build_object('x',z.x,'y',z.y));
  end if;
  if k not in ('wall','bell','mirror','pull') then
   for idx,e in select ordinality::int-1,value from jsonb_array_elements(es) with ordinality loop
    if (e->>'hp')::int<=0 or (f=5 and not online_dark_targetable(s,e,ts)) then continue;end if;
    on_tile:=a->'tiles' @> jsonb_build_array(jsonb_build_object('x',e->'x','y',e->'y'));
    if k='stone' then
     if greatest(abs(cx-(e->>'x')::int),abs(cy-(e->>'y')::int))<=1 and (f<>1 or online_in_boss_room(cx,cy)=online_in_boss_room((e->>'x')::int,(e->>'y')::int)) then
      s:=zero_arsenal_hits(s,m,e,'stone',amount*2,ts);
     end if;
    elsif not on_tile then continue;
    elsif k in ('burn','cross','eruption') then
     if coalesce((e->>'burnAt')::bigint,0)<(a->>'born')::bigint then
      e:=zero_arsenal_status(e,'burn',ts)||jsonb_build_object('burnAt',ts);
      s:=zero_arsenal_hits(s,m,e,'burn',(a->>'power')::int,ts,'',v);
     end if;
    elsif k='gravity' then
     center:=m;center.x:=cx;center.y:=cy;e:=zero_six_displace(center,s,es,e,-1);
    elsif k='relay' then
     e:=zero_arsenal_status(e,k,ts);
     s:=zero_arsenal_hits(s,m,e,k,amount,ts);
    elsif k='sanctuary' and a->>'code'='ultimate' then s:=zero_arsenal_hits(s,m,e,k,amount,ts);
    elsif k='rift' then
     e:=zero_arsenal_status(e,k,ts);s:=zero_arsenal_hits(s,m,e,'stone',amount,ts);
    elsif k='slow' then e:=zero_arsenal_status(e,k,ts);end if;
    es:=jsonb_set(es,array[idx::text],e);
   end loop;
  end if;
  if k<>'stone' then active_fields:=active_fields||jsonb_build_array(a||jsonb_build_object('next',ts+1000));end if;
 end loop;
 s:=s||jsonb_build_object('enemies',es);
 if active_fields='[]'::jsonb then return s-'arsenal';end if;
 return s||jsonb_build_object('arsenal',active_fields);
end $$;

do $patch$
declare d text;h regprocedure;hook text;r record;
begin
 d:=pg_get_functiondef('online_world_adventures(text,jsonb)'::regprocedure);
 if strpos(d,'zero_arsenal_kind(')=0 then
  d:=replace(d,'perform zero_six_support(',$q$mastery_fx:=mastery_fx||jsonb_build_object('effect',zero_arsenal_kind(six_family,six_code));
     if mastery_fx->>'effect'='shock' then mastery_fx:=zero_arsenal_chain(mastery_fx,member,s,dx,dy);end if;
     perform zero_six_support($q$);
  d:=replace(d,'else zero_six_hit(mastery_fx,enemy,',$q$when mastery_fx->'chain' ? (enemy->>'id') then true else zero_six_hit(mastery_fx,enemy,$q$);
  d:=replace(d,'n:=ceil(n*zero_six_scale(',$q$if mastery_fx->'chain' ? (enemy->>'id') then n:=greatest(1,round(n*.4));end if;
      n:=ceil(n*zero_six_scale($q$);
  hook:='enemy:=zero_six_status(mastery_fx,enemy,passive_at,abs(wx*dy-wy*dx));';
  d:=replace(d,hook,hook||$q$
       enemy:=zero_arsenal_status(enemy,mastery_fx->>'effect',passive_at);
       if mastery_fx->>'effect'='stun' and enemy->>'boss' is distinct from 'true' then
        s:=s||jsonb_build_object('telegraphs',coalesce((select jsonb_agg(z) from jsonb_array_elements(s->'telegraphs') z
        where z->>'source' is distinct from enemy->>'id'),'[]'));
       end if;
       if mastery_fx->>'effect'='clone' and six_code in ('haze_double','phantom_fang') then
        n:=greatest(1,round(n*case six_code when 'phantom_fang' then .5 else 140.0/(215+10*six_bonus) end));
       end if;
       if mastery_fx->>'effect' in ('burn','cross','eruption') then enemy:=enemy||jsonb_build_object('burnAt',passive_at);end if;
       if mastery_fx->>'effect' in ('burn','cross','eruption','poison','bleed','curse','clone','freeze','bloom','mark')
         or six_code='tidal_return' or (six_code='ultimate' and six_family='dagger') then
        s:=zero_arsenal_hits(s,member,enemy,mastery_fx->>'effect',n,passive_at,six_code,six_bonus);
        if six_family='longsword' and six_code='second' then
         s:=s||jsonb_build_object('weaponEchoes',coalesce(s->'weaponEchoes','[]')||jsonb_build_array(jsonb_build_object('actor',c.id,
          'warpRevision',member.boss_warp_revision,'target',enemy->>'id','code','S','damage',greatest(1,n/8),'id',gen_random_uuid(),
          'x',enemy->'x','y',enemy->'y','due',passive_at+850)));
        end if;
       end if;
$q$);
  -- Share the existing drain payout with dual swords.
  d:=replace(d,'elsif six_code=''crimson_oath'' then',
    'elsif six_code=''crimson_oath'' or (six_family=''dual_sword'' and six_code=''second'') then');
  d:=replace(d,'*(12+2*six_bonus)/100.0','*(case when six_family=''dual_sword'' then 10 else 12+2*six_bonus end)/100.0');
  -- Retire two-tick incendiary but keep the original timed dagger finisher.
  d:=replace(d,' or six_code=''incendiary'' and n<(enemy->>''hp'')::int then',' then');
  d:=replace(d,'six_code in (''gale_dance'',''time_maelstrom'')','mastery_fx->>''effect'' in (''push'',''pull'',''stone'')');
  d:=replace(d,$q$case six_code when 'time_maelstrom' then -1 else 1 end);$q$,$q$case when mastery_fx->>'effect'='pull' then -1 else 1 end);
       if six_moved=enemy and six_family='lance' and six_code='second' then
        s:=zero_arsenal_hits(s,member,enemy,'push',n,passive_at);
       end if;$q$);
  hook:=$q$seq:=coalesce((s->>'seq')::int,0)+1;events:=coalesce(s->'events','[]')||jsonb_build_array(jsonb_build_object('id',seq,'character_id',c.id,'damage',damage$q$;
  d:=replace(d,hook,$q$if action='skill' and mastery_fx->>'effect' is not null then
     s:=zero_arsenal_field(s||jsonb_build_object('enemies',items),member,mastery_fx,dx,dy,passive_at,coalesce(cat.attack_max,6));
    end if;
    $q$||hook);
  if strpos(d,'zero_arsenal_field(')=0 or strpos(d,'zero_arsenal_status(')=0 or strpos(d,'zero_arsenal_chain(')=0
   or strpos(d,'six_moved=enemy')=0 or strpos(d,'six_code=''incendiary'' and n')>0 then raise exception 'arsenal cast hook';end if;
  execute d;
 end if;
 d:=pg_get_functiondef('online_weapon_echo_tick(jsonb,uuid,int,bigint)'::regprocedure);
 if strpos(d,'zero_arsenal_tick(')=0 then
  hook:='s:=zero_refresh(s,rid,floor_no,stamp);';
  if strpos(d,hook)=0 then raise exception 'arsenal clock';end if;
  execute replace(d,hook,hook||'s:=zero_arsenal_tick(s,rid,floor_no,stamp);echoes:=s->''weaponEchoes'';');
 end if;
 for r in select * from (values
 ('online_adventure_blocked(int,int,int,jsonb)','select case when f=2','select case when zero_arsenal_blocked(s,px,py) then true when f=2'),
 ('online_frame_blocked(int,int,int,jsonb,jsonb,jsonb)','begin if f=1','begin if zero_arsenal_blocked(s,px,py) then return true;end if; if f=1')
 ) z(fn,oldpart,newpart) loop
  d:=pg_get_functiondef(r.fn::regprocedure);
  if strpos(d,'zero_arsenal_blocked(')=0 then
   if strpos(d,r.oldpart)=0 then raise exception 'missing %',r.fn;end if;
   execute replace(d,r.oldpart,r.newpart);
  end if;
 end loop;
 for r in select * from (values
 ('online_enemy_step_cached(uuid,text,uuid,jsonb,jsonb)',null,'case when dist>1 then eid end'),
 ('online_adventure_tick(uuid)',null,'t->>''source'''),
 ('online_snow_tick(uuid)','snow','warning_record->>''source'''),
 ('online_magma_tick(uuid)','magma','impact->>''source'''),
 ('online_storm_tick(uuid)','storm','impact->>''source'''),
 ('online_dark_tick(uuid)','dark','warning->>''source'''),
 ('online_sakura_tick(uuid)','sakura','impact->>''source'''),
 ('online_element_tick(uuid,int)','element','impact->>''source''')
 ) z(fn,zone,source_id) loop
  d:=pg_get_functiondef(r.fn::regprocedure);
  if strpos(d,'zero_arsenal_guard(')>0 then continue;end if;
  if r.zone='snow' then
   d:=replace(d,'zero_six_guard(rid,id,online_growth_guard(online_blade_guard(online_weapon_guard_damage(case',
    'zero_arsenal_guard(rid,id,case when dist>1 then e->>''id'' end,online_growth_guard(online_blade_guard(online_weapon_guard_damage(case');
  end if;
  d:=replace(replace(d,'zero_six_guard(rid,id,','zero_arsenal_guard(rid,id,'||r.source_id||','),
   'zero_six_guard(rid,ch.id,','zero_arsenal_guard(rid,ch.id,'||r.source_id||',');
  if r.zone is not null then
   hook:=case when r.zone='snow' then 'v' when r.zone in ('element','sakura') then 'tile' else 'cell' end;
   d:=replace(d,'not online_'||r.zone||'_blocked(cfg,s,'||hook||'.x,'||hook||'.y)',
    'not zero_arsenal_blocked(s,'||hook||'.x,'||hook||'.y) and not online_'||r.zone||'_blocked(cfg,s,'||hook||'.x,'||hook||'.y)');
   if strpos(d,'zero_arsenal_blocked(')=0 then raise exception 'wall %',r.zone;end if;
  end if;
  if strpos(d,'zero_arsenal_guard(')=0 then raise exception 'guard %',r.fn;end if;
  execute d;
 end loop;
 for h in select oid::regprocedure from pg_proc where pronamespace='public'::regnamespace and (starts_with(proname,'zero_arsenal_') or proname='zero_arc_absorb') loop
  execute format('alter function %s set search_path=public,pg_temp',h);
  execute format('revoke all on function %s from public,anon,authenticated',h);
  for r in select distinct pg_get_userbyid(proowner) as role_name from pg_proc
   where pronamespace='public'::regnamespace and proname in ('online_world','online_world_core','online_world_adventures',
   'online_adventure_tick','online_weapon_echo_tick','online_enemy_step_cached','online_adventure_blocked','online_frame_blocked',
   'online_snow_tick','online_magma_tick','online_storm_tick','online_dark_tick','online_sakura_tick','online_element_tick') loop
   if r.role_name in ('anon','authenticated') then raise exception 'Unexpected game owner';end if;
   if not has_function_privilege(r.role_name,h,'execute') then execute format('grant execute on function %s to %I',h,r.role_name);end if;
  end loop;
 end loop;
end $patch$;
commit;
