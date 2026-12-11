-- Optional branches and clear floor cells, in map tile coordinates.
-- The room id and floor select one member of each three-layout array.
begin;
set local lock_timeout = '5s';
insert into public.online_side_event_layouts (floor, kind, candidates) values
 (1, 'A', $layout$
  [{"nodes":{"wall":{"x":14,"y":46},"reward":{"x":14,"y":43}},"blocked":[{"x":14,"y":46},{"x":13,"y":45},{"x":14,"y":45},{"x":15,"y":45},{"x":13,"y":44},{"x":14,"y":44},{"x":15,"y":44},{"x":13,"y":43},{"x":14,"y":43},{"x":15,"y":43}]},
   {"nodes":{"wall":{"x":62,"y":65},"reward":{"x":62,"y":62}},"blocked":[{"x":62,"y":65},{"x":61,"y":64},{"x":62,"y":64},{"x":63,"y":64},{"x":61,"y":63},{"x":62,"y":63},{"x":63,"y":63},{"x":61,"y":62},{"x":62,"y":62},{"x":63,"y":62}]},
   {"nodes":{"wall":{"x":47,"y":33},"reward":{"x":47,"y":30}},"blocked":[{"x":47,"y":33},{"x":46,"y":32},{"x":47,"y":32},{"x":48,"y":32},{"x":46,"y":31},{"x":47,"y":31},{"x":48,"y":31},{"x":46,"y":30},{"x":47,"y":30},{"x":48,"y":30}]}]
 $layout$::jsonb),
 (2, 'B', $layout$
  [{"nodes":{"merchant":{"x":15,"y":59},"reward":{"x":10,"y":64}}},
   {"nodes":{"merchant":{"x":35,"y":44},"reward":{"x":38,"y":43}}},
   {"nodes":{"merchant":{"x":54,"y":53},"reward":{"x":58,"y":52}}}]
 $layout$::jsonb),
 (3, 'C', $layout$
  [{"nodes":{"mimic":{"x":24,"y":54},"reward":{"x":24,"y":54}}},
   {"nodes":{"mimic":{"x":23,"y":62},"reward":{"x":23,"y":62}}},
   {"nodes":{"mimic":{"x":18,"y":70},"reward":{"x":18,"y":70}}}]
 $layout$::jsonb),
 (4, 'D', $layout$
  [{"nodes":{"gate":{"x":22,"y":58},"reward":{"x":22,"y":59},"plateA":{"x":20,"y":55},"plateB":{"x":24,"y":55},"weight":{"x":25,"y":55}},"blocked":[{"x":22,"y":58},{"x":22,"y":59}]},
   {"nodes":{"gate":{"x":17,"y":69},"reward":{"x":17,"y":70},"plateA":{"x":15,"y":66},"plateB":{"x":20,"y":66},"weight":{"x":21,"y":66}},"blocked":[{"x":17,"y":69},{"x":17,"y":70}]},
   {"nodes":{"gate":{"x":44,"y":72},"reward":{"x":44,"y":71},"plateA":{"x":41,"y":74},"plateB":{"x":47,"y":74},"weight":{"x":48,"y":74}},"blocked":[{"x":44,"y":72},{"x":44,"y":71}]}]
 $layout$::jsonb),
 (5, 'E', $layout$
  [{"nodes":{"mole":{"x":22,"y":80},"den":{"x":32,"y":79}},"route":[{"x":22,"y":80},{"x":23,"y":80},{"x":24,"y":80},{"x":25,"y":80},{"x":26,"y":80},{"x":27,"y":80},{"x":27,"y":79},{"x":28,"y":79},{"x":29,"y":79},{"x":30,"y":79},{"x":31,"y":79},{"x":32,"y":79}]},
   {"nodes":{"mole":{"x":36,"y":63},"den":{"x":46,"y":62}},"route":[{"x":36,"y":63},{"x":37,"y":63},{"x":38,"y":63},{"x":39,"y":63},{"x":40,"y":63},{"x":40,"y":62},{"x":41,"y":62},{"x":42,"y":62},{"x":43,"y":62},{"x":44,"y":62},{"x":45,"y":62},{"x":46,"y":62}]},
   {"nodes":{"mole":{"x":19,"y":69},"den":{"x":29,"y":68}},"route":[{"x":19,"y":69},{"x":20,"y":69},{"x":21,"y":69},{"x":22,"y":69},{"x":23,"y":69},{"x":24,"y":69},{"x":24,"y":68},{"x":25,"y":68},{"x":26,"y":68},{"x":27,"y":68},{"x":28,"y":68},{"x":29,"y":68}]}]
 $layout$::jsonb)
on conflict (floor) do update set kind = excluded.kind, candidates = excluded.candidates;

-- Each floor-one candidate is a small alcove branching off an existing corridor.
-- Add the same cells as floor1-maze.json without overwriting later map edits.
do $alcoves$
declare
 cfg jsonb;
 tile jsonb;
 row_text text;
 col_no int;
 row_no int;
begin
 select data into strict cfg from public.online_adventure_config where id='floor1' for update;
 for tile in
  select cell from public.online_side_event_layouts l
  cross join lateral jsonb_array_elements(l.candidates) layout
  cross join lateral jsonb_array_elements(layout->'blocked') cell
  where l.floor=1
 loop
  col_no:=(tile->>'x')::int;
  row_no:=(tile->>'y')::int;
  row_text:=cfg#>>array['rows',row_no::text];
  if substring(row_text from col_no+1 for 1) is distinct from '#' then
   raise exception 'Unexpected alcove wall at %, %', col_no,row_no;
  end if;
  cfg:=jsonb_set(cfg,array['rows',row_no::text],
   to_jsonb(overlay(row_text placing '.' from col_no+1 for 1)),false);
 end loop;
 update public.online_adventure_config set data=cfg where id='floor1';
end $alcoves$;

commit;
