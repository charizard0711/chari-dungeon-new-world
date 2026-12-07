begin;
set local lock_timeout = '5s';

-- A recruitment title belongs to the listing, independently of the saved room name.
alter table public.online_adventure_rooms add column recruit_name text
 check (char_length(recruit_name) between 1 and 30 and recruit_name !~ '[[:cntrl:]]');

do $migration$
declare
 patch record;
 definition text;
begin
 for patch in select * from (values
  ('public.online_world_pre_placed_panels(text,jsonb)',
   $old$ result:=online_world_pre_board('room_create',payload);$old$,
   $new$ if nullif(btrim(payload->>'name'),'') is null then
    payload:=coalesce(payload,'{}'::jsonb)||jsonb_build_object('name',(
     select name||'の冒険' from online_characters where id=p.character_id and user_id=uid
    ));
   end if;
   result:=online_world_pre_board('room_create',payload);$new$),
  ('public.online_world_pre_placed_panels(text,jsonb)',
   $old$recruit_limit=null,recruited_at=null$old$,
   $new$recruit_limit=null,recruited_at=null,recruit_name=null$new$),
  ('public.online_world_pre_placed_panels(text,jsonb)',
   $old$  update online_adventure_rooms set board_managed=true,recruit_goal=goal,recruit_floor=floor_no,$old$||
    chr(10)||$old$   recruit_limit=occupied+vacancies,recruited_at=clock_timestamp() where id=r.id;$old$,
   $new$  if payload ? 'name' then
    r.recruit_name:=coalesce(nullif(btrim(payload->>'name'),''),(
     select name||'の冒険' from online_characters where id=p.character_id and user_id=uid
    ));
    if char_length(r.recruit_name)>30 or r.recruit_name~'[[:cntrl:]]' then
     raise exception '募集名は30文字以内で入力してください。';
    end if;
   end if;
   if payload ? 'password' then
    if char_length(payload->>'password')>64 then
     raise exception '合言葉は64文字以内で入力してください。';
    end if;
    r.password_hash:=case when coalesce(payload->>'password','')<>'' then
     sha256(convert_to(r.id::text||':'||(payload->>'password'),'UTF8'))
    end;
   end if;
   update online_adventure_rooms set board_managed=true,recruit_goal=goal,recruit_floor=floor_no,
    recruit_limit=occupied+vacancies,recruited_at=clock_timestamp(),
    recruit_name=r.recruit_name,password_hash=r.password_hash where id=r.id;$new$),
  ('public.online_board_listing(public.online_adventure_rooms)',
   $old$'name',r.name,'goal',r.recruit_goal$old$,
   $new$'name',coalesce(r.recruit_name,r.name),'goal',r.recruit_goal$new$),
  ('public.online_adventure_board()',
   $old$'goal',r.recruit_goal,'floor',r.recruit_floor$old$,
   $new$'goal',r.recruit_goal,'floor',r.recruit_floor,
  'recruitName',case when r.recruit_goal is not null then coalesce(r.recruit_name,r.name) end$new$),
  ('public.online_adventure_board()',
   $old$'name',r.name,'floor',m.floor,'maxFloor'$old$,
   $new$'name',coalesce(r.recruit_name,r.name),'floor',m.floor,'maxFloor'$new$)
 ) changes(signature,needle,replacement)
 loop
  definition:=replace(pg_get_functiondef(patch.signature::regprocedure),chr(13),'');
  if array_length(string_to_array(definition,patch.needle),1)<>2 then
   raise exception 'Board recruitment hook missing or ambiguous for %',patch.signature;
  end if;
  execute replace(definition,patch.needle,replace(patch.replacement,chr(13),''));
 end loop;
end$migration$;

notify pgrst,'reload schema';
commit;
