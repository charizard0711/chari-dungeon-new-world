begin;

-- The floor-one encounter still uses room.status when it runs or is replayed.
-- The shared depth3 checkpoint is the durable proof of a completed second floor.
do $$
declare
 definition text;
 finish_guard text:=$guard$if action='room_finish' and room.status<>'cleared' then raise exception '先にボスを倒してください。';end if;$guard$;
 finish_write text:=$write$elsif action='room_finish' then update online_adventure_members set finished_at=now() where id=member.id;end if;$write$;
begin
 select pg_get_functiondef('public.online_world_adventures(text,jsonb)'::regprocedure) into strict definition;
 if position($proof$room.status='active' and coalesce((s->'discovered') ? 'depth3',false)$proof$ in definition)>0
  and position($proof$where remaining.room_id=room.id and remaining.finished_at is null$proof$ in definition)>0 then
  return;
 end if;
 if position(finish_guard in definition)=0 or position(finish_write in definition)=0 then
  raise exception 'Adventure finish hooks not found';
 end if;
 definition:=replace(definition,finish_guard,$guard$
   if action='room_finish' and room.status<>'cleared' and
      not (room.status='active' and coalesce((s->'discovered') ? 'depth3',false)) then
    raise exception '先にボスを倒してください。';
   end if;
 $guard$);
 definition:=replace(definition,finish_write,$write$
   elsif action='room_finish' then
    update online_adventure_members set finished_at=now() where id=member.id;
    if room.status='active' and not exists(
     select 1 from online_adventure_members remaining
     where remaining.room_id=room.id and remaining.finished_at is null
    ) then
     update online_adventure_rooms set status='cleared' where id=room.id;
    end if;
   end if;
 $write$);
 execute definition;
end$$;

commit;
