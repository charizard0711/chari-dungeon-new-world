begin;
set local lock_timeout='4s';

-- Resolve the effective element per occupied tile, without mutating the
-- warning for the next target or reusing the first target's resistance.
create or replace function public.online_impact_warning(f integer,cfg jsonb,w jsonb,x integer,y integer)
returns jsonb language plpgsql immutable security invoker set search_path=public,pg_temp as $$
declare lateral_offset int; element text; reversed boolean:=w->>'reversed'='true';
begin
 if (f between 21 and 29 or f in (15,20)) and w->>'source'=cfg#>>'{boss,id}' then
  if (x<(w->>'originX')::int)<>reversed then
   element:=case f when 15 then 'wind' when 20 then 'light' else cfg->>'element' end;
  else
   element:=case f when 15 then 'thunder' when 20 then 'dark' else cfg->>'secondary' end;
  end if;
 elsif f=10 and w->>'kind'='twin_breath' then
  lateral_offset:=case w->>'dir'
   when 'down' then x-(w->>'originX')::int
   when 'up' then (w->>'originX')::int-x
   when 'right' then (w->>'originY')::int-y
   else y-(w->>'originY')::int end;
  element:=case when (lateral_offset<0)<>reversed then 'fire' else 'ice' end;
 else return w;
 end if;
 return w||jsonb_build_object('element',element);
end
$$;
revoke all on function public.online_impact_warning(integer,jsonb,jsonb,integer,integer) from public,anon,authenticated;

-- Batch one warning, never different timings. Keep ordered locks, knockback,
-- movement, death handling, and effects which depend on remaining HP separate.
do $batch$
declare
 fn text;src text;from_pos int;to_pos int;old text;effect text;
begin
 foreach fn in array array['magma','storm','sakura','element'] loop
  src:=replace(pg_get_functiondef(('public.online_'||fn||'_tick(uuid'||
   case when fn='element' then ',integer' else '' end||')')::regprocedure),chr(13),'');
  from_pos:=strpos(src,case fn when 'element' then 'for target in select p.id,p.x,p.y from jsonb_to_recordset(people)'
    when 'sakura' then 'for target in select p.id from jsonb_to_recordset(people)'
    else 'for target in select p.* from jsonb_to_recordset(people)' end);
  to_pos:=strpos(substr(src,from_pos),'end loop;');
  old:=substr(src,from_pos,to_pos+length('end loop;')-1);
  if from_pos=0 or to_pos=0 or strpos(old,'online_wind_warning_damage(')=0
     or strpos(old,'where id=target.id and hp>0 and coalesce(invulnerable_until,''epoch'')<=clock_timestamp();')=0
     or strpos(old,'warning->''tiles'' @>')=0 then
   raise exception 'Review % impact handling',fn;
  end if;
  effect:=case when fn='element' then 'public.online_impact_warning(f,cfg,warning,p.x,p.y)' else 'warning' end;
  execute overlay(src placing $sql$
  with struck as materialized (
   select ch.id as victim,$sql$||effect||$sql$ as impact
   from jsonb_to_recordset(people) p(id uuid,x int,y int)
   join public.online_characters ch on ch.id=p.id
   where warning->'tiles' @> jsonb_build_array(jsonb_build_object('x',p.x,'y',p.y))
    and ch.hp>0 and coalesce(ch.invulnerable_until,'epoch')<=clock_timestamp()
   order by ch.id for update of ch
  )
  update public.online_characters ch
  set hp=greatest(0,ch.hp-online_growth_guard(online_blade_guard(online_weapon_guard_damage(
   online_wind_warning_damage(greatest(1,(impact->>'damage')::int-online_adventure_defence(ch.id)),
     ch.spirit_element,impact,enemies,ch.gear),
   impact->>'source',ch.weapon_passive,ch.weapon_passive_state),ch.gear),ch.growth))
  from struck where ch.id=struck.victim;
  $sql$ from from_pos for length(old));
 end loop;
end
$batch$;
commit;
