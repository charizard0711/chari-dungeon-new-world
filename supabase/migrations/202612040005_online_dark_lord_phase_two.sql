begin;
set local lock_timeout = '5s';

create function public.online_dark_targetable(s jsonb, enemy jsonb, stamp bigint) returns boolean
language sql immutable set search_path=public,pg_temp as $$
 select enemy->>'id' is distinct from 'dark_lord' or (
  s#>>'{bossEncounter,phase}' is not distinct from 'battle'
  and coalesce((s#>>'{darkKingVeil,until}')::bigint,0)<=stamp
 )
$$;

-- A single large hit must still leave the boss alive at the transformation threshold.
create or replace function public.online_dark_damage_limit(s jsonb,enemy jsonb,damage int) returns int
language sql immutable as $$
 select case when enemy->>'id'<>'dark_lord' then damage
 else least(damage,
  case when coalesce((s->>'darkEclipsesDone')::int,1)<3 then greatest(0,(enemy->>'hp')::int-
   ceil((enemy->>'max')::numeric*(3-coalesce((s->>'darkEclipsesDone')::int,1))/3)::int) else damage end,
  case when not s?'darkKingSplit' and (enemy->>'hp')::int*2>(enemy->>'max')::int
   then (enemy->>'hp')::int-(enemy->>'max')::int/2 else damage end)
 end
$$;

-- Select from a fixed set of flanking tiles. The world tick already holds the room lock.
create function public.online_dark_rose_landing(cfg jsonb,s jsonb,people jsonb,enemies jsonb,
 sx int,sy int,tx int,ty int) returns jsonb
language sql stable set search_path=public,pg_temp as $$
 select jsonb_build_object('x',cell.x,'y',cell.y)
 from (values(0,2),(0,-2),(2,0),(-2,0),(0,3),(0,-3),(3,0),(-3,0),
   (2,1),(1,2),(-2,1),(-1,2),(2,-1),(1,-2),(-2,-1),(-1,-2)) offset_xy(dx,dy)
 cross join lateral (select tx+dx as x,ty+dy as y) cell
 where online_magma_in_area(cfg->'arena',cell.x,cell.y)
  and not online_dark_blocked(cfg,s,cell.x,cell.y)
  and abs(cell.x-sx)+abs(cell.y-sy)>=3
  and not exists(select 1 from jsonb_to_recordset(people) p(x int,y int) where (p.x,p.y)=(cell.x,cell.y))
  and not exists(select 1 from jsonb_to_recordset(enemies) e(x int,y int,hp int) where hp>0 and (e.x,e.y)=(cell.x,cell.y))
 order by (dx=0 or dy=0) desc,abs(dx)+abs(dy),(dx*(sx-tx)+dy*(sy-ty)),cell.y,cell.x
 limit 1
$$;

create function public.online_dark_rose_push(cfg jsonb,s jsonb,rid uuid,cid uuid,
 enemy_cells jsonb,px int,py int,warning jsonb) returns jsonb
language plpgsql set search_path=public,pg_temp as $$
declare
 landing_x int:=px;landing_y int:=py;nx int;ny int;
 ox int:=(warning->>'originX')::int;oy int:=(warning->>'originY')::int;
 dx int;dy int;step_no int;
begin
 if abs(px-ox)>abs(py-oy) then dx:=sign(px-ox);dy:=0;
 elsif py<>oy then dx:=0;dy:=sign(py-oy);
 else
  dx:=case warning->>'dir' when 'left' then -1 when 'right' then 1 else 0 end;
  dy:=case warning->>'dir' when 'up' then -1 when 'down' then 1 else 0 end;
 end if;
 if dx=0 and dy=0 then return null;end if;
 for step_no in 1..least(2,(warning->>'knockback')::int) loop
  nx:=landing_x+dx;ny:=landing_y+dy;
  exit when not online_magma_in_area(cfg->'arena',nx,ny) or online_dark_blocked(cfg,s,nx,ny)
   or exists(select 1 from jsonb_to_recordset(enemy_cells) e(x int,y int,hp int) where hp>0 and (e.x,e.y)=(nx,ny))
   or online_dark_occupied(rid,cid,nx,ny);
  landing_x:=nx;landing_y:=ny;
 end loop;
 if (landing_x,landing_y)=(px,py) then return null;end if;
 update online_adventure_members set x=landing_x,y=landing_y
 where room_id=rid and floor=5 and character_id=cid;
 perform online_explore_step(rid,5,landing_x,landing_y,cfg);
 return jsonb_build_object('id',cid,'x',landing_x,'y',landing_y);
end$$;

-- Prune bounded effects on retry and suppress the attack that may have been pending when the split began.
create function public.online_dark_rose_snapshot() returns trigger
language plpgsql set search_path=public,pg_temp as $$
begin
 if new.snapshot#>>'{bossEncounter,phase}' in ('waiting','opening') then
  new.snapshot:=new.snapshot-'darkKingVeil'-'darkKingBlink'-'darkKingKnockback';
 elsif new.snapshot#>>'{bossEncounter,phase}'='cleared' then
  new.snapshot:=new.snapshot-'darkKingVeil';
 elsif tg_op='UPDATE' and new.snapshot?'darkKingSplit' and not old.snapshot?'darkKingSplit' then
  new.snapshot:=jsonb_set(new.snapshot,'{telegraphs}',coalesce((
   select jsonb_agg(warning order by pos)
   from jsonb_array_elements(new.snapshot->'telegraphs') with ordinality t(warning,pos)
   where warning->>'source' is distinct from 'dark_lord'
  ),'[]'::jsonb));
 end if;
 return new;
end$$;

-- The existing split trigger runs first and supplies the unique phase transition timestamp.
create trigger online_dark_rose_snapshot before insert or update of snapshot on public.online_adventure_dark
for each row execute function public.online_dark_rose_snapshot();

do $install$
declare def text;hook text;
begin
 def:=pg_get_functiondef('public.online_dark_blocked(jsonb,jsonb,int,int,jsonb)'::regprocedure);
 hook:=$old$select online_snow_tile(cfg,x,y) in ('#','M')$old$;
 if strpos(def,hook)=0 then raise exception 'Dark throne collision hook missing';end if;
 execute replace(def,hook,hook||$new$
  or ((x,y)=((cfg#>>'{boss,x}')::int,(cfg#>>'{arena,y}')::int)
   and s#>>'{bossEncounter,phase}' is distinct from 'cleared')$new$);

 def:=pg_get_functiondef('public.online_world_adventures(text,jsonb)'::regprocedure);
 hook:=$old$enemy:=items->i;if (enemy->>'hp')::int<=0 then continue;end if;$old$;
 if strpos(def,hook)=0 then raise exception 'Dark attack visibility hook missing';end if;
 execute replace(def,hook,hook||$new$
  if member.floor=5 and enemy->>'id'='dark_lord'
   and not online_dark_targetable(s,enemy,online_adventure_now_ms()) then continue;end if;
 $new$);

 def:=pg_get_functiondef('public.online_dark_dynamite(public.online_adventure_members)'::regprocedure);
 hook:=$old$where id=m.character_id and hp>0 and coalesce((inventory->>'dynamite')::int,0)>0;$old$;
 if strpos(def,hook)=0 then raise exception 'Dark dynamite actor hook missing';end if;
 def:=replace(def,hook,$new$where id=m.character_id and online_characters.hp>0
  and coalesce((inventory->>'dynamite')::int,0)>0;$new$);
 hook:=$old$e:=es->i;hp:=(e->>'hp')::int;$old$;
 if strpos(def,hook)=0 then raise exception 'Dark dynamite visibility hook missing';end if;
 execute replace(def,hook,hook||$new$
  if e->>'id'='dark_lord' and not online_dark_targetable(s,e,stamp) then continue;end if;
 $new$);

 def:=replace(pg_get_functiondef('public.online_dark_tick(uuid)'::regprocedure),chr(13),'');
 hook:='cooldown int;boss_phase int;eclipses_done int;';
 if strpos(def,hook)=0 then raise exception 'Dark tick state hook missing';end if;
 def:=replace(def,hook,hook||$new$
  rose boolean;veil jsonb;rose_pattern int;blink_landing jsonb;
  moved_player jsonb;knockbacks jsonb:='[]';remaining_hp int;
 $new$);

 hook:=$old$for target in select p.* from jsonb_to_recordset(people) as p(id uuid,x int,y int)$old$;
 if strpos(def,hook)=0 then raise exception 'Dark knockback selection hook missing';end if;
 def:=replace(def,hook,$new$for target in
   select p.*,pos from jsonb_array_elements(people) with ordinality t(person,pos)
   cross join lateral jsonb_to_record(person) p(id uuid,x int,y int)$new$);
 hook:=$old$else warning->'tiles' @> jsonb_build_array(jsonb_build_object('x',p.x,'y',p.y)) end$old$;
 if strpos(def,hook)=0 then raise exception 'Dark knockback ordering hook missing';end if;
 def:=replace(def,hook,hook||' order by p.id');

 hook:=$old$where id=target.id and hp>0 and coalesce(invulnerable_until,'epoch')<=clock_timestamp();$old$;
 if strpos(def,hook)=0 then raise exception 'Dark knockback damage hook missing';end if;
 def:=replace(def,hook,$new$where id=target.id and hp>0 and coalesce(invulnerable_until,'epoch')<=clock_timestamp()
    returning hp into remaining_hp;
   if found and remaining_hp>0 and warning->>'source'='dark_lord' and (warning->>'knockback')::int>0 then
    moved_player:=online_dark_rose_push(cfg,s,rid,target.id,enemies,target.x,target.y,warning);
    if moved_player is not null then
     knockbacks:=knockbacks||jsonb_build_array(moved_player);
     people:=jsonb_set(people,array[(target.pos-1)::text],
      (people->(target.pos::int-1))||moved_player);
    end if;
   end if;$new$);
 hook:=$old$for target in select m.id,m.character_id from online_adventure_members m$old$;
 if strpos(def,hook)=0 then raise exception 'Dark knockback event hook missing';end if;
 def:=replace(def,hook,$new$if jsonb_array_length(knockbacks)>0 then
  s:=s||jsonb_build_object('darkKingKnockback',jsonb_build_object('at',stamp,'knockbacks',knockbacks));
 end if;

 $new$||hook);

 hook:=$old$enemies:=enemies||jsonb_build_array(cfg->'boss'||jsonb_build_object('nextAttackAt',stamp+800,'nextMoveAt',stamp+950));$old$;
 if strpos(def,hook)=0 then raise exception 'Dark stand-up landing hook missing';end if;
 def:=replace(def,hook,$new$
  -- Legacy waiting rooms can have a player standing at the nominal landing tile.
  px:=(cfg#>>'{boss,x}')::int;py:=(cfg#>>'{boss,y}')::int;
  select cell.x,cell.y into landing
  from generate_series(px-2,px+2) gx(x) cross join generate_series(py-2,py+2) gy(y)
  cross join lateral (select gx.x,gy.y) cell
  where online_magma_in_area(arena,cell.x,cell.y) and not online_dark_blocked(cfg,s,cell.x,cell.y)
   and not exists(select 1 from jsonb_to_recordset(people) p(x int,y int) where (p.x,p.y)=(cell.x,cell.y))
   and not exists(select 1 from jsonb_to_recordset(enemies) e(x int,y int,hp int) where hp>0 and (e.x,e.y)=(cell.x,cell.y))
  order by abs(cell.x-px)+abs(cell.y-py),cell.y,cell.x limit 1;
  enemies:=enemies||jsonb_build_array(cfg->'boss'||jsonb_build_object(
   'x',coalesce(landing.x,px),'y',coalesce(landing.y,py),'nextAttackAt',stamp+800,'nextMoveAt',stamp+950));
 $new$);

 hook:=$old$src:=enemy->>'id';px:=(enemy->>'x')::int;py:=(enemy->>'y')::int;$old$;
 if strpos(def,hook)=0 then raise exception 'Dark rose enemy hook missing';end if;
 def:=replace(def,hook,hook||$new$
  rose:=src='dark_lord' and (s?'darkKingSplit' or (enemy->>'hp')::int*2<=(enemy->>'max')::int);
  veil:=case when rose then s->'darkKingVeil' end;
  if rose and (stamp<coalesce((s#>>'{darkKingSplit,at}')::bigint,0)+1650
    or stamp<coalesce((veil->>'until')::bigint,0)) then continue;end if;
 $new$);

 -- SQL editors can submit CRLF even when the stored function was normalized above.
 hook:=$rx$if src='dark_lord' then[[:space:]]+pattern:=$rx$;
 if (select count(*) from regexp_matches(def,hook,'g'))<>1 then
  raise exception 'Dark rose cast hook missing or ambiguous';
 end if;
 def:=regexp_replace(def,hook,$new$if rose then
    rose_pattern:=coalesce((enemy->>'rosePattern')::int,0)%3;
    if rose_pattern=2 and (veil is null or veil?'revealedAt') then
     s:=s||jsonb_build_object('darkKingVeil',jsonb_build_object('at',stamp,'until',stamp+3000,
      'fromX',px,'fromY',py));
     enemy:=enemy||jsonb_build_object('nextAttackAt',stamp+3000,'nextMoveAt',stamp+3000);
     enemies:=jsonb_set(enemies,array[idx::text],enemy);
     continue;
    end if;
    if rose_pattern in (1,2) then
     blink_landing:=online_dark_rose_landing(cfg,s,people,enemies,px,py,target.x,target.y);
     if blink_landing is not null then
      s:=s||jsonb_build_object('darkKingBlink',jsonb_build_object('at',stamp,'fromX',px,'fromY',py,
       'toX',(blink_landing->>'x')::int,'toY',(blink_landing->>'y')::int));
      enemy:=enemy||blink_landing||jsonb_build_object('movedAt',stamp,'previousX',px,'previousY',py);
      px:=(blink_landing->>'x')::int;py:=(blink_landing->>'y')::int;
      heading:=case when abs(target.x-px)>abs(target.y-py) then (case when target.x>px then 'right' else 'left' end)
       when target.y>=py then 'down' else 'up' end;
     end if;
    end if;
    if rose_pattern=2 then
     s:=jsonb_set(s,'{darkKingVeil,revealedAt}',to_jsonb(stamp));
    end if;
    tiles:=online_dark_pattern(cfg,rose_pattern,px,py,target.x,target.y);
    v:=online_snow_cast(src,(array['黒華・断空薙ぎ','黒華・裂界十字','黒華・影渡り'])[rose_pattern+1],stamp,
      (array[1240,1410,1200])[rose_pattern+1],(enemy->>'atk')::int+(array[20,24,28])[rose_pattern+1],
      tiles,rose_pattern,(array['dark-rose-cleave','dark-rose-cross','dark-rose-ambush'])[rose_pattern+1])||
      jsonb_build_object('knockback',case when rose_pattern=1 then 1 else 2 end);
    enemy:=enemy||jsonb_build_object('rosePattern',rose_pattern+1);
    cooldown:=(v->>'resolvesAt')::bigint-stamp+case when rose_pattern=2 then 820 else 520 end;
   elsif src='dark_lord' then
    pattern:=$new$);

 -- Expired veil reappears and can attack from a newly chosen flank even if the target ran far away.
 hook:=$old$greatest(abs(target.x-px),abs(target.y-py))<=10 or distance<=1$old$;
 if strpos(def,hook)=0 then raise exception 'Dark rose teleport range hook missing';end if;
 def:=replace(def,hook,$new$(greatest(abs(target.x-px),abs(target.y-py))<=10
    or rose and coalesce((enemy->>'rosePattern')::int,0)%3 in (1,2)) or distance<=1$new$);

 hook:=$old$case when src='dark_lord' then (boss_phase-1)*55 else 0 end$old$;
 if strpos(def,hook)=0 then raise exception 'Dark rose move speed hook missing';end if;
 def:=replace(def,hook,$new$case when rose then 105 when src='dark_lord' then (boss_phase-1)*55 else 0 end$new$);
 execute replace(def,chr(13),'');
end$install$;

revoke all on function public.online_dark_targetable(jsonb,jsonb,bigint),
 public.online_dark_rose_landing(jsonb,jsonb,jsonb,jsonb,int,int,int,int),
 public.online_dark_rose_push(jsonb,jsonb,uuid,uuid,jsonb,int,int,jsonb),
 public.online_dark_rose_snapshot() from public,anon,authenticated;

notify pgrst,'reload schema';
commit;
