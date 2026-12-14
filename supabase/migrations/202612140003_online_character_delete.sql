begin;
set local lock_timeout='5s';
-- Keep historical trades and rooms after their character leaves.
alter table public.online_adventure_rooms alter column creator drop not null;
alter table public.online_market_listings alter column seller_id drop not null;

create function public.online_delete_character(target_id uuid, confirm_name text)
returns jsonb language plpgsql security definer set search_path=public,pg_temp as $$
declare uid uuid:=auth.uid(); hero online_characters;
begin
 if uid is null or coalesce((auth.jwt()->>'is_anonymous')::boolean,true) then
  raise exception 'ログインしてください。';
 end if;
 perform online_lock_action('delete_character');
 select * into hero from online_characters where id=target_id and user_id=uid for update;
 if not found or hero.name is distinct from confirm_name then
  raise exception 'キャラクター名を確認してください。';
 end if;
 if exists(select 1 from online_presence where character_id=target_id and seen_at>now()-interval '1 minute') then
  raise exception 'プレイ中です。町からタイトルに戻り、1分ほど待ってください。';
 end if;
 if exists(select 1 from online_guilds where owner_character_id=target_id) then
  raise exception '先にギルドマスターを交代するか、ギルドを解散してください。';
 end if;
 if exists(select 1 from online_parties where leader_id=target_id) then
  raise exception '先にパーティーを解散してください。';
 end if;
 if exists(select 1 from online_market_listings where seller_id=target_id and status='active') then
  raise exception '先にマーケットの出品を取り消してください。';
 end if;
 if exists(select 1 from online_house_owners h join online_house_visits v using(house_id)
           where h.character_id=target_id and v.character_id<>target_id) then
  raise exception '家に来客がいます。退室後にお試しください。';
 end if;
 perform 1 from online_adventure_rooms where creator=target_id for update;
 if exists(select 1 from online_adventure_rooms r join online_adventure_members m on r.id=m.room_id
           where r.creator=target_id and r.status<>'abandoned' and m.character_id<>target_id and m.finished_at is null) then
  raise exception 'ほかの参加者がいる冒険を先に終了してください。';
 end if;
 update online_adventure_rooms set creator=null,status='abandoned',recruit_goal=null where creator=target_id;
 update online_market_listings set seller_id=null where seller_id=target_id;
 update online_market_listings set buyer_id=null where buyer_id=target_id;
 delete from online_adventure_rewards where character_id=target_id;
 delete from online_characters where id=target_id and user_id=uid;
 return online_lobby_characters();
end$$;
revoke all on function public.online_delete_character(uuid,text) from public,anon;
grant execute on function public.online_delete_character(uuid,text) to authenticated;
commit;
