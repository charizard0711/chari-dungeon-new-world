\set ON_ERROR_STOP on
begin;
select gen_random_uuid() as qa_uid \gset
insert into auth.users(id) values(:'qa_uid');
select set_config('request.jwt.claim.sub',:'qa_uid',true) as ignored \gset
select set_config('request.jwt.claims',jsonb_build_object('sub',:'qa_uid','role','authenticated','is_anonymous',false)::text,true) as ignored \gset
set local role authenticated;
do $check$ declare s jsonb;cid uuid;begin
 s:=online_world('create_character',jsonb_build_object('name','QA'||substr(replace(auth.uid()::text,'-',''),1,8),'gender','male'));
 cid:=(s->'characters'->0->>'id')::uuid;
 if cid is null then raise exception 'character creation failed';end if;
 perform set_config('zero.character',cid::text,true);
 perform zero_lobby('solo');perform zero_touch();
 s:=online_world('join',jsonb_build_object('character_id',cid));
 if s->'active'->>'location'<>'town' then raise exception 'village entry failed';end if;
 perform online_world('poll','{}');perform zero_lobby('list');
 if exists(select from pg_proc where oid=any(array['online_town_blocked(int,int)'::regprocedure,'zero_shop_near(text,int,int,int)'::regprocedure,'zero_home_shape(zero_towns)'::regprocedure,'zero_home_sync(uuid)'::regprocedure,'online_house_allowed(uuid,text)'::regprocedure,'online_house_blocked(int,int,jsonb)'::regprocedure,'online_furniture_at(text,int,int)'::regprocedure]) and not has_function_privilege('zero_schema',oid,'execute')) then raise exception 'schema owner cannot execute helper';end if;
 raise notice 'PASS authenticated character creation, village entry, polling, village listing and private helper permissions';
end $check$;
rollback;
