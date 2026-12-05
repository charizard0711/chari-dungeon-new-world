begin;
set local lock_timeout='5s';

create index if not exists online_adventure_loot_scope_idx
 on public.online_adventure_loot(room_id,floor,x,y);

-- Desktop sees at most 11 tiles horizontally and 5 vertically from its camera
-- anchor at zoom 1. Keep extra space for movement, camera and sprite overlap.
-- During a ride or boss introduction the camera can leave the player's tile.
create or replace function public.online_dungeon_drops(rid uuid,floor_no int,tile_x int,tile_y int,whole_floor boolean)
returns jsonb language sql stable set search_path=public,pg_temp as $$
 select coalesce(jsonb_agg(jsonb_build_object(
  'id',d.id,'kind',d.kind,'category',d.category,'x',d.x,'y',d.y,'amount',d.amount
 ) order by d.id),'[]'::jsonb)
 from online_adventure_loot d
 where d.room_id=rid and d.floor=floor_no
  and d.x between case when whole_floor then -2147483648 else tile_x-18 end
              and case when whole_floor then 2147483647 else tile_x+18 end
  and d.y between case when whole_floor then -2147483648 else tile_y-14 end
              and case when whole_floor then 2147483647 else tile_y+14 end
$$;
revoke all on function public.online_dungeon_drops(uuid,int,int,int,boolean) from public,anon,authenticated;

do $install$
declare
 source text;
 old_fragment text;
 new_fragment text;
 patch record;
begin
 for patch in
  select * from (values
   ('public.online_motion_state(uuid)',
    $old$select coalesce(jsonb_agg(jsonb_build_object('id',d.id,'kind',d.kind,'category',d.category,'x',d.x,'y',d.y,'amount',d.amount)),'[]')into loot from online_adventure_loot d where d.room_id=m.room_id and d.floor=m.floor;$old$,
    $new$loot:=online_dungeon_drops(m.room_id,m.floor,m.x,m.y,m.rail_trip is not null or s#>>'{bossEncounter,phase}'='opening');$new$),
   ('public.online_world_adventures(text,jsonb)',
    $old$result:=jsonb_set(result,'{drops}',coalesce((select jsonb_agg(jsonb_build_object('id',d.id,'kind',d.kind,'category',d.category,'x',d.x,'y',d.y,'amount',d.amount)) from online_adventure_loot d where d.room_id=member.room_id and d.floor=member.floor),'[]'));$old$,
    $new$result:=jsonb_set(result,'{drops}',online_dungeon_drops(member.room_id,member.floor,member.x,member.y,
    member.rail_trip is not null or member.floor=1 and room.snapshot#>>'{bossEncounter,phase}'='opening'));$new$),
   ('public.online_refresh_combat_result(jsonb,uuid)',
    $old$return result||jsonb_build_object('trainingHits',packet#>'{snapshot,events}',$old$,
    $new$return result||jsonb_build_object('drops',packet->'drops','trainingHits',packet#>'{snapshot,events}',$new$),
   ('public.online_snow_packet(jsonb,online_adventure_members)',
    $old$return result||jsonb_build_object('players',people,'trainingHits',motion#>'{snapshot,events}',$old$,
    $new$return result||jsonb_build_object('players',people,'drops',motion->'drops','trainingHits',motion#>'{snapshot,events}',$new$)
  ) changes(signature,previous,replacement)
 loop
  source:=replace(pg_get_functiondef(patch.signature::regprocedure),chr(13),'');
  old_fragment:=patch.previous;
  new_fragment:=patch.replacement;
  if strpos(source,new_fragment)>0 then continue;end if;
  if array_length(string_to_array(source,old_fragment),1)<>2 then
   raise exception 'Dungeon drops hook missing or ambiguous for %',patch.signature;
  end if;
  execute replace(source,old_fragment,new_fragment);
 end loop;
end$install$;

commit;
