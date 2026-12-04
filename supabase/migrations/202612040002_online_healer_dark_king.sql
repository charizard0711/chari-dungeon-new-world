begin;

create function public.online_snow_healer_rear(cfg jsonb,s jsonb,x int,y int,bx int,boss_y int,vx int,vy int)
returns boolean language sql stable set search_path=public,pg_temp as $$
 select -((x-bx)*vx+(y-boss_y)*vy) between 1 and 4
 and abs((x-bx)*vy-(y-boss_y)*vx)<=2
 and abs(x-bx)+abs(y-boss_y)<=5
 and not exists (
  select 1 from generate_series(1,greatest(abs(x-bx),abs(y-boss_y))-1) n
  where online_snow_blocked(cfg,s,x+round((bx-x)*n::numeric/greatest(abs(x-bx),abs(y-boss_y)))::int,
   y+round((boss_y-y)*n::numeric/greatest(abs(x-bx),abs(y-boss_y)))::int)
 )
$$;

-- A fixed radius search yields one walkable step, even when a straight route is occupied.
create function public.online_snow_healer_step(cfg jsonb,s jsonb,rid uuid,x0 int,y0 int,bx int,boss_y int,vx int,vy int)
returns jsonb language plpgsql stable set search_path=public,pg_temp as $$
declare
 occupied jsonb; visited boolean[]:=array_fill(false,array[121]);
 qx int[]:=array[x0];qy int[]:=array[y0];qd int[]:=array[0];first_x int[]:=array[x0];first_y int[]:=array[y0];
 head int:=1;tail int:=1;nx int;ny int;d int;j int;cell int;
 dirs_x int[]:=array[0,-1,1,0];dirs_y int[]:=array[1,0,0,-1];
 gx int:=bx-2*vx;gy int:=boss_y-2*vy;
 score int;best_score int:=8*(abs(x0-gx)+abs(y0-gy));best int:=1;
begin
 select coalesce(jsonb_object_agg(pos,true),'{}') into occupied
 from (
  select (e->>'x')||','||(e->>'y') pos from jsonb_array_elements(s->'enemies') e where (e->>'hp')::int>0
  union
  select m.x||','||m.y from online_adventure_members m
  join online_presence p on p.character_id=m.character_id
  join online_characters c on c.id=m.character_id
  where m.room_id=rid and m.floor=2 and m.finished_at is null and p.location='dungeon' and c.hp>0
   and p.seen_at>clock_timestamp()-interval '8 seconds'
 ) cells;
 visited[61]:=true;
 while head<=tail loop
  d:=qd[head]+1;
  if d<=5 then
   for j in 1..4 loop
    nx:=qx[head]+dirs_x[j];ny:=qy[head]+dirs_y[j];
    cell:=(nx-x0+5)*11+ny-y0+6;
    if visited[cell] then continue;end if;
    visited[cell]:=true;
    if not online_snow_arena(nx,ny) or occupied?(nx||','||ny) or online_snow_blocked(cfg,s,nx,ny)
    then continue;end if;
    tail:=tail+1;qx[tail]:=nx;qy[tail]:=ny;qd[tail]:=d;
    first_x[tail]:=case when d=1 then nx else first_x[head] end;
    first_y[tail]:=case when d=1 then ny else first_y[head] end;
    score:=(abs(nx-gx)+abs(ny-gy))*8+d;
    if online_snow_healer_rear(cfg,s,nx,ny,bx,boss_y,vx,vy) then score:=score-1000;end if;
    if score<best_score then best_score:=score;best:=tail;end if;
   end loop;
  end if;
  head:=head+1;
 end loop;
 if best=1 then return null;end if;
 return jsonb_build_object('x',first_x[best],'y',first_y[best]);
end$$;

create function public.online_snow_support(rid uuid,cfg jsonb,s jsonb,stamp bigint) returns jsonb
language plpgsql set search_path=public,pg_temp as $$
declare
 royal jsonb;mage jsonb;boss_index int;mage_index int;amount int;healing jsonb:=s->'snowHealing';
 x int;y int;bx int;boss_y int;vx int;vy int;n jsonb;nx int;ny int;ok boolean;heading text;facing text;
