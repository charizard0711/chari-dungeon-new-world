begin;
create or replace function zero_common_cast(me online_adventure_members,s jsonb,fx jsonb,heading text,cfg jsonb)
returns jsonb language plpgsql set search_path=public,pg_temp as $$
declare k text:=fx->>'code'; stamp bigint:=online_adventure_now_ms();
 dx int:=case heading when 'left' then -1 when 'right' then 1 else 0 end;
 dy int:=case heading when 'up' then -1 when 'down' then 1 else 0 end;
 j int; nx int; ny int; tx int; ty int; e jsonb; foes jsonb:=s->'enemies'; t int;
 friend uuid; marked jsonb:='[]'; plan jsonb;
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
  if k='pierce' then fx:=fx||jsonb_build_object('distance',0);end if;
  for j in 1..(case k when 'line' then 4 else 7 end) loop
   nx:=me.x+j*dx;ny:=me.y+j*dy;
   exit when online_frame_blocked(nx,ny,me.floor,s,cfg,s#>array['personalChests',me.character_id::text])
    or online_chest_blocks_at(online_pending_boss_chest_position(me.room_id,me.floor,me.character_id,s),nx,ny)
    or (me.floor=1 and (zero_entry(nx,ny) or online_in_boss_room(nx,ny)<>online_in_boss_room(me.x,me.y)
      or online_side_event_tile_blocked(online_side_event_closed_tiles(me.room_id,1),nx,ny,nx-dx,ny-dy)
      or (nx,ny)=((s#>>'{ramil,x}')::int,(s#>>'{ramil,y}')::int)))
    or (me.floor>1 and online_spirit_skill_in_arena(me.floor,plan,me.x,me.y)<>online_spirit_skill_in_arena(me.floor,plan,nx,ny));
   if k='pierce' then fx:=fx||jsonb_build_object('distance',j);end if;
   -- The first occupied square stops both skills, even if the occupant cannot be moved.
   select a.character_id into friend from online_adventure_members a
    where a.room_id=me.room_id and a.floor=me.floor and a.finished_at is null
      and a.x=nx and a.y=ny for update;
   if found then
    if k='pierce' and coalesce((s#>>array['roots',friend::text])::int,0)=0
      and coalesce((s#>>array['panelParalysis',friend::text])::int,0)=0
      and exists(select from online_characters c join online_presence p on p.character_id=c.id
        where c.id=friend and c.hp>0 and p.location='dungeon' and p.seen_at>statement_timestamp()-interval '20 seconds')
      and not online_frame_blocked(me.x+dx,me.y+dy,me.floor,s,cfg,s#>array['personalChests',friend::text])
      and not online_chest_blocks_at(online_pending_boss_chest_position(me.room_id,me.floor,friend,s),me.x+dx,me.y+dy) then
     update online_adventure_members set x=me.x+dx,y=me.y+dy
      where character_id=friend and room_id=me.room_id and finished_at is null and rail_trip is null;
     if found then
      update online_presence set moved_at=clock_timestamp() where character_id=friend;
      perform online_explore_step(me.room_id,me.floor,me.x+dx,me.y+dy,plan);
      fx:=fx||jsonb_build_object('focus',friend,'ally',friend);
     end if;
    end if;
    exit;
   end if;
   select ordinality-1,value into t,e from jsonb_array_elements(foes) with ordinality
    where (value->>'hp')::int>0 and (value->>'x')::int=nx and (value->>'y')::int=ny limit 1;
   if found then
    if k='pierce' and coalesce(e->>'boss','false')<>'true' and e->>'id'<>'guardian'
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
  elsif not fx?'focus' then fx:=fx||jsonb_build_object('miss',true);end if;
 end if;
 return jsonb_build_object('state',s,'fx',fx);
end $$;
revoke all on function zero_common_cast(online_adventure_members,jsonb,jsonb,text,jsonb) from public,anon,authenticated;

-- Keep existing callers and all tile checks. Only constrain placement on aimed requests.
do $panel$
declare d text; caller regprocedure;
begin
 d:=pg_get_functiondef('online_place_panel(text)'::regprocedure);
 if strpos(d,'zero.panel_direction')=0 then
  d:=replace(d,'order by (step.dir=member.dir) desc',
   $a$and (nullif(current_setting('zero.panel_direction',true),'') is null
       or step.dir=current_setting('zero.panel_direction',true))
   order by (step.dir=member.dir) desc$a$);
  if strpos(d,'zero.panel_direction')=0 then raise exception 'Panel selector not found';end if;
  execute d;
 end if;
 select oid::regprocedure into strict caller from pg_proc where pronamespace='public'::regnamespace
  and strpos(prosrc,$a$placed:=online_place_panel(payload->>'kind');$a$)>0;
 d:=pg_get_functiondef(caller);
 if strpos(d,'zero.panel_direction')=0 then
  execute replace(d,$a$placed:=online_place_panel(payload->>'kind');$a$,
   $a$perform set_config('zero.panel_direction',coalesce(payload->>'dir',''),true);
   placed:=online_place_panel(payload->>'kind');
   perform set_config('zero.panel_direction','',true);$a$);
 end if;
end $panel$;
commit;
