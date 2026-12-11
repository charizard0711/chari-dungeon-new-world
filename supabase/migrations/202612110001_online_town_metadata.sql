begin;
set local lock_timeout = '5s';

-- The town heartbeat has no dependency on the character's saved adventure.
-- Entry and the adventure board retain their separate authoritative paths.
create or replace function public.online_town_metadata() returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare
 uid uuid := auth.uid();
 presence online_presence;
 character online_characters;
 live jsonb;
 account_is_super boolean;
 profile jsonb;
 characters jsonb;
 social jsonb;
 friends jsonb;
 guild_chat jsonb;
 houses jsonb;
 catalog jsonb;
 hp_cap int;
begin
 if uid is null or coalesce((auth.jwt()->>'is_anonymous')::boolean, true) then
  raise exception 'ログインしてください。';
 end if;
 if not pg_try_advisory_xact_lock(hashtextextended(uid::text, 0)) then
  return '{"pollDeferred":true}';
 end if;
 select * into presence from online_presence where user_id = uid;
 if presence.location is distinct from 'town' or presence.character_id is null then
  return '{"worldChanged":true}';
 end if;
 select * into character from online_characters where id = presence.character_id and user_id = uid;
 if character.id is null then return '{"worldChanged":true}'; end if;

 live := online_town_live();
 if live->>'deferred' = 'true' then return '{"worldChanged":true}'; end if;
 select coalesce((select super_account from online_profiles where user_id = uid), false) into account_is_super;
 hp_cap := online_character_hp_max(character.id);
 select coalesce(jsonb_agg(
  jsonb_build_object('id', c.id, 'slot', c.slot, 'name', c.name, 'gender', c.gender,
   'hair_color', coalesce(c.hair_color, 'brown'), 'hp', c.hp, 'inventory', c.inventory,
   'gear', c.gear, 'equipment', c.equipment, 'skillStepsRemaining', c.skill_steps_remaining,
   'timeStopTurns', c.time_stop_turns, 'catalogUnlocked', c.catalog_unlocked and account_is_super
  ) || online_character_extras(c.id) order by c.slot
 ), '[]') into characters from online_characters c where c.user_id = uid;
 select value into profile from jsonb_array_elements(characters) where value->>'id' = character.id::text;
 profile := profile || jsonb_build_object(
  'location', 'town', 'warehouse', character.warehouse, 'hp', least(character.hp, hp_cap), 'hpMax', hp_cap,
  'moveStepMs', online_move_step_ms(character.id), 'attackCooldownMs', online_character_attack_ms(character.id),
  'invisibleUntil', coalesce(extract(epoch from character.invisible_until) * 1000, 0)::bigint,
  'level', 1 + character.adventure_xp / 20, 'exp', character.adventure_xp % 20,
  'skillLoadout', character.character_skills, 'skillReadyAt', character.character_skill_ready
 );
 if character.character_skill_ready ? 'panel' then
  profile := profile || jsonb_build_object('panelSkillReadyAt', character.character_skill_ready->'panel');
 end if;

 select coalesce(jsonb_agg(jsonb_build_object(
  'id', rel.id, 'name', coalesce(active.name, first_character.name, '冒険者'),
  'status', rel.status, 'incoming', rel.recipient = uid, 'online', p.user_id is not null
 ) order by rel.status, rel.created_at), '[]') into friends
 from online_friendships rel
 left join online_presence p on p.user_id = case when rel.requester = uid then rel.recipient else rel.requester end
  and p.seen_at > now() - interval '20 seconds'
 left join online_characters active on active.id = p.character_id
 left join lateral (
  select name from online_characters
  where user_id = case when rel.requester = uid then rel.recipient else rel.requester end
  order by slot limit 1
 ) first_character on true
 where rel.requester = uid or rel.recipient = uid;

 social := online_guild_state(character.id);
 if social#>>'{guild,id}' is not null then
  social := jsonb_set(social, '{guild,flag}', (select to_jsonb(flag) from online_guilds where id = (social#>>'{guild,id}')::uuid));
 end if;
 select coalesce(jsonb_agg(to_jsonb(recent) order by recent.id), '[]') into guild_chat from (
  select m.id, m.channel, m.group_id, m.name, m.message, m.character_id
  from online_guild_members membership join online_channel_messages m
   on m.group_id = membership.guild_id and m.channel = 'guild' and m.created_at >= membership.joined_at
  where membership.character_id = character.id order by m.id desc limit 200
 ) recent;
 select coalesce(jsonb_agg(jsonb_build_object('id', h.id, 'ownerId', owner.character_id,
  'ownerName', owner_character.name, 'mine', owner.character_id = character.id
 ) || case when owner.character_id = character.id then
  jsonb_build_object('resalePrice', floor(owner.purchase_price::numeric * 7 / 10)::int)
 else '{}'::jsonb end order by h.id), '[]') into houses
 from online_house_catalog h left join online_house_owners owner on owner.house_id = h.id
 left join online_characters owner_character on owner_character.id = owner.character_id
 where not coalesce((h.data->>'retired')::boolean, false);
 select coalesce(jsonb_agg(jsonb_build_object('key', key, 'price', shop_price) order by category, key), '[]')
  into catalog from online_catalog where shop_price is not null;

 -- Preserve the once-a-minute bounded cleanup previously driven by full polls.
 perform online_prune_expired_ground_loot();
 return (live - 'characterId' - 'spiritSkillStepsRemaining') || social || jsonb_build_object(
  'active', profile, 'characters', characters, 'friends', friends, 'channelMessages', guild_chat,
  'house', null, 'houses', houses, 'shopCatalog', catalog, 'superAccount', account_is_super,
  'townHeal', coalesce(presence.fountain_heal_seq, 0), 'serverTime', online_adventure_now_ms(),
  'adventure', null, 'rooms', '[]'::jsonb, 'roomHistory', '[]'::jsonb, 'mapPins', '[]'::jsonb
 );
end$$;

revoke all on function public.online_town_metadata() from public, anon, authenticated;
grant execute on function public.online_town_metadata() to authenticated;
notify pgrst, 'reload schema';
commit;
