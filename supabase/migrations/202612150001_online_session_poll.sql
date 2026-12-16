begin;
set local lock_timeout='5s';

-- Only the new periodic RPC uses this transaction-local projection. Existing
-- clients, lobby selection, item mutations and movement receipts stay complete.
do $patch$
declare
 src text:=pg_get_functiondef('public.online_world_core(text,jsonb)'::regprocedure);
 start_at int:=strpos(src,'''characters'',coalesce((select jsonb_agg(jsonb_build_object(''id'',id,''slot'',slot');
 finish_at int:=strpos(src,'''active'',case when c.id is null then null else jsonb_build_object(''id'',c.id,''slot'',c.slot');
 fields text:='''inventory'',c.inventory,''gear'',c.gear,''equipment'',c.equipment,';
 projection text:='current_setting(''online.session_projection'',true)=''v1''';
begin
 if start_at=0 or finish_at<=start_at or strpos(src,fields)=0 then
  raise exception 'Review online_world_core before applying projection';
 end if;
 src:=overlay(src placing '''characters'',case when '||projection||' then ''[]''::jsonb else '||
  rtrim(substring(src from start_at+length('''characters'',') for finish_at-start_at-length('''characters'',')),E' ,\r\n\t')||
  ' end, ' from start_at for finish_at-start_at);
 src:=replace(src,fields,
  '''inventory'',case when '||projection||' then null else c.inventory end,''gear'',case when '||
  projection||' then null else c.gear end,''equipment'',case when '||projection||' then null else c.equipment end,');
 execute src;
 src:=pg_get_functiondef('public.online_character_extras(uuid)'::regprocedure);
 if strpos(src,'''instances'',instances,')=0 then raise exception 'Review online_character_extras';end if;
 execute replace(src,'''instances'',instances,','''instances'',case when '||projection||' then null else instances end,');
end
$patch$;

create or replace function public.online_project_session(result jsonb,known text)
returns jsonb language plpgsql security invoker set search_path=public,pg_temp as $$
declare
 active_profile jsonb; bag jsonb; token text;
 fields text[]:=array['inventory','gear','equipment','instances','quickSlots','warehouse'];
begin
 if result->>'pollDeferred'='true' or result->>'worldChanged'='true' then return result;end if;
 active_profile:=result->'active';
 if active_profile->>'id' is null then return '{"worldChanged":true}';end if;
 -- Read after the tick so pickups, rewards, durability, consumables and sales
 -- cannot be hidden by stale client state. The token grants no access.
 select jsonb_build_object('inventory',inventory,'gear',gear,'equipment',equipment,
  'instances',instances,'quickSlots',quick_slots,'warehouse',warehouse)
 into bag from public.online_characters where user_id=auth.uid() and id=(active_profile->>'id')::uuid;
 if bag is null then return '{"worldChanged":true}';end if;
 token:=md5((active_profile->>'id')||bag::text);
 return (result-'characters'-'active')||jsonb_build_object('bagToken',token,
  'active',(active_profile-fields)||case when known=token then '{}'::jsonb else bag end);
end
$$;
revoke all on function public.online_project_session(jsonb,text) from public,anon,authenticated;

create or replace function public.online_session_poll(known text, town_only boolean)
returns jsonb language plpgsql security definer set search_path=public,pg_temp as $$
declare
 result jsonb;
 previous text:=current_setting('online.session_projection',true);
begin
 if auth.uid() is null or coalesce((auth.jwt()->>'is_anonymous')::boolean,true) then
  raise exception 'Login required';
 end if;
 if not pg_try_advisory_xact_lock(hashtextextended(auth.uid()::text,0)) then
  return '{"pollDeferred":true}';
 end if;
 perform set_config('online.session_projection','v1',true);
 if town_only then result:=public.online_town_metadata();
 else result:=public.online_world('poll','{"allow_deferred":true}');end if;
 perform set_config('online.session_projection',coalesce(previous,''),true);
 return public.online_project_session(result,known);
end
$$;
revoke all on function public.online_session_poll(text,boolean) from public,anon;
grant execute on function public.online_session_poll(text,boolean) to authenticated;

-- Floor one performs additional enemy turns after the strike. Preserve the
-- full pipeline and project only after those turns have been resolved.
create or replace function public.online_session_attack(direction text,known text)
returns jsonb language plpgsql security definer set search_path=public,pg_temp as $$
declare
 result jsonb;
 previous text:=current_setting('online.session_projection',true);
begin
 if auth.uid() is null or coalesce((auth.jwt()->>'is_anonymous')::boolean,true) then
  raise exception 'Login required';
 end if;
 if direction is null or direction not in ('up','down','left','right') then raise exception 'Invalid direction';end if;
 perform set_config('online.session_projection','v1',true);
 result:=public.online_world('attack',jsonb_build_object('dir',direction));
 perform set_config('online.session_projection',coalesce(previous,''),true);
 return public.online_project_session(result,known);
end
$$;
revoke all on function public.online_session_attack(text,text) from public,anon;
grant execute on function public.online_session_attack(text,text) to authenticated;
commit;