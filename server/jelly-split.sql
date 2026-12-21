begin;
-- A split belongs to one life of its parent. The two IDs are reused only
-- after that parent's respawn, including the corresponding XP award slots.
do $patch$
declare d text; hook text;
begin
 d:=pg_get_functiondef('public.online_world_pre_railway(text,jsonb)'::regprocedure);
 if strpos(d,'/* jelly_split_v2 */')=0 then
  hook:=$q$es:=es||jsonb_build_array(e||jsonb_build_object('id',(e->>'id')||':mini:'||spawned$q$;
  if strpos(d,hook)=0 then raise exception 'Missing jelly split hook';end if;
  -- Whitelist stats. Never inherit the parent's target, attack animation,
  -- damage contributors, movement timestamps or status effects.
  execute replace(d,hook,$q$/* jelly_split_v2 */
  es:=es||jsonb_build_array(jsonb_build_object(
   'key',e->>'key','def',coalesce((e->>'def')::int,0),'parentId',e->>'id',
   'dir',case when dx=1 then 'right' when dx=-1 then 'left' when dy=1 then 'down' else 'up' end,
   'attackBeat',0,'nextMoveAt',nowms+420,'nextAttackAt',nowms+1050,
   'id',(e->>'id')||':mini:'||spawned$q$);
 end if;

 d:=pg_get_functiondef('public.online_floor_kill(uuid,int,uuid,jsonb)'::regprocedure);
 if strpos(d,'/* jelly_lifetime */')=0 then
  hook:=$q$if not retainer and enemy->>'id'<>online_area_boss_id(floor_no) and (enemy->>'max')::int>0 then$q$;
  if strpos(d,hook)=0 then raise exception 'Missing mob respawn hook';end if;
  execute replace(d,hook,$q$/* jelly_lifetime */
  if not retainer and enemy->>'id'<>online_area_boss_id(floor_no) and (enemy->>'max')::int>0
   and not (floor_no=1 and enemy->>'fragment' is not distinct from 'true') then$q$);
 end if;

 d:=pg_get_functiondef('public.zero_refresh(jsonb,uuid,int,bigint)'::regprocedure);
 if strpos(d,'/* jelly_family */')=0 then
  hook:=$q$e:=e||jsonb_build_object('x',spot.x,'y',spot.y,'nextAttackAt',stamp+1200,'nextMoveAt',stamp+600);$q$;
  if strpos(d,hook)=0 then raise exception 'Missing parent respawn hook';end if;
  execute replace(d,hook,hook||$q$
   /* jelly_family */ if floor_no=1 and e->>'key'='m_jelly' then
    s:=jsonb_set(s,'{enemies}',coalesce((select jsonb_agg(v order by n)
     from jsonb_array_elements(s->'enemies') with ordinality a(v,n)
     where v->>'id' not in (q.eid||':mini:1',q.eid||':mini:2')),'[]'::jsonb));
    delete from online_adventure_xp_awards where room_id=$2 and enemy_id in (q.eid||':mini:1',q.eid||':mini:2');
   end if;$q$);
 end if;
end $patch$;

-- Repair pre-patch rooms. Keep the newest copy of each fragment while
-- its parent is dead. Do not touch unaffected rooms or other floors.
delete from zero_respawn where f=1 and seed->>'fragment'='true' and seed->>'key'='m_jelly';
with repaired as (
 select r.id, (
  select jsonb_agg(v order by n) from (
   select v,n,row_number() over(partition by v->>'id' order by n desc) as copy_no
   from jsonb_array_elements(r.snapshot->'enemies') with ordinality a(v,n)
  ) parts
  where v->>'fragment' is distinct from 'true' or v->>'key'<>'m_jelly' or
   (copy_no=1 and not exists(select 1 from jsonb_array_elements(r.snapshot->'enemies') p
     where p->>'id'=split_part(v->>'id',':mini:',1) and (p->>'hp')::int>0))
 ) as enemies
 from online_adventure_rooms r where snapshot->'enemies' @> '[{"fragment":true,"key":"m_jelly"}]'::jsonb
 for update
)
update online_adventure_rooms r set snapshot=jsonb_set(r.snapshot,'{enemies}',a.enemies)
from repaired a where a.id=r.id and a.enemies<>r.snapshot->'enemies';
delete from online_adventure_xp_awards x using online_adventure_rooms r
where x.room_id=r.id and x.enemy_id ~ ':mini:[12]$'
 and exists(select 1 from jsonb_array_elements(r.snapshot->'enemies') p
  where p->>'id'=split_part(x.enemy_id,':mini:',1) and p->>'key'='m_jelly' and (p->>'hp')::int>0);
commit;