begin
 if s#>>'{bossEncounter,phase}' is distinct from 'battle' then return s-'snowHealing'-'snowNextHealAt';end if;
 select e,(pos-1)::int into royal,boss_index from jsonb_array_elements(s->'enemies') with ordinality t(e,pos)
 where e->>'id'='glacio' and (e->>'hp')::int>0;
 select e,(pos-1)::int into mage,mage_index from jsonb_array_elements(s->'enemies') with ordinality t(e,pos)
 where e->>'id'='snow-healer' and (e->>'hp')::int>0;
 if royal is null or mage is null then return s-'snowHealing';end if;
 x:=(mage->>'x')::int;y:=(mage->>'y')::int;bx:=(royal->>'x')::int;boss_y:=(royal->>'y')::int;
 facing:=coalesce(royal->>'dir','down');
 vx:=case facing when 'left' then -1 when 'right' then 1 else 0 end;
 vy:=case facing when 'up' then -1 when 'down' then 1 else 0 end;
 ok:=online_snow_healer_rear(cfg,s,x,y,bx,boss_y,vx,vy);
 if not ok then
  if healing is not null then
   s:=(s-'snowHealing')||jsonb_build_object('snowNextHealAt',stamp+350);
  end if;
  if stamp<coalesce((mage->>'nextMoveAt')::bigint,0) then return s;end if;
  n:=online_snow_healer_step(cfg,s,rid,x,y,bx,boss_y,vx,vy);
  mage:=mage||jsonb_build_object('nextMoveAt',stamp+coalesce((mage->>'moveIntervalMs')::int,450));
  if n is not null then
   nx:=(n->>'x')::int;ny:=(n->>'y')::int;
   heading:=case when nx<x then 'left' when nx>x then 'right' when ny<y then 'up' else 'down' end;
   mage:=mage||n||jsonb_build_object('dir',heading,'movedAt',stamp);
  end if;
  return jsonb_set(s,array['enemies',mage_index::text],mage);
 end if;
 heading:=case when abs(bx-x)>abs(boss_y-y) then (case when bx<x then 'left' else 'right' end)
  when boss_y<y then 'up' else 'down' end;
 if mage->>'dir' is distinct from heading then
  s:=jsonb_set(s,array['enemies',mage_index::text,'dir'],to_jsonb(heading));
 end if;
 if healing is not null then
  if stamp<(healing->>'endsAt')::bigint then return s;end if;
  s:=s-'snowHealing';
  amount:=least((royal->>'max')::int-(royal->>'hp')::int,greatest(1,round((royal->>'max')::int*.06)::int));
  if amount<=0 then return s;end if;
  s:=jsonb_set(s,array['enemies',boss_index::text,'hp'],to_jsonb((royal->>'hp')::int+amount));
  return s||jsonb_build_object('snowHealed',jsonb_build_object('at',stamp,'amount',amount,'x',bx,'y',boss_y));
 end if;
 if stamp<coalesce((s->>'snowNextHealAt')::bigint,0) or (royal->>'hp')::int>=(royal->>'max')::int then return s;end if;
 return s||jsonb_build_object('snowNextHealAt',stamp+7600,'snowHealing',jsonb_build_object(
  'startedAt',stamp,'endsAt',stamp+1150,'x',x,'y',y));
end$$;

do $snow_install$
declare def text:=pg_get_functiondef('public.online_snow_tick(uuid)'::regprocedure);
begin
 if strpos(def,'online_snow_support(s,stamp)')=0 then raise exception 'Snow healer tick hook missing';end if;
 execute replace(def,'online_snow_support(s,stamp)','online_snow_support(rid,cfg,s,stamp)');
end$snow_install$;

update online_adventure_config set data=jsonb_set(data,'{boss,name}',to_jsonb('黒蝕王 ダークロード'::text))
where id='floor5';

