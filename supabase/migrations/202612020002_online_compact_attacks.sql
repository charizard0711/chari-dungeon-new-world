begin;
set local lock_timeout = '5s';

-- Keep the authoritative attack path. An opted-in normal attack on floors 2–5
-- returns the same compact state that movement and combat polling already use.
do $install$
declare
 source text:=pg_get_functiondef('public.online_world_adventures(text,jsonb)'::regprocedure);
 before text;
 after text;
begin
 source:=replace(source,chr(13),'');
 before:='body_hit boolean;checkpoint jsonb;';
 after:='body_hit boolean;checkpoint jsonb;impact_cells jsonb;hp_cap int;';
 if position(before in source)=0 then raise exception 'Attack declaration changed';end if;
 source:=replace(source,before,after);

 before:=$old$items:=s->'enemies';hit:=false;damage:=0;$old$;
 after:=before||$new$impact_cells:='[]'::jsonb;$new$;
 if position(before in source)=0 then raise exception 'Attack accumulator changed';end if;
 source:=replace(source,before,after);

 -- Append only cells whose HP changed, in enemy iteration order, without
 -- joining the old and new enemy JSON arrays after every shot.
 before:='damage:=damage+n;hit:=true;';
 after:=before||$new$
    if n>0 then
     impact_cells:=impact_cells||jsonb_build_array(jsonb_build_object('x',(enemy->>'x')::int,'y',(enemy->>'y')::int));
    end if;
 $new$;
 if position(before in source)=0 then raise exception 'Attack damage hook changed';end if;
 source:=replace(source,before,after);

 before:=$old$(select coalesce(jsonb_agg(jsonb_build_object('x',(old->>'x')::int,'y',(old->>'y')::int)),'[]'::jsonb)from jsonb_array_elements(s->'enemies')old join jsonb_array_elements(items)fresh on old->>'id'=fresh->>'id'where(old->>'hp')::int>(fresh->>'hp')::int)$old$;
 if position(before in source)=0 then raise exception 'Attack hit tiles hook changed';end if;
 source:=replace(source,before,'impact_cells');

 before:=chr(10)||'  elsif was_inside then';
 after:=$new$
   if action='attack' and member.floor between 2 and 5 and payload->'compactAttack'='true'::jsonb then
    update online_presence set seen_at=clock_timestamp() where user_id=uid and seen_at<clock_timestamp()-interval '1 second';
    case member.floor
     when 2 then perform online_snow_tick(room.id);
     when 3 then perform online_magma_tick(room.id);
     when 4 then perform online_storm_tick(room.id);
     when 5 then perform online_dark_tick(room.id);
    end case;
    hp_cap:=online_character_hp_max(c.id);
    update online_characters set hp=hp_cap where id=c.id and hp>hp_cap;
    return jsonb_build_object('compactAttack',online_motion_state(c.id));
   end if;$new$||before;
 if position(before in source)=0 then raise exception 'Attack response hook changed';end if;
 execute replace(source,before,after);

 source:=pg_get_functiondef('public.online_world_pre_board(text,jsonb)'::regprocedure);
 before:='result:=online_world_pre_snow(action,payload);';
 after:=before||$new$
 if jsonb_typeof(result->'compactAttack')='object' then
  return jsonb_build_object('compactAttack',result->'compactAttack');
 end if;
 $new$;
 if position(before in source)=0 then raise exception 'Adventure response wrapper changed';end if;
 execute replace(source,before,after);
end$install$;

commit;
