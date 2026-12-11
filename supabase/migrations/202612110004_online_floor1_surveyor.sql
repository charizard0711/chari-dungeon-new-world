begin;
set local lock_timeout = '5s';

-- Move the old supply-room merchant to a dedicated alcove. The floor's
-- existing prop collision keeps the original two-tile approach available.
do $surveyor$
declare
 cfg jsonb;
 merchant_index bigint;
 merchant jsonb;
 corridor_row text;
begin
 select data into strict cfg from public.online_adventure_config where id='floor1' for update;
 select prop, ordinal-1 into strict merchant, merchant_index
 from jsonb_array_elements(cfg->'props') with ordinality as props(prop,ordinal)
 where prop->>'id'='merchant';
 corridor_row:=cfg#>>'{rows,73}';
 if substring(corridor_row from 77 for 3) is distinct from '#..'
  or merchant->>'x' is distinct from '77' or merchant->>'y' is distinct from '65' then
  raise exception 'Unexpected floor 1 surveyor placement';
 end if;

 cfg:=jsonb_set(cfg,'{rows,73}',to_jsonb(overlay(corridor_row placing '.' from 77 for 1)),false);
 cfg:=jsonb_set(cfg,array['props',merchant_index::text],
  merchant||'{"id":"surveyor","kind":"npc","x":76,"y":73,"w":1.1,"h":1.5}',false);
 cfg:=jsonb_set(cfg,'{materials}',cfg->'materials'||'{"x":76,"y":73,"frame":3}',false);
 update public.online_adventure_config set data=cfg where id='floor1';
end $surveyor$;

commit;