-- Existing and defeated bosses retain their encounter state and now use the same name.
update online_adventure_dark d set snapshot=jsonb_set(d.snapshot,'{enemies}',
 coalesce((select jsonb_agg(case when enemy->>'id'='dark_lord' then enemy||jsonb_build_object('name','黒蝕王 ダークロード')
  else enemy end order by pos) from jsonb_array_elements(d.snapshot->'enemies') with ordinality e(enemy,pos)),'[]'))
where exists(select 1 from jsonb_array_elements(d.snapshot->'enemies') e where e->>'id'='dark_lord');

do $dark_labels$
declare def text:=pg_get_functiondef('public.online_dark_interact(public.online_adventure_members,text)'::regprocedure);
begin
 execute replace(def,'先にダークロードを倒してください。','先に黒蝕王 ダークロードを倒してください。');
end$dark_labels$;

create or replace function public.online_preserve_invulnerable_hp() returns trigger
language plpgsql set search_path=public,pg_temp as $$
begin
 if pg_trigger_depth()>1 and current_setting('chari.dark_king_split',true)='on' then return new;end if;
 if new.hp<old.hp and old.invulnerable_until>clock_timestamp() then
  new.hp:=least(old.hp,online_equipment_hp(new.gear));
 end if;
 return new;
end$$;

-- The row lock and shared transaction make the HP change and its audience one event.
create function public.online_dark_king_split() returns trigger
language plpgsql security definer set search_path=public,pg_temp as $$
declare phase text:=new.snapshot#>>'{bossEncounter,phase}';before_boss jsonb;after_boss jsonb;
 stamp bigint;arena jsonb;fighters jsonb;previous_guard text;
begin
 if phase in ('waiting','opening') then
  new.snapshot:=new.snapshot-'darkKingSplit';
  return new;
 end if;
 if old.snapshot?'darkKingSplit' then
  new.snapshot:=new.snapshot||jsonb_build_object('darkKingSplit',old.snapshot->'darkKingSplit');
  return new;
 end if;
 if phase is distinct from 'battle' or old.snapshot#>>'{bossEncounter,phase}' is distinct from 'battle' then return new;end if;
 select e into after_boss from jsonb_array_elements(new.snapshot->'enemies') e where e->>'id'='dark_lord';
 if after_boss is null or (after_boss->>'hp')::int<=0
   or (after_boss->>'hp')::int*2>(after_boss->>'max')::int then return new;end if;
 select e into before_boss from jsonb_array_elements(old.snapshot->'enemies') e where e->>'id'='dark_lord';
 if before_boss is null or (before_boss->>'hp')::int*2<=(before_boss->>'max')::int then return new;end if;
 stamp:=online_adventure_now_ms();arena:=online_dark_plan()->'arena';
 previous_guard:=current_setting('chari.dark_king_split',true);
 perform set_config('chari.dark_king_split','on',true);
 with hit as (
  update online_characters c set hp=c.hp/2+c.hp%2
  where c.hp>0 and exists(
   select 1 from online_adventure_members m
   join online_presence p on p.character_id=m.character_id
   where m.room_id=new.room_id and m.character_id=c.id and m.floor=5 and m.finished_at is null
    and p.location='dungeon' and p.seen_at>clock_timestamp()-interval '8 seconds'
    and online_magma_in_area(arena,m.x,m.y)
  ) returning c.id
 )
 select coalesce(jsonb_agg(hit.id order by hit.id),'[]') into fighters from hit;
 perform set_config('chari.dark_king_split',coalesce(previous_guard,''),true);
 new.snapshot:=new.snapshot||jsonb_build_object('darkKingSplit',jsonb_build_object('at',stamp,'fighting',fighters));
 return new;
end$$;

create trigger online_dark_king_split before update of snapshot on public.online_adventure_dark
for each row execute function public.online_dark_king_split();

revoke all on function public.online_snow_healer_rear(jsonb,jsonb,int,int,int,int,int,int),
 public.online_snow_healer_step(jsonb,jsonb,uuid,int,int,int,int,int,int),
 public.online_snow_support(uuid,jsonb,jsonb,bigint),public.online_dark_king_split()
from public,anon,authenticated;

notify pgrst,'reload schema';
commit;
