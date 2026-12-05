begin;
set local lock_timeout='5s';

-- The client no longer shows historical adventures. Keep the legacy array
-- field without scanning completed rooms and memberships on every world sync.
do $install$
declare
 definition text:=replace(pg_get_functiondef('public.online_world_adventures(text,jsonb)'::regprocedure),chr(13),'');
 previous constant text:=$before$'roomHistory',coalesce((select jsonb_agg(jsonb_build_object('name',r.name,'status',r.status,'created',r.created_at)) from online_adventure_members m join online_adventure_rooms r on r.id=m.room_id where m.character_id=c.id and r.status<>'active'),'[]')$before$;
 replacement constant text:=$after$'roomHistory','[]'::jsonb$after$;
begin
 if strpos(definition,replacement)>0 then return;end if;
 if array_length(string_to_array(definition,previous),1)<>2 then
  raise exception 'World history serialization hook missing or ambiguous';
 end if;
 execute replace(definition,previous,replacement);
end$install$;

commit;
