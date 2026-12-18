begin;
-- Aquabelle's south shopping street. Row 1 corresponds to world y=8.
create or replace function public.online_town_blocked(x integer,y integer) returns boolean language sql immutable as $$
 select coalesce(substr((array[
 '0001110000011111000000000','1111111111110011111111100','0011111111111111111111110',
 '0000000000111111000000000','0000000000001100000000000','0000000000001100000000000',
 '1000001000011110100000000','1111111111111111101111111','1111111111111111111111111',
 '1111111111111111111111111','1000110001111111000100000','1000110001111111000100000',
 '1000110001110111000100000','1000110001111111000100000','1111111111111111111111111',
 '1111111111111111111111111','0001101111011110111011000','0001111111111111111111000'
 ])[y-7],x+1,1)<>'1',true)
$$;
do $$
declare patch record; code text; fn regprocedure;
begin
 for patch in select * from (values
 ('online_attack_tiles','nx=5 and ny=8','nx=12 and ny=20'),
 ('online_world_core','tile_x=5 and tile_y=8','tile_x=12 and tile_y=20'),
 ('online_world_core','dx:=5-r.x;dy:=8-r.y','dx:=12-r.x;dy:=20-r.y'),
 ('online_free_town_tile','generate_series(8,17)','generate_series(8,25)'),
 ('online_world_equipment','abs(r.x-4)+abs(r.y-15)','abs(r.x-3)+abs(r.y-14)'),
 ('online_sell_batch','abs(r.x-4)+abs(r.y-15)','abs(r.x-3)+abs(r.y-14)'),
 ('online_world_warehouse','when ''guide'' then 17 when ''merchant'' then 4','when ''guide'' then 17 when ''merchant'' then 3'),
 ('online_world_warehouse','when ''guide'' then 15 when ''merchant'' then 15','when ''guide'' then 15 when ''merchant'' then 14'),
 ('online_town_commerce','abs(p.x-17)+abs(p.y-17)','abs(p.x-17)+abs(p.y-21)'),
 ('online_world_pre_resale','abs(pres.x-7)+abs(pres.y-17)','abs(pres.x-7)+abs(pres.y-21)'),
 ('online_weapon_fusion','abs(x-2)+abs(y-17)','abs(x-2)+abs(y-21)'),
 ('online_world_warehouse','abs(r.x-22)+abs(r.y-17)','abs(r.x-22)+abs(r.y-21)'),
 ('online_world_warehouse','generate_series(4,17) gy(y)','generate_series(8,25) gy(y)'),
 ('online_world_warehouse','abs(x-22)+abs(y-16)','abs(x-22)+abs(y-22)')
 ) as replacements(name,old_text,new_text) loop
  select oid::regprocedure into strict fn from pg_proc where pronamespace='public'::regnamespace and proname=patch.name;
  code:=pg_get_functiondef(fn);
  if strpos(code,patch.old_text)>0 then
   execute replace(code,patch.old_text,patch.new_text);
  elsif strpos(code,patch.new_text)=0 then
   raise exception 'Unexpected town coordinates in %',fn;
  end if;
 end loop;
end $$;
-- Clear newly occupied tiles for existing sessions.
update public.online_presence set y=21 where location='town' and x=12 and y=20;
update public.online_presence set y=15 where location='town' and x=19 and y=14;
commit;
