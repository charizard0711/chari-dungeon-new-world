create or replace function public.online_lobby_characters() returns jsonb
language plpgsql stable security definer set search_path=public,pg_temp as $$
declare uid uuid:=auth.uid();
begin
 if uid is null or coalesce((auth.jwt()->>'is_anonymous')::boolean,true) then
  raise exception 'ログインしてください。';
 end if;
 return coalesce((
  select jsonb_agg(jsonb_build_object(
   'id',c.id,'slot',c.slot,'name',c.name,'gender',c.gender,'hp',c.hp,
   'level',1+c.adventure_xp/20,
   'gear',c.gear,'hair_color',coalesce(c.hair_color,'brown'),'inventory','{}'::jsonb
  ) order by c.slot)
  from public.online_characters c where c.user_id=uid
 ),'[]'::jsonb);
end$$;
revoke all on function public.online_lobby_characters() from public,anon;
grant execute on function public.online_lobby_characters() to authenticated;
