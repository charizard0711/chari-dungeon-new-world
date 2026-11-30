begin;

-- Skip full world serialization for the signed-in town movement RPC. This
-- path still uses the core's movement, collision, skill and fountain rules.
do $migration$
declare
 definition text;
 hook text;
begin
 definition:=pg_get_functiondef('public.online_world_core(text,jsonb)'::regprocedure);
 if strpos(definition,'online.compact_town_move')=0 then
  hook:='return jsonb_build_object(''characters''';
  if strpos(definition,hook)=0 then raise exception 'Core movement reply hook missing';end if;
  execute replace(definition,hook,$patch$
  if action='move' and r.location='town' and current_setting('online.compact_town_move',true)='on' then
   return jsonb_build_object(
    'active',jsonb_build_object('id',c.id,'hp',c.hp,'skillStepsRemaining',c.skill_steps_remaining,'timeStopTurns',c.time_stop_turns),
    'characters',jsonb_build_array(jsonb_build_object('id',c.id,'hp',c.hp)),
    'players',jsonb_build_array(jsonb_build_object('character_id',c.id,'x',r.x,'y',r.y,'dir',r.dir))
   );
  end if;
  return jsonb_build_object('characters'$patch$);
 end if;
 definition:=pg_get_functiondef('public.online_world_pre_walk_batch(text,jsonb)'::regprocedure);
 if strpos(definition,'online.compact_town_move')=0 then
  hook:='result:=online_world_pre_town_fountain(action,payload);';
  if strpos(definition,hook)=0 then raise exception 'Fountain movement reply hook missing';end if;
  execute replace(definition,hook,$patch$
  if action='move' and before_pos.location='town' and current_setting('online.compact_town_move',true)='on' then
   result:=online_world_core(action,payload);
  else
   result:=online_world_pre_town_fountain(action,payload);
  end if;$patch$);
 end if;
end$migration$;

-- Presence and public town activity are independent of shopping, room and inventory data.
create or replace function public.online_town_live(after_message bigint default 0,after_hit bigint default 0)
returns jsonb language plpgsql security definer set search_path=public,pg_temp as $function$
declare
 uid uuid:=auth.uid();
 presence online_presence;
 stamp timestamptz:=clock_timestamp();
begin
 if uid is null or coalesce((auth.jwt()->>'is_anonymous')::boolean,true) then
  raise exception 'ログインしてください。';
 end if;
 if not pg_try_advisory_xact_lock(hashtextextended(uid::text,0)) then
  return '{"deferred":true}'::jsonb;
 end if;
 select * into presence from online_presence where user_id=uid;
 if presence.location is distinct from 'town' or presence.character_id is null then
  return '{"deferred":true}'::jsonb;
 end if;
 if presence.seen_at<stamp-interval '2 seconds' then
  update online_presence set seen_at=stamp where user_id=uid;
 end if;
 return jsonb_build_object(
  'characterId',presence.character_id,
  'players',coalesce((
   select jsonb_agg(jsonb_build_object(
    'character_id',c.id,'name',c.name,'gender',c.gender,'hair_color',coalesce(c.hair_color,'brown'),
    'armor',case when c.gear->>'armor'='true' then coalesce(c.gear->>'armor_key','leather') else 'leather' end,
    'weapon',case when c.gear->>'weapon'='true' then coalesce(c.gear->>'weapon_key','w_iron_dagger') end,
    'shield',case when c.gear->>'shield'='true' then c.gear->>'shield_key' end,
    'necklace',case when c.gear->>'necklace'='true' then c.gear->>'necklace_key' end,
    'gloves',case when c.gear->>'gloves'='true' then c.gear->>'gloves_key' end,
    'boots',case when c.gear->>'boots'='true' then c.gear->>'boots_key' end,
    'invisibleUntil',coalesce(extract(epoch from c.invisible_until)*1000,0)::bigint,
    'guild_flag',g.flag,'guild_name',g.name,'moveStepMs',online_move_step_ms(c.id),
    'x',p.x,'y',p.y,'dir',p.dir) order by c.id)
   from online_presence p join online_characters c on c.id=p.character_id
   left join online_guild_members gm on gm.character_id=c.id
   left join online_guilds g on g.id=gm.guild_id
   where p.location='town' and p.seen_at>stamp-interval '20 seconds'
  ),'[]'::jsonb),
  'messages',coalesce((
   select jsonb_agg(t order by id) from (
    select id,name,message,character_id from online_messages
    where id>greatest(0,after_message) order by id desc limit 100
   ) t
  ),'[]'::jsonb),
  'trainingHits',coalesce((
   select jsonb_agg(t order by id) from (
    select id,character_id,damage,dir,weapon_key,origin_x,origin_y,action_kind,skill_type,hit_target
    from online_training_hits where id>greatest(0,after_hit) order by id desc limit 100
   ) t
  ),'[]'::jsonb),
  'drops',coalesce((
   select jsonb_agg(jsonb_strip_nulls(jsonb_build_object(
    'id',id,'kind',kind,'category',category,'x',x,'y',y,'amount',gold_amount
   )) order by created_at,id) from online_ground_items
  ),'[]'::jsonb),
  'npcs',coalesce((
   select jsonb_agg(jsonb_build_object('id',id,'dir',dir,'until',extract(epoch from talked_at+interval '10 seconds')*1000))
   from online_npc_state where talked_at>stamp-interval '10 seconds'
  ),'[]'::jsonb)
 );
end$function$;

revoke all on function public.online_town_live(bigint,bigint) from public,anon;
grant execute on function public.online_town_live(bigint,bigint) to authenticated;

create or replace function public.online_town_walk(payload jsonb,after_message bigint default 0,after_hit bigint default 0)
returns jsonb language plpgsql security definer set search_path=public,pg_temp as $function$
declare
 uid uuid:=auth.uid();
 result jsonb;
begin
 if uid is null or coalesce((auth.jwt()->>'is_anonymous')::boolean,true) then
  raise exception 'ログインしてください。';
 end if;
 perform online_lock_action('move');
 if not exists(select 1 from online_presence where user_id=uid and location='town') then
  return '{"deferred":true}'::jsonb;
 end if;
 perform set_config('online.compact_town_move','on',true);
 result:=online_world_pre_realtime_speeds('walk_batch',payload);
 perform set_config('online.compact_town_move','off',true);
 return online_town_live(after_message,after_hit)||jsonb_build_object(
  'walkBatch',result->'walkBatch','progress',result->'active','townHeal',result->'townHeal');
end$function$;
revoke all on function public.online_town_walk(jsonb,bigint,bigint) from public,anon;
grant execute on function public.online_town_walk(jsonb,bigint,bigint) to authenticated;

-- Avoid an idle snow write when only the tick timestamp changed. Keep ticking
-- normally during combat, wind warnings and timed encounter phases.
do $migration$
declare
 definition text:=pg_get_functiondef('public.online_snow_tick(uuid)'::regprocedure);
 save_hook text:='perform online_snow_save(rid,online_snow_bridge(rid,online_snow_support(s,stamp),stamp));';
begin
 if strpos(definition,'before_tick jsonb')>0 then return;end if;
 if strpos(definition,save_hook)=0 then raise exception 'Snow save hook missing';end if;
 definition:=replace(definition,'s jsonb:=online_snow_state(rid);','s jsonb:=online_snow_state(rid); before_tick jsonb:=s;');
 definition:=replace(definition,
  $old$select p.* into target from jsonb_to_recordset(people) p(id uuid,x int,y int)
  where not coalesce((select (v->>'hidden')::boolean from jsonb_array_elements(people) v where v->>'id'=p.id::text),false)$old$,
  $new$select p.* into target from jsonb_to_recordset(people) p(id uuid,x int,y int,hidden boolean)
  where not coalesce(p.hidden,false)$new$);
 definition:=replace(definition,save_hook,$patch$
 s:=online_snow_bridge(rid,online_snow_support(s,stamp),stamp);
 if phase in('opening','battle')
    or jsonb_array_length(coalesce(s->'telegraphs','[]'))>0
    or (s-'realtimeAt') is distinct from (before_tick-'realtimeAt') then
  perform online_snow_save(rid,s);
 end if;$patch$);
 execute definition;
end$migration$;

notify pgrst,'reload schema';
commit;
