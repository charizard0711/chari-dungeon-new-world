begin;
-- Both entry points have already validated adjacency, collision and the
-- movement budget here. Resolve the actual death tile from the locked room.
do $patch$
declare fn record; src text; anchor text; member_name text; fast boolean; edits int:=0;
begin
 for fn in select proname,pg_get_functiondef(oid) as body from pg_proc
 where pronamespace='public'::regnamespace and proname in ('online_dungeon_walk','online_world_adventures') loop
  fast:=fn.proname='online_dungeon_walk';
  member_name:=case when fast then 'm' else 'member' end;
  anchor:='update online_adventure_members set x=nx,y=ny,dir=case when nx>'||member_name||'.x';
  if array_length(string_to_array(fn.body,anchor),1)<>2 then raise exception 'Unexpected movement body %',fn.proname;end if;
  src:=replace(fn.body,anchor,format($step$
    if %1$s.floor=1 and s->'keys' ? 'amber'
       and coalesce(s#>>'{bossEncounter,phase}','waiting') in ('waiting','cleared')
       and exists(select 1 from jsonb_array_elements(s->'enemies') mob
         where mob->>'id'='guardian' and (mob->>'hp')::int<=0
         and ((mob->>'x')::int,(mob->>'y')::int)=(nx,ny)) then
      nx:=(cfg#>>'{boss,arrival,x}')::int;
      ny:=(cfg#>>'{boss,arrival,y}')::int;
      update online_adventure_members set x=nx,y=ny,dir='up',boss_warp_revision=boss_warp_revision+1
        where id=%1$s.id returning * into %1$s;
      %2$s
    else
      %3$s$step$,member_name,case when fast then 'stopped:=true;' else '' end,anchor));
  anchor:='where id='||member_name||'.id returning * into '||member_name||';';
  -- Close the new branch immediately after the original direction update.
  anchor:='else''up''end '||anchor;
  if not fast then anchor:=replace(anchor,'else''up''end','else ''up'' end');end if;
  if array_length(string_to_array(src,anchor),1)<>2 then raise exception 'Movement end missing %',fn.proname;end if;
  src:=replace(src,anchor,anchor||' end if;');
  if fast then
    anchor:='if m.floor=1 and exists(select 1 from jsonb_array_elements(cfg#>''{railway,stations}'')st where nx=';
    if position(anchor in src)=0 then raise exception 'Missing batch stop';end if;
    src:=replace(src,anchor,'if stopped then exit;end if; '||anchor);
  end if;
  execute src;
  edits:=edits+1;
 end loop;
 if edits<>2 then raise exception 'Expected both movement functions';end if;
end $patch$;
commit;
