begin;
-- Preserve room, membership and SUPER checks. A gateway can additionally
-- attest to live sessions whose background tabs have paused world updates.
do $patch$
declare
 src text:=pg_get_functiondef('public.online_group_boss_test_warp()'::regprocedure);
begin
 if strpos(src,'p.seen_at>seen_after')=0 or strpos(src,'p.seen_at<=seen_after')=0 then
  raise exception 'Missing boss warp attendance hooks';
 end if;
 src:=replace(src,'seen_after timestamptz;', $decl$seen_after timestamptz;
 connected jsonb:=coalesce(nullif(current_setting('zero.warp_connected',true),''),'[]')::jsonb;$decl$);
 src:=replace(src,'p.seen_at>seen_after','p.seen_at>seen_after or connected ? p.user_id::text');
 src:=replace(src,'p.seen_at<=seen_after','(p.seen_at<=seen_after and not (connected ? p.user_id::text))');
 execute src;
end $patch$;
commit;
