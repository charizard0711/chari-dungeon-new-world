begin;
-- An administrator can install the patch, but the game functions execute
-- as the game schema owner. Keep the private helpers off the public RPC surface.
do $fix$
declare
 caller regprocedure;
 helper regprocedure;
 owner_name name;
begin
 for caller,helper in select * from (values
  ('public.online_adventure_tick(uuid)'::regprocedure,'public.zero_retreat(uuid,jsonb,jsonb,jsonb,bigint)'::regprocedure),
  ('public.online_world_adventures(text,jsonb)'::regprocedure,'public.zero_push(uuid,jsonb,int,int,int,int)'::regprocedure)
 ) as deps(c,h) loop
  select pg_get_userbyid(proowner) into strict owner_name from pg_proc where oid=caller;
  execute format('alter function %s owner to %I',helper,owner_name);
  execute format('revoke all on function %s from public',helper);
  if not has_function_privilege(owner_name,helper,'EXECUTE') or has_function_privilege('authenticated',helper,'EXECUTE') then
   raise exception 'Unexpected execute privileges for %',helper;
  end if;
 end loop;
end $fix$;
commit;