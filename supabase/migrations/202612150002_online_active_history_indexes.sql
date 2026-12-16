begin;
set local lock_timeout='3s';
-- Keep inactive runs, personal rewards, receipts and resumable runs intact.
-- Only active legacy rooms are listed by online_world_adventures.
create index if not exists online_active_unlisted_rooms
 on public.online_adventure_rooms (id) where status='active' and not board_managed;
-- The town send cooldown is scoped by user and timestamp. A global ID index
-- covers recent chat display but not this existence check.
create index if not exists online_messages_sender_recent
 on public.online_messages (user_id,created_at desc);
commit;