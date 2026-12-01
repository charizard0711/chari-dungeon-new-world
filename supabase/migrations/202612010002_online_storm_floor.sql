begin;
set local lock_timeout = '5s';

-- Storm combat and per-character pickups are stored separately from earlier floor saves.
create table public.online_adventure_storm (
 room_id uuid primary key references public.online_adventure_rooms(id) on delete cascade,
 snapshot jsonb not null
);
alter table public.online_adventure_storm enable row level security;
revoke all on public.online_adventure_storm from public,anon,authenticated;

insert into public.online_adventure_config (id,data) values ('floor4',$layout$
{
  "width": 68,
  "height": 54,
  "spawn": {"x":34,"y":47},
  "arena": {"x":22,"y":3,"w":25,"h":12},
  "rows": [
    "MMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMM",
    "MMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMM",
    "MMMMMMMMMMMMMMMMMMMMMMM#######################MMMMMMMMMMMMMMMMMMMMMM",
    "MMMMMMMMMMMMMMMMMMMMM###AAAAMMAAAAAAAAAMMAAAA###MMMMMMMMMMMMMMMMMMMM",
    "MMMMMMMMMMMMMMMMMMMMM##AAAAAMMAAAAAAAAAMMAAAAA##MMMMMMMMMMMMMMMMMMMM",
    "MMMMMMMMMMMMMMMMMMMMM##AAAAAAAAAAAAAAAAAAAAAAA##MMMMMMMMMMMMMMMMMMMM",
    "MMMMMMMMMMMMMMMMMMMMM##AMMAAAAAAAAAAAAAAAAAMMA##MMMMMMMMMMMMMMMMMMMM",
    "MMMMMMMMMMMMMMMMMMMMM##AMMAAAAMAAAAAAAAAAAAMMA##MMMMMMMMMMMMMMMMMMMM",
    "MMMMMMMMMMMMMMMMMMMMM##AAAAAAAAAAAAAAAAAAAAAAA##MMMMMMMMMMMMMMMMMMMM",
    "MMMMMMMMMMMMMMMMMMMMM##AMMAAAAAAAAAAAAAAAAAMMA##MMMMMMMMMMMMMMMMMMMM",
    "MMMMMMMMMMMMMMMMMMMMM##AMMAAAAAAAAAAAAMAAAAMMA##MMMMMMMMMMMMMMMMMMMM",
    "MMMMMMMMMMMMMMMMMMMMM##AAAAAAAAAAAAAAAAAAAAAAA##MMMMMMMMMMMMMMMMMMMM",
    "MMMMMMMMMMMMMMMMMMMMM##AAAAAAAAAAAAAAAAAAAAAAA##MMMMMMMMMMMMMMMMMMMM",
    "MMMMMMMMMMM############AAAAAAAAAAAAAAAAAAAAAAA##MMMMMMMMMMMMM.MMMMMM",
    "MMMMMMMMMMM#VVVVVVVVV####AAAAAAAAAAAAAAAAAAA####MMMMMMMMMMMMM.MMMMMM",
    "MMMMM...MMM#VVVV#################RRR############M##########M..MMMMMM",
    "MMMMMMM.MMM#VVVVVVVVVVVVVMMM#####PPP######MMMMMMM#VVVVVVVV#M..MMMMMM",
    "MMMMMMM.MMM#VVVVVVVVVVVVVMMM#....PPP.....#MMMMMMM#VVV##VVV#M..MMMMMM",
    "MMMMMMM.....VVVVVVVVVVVVVMMM#.##.PPP..##.#MMMMMMMVVVVVVVVV....MMMMMM",
    "MMMMMMMMMM..VV#VVVVVVVVPPPPPPP.........PPPPPPPPPPPPVVVVVVV....MMMMMM",
    "MMMMMMMMMMM#VV#VVVVV##VPPPPPPP.........PPPPPPPPPPPPVV#VVVV#MMMMMMMMM",
    "MMMMMMMMMM##..########..###M#............#MMMMMMMVVVV#VVVV#MMMMMMMMM",
    "MMMMMMMMMM##BBBBBBBBBBBBB##MPPP.........PPPMMMMMM#VVVVVVVV#MMMMMMMMM",
    "MMMMMMMMMM##BBBBBB####BBB##MPPP.........PPPMMM########BBB#####...MMM",
    "MMMMMMMMMM##B##BBBBBBBBPPPPPPPP###...###PPPPPPPPBBBBBBBBBBBBB#MM.MMM",
    "MMMMMMMMMM##B##BBBBBBBBPPPPPPPPMM#...#MMPPPPPPPPBB##BBBBBBBBB....MMM",
    "MMMMMMMMMM#BBBBBBBBBBBBBBB#MMMMMM#...#MMMMMMMM#BBB##BBBBBB#BB....MMM",
    "MMMMMMMMMM#BBBBBBBBBB##BBB#MMMM###...####MMMMM#BBBBBBB##BB#BB#MM.MMM",
    "MMMMMMMMMM#BBBBBBBBBB##BBB#MMMM#........#MMMMM#BBBBBBB##BB#BB#MM.MMM",
    "MMMMMMMMMM#.BBBB##BBBBBBBB#MMMM#........#MMMMM#BBBBBBB##BB#BB#MM.MMM",
    "MMMMMMMMMM#.BBBB##BBBBBBBB###MM#........#######BBBBBBB##BBBBB#MMMMMM",
    "MMMMMMMMMM#.BBBB##BBBBBBBM....#.....##........#BBB###BBBBBBBB#MMMMMM",
    "MMMMMMMMMM#.BBBBBBBBBBBBPPP...#.....##.##.....#BBBBBBBBBBBBBB#MMMMMM",
    "MMMMMMMMMM#..BBBBBBBBBB.PPP............##...PPPPPPBBBBBBBBBBB...MMMM",
    "MMMMMMMMMM#..................##......MM.....PPPPPPBBBBBBBBB.....MMMM",
    "MMMMMMMMMM#...........PPPPPP.##.##......MMM...#..........#####M.MMMM",
    "MMMMMMMMMM#...........PPPPPP....##...##.......#..........###MMM.MMMM",
    "MMMMMMMMMM#............#M#...........##PPPPPPPPPP........###MMM.MMMM",
    "MMMMMMMM...............#M#.............PPPPPPPPPP........###MM..MMMM",
    "MMMMMMM.....############PPPPPPP##PPPP##########..........###MMMMMMMM",
    "MMMMMMM..MMMMMMMMMMMMMMMPPPPPPPPPPPPPMMMMMMMMM###......#####MMMMMMMM",
    "MMMMMMM..MMMMMMMMMMMMMMMMMMMMPPPPPPPPMMMMMMM#####......#####MMMMMMMM",
    "MMMMMM...MMMMMMMMMMMMMMMMMMMMM###PPPP#####MM###.........####MMMMMMMM",
    "MMMMMMMMMMMMMMMMMMMMMMMMMMMM##HHHPPPPHHHHH#####.........##MMMMMMMMMM",
    "MMMMMMMMMMMMMMMMMMMMMMMMMMMM#HHHHHHHHHHHHPPPPPPPP.......##MMMMMMMMMM",
    "MMMMMMMMMMMMMMMMMMMMMMMMMMMM#HHHHHHHHHHHHPPPPPPPP.......##MMMMMMMMMM",
    "MMMMMMMMMMMMMMMMMMMMMMMMMMMM#HHHHHHHHHHHHHH##...........##MMMMMMMMMM",
    "MMMMMMMMMMMMMMMMMMMMMMMMMMMM#HHHHHHHHHHHHHH###############MMMMMMMMMM",
    "MMMMMMMMMMMMMMMMMMMMMMMMMMMM#HHHHHHHHHHHHHH#MMMMMMMMMMMMMMMMMMMMMMMM",
    "MMMMMMMMMMMMMMMMMMMMMMMMMMMM#HHHHHHHHHHHHHH#MMMMMMMMMMMMMMMMMMMMMMMM",
    "MMMMMMMMMMMMMMMMMMMMMMMMMMMM##HHHHHHHHHHHH##MMMMMMMMMMMMMMMMMMMMMMMM",
    "MMMMMMMMMMMMMMMMMMMMMMMMMMMM################MMMMMMMMMMMMMMMMMMMMMMMM",
    "MMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMM",
    "MMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMM"
  ],
  "areas": [
    {"id":"entry","name":"空渡りの祭壇","x":29,"y":43,"w":14,"h":8,"sign":{"x":34,"y":45}},
    {"id":"court","name":"雷送の中庭","x":25,"y":30,"w":22,"h":10,"sign":{"x":35,"y":37}},
    {"id":"west","name":"避雷機関室","x":10,"y":21,"w":17,"h":14,"sign":{"x":19,"y":23}},
    {"id":"southwest","name":"鎖橋の迷路","x":8,"y":33,"w":16,"h":10,"sign":{"x":16,"y":36}},
    {"id":"east","name":"蓄電の回廊","x":46,"y":23,"w":16,"h":13,"sign":{"x":55,"y":32}},
    {"id":"east_lower","name":"風の桟橋","x":46,"y":38,"w":14,"h":9,"sign":{"x":53,"y":43}},
    {"id":"west_relay","name":"西の通電室","x":11,"y":13,"w":14,"h":9,"sign":{"x":21,"y":19.6}},
    {"id":"east_relay","name":"東の通電室","x":49,"y":15,"w":10,"h":9,"sign":{"x":56,"y":21}},
    {"id":"approach","name":"雷冠の大門","x":28,"y":16,"w":14,"h":9,"sign":{"x":34,"y":22}},
    {"id":"boss","name":"雷冠鳥の玉座","x":22,"y":3,"w":25,"h":12,"sign":{"x":34,"y":4.55}}
  ],
  "props": [
    {"id":"entry_crystal","kind":"portal","x":34,"y":49,"size":80},
    {"id":"storm_hearth","kind":"hearth","x":38,"y":47,"size":77},
    {"id":"storm_relay_west","kind":"relay","x":18,"y":18,"size":65},
    {"id":"storm_relay_east","kind":"relay","x":51,"y":19,"size":65},
    {"id":"storm_gate","kind":"gate","x":34,"y":15},
    {"id":"storm_start","kind":"start","x":34,"y":13},
    {"id":"storm_chest_galleries","kind":"chest","x":6,"y":42,"size":43,"chestType":"common"},
    {"id":"storm_chest_watchpost","kind":"chest","x":5,"y":15,"size":43,"chestType":"common"},
    {"id":"storm_chest_conductor","kind":"chest","x":24,"y":23,"size":43,"chestType":"common"},
    {"id":"storm_chest_shorted_loop","kind":"chest","x":18,"y":29,"size":43,"chestType":"common"},
    {"id":"storm_chest_raised_square","kind":"chest","x":43,"y":31,"size":43,"chestType":"common"},
    {"id":"storm_chest_broken_rail","kind":"chest","x":44,"y":45,"size":43,"chestType":"common"},
    {"id":"storm_chest_upper_spire","kind":"chest","x":61,"y":13,"size":43,"chestType":"common"},
    {"id":"storm_chest_east_ledge","kind":"chest","x":62,"y":23,"size":43,"chestType":"common"},
    {"id":"storm_chest_pendulum_hook","kind":"chest","x":64,"y":29,"size":43,"chestType":"common"},
    {"id":"storm_chest_chain_end","kind":"chest","x":62,"y":38,"size":43,"chestType":"common"},
    {"id":"storm_chest_sky_altar","kind":"chest","x":41,"y":6,"size":43,"chestType":"common"},
    {"id":"storm_chest_sky_relic","kind":"chest","x":27,"y":9,"size":43,"chestType":"rare"},
    {"id":"storm_reward","kind":"chest","x":37,"y":7,"size":60,"chestType":"rare"},
    {"id":"storm_exit","kind":"stairs","x":34,"y":4,"size":88}
  ],
  "effectPanels": [
    {"id":"storm_panel_speed","kind":"speed_up","x":32,"y":46},
    {"id":"storm_panel_conductor_heal","kind":"heal","x":20,"y":25},
    {"id":"storm_panel_arena_heal","kind":"heal","x":39,"y":12}
  ],
  "gate": {"x":33,"y":15,"w":3,"h":1},
  "bossPad": {"x":34,"y":13},
  "boss": {"id":"storm_roc","key":"storm_roc","name":"雷冠鳥ヴォルガル","x":34,"y":7,"max":940,"hp":940,"atk":31,"def":12,"dir":"down","moveIntervalMs":310,"attackIntervalMs":1390,"boss":true},
  "relays": [{"id":"storm_relay_west","x":18,"y":18},{"id":"storm_relay_east","x":51,"y":19}],
  "enemies": [
    {"id":"storm_wisp_1","key":"storm_wisp","name":"雷灯のウィスプ","x":35,"y":40,"max":58,"hp":58,"atk":15,"def":3,"dir":"down","moveIntervalMs":155,"attackIntervalMs":780},
    {"id":"storm_wisp_2","key":"storm_wisp","name":"雷灯のウィスプ","x":41,"y":32,"max":58,"hp":58,"atk":15,"def":3,"dir":"down","moveIntervalMs":155,"attackIntervalMs":780},
    {"id":"storm_hound_3","key":"storm_hound","name":"疾雷の猟犬","x":30,"y":37,"max":72,"hp":72,"atk":19,"def":5,"dir":"down","moveIntervalMs":190,"attackIntervalMs":890},
    {"id":"storm_wisp_4","key":"storm_wisp","name":"雷灯のウィスプ","x":28,"y":33,"max":58,"hp":58,"atk":15,"def":3,"dir":"down","moveIntervalMs":155,"attackIntervalMs":780},
    {"id":"storm_golem_5","key":"storm_golem","name":"蓄電ゴーレム","x":41,"y":31,"max":103,"hp":103,"atk":23,"def":11,"dir":"down","moveIntervalMs":355,"attackIntervalMs":1250},
    {"id":"storm_hound_6","key":"storm_hound","name":"疾雷の猟犬","x":21,"y":35,"max":72,"hp":72,"atk":19,"def":5,"dir":"down","moveIntervalMs":190,"attackIntervalMs":890},
    {"id":"storm_wisp_7","key":"storm_wisp","name":"雷灯のウィスプ","x":12,"y":36,"max":58,"hp":58,"atk":15,"def":3,"dir":"down","moveIntervalMs":155,"attackIntervalMs":780},
    {"id":"storm_golem_8","key":"storm_golem","name":"蓄電ゴーレム","x":14,"y":31,"max":103,"hp":103,"atk":23,"def":11,"dir":"down","moveIntervalMs":355,"attackIntervalMs":1250},
    {"id":"storm_wisp_9","key":"storm_wisp","name":"雷灯のウィスプ","x":13,"y":26,"max":58,"hp":58,"atk":15,"def":3,"dir":"down","moveIntervalMs":155,"attackIntervalMs":780},
    {"id":"storm_hound_10","key":"storm_hound","name":"疾雷の猟犬","x":23,"y":28,"max":72,"hp":72,"atk":19,"def":5,"dir":"down","moveIntervalMs":190,"attackIntervalMs":890},
    {"id":"storm_wisp_11","key":"storm_wisp","name":"雷灯のウィスプ","x":15,"y":17,"max":58,"hp":58,"atk":15,"def":3,"dir":"down","moveIntervalMs":155,"attackIntervalMs":780},
    {"id":"storm_hound_12","key":"storm_hound","name":"疾雷の猟犬","x":21,"y":17,"max":72,"hp":72,"atk":19,"def":5,"dir":"down","moveIntervalMs":190,"attackIntervalMs":890},
    {"id":"storm_wisp_13","key":"storm_wisp","name":"雷灯のウィスプ","x":25,"y":19,"max":58,"hp":58,"atk":15,"def":3,"dir":"down","moveIntervalMs":155,"attackIntervalMs":780},
    {"id":"storm_golem_14","key":"storm_golem","name":"蓄電ゴーレム","x":47,"y":27,"max":103,"hp":103,"atk":23,"def":11,"dir":"down","moveIntervalMs":355,"attackIntervalMs":1250},
    {"id":"storm_hound_15","key":"storm_hound","name":"疾雷の猟犬","x":53,"y":27,"max":72,"hp":72,"atk":19,"def":5,"dir":"down","moveIntervalMs":190,"attackIntervalMs":890},
    {"id":"storm_wisp_16","key":"storm_wisp","name":"雷灯のウィスプ","x":59,"y":30,"max":58,"hp":58,"atk":15,"def":3,"dir":"down","moveIntervalMs":155,"attackIntervalMs":780},
    {"id":"storm_golem_17","key":"storm_golem","name":"蓄電ゴーレム","x":54,"y":33,"max":103,"hp":103,"atk":23,"def":11,"dir":"down","moveIntervalMs":355,"attackIntervalMs":1250},
    {"id":"storm_hound_18","key":"storm_hound","name":"疾雷の猟犬","x":53,"y":44,"max":72,"hp":72,"atk":19,"def":5,"dir":"down","moveIntervalMs":190,"attackIntervalMs":890},
    {"id":"storm_wisp_19","key":"storm_wisp","name":"雷灯のウィスプ","x":51,"y":37,"max":58,"hp":58,"atk":15,"def":3,"dir":"down","moveIntervalMs":155,"attackIntervalMs":780},
    {"id":"storm_golem_20","key":"storm_golem","name":"蓄電ゴーレム","x":48,"y":35,"max":103,"hp":103,"atk":23,"def":11,"dir":"down","moveIntervalMs":355,"attackIntervalMs":1250},
    {"id":"storm_wisp_21","key":"storm_wisp","name":"雷灯のウィスプ","x":55,"y":22,"max":58,"hp":58,"atk":15,"def":3,"dir":"down","moveIntervalMs":155,"attackIntervalMs":780},
    {"id":"storm_hound_22","key":"storm_hound","name":"疾雷の猟犬","x":56,"y":18,"max":72,"hp":72,"atk":19,"def":5,"dir":"down","moveIntervalMs":190,"attackIntervalMs":890},
    {"id":"storm_wisp_23","key":"storm_wisp","name":"雷灯のウィスプ","x":60,"y":18,"max":58,"hp":58,"atk":15,"def":3,"dir":"down","moveIntervalMs":155,"attackIntervalMs":780},
    {"id":"storm_conductor","key":"storm_conductor","name":"雷導装甲ライゼン","x":19,"y":27,"max":285,"hp":285,"atk":27,"def":13,"dir":"down","moveIntervalMs":320,"attackIntervalMs":1130,"elite":true}
  ],
  "decor": [
    {"x":16,"y":24,"art":"coil"},
    {"x":21,"y":23,"art":"spire"},
    {"x":17,"y":30,"art":"obelisk"},
    {"x":29,"y":34,"art":"obelisk"},
    {"x":37,"y":34,"art":"coil"},
    {"x":41,"y":35,"art":"spire"},
    {"x":50,"y":25,"art":"coil"},
    {"x":54,"y":28,"art":"obelisk"},
    {"x":57,"y":27,"art":"coil"},
    {"x":21,"y":15,"art":"spire"},
    {"x":54,"y":17,"art":"spire"},
    {"x":25,"y":7,"art":"statue"},
    {"x":43,"y":7,"art":"statue"},
    {"x":25,"y":10,"art":"spire"},
    {"x":43,"y":10,"art":"spire"},
    {"x":30,"y":7,"art":"spire"},
    {"x":38,"y":10,"art":"spire"}
  ],
  "hazards": [
    {"x":28,"y":19},
    {"x":40,"y":20},
    {"x":30,"y":40},
    {"x":31,"y":40},
    {"x":46,"y":34},
    {"x":47,"y":34}
  ]
}
$layout$::jsonb)
on conflict(id) do update set data=excluded.data;

create function public.online_storm_plan() returns jsonb
language sql stable set search_path=public,pg_temp as $$
 select data from online_adventure_config where id='floor4'
$$;

create function public.online_storm_state(rid uuid) returns jsonb
language sql stable set search_path=public,pg_temp as $$
 select coalesce(
  (select snapshot from online_adventure_storm where room_id=rid),
  jsonb_build_object('version',1,'enemies',online_storm_plan()->'enemies',
   'keys','[]'::jsonb,'opened','[]'::jsonb,'discovered','["depth4"]'::jsonb,'events','[]'::jsonb,'messages','[]'::jsonb,
   'telegraphs','[]'::jsonb,'bossEncounter','{"phase":"waiting","at":0}'::jsonb,'stormRelays','{}'::jsonb,
   'effectPanels',coalesce(online_storm_plan()->'effectPanels','[]'::jsonb),
   'stormGateOpen',false,'stormMidbossDown',false,'stairs',false,'seq',0,'tick',0,'trapDisabled',true)
 )
$$;

create function public.online_storm_save(rid uuid,s jsonb) returns void
language sql set search_path=public,pg_temp as $$
 insert into online_adventure_storm values(rid,s)
 on conflict(room_id) do update set snapshot=excluded.snapshot
 where online_adventure_storm.snapshot is distinct from excluded.snapshot
$$;

create function public.online_storm_blocked(cfg jsonb,s jsonb,x int,y int) returns boolean
language sql stable set search_path=public,pg_temp as $$
 select online_snow_tile(cfg,x,y) in ('#','M')
 or (online_magma_in_area(cfg->'gate',x,y) and
    (s->>'stormGateOpen' is distinct from 'true' or s#>>'{bossEncounter,phase}' in ('opening','battle')))
 or exists(select 1 from jsonb_array_elements(cfg->'props') p
  where (p->>'x')::int=x and (p->>'y')::int=y and
   (p->>'kind' in ('portal','relay','chest','hearth') and (p->>'id'<>'storm_reward' or s->>'stairs'='true') or
    p->>'kind'='stairs' and s->>'stairs'='true'))
$$;

create function public.online_storm_blocked_at(x int,y int,s jsonb) returns boolean
language sql stable set search_path=public,pg_temp as $$
 select online_storm_blocked(online_storm_plan(),s,x,y)
$$;

create function public.online_storm_occupied(rid uuid,cid uuid,px int,py int) returns boolean
language sql stable set search_path=public,pg_temp as $$
 select exists(select 1 from online_adventure_members m
  join online_presence p on p.character_id=m.character_id
  join online_characters c on c.id=m.character_id
  where m.room_id=rid and m.floor=4 and m.finished_at is null and m.character_id<>cid
   and m.x=px and m.y=py and p.location='dungeon' and p.seen_at>now()-interval '8 seconds' and c.hp>0)
$$;

create function public.online_storm_landing(cfg jsonb,s jsonb,rid uuid,cid uuid,
 out x int, out y int) language sql stable set search_path=public,pg_temp as $$
 select p.x,p.y
 from generate_series((cfg#>>'{spawn,x}')::int-2,(cfg#>>'{spawn,x}')::int+2) px(x)
 cross join generate_series((cfg#>>'{spawn,y}')::int-2,(cfg#>>'{spawn,y}')::int+2) py(y)
 cross join lateral (select px.x,py.y) p
 where not online_storm_blocked(cfg,s,p.x,p.y)
  and not online_snow_enemy_at(s,p.x,p.y) and not online_storm_occupied(rid,cid,p.x,p.y)
 order by abs(p.x-(cfg#>>'{spawn,x}')::int)+abs(p.y-(cfg#>>'{spawn,y}')::int),p.y,p.x limit 1
$$;

create function public.online_storm_enter(mid uuid) returns void
language plpgsql set search_path=public,pg_temp as $$
declare member online_adventure_members;cfg jsonb:=online_storm_plan();landing record;
begin
 select * into strict member from online_adventure_members where id=mid;
 select * into landing from online_storm_landing(cfg,online_storm_state(member.room_id),member.room_id,member.character_id);
 if landing.x is null then raise exception '転送先が混み合っています。';end if;
 update online_adventure_members set floor=4,x=landing.x,y=landing.y,dir='down',rail_trip=null where id=mid;
 perform online_explore_step(member.room_id,4,landing.x,landing.y,cfg);
end$$;

create function public.online_storm_gear(weapon_only boolean) returns online_catalog
language plpgsql set search_path=public,pg_temp as $$
declare item online_catalog; roll numeric:=random();
begin
 select * into item from online_catalog where category=case when weapon_only then 'weapon' else category end
  and category in ('weapon','armor','shield','necklace','gloves','boots')
  and grade=case when roll<.25 then 'B' else 'C' end
 order by random() limit 1;
 if item.key is null then return online_magma_gear(weapon_only);end if;
 return item;
end$$;

create function public.online_storm_after_kill(s jsonb,e jsonb,stamp bigint) returns jsonb
language sql immutable as $$
 select case e->>'id'
  when 'storm_conductor' then s||'{"stormMidbossDown":true}'::jsonb
  when 'storm_roc' then s||jsonb_build_object('stairs',true,'telegraphs','[]'::jsonb,
    'bossEncounter',jsonb_build_object('phase','cleared','at',stamp))
  else s end
$$;

-- An opening is permanent, so a disconnect or repeat visit cannot close the gate.
create function public.online_storm_interact(m online_adventure_members,keytext text) returns void
language plpgsql set search_path=public,pg_temp as $$
declare
 cfg jsonb:=online_storm_plan();s jsonb:=online_storm_state(m.room_id);prop jsonb;kind text;
 stamp bigint:=online_adventure_now_ms(); relays jsonb; operators jsonb; others int; worker record;
 used jsonb; roll numeric; rare boolean; gift online_catalog; gate boolean;
begin
 select value into prop from jsonb_array_elements(cfg->'props') where value->>'id'=keytext;
 if prop is null or abs(m.x-(prop->>'x')::int)+abs(m.y-(prop->>'y')::int)>2 then raise exception '対象の近くで操作してください。';end if;
 if not exists(select 1 from online_characters where id=m.character_id and hp>0) then raise exception '今は操作できません。';end if;
 kind:=prop->>'kind';
 if kind in('portal','start') then return;end if;
 if kind='relay' then
  if s->>'stormGateOpen'='true' then return;end if;
  if s->>'stormMidbossDown' is distinct from 'true' then raise exception '先に送電装置を守る中ボスを倒してください。';end if;
  relays:=coalesce(s->'stormRelays','{}')||jsonb_build_object(keytext,stamp+35000);
  operators:=coalesce(s->'stormRelayOperators','{}')||jsonb_build_object(keytext,m.character_id::text);
  select count(distinct operators->>(v->>'id')) into others
  from jsonb_array_elements(cfg->'relays') v where coalesce((relays->>(v->>'id'))::bigint,0)>stamp;
  gate:=not exists(select 1 from jsonb_array_elements(cfg->'relays') v where coalesce((relays->>(v->>'id'))::bigint,0)<=stamp);
  s:=s||jsonb_build_object('stormRelays',relays,'stormRelayOperators',operators,'stormGateOpen',gate);
  if gate and others>=2 then
   s:=s||'{"stormRelaysSynchronized":true}'::jsonb;
   -- Give one cooperation bonus on the transition. No client can award it again.
   for worker in select distinct value::uuid as cid from jsonb_each_text(operators) where value is not null loop
    if exists(select 1 from online_adventure_members a where a.room_id=m.room_id and a.floor=4
        and a.finished_at is null and a.character_id=worker.cid) then
     perform online_give_equipment(worker.cid,online_floor_rare_item(),false);
    end if;
   end loop;
  end if;
 elsif kind='hearth' then
  used:=coalesce(s->'stormHearthUsed','[]');
  if used?m.character_id::text then raise exception 'この祭壇は使用済みです。';end if;
  update online_characters set hp=online_character_hp_max(id) where id=m.character_id and hp<online_character_hp_max(id);
  if not found then raise exception '体力は満タンです。';end if;
  s:=s||jsonb_build_object('stormHearthUsed',used||jsonb_build_array(m.character_id::text));
 elsif kind='chest' then
  if keytext='storm_reward' and s->>'stairs' is distinct from 'true' then raise exception '先に雷冠鳥ヴォルガルを倒してください。';end if;
  used:=coalesce(s#>array['personalChests',m.character_id::text],'[]');
  if used?keytext then raise exception 'この宝箱は開封済みです。';end if;
  rare:=coalesce(prop->>'chestType'='rare',false);
  roll:=random();
  if keytext='storm_reward' or roll<(case when rare then .30 else .08 end) then
   gift:=online_storm_gear(true);perform online_give_equipment(m.character_id,gift.key,random()<.01);
  elsif roll<(case when rare then .40 else .12 end) then
   perform online_give_equipment(m.character_id,online_floor_rare_item(),false);
  else perform online_give_equipment(m.character_id,online_floor_consumable(),false);
  end if;
  s:=s||jsonb_build_object('personalChests',coalesce(s->'personalChests','{}')||
   jsonb_build_object(m.character_id::text,used||jsonb_build_array(keytext)));
 elsif kind='stairs' then
  if s->>'stairs' is distinct from 'true' then raise exception '先に雷冠鳥ヴォルガルを倒してください。';end if;
  update online_presence set location='town',seen_at=clock_timestamp() where character_id=m.character_id;
 end if;
 perform online_storm_save(m.room_id,s);
end$$;

create function public.online_storm_pattern(cfg jsonb,pattern int,ex int,ey int,tx int,ty int)
returns jsonb language sql stable set search_path=public,pg_temp as $$
 with direction as (
  select case when abs(tx-ex)>abs(ty-ey) then sign(tx-ex) else 0 end as dx,
         case when abs(tx-ex)>abs(ty-ey) then 0 when ty=ey then 1 else sign(ty-ey) end as dy
 ), cells as (
  select x,y,(x-ex)*dx+(y-ey)*dy as forward,abs((x-ex)*dy-(y-ey)*dx) as side,
    greatest(abs(x-ex),abs(y-ey)) as radius
  from generate_series((cfg#>>'{arena,x}')::int,(cfg#>>'{arena,x}')::int+(cfg#>>'{arena,w}')::int-1) gx(x)
  cross join generate_series((cfg#>>'{arena,y}')::int,(cfg#>>'{arena,y}')::int+(cfg#>>'{arena,h}')::int-1) gy(y)
  cross join direction
  where online_snow_tile(cfg,x,y) not in ('#','M')
 )
 select coalesce(jsonb_agg(jsonb_build_object('x',x,'y',y) order by y,x),'[]'::jsonb)
 from cells
 where (x,y)<>(ex,ey) and case pattern
   when 0 then forward between 1 and 12
    and (side=0 or forward>=3 and side=least(4,(forward-1)/2))
   when 1 then radius in (2,4,6) or (radius=8 and (x+y)%2=(ex+ey)%2)
   else abs(x-tx)+abs(y-ty)<=2
 end
$$;

create function public.online_storm_tick(rid uuid) returns void
language plpgsql security definer set search_path=public,pg_temp as $$
declare
 cfg jsonb;s jsonb;prev jsonb;
 stamp bigint;last_stamp bigint;
 phase text;arena jsonb;people jsonb;enemies jsonb;
 warnings jsonb:='[]';warning jsonb;enemy jsonb;target record;step record;landing record;v jsonb;
 px int;py int;distance int;pattern int;idx int;src text;heading text;tiles jsonb;cooldown int;
begin
 -- World polling skips busy rooms while dedicated movement/attack calls serialize updates.
 if not pg_try_advisory_xact_lock(hashtextextended('online-room:'||rid::text,0)) then return;end if;
 s:=online_storm_state(rid);
 stamp:=online_adventure_now_ms();
 last_stamp:=coalesce((s->>'realtimeAt')::bigint,0);
 if stamp-last_stamp<105 then return;end if;
 cfg:=online_storm_plan();prev:=s;
 phase:=s#>>'{bossEncounter,phase}';arena:=cfg->'arena';enemies:=s->'enemies';
 select coalesce(jsonb_agg(jsonb_build_object('id',m.character_id,'x',m.x,'y',m.y,
    'hidden',coalesce(c.invisible_until>clock_timestamp(),false))),'[]'::jsonb)
 into people from online_adventure_members m join online_presence p on p.character_id=m.character_id
 join online_characters c on c.id=m.character_id
 where m.room_id=rid and m.floor=4 and m.finished_at is null and p.location='dungeon'
  and p.seen_at>clock_timestamp()-interval '8 seconds' and c.hp>0;
 if jsonb_array_length(people)=0 and phase not in('opening','battle') then return;end if;

 for warning in select value from jsonb_array_elements(s->'telegraphs') loop
  if not exists(select 1 from jsonb_array_elements(enemies) e
    where e->>'id'=warning->>'source' and (e->>'hp')::int>0) then continue;end if;
  if (warning->>'resolvesAt')::bigint>stamp then warnings:=warnings||jsonb_build_array(warning);continue;end if;
  -- After a disconnected client returns, overdue warnings are dropped instead of stacking on that request.
  if stamp-(warning->>'resolvesAt')::bigint>2500 then continue;end if;
  for target in select p.* from jsonb_to_recordset(people) as p(id uuid,x int,y int)
   where warning->'tiles' @> jsonb_build_array(jsonb_build_object('x',p.x,'y',p.y))
  loop
   update online_characters set hp=greatest(0,hp-greatest(1,(warning->>'damage')::int-online_adventure_defence(id)))
    where id=target.id and hp>0 and coalesce(invulnerable_until,'epoch')<=clock_timestamp();
  end loop;
 end loop;

 for target in select m.id,m.character_id from online_adventure_members m
  join online_characters c on c.id=m.character_id
  where m.room_id=rid and m.floor=4 and m.finished_at is null and c.hp<=0
 loop
  select * into landing from online_storm_landing(cfg,s,rid,target.character_id);
  update online_adventure_members set x=coalesce(landing.x,(cfg#>>'{spawn,x}')::int),
   y=coalesce(landing.y,(cfg#>>'{spawn,y}')::int),dir='down' where id=target.id;
  update online_characters set hp=least(50,online_character_hp_max(id)) where id=target.character_id;
  s:=s||jsonb_build_object('deaths',coalesce(s->'deaths','{}')||
   jsonb_build_object(target.character_id::text,coalesce((s#>>array['deaths',target.character_id::text])::int,0)+1));
  select coalesce(jsonb_agg(value),'[]') into people from jsonb_array_elements(people) where value->>'id'<>target.character_id::text;
 end loop;
 if phase in ('opening','battle') and not exists(select 1 from jsonb_to_recordset(people) p(id uuid,x int,y int)
     where online_magma_in_area(arena,p.x,p.y)) then
  phase:='waiting';
  select coalesce(jsonb_agg(value),'[]') into enemies from jsonb_array_elements(enemies) where value->>'id'<>'storm_roc';
  select coalesce(jsonb_agg(value),'[]') into warnings from jsonb_array_elements(warnings) where value->>'source'<>'storm_roc';
  s:=s||jsonb_build_object('bossEncounter',jsonb_build_object('phase',phase,'at',stamp));
 elsif phase='opening' and stamp>=coalesce((s#>>'{bossEncounter,at}')::bigint,0)+2800 then
  phase:='battle';
  enemies:=enemies||jsonb_build_array(cfg->'boss'||jsonb_build_object('nextAttackAt',stamp+800,'nextMoveAt',stamp+950));
  s:=s||jsonb_build_object('bossEncounter',jsonb_build_object('phase',phase,'at',stamp));
 end if;

 for idx in 0..jsonb_array_length(enemies)-1 loop
  enemy:=enemies->idx;
  if (enemy->>'hp')::int<=0 then continue;end if;
  src:=enemy->>'id';px:=(enemy->>'x')::int;py:=(enemy->>'y')::int;
  if stamp<coalesce((enemy->>'nextMoveAt')::bigint,0)
    and stamp<coalesce((enemy->>'nextAttackAt')::bigint,0) then continue;end if;
  if exists(select 1 from jsonb_array_elements(warnings) t where t->>'source'=src) then continue;end if;
  select p.* into target from jsonb_to_recordset(people) p(id uuid,x int,y int,hidden boolean)
  where not p.hidden and online_magma_in_area(arena,p.x,p.y)=online_magma_in_area(arena,px,py)
   and (src='storm_roc' or abs(p.x-px)+abs(p.y-py)<=8) and p.y<(cfg#>>'{spawn,y}')::int-1
   and (src='storm_roc' or abs(p.x-px)+abs(p.y-py)<=2 or not exists(
    select 1 from generate_series(1,greatest(abs(p.x-px),abs(p.y-py))-1) sight(n)
    where online_storm_blocked(cfg,s,px+round((p.x-px)*n::numeric/greatest(abs(p.x-px),abs(p.y-py)))::int,
     py+round((p.y-py)*n::numeric/greatest(abs(p.x-px),abs(p.y-py)))::int)))
  order by abs(p.x-px)+abs(p.y-py),p.id limit 1;
  if not found then continue;end if;
  distance:=abs(target.x-px)+abs(target.y-py);
  heading:=case when abs(target.x-px)>abs(target.y-py) then (case when target.x>px then 'right' else 'left' end)
    when target.y>=py then 'down' else 'up' end;
  cooldown:=coalesce((enemy->>'attackIntervalMs')::int,1000);
  if stamp>=coalesce((enemy->>'nextAttackAt')::bigint,0) and (src='storm_roc' and greatest(abs(target.x-px),abs(target.y-py))<=12 or distance<=1) then
   if src='storm_roc' then
    pattern:=coalesce((enemy->>'pattern')::int,0)%3;
    tiles:=online_storm_pattern(cfg,pattern,px,py,target.x,target.y);
    v:=online_snow_cast(src,(array['分岐する雷撃','雷輪の連鎖','狙い澄ました落雷'])[pattern+1],stamp,
     (array[1350,1600,1450])[pattern+1],(enemy->>'atk')::int+(pattern*3),tiles,pattern,
     case when pattern=0 then 'lightning' else 'storm' end);
    enemy:=enemy||jsonb_build_object('pattern',pattern+1);
    cooldown:=greatest(cooldown,(v->>'resolvesAt')::bigint-stamp+420);
   else
    v:=online_snow_cast(src,'雷の一撃',stamp,case when enemy->>'elite'='true' then 650 else 420 end,
     (enemy->>'atk')::int,jsonb_build_array(jsonb_build_object('x',target.x,'y',target.y)),0,'hit');
   end if;
   warnings:=warnings||jsonb_build_array(v||jsonb_build_object('dir',heading,'originX',px,'originY',py));
   enemy:=enemy||jsonb_build_object('dir',heading,'nextAttackAt',stamp+cooldown,'attackBeat',stamp,'target',target.id);
  elsif stamp>=coalesce((enemy->>'nextMoveAt')::bigint,0) and distance>1 then
   select cell.x,cell.y into step from (values(px+1,py),(px-1,py),(px,py+1),(px,py-1)) cell(x,y)
   where online_magma_in_area(arena,cell.x,cell.y)=online_magma_in_area(arena,px,py)
    and cell.y<(cfg#>>'{spawn,y}')::int-1 and not online_storm_blocked(cfg,s,cell.x,cell.y)
    and abs(cell.x-target.x)+abs(cell.y-target.y)<=distance+1
    and (abs(cell.x-target.x)+abs(cell.y-target.y)<distance
       or (cell.x,cell.y) is distinct from (coalesce((enemy->>'previousX')::int,-1),coalesce((enemy->>'previousY')::int,-1)))
    and not exists(select 1 from jsonb_array_elements(enemies) e where (e->>'hp')::int>0
      and (e->>'x')::int=cell.x and (e->>'y')::int=cell.y)
    and not exists(select 1 from jsonb_to_recordset(people) p(id uuid,x int,y int) where p.x=cell.x and p.y=cell.y)
   order by abs(cell.x-target.x)+abs(cell.y-target.y),cell.y,cell.x limit 1;
   if found then
    enemy:=enemy||jsonb_build_object('x',step.x,'y',step.y,'movedAt',stamp,'previousX',px,'previousY',py,
     'dir',case when step.x<px then 'left' when step.x>px then 'right' when step.y<py then 'up' else 'down' end);
   end if;
   enemy:=enemy||jsonb_build_object('nextMoveAt',stamp+coalesce((enemy->>'moveIntervalMs')::int,350));
  end if;
  enemies:=jsonb_set(enemies,array[idx::text],enemy);
 end loop;
 s:=s||jsonb_build_object('enemies',enemies,'telegraphs',warnings);
 if s is distinct from prev then
  perform online_storm_save(rid,s||jsonb_build_object('realtimeAt',stamp));end if;
end$$;

create function public.online_storm_walk(m online_adventure_members,p online_presence,session uuid,seq int,payload jsonb)
returns jsonb language plpgsql set search_path=public,pg_temp as $$
declare
 cfg jsonb:=online_storm_plan();s jsonb;previous jsonb;stamp timestamptz:=clock_timestamp();nowms bigint:=online_adventure_now_ms();
 credit_at timestamptz;ms int;available int;step jsonb;panel jsonb;used jsonb;path jsonb:='[]'::jsonb;ack jsonb;
 accepted int:=0;stopped boolean:=false;nx int;ny int;dx int;dy int;hazards jsonb;
begin
 perform online_storm_tick(m.room_id);
 select * into m from online_adventure_members where id=m.id;
 s:=online_storm_state(m.room_id);previous:=s;hazards:=cfg->'hazards';
 ms:=online_speed_panel_step(online_move_step_ms(m.character_id),s,m.character_id,nowms);
 credit_at:=greatest(p.moved_at,stamp-make_interval(secs=>3*ms/1000.0));
 available:=greatest(0,least(3,floor(extract(epoch from(stamp-credit_at))*1000/ms)::int));
 for step in select value from jsonb_array_elements(payload->'steps') limit available loop
  if s#>>'{bossEncounter,phase}'='opening' and online_magma_in_area(cfg->'arena',m.x,m.y) then stopped:=true;exit;end if;
  nx:=(step->>'x')::int;ny:=(step->>'y')::int;dx:=nx-m.x;dy:=ny-m.y;
  if nx is null or ny is null or abs(dx)+abs(dy)<>1 or online_storm_blocked(cfg,s,nx,ny)
    or online_snow_enemy_at(s,nx,ny) or online_storm_occupied(m.room_id,m.character_id,nx,ny)
  then stopped:=true;exit;end if;
  update online_adventure_members set x=nx,y=ny,
   dir=case when dx<0 then 'left' when dx>0 then 'right' when dy<0 then 'up' else 'down' end
   where id=m.id returning * into m;
  accepted:=accepted+1;
  path:=path||jsonb_build_array(jsonb_build_object('x',nx,'y',ny));
  perform online_explore_step(m.room_id,4,nx,ny,cfg);
  if nowms%4400<1500 and hazards @> jsonb_build_array(jsonb_build_object('x',nx,'y',ny))
   and coalesce((s#>>array['stormShocks',m.character_id::text])::bigint,0)+2200<=nowms then
   update online_characters set hp=greatest(1,hp-4) where id=m.character_id and hp>1
    and coalesce(invulnerable_until,'epoch')<=clock_timestamp();
   if found then
    s:=s||jsonb_build_object('stormShocks',coalesce(s->'stormShocks','{}')||jsonb_build_object(m.character_id::text,nowms));
   end if;
  end if;
  select value into panel from jsonb_array_elements(s->'effectPanels') e where (value->>'x',value->>'y')=(nx::text,ny::text);
  if panel->>'kind'='speed_up' then s:=online_speed_panel_land(s,m.character_id,nowms);
  elsif panel->>'kind'='heal' then
   used:=coalesce(s#>array['panelHealUsed',m.character_id::text],'[]');
   if not used?(panel->>'id') then
    update online_characters set hp=least(online_character_hp_max(id),hp+25)
      where id=m.character_id and hp<online_character_hp_max(id);
    if found then
     s:=s||jsonb_build_object('panelHealUsed',coalesce(s->'panelHealUsed','{}')||
       jsonb_build_object(m.character_id::text,used||jsonb_build_array(panel->>'id')));
    end if;
   end if;
  end if;
  if (nx,ny)=((cfg#>>'{bossPad,x}')::int,(cfg#>>'{bossPad,y}')::int)
   and s->>'stormGateOpen'='true' and s#>>'{bossEncounter,phase}'='waiting'
  then
   s:=s||jsonb_build_object('bossEncounter',jsonb_build_object('phase','opening','at',nowms));
   stopped:=true;exit;
  end if;
 end loop;
 if accepted>0 then
  update online_characters set skill_steps_remaining=greatest(0,skill_steps_remaining-accepted) where id=m.character_id and skill_steps_remaining>0;
  if s is distinct from previous then perform online_storm_save(m.room_id,s);end if;
 end if;
 update online_presence set seen_at=stamp,moved_at=case when accepted=0 then moved_at
   else credit_at+make_interval(secs=>accepted*ms/1000.0) end where user_id=p.user_id;
 ack:=jsonb_build_object('ack',jsonb_build_object('sequence',seq,'accepted',accepted,'route',path,'stopped',stopped,
   'retryAfterMs',case when available=0 then greatest(1,ms-floor(extract(epoch from(stamp-credit_at))*1000)::int) else 0 end));
 insert into online_motion_channels values(m.character_id,session,seq,ack)
 on conflict(character_id) do update set session_id=excluded.session_id,sequence=excluded.sequence,reply=excluded.reply;
 return online_motion_state(m.character_id)||ack;
end$$;

create function public.online_storm_dynamite(m online_adventure_members) returns void
language plpgsql set search_path=public,pg_temp as $$
declare s jsonb:=online_storm_state(m.room_id);cfg jsonb:=online_storm_plan();
 e jsonb;es jsonb:=s->'enemies';i int;hp int;amount int;stamp bigint:=online_adventure_now_ms();
begin
 update online_characters set inventory=jsonb_set(inventory,'{dynamite}',to_jsonb((inventory->>'dynamite')::int-1))
 where id=m.character_id and hp>0 and coalesce((inventory->>'dynamite')::int,0)>0;
 if not found then raise exception 'ダイナマイトを持っていません。';end if;
 for i in 0..jsonb_array_length(es)-1 loop
  e:=es->i;hp:=(e->>'hp')::int;
  if hp<=0 or online_magma_in_area(cfg->'arena',m.x,m.y)<>online_magma_in_area(cfg->'arena',(e->>'x')::int,(e->>'y')::int)
   or greatest(abs(m.x-(e->>'x')::int),abs(m.y-(e->>'y')::int))>2 then continue;end if;
  amount:=case when e->>'boss'='true' or e->>'elite'='true' then ceil((e->>'max')::int*.10)::int else hp end;
  e:=e||jsonb_build_object('hp',greatest(0,hp-amount),'contributors',
   coalesce(e->'contributors','{}')||jsonb_build_object(m.character_id::text,true));
  es:=jsonb_set(es,array[i::text],e);
  if (e->>'hp')::int=0 then
   perform online_floor_kill(m.room_id,4,m.character_id,e);
   s:=online_storm_after_kill(s,e,stamp);
  end if;
 end loop;
 perform online_storm_save(m.room_id,s||jsonb_build_object('enemies',es,'blasts',
  jsonb_build_array(jsonb_build_object('at',stamp,'x',m.x,'y',m.y,'floor',4,'actor',m.character_id))));
end$$;

-- The public SUPER action checks the account before calling this floor-specific helper.
create function public.online_storm_boss_test_warp(m online_adventure_members) returns void
language plpgsql set search_path=public,pg_temp as $$
declare
 cfg jsonb:=online_storm_plan();s jsonb;target record;
 px int:=(cfg#>>'{bossPad,x}')::int;py int:=(cfg#>>'{bossPad,y}')::int;
begin
 perform pg_advisory_xact_lock(hashtextextended('online-room:'||m.room_id::text,0));
 select * into m from online_adventure_members where id=m.id and floor=4 and finished_at is null for update;
 if not found then raise exception 'ダンジョン内で使用してください。';end if;
 if not exists(select 1 from online_characters where id=m.character_id and hp>0) then
  raise exception '復活してから使用してください。';
 end if;
 s:=online_storm_state(m.room_id);
 if s#>>'{bossEncounter,phase}' in ('opening','battle') then raise exception '戦闘・演出中は使用できません。';end if;
 if s#>>'{bossEncounter,phase}'='cleared' then raise exception 'すでにこのボスは討伐済みです。';end if;
 s:=s||jsonb_build_object('stormMidbossDown',true,'stormGateOpen',true,'enemies',coalesce((
  select jsonb_agg(enemy order by ordinal) from jsonb_array_elements(s->'enemies') with ordinality e(enemy,ordinal)
  where enemy->>'id'<>'storm_roc'
 ),'[]'::jsonb));
 select cell.x,cell.y into target
 from (values(px,py+1,0),(px-1,py+1,1),(px+1,py+1,2),(px-1,py,3),(px+1,py,4)) cell(x,y,priority)
 where not online_storm_blocked(cfg,s,cell.x,cell.y) and not online_snow_enemy_at(s,cell.x,cell.y)
  and not online_storm_occupied(m.room_id,m.character_id,cell.x,cell.y)
 order by cell.priority limit 1;
 if not found then raise exception 'ボス部屋の転送先が埋まっています。';end if;
 perform online_storm_save(m.room_id,s);
 update online_adventure_members set x=target.x,y=target.y,dir='up' where id=m.id;
 update online_presence set dir='up',seen_at=clock_timestamp() where character_id=m.character_id;
 perform online_explore_step(m.room_id,4,target.x,target.y,cfg);
end$$;

-- The entry crystal and recall both use the new floor's entrance.
create function public.online_storm_at_entrance(px int,py int) returns boolean
language sql stable set search_path=public,pg_temp as $$
 select exists(select 1 from jsonb_array_elements(online_storm_plan()->'props') p
  where p->>'id'='entry_crystal' and abs(px-(p->>'x')::int)+abs(py-(p->>'y')::int)<=2)
$$;

-- Keep floor-specific state behind the existing authenticated operations.
create or replace function public.online_board_room_floor(s jsonb) returns int
language sql immutable as $$
 select case when s->'discovered' ? 'depth4' then 4 when s->'discovered' ? 'depth3' then 3
  when s->'discovered' ? 'depth2' then 2 else 1 end
$$;

do $migration$
declare d text;original text;hook text;proc regprocedure;
begin
 for proc in select oid::regprocedure from pg_proc where pronamespace='public'::regnamespace
  and proname in ('online_dungeon_walk','online_combat_pulse','online_motion_state','online_frame_blocked',
   'online_adventure_blocked','online_floor_kill','online_world_adventures','online_world_pre_worn_gear',
   'online_world_v7','online_magma_interact','online_board_listing','online_adventure_board')
 loop
  d:=replace(pg_get_functiondef(proc),chr(13),'');original:=d;
  case (select proname::text from pg_proc where oid=proc::oid)
   when 'online_dungeon_walk' then
    hook:='if m.floor=3 then return online_magma_walk(m,p,session,seq,payload);end if;';
    d:=replace(d,hook,hook||'if m.floor=4 then return online_storm_walk(m,p,session,seq,payload);end if;');
   when 'online_combat_pulse' then
    hook:='if m.floor=3 then perform online_magma_tick(m.room_id);';
    d:=replace(d,hook,'if m.floor=4 then perform online_storm_tick(m.room_id);els'||hook);
   when 'online_motion_state' then
    hook:='elsif m.floor=3 then s:=online_magma_state(m.room_id)';
    d:=replace(d,hook,$new$elsif m.floor=4 then s:=online_storm_state(m.room_id)||jsonb_build_object('messages',coalesce(s->'messages','[]'));
       m.rail_gates:='{}';
  $new$||hook);
   when 'online_frame_blocked' then
    hook:='elsif f=3 then return online_magma_blocked_at(px,py,s);';
    d:=replace(d,hook,'elsif f=4 then return online_storm_blocked_at(px,py,s);'||hook);
   when 'online_adventure_blocked' then
    hook:='when f=3 then online_magma_blocked_at(px,py,s) else';
    d:=replace(d,hook,'when f=4 then online_storm_blocked_at(px,py,s) '||hook);
   when 'online_floor_kill' then
    d:=replace(d,'if floor_no not in(1,2,3) then return;end if;','if floor_no not in(1,2,3,4) then return;end if;');
    d:=replace(d,'if floor_no=3 then reward:=online_magma_gear(false);',
     'if floor_no=4 then reward:=online_storm_gear(false);elsif floor_no=3 then reward:=online_magma_gear(false);');
    d:=replace(d,'amount int:=case when boss and floor_no=3 then 500',
     'amount int:=case when boss and floor_no=4 then 650 when boss and floor_no=3 then 500');
   when 'online_world_adventures' then
    -- Attack loads its snapshot on a new line. The inline wait branch is patched separately.
    hook:=$regex$\mif member[.]floor=3 then$regex$||chr(10)||
      $regex$[[:blank:]]*s:=online_magma_state[(]member[.]room_id[)];$regex$;
    if d !~ hook then raise exception 'Storm attack snapshot hook missing';end if;
    d:=regexp_replace(d,hook,$new$if member.floor=4 then
      s:=online_storm_state(member.room_id);
      if s#>>'{bossEncounter,phase}'='opening' and online_magma_in_area(online_storm_plan()->'arena',member.x,member.y)
      then raise exception '登場演出中は行動できません。';end if;
     els\&$new$);
    d:=replace(d,'if member.floor=3 then s:=online_magma_state(member.room_id);end if;',
     'if member.floor=4 then s:=online_storm_state(member.room_id);elsif member.floor=3 then s:=online_magma_state(member.room_id);end if;');
    d:=replace(d,'if member.floor=3 then s:=online_magma_after_kill(s,enemy,online_adventure_now_ms());end if;',
     'if member.floor=4 then s:=online_storm_after_kill(s,enemy,online_adventure_now_ms());elsif member.floor=3 then s:=online_magma_after_kill(s,enemy,online_adventure_now_ms());end if;');
    d:=replace(d,$old$if member.floor=3 and action in ('attack','skill','wait') then perform online_magma_save(room.id,s);$old$,
     $new$if member.floor=4 and action in ('attack','skill','wait') then perform online_storm_save(room.id,s);
     elsif member.floor=3 and action in ('attack','skill','wait') then perform online_magma_save(room.id,s);$new$);
    d:=replace(d,'if member.floor=3 then perform online_magma_tick(member.room_id);',
     'if member.floor=4 then perform online_storm_tick(member.room_id);elsif member.floor=3 then perform online_magma_tick(member.room_id);');
    if position('online_storm_state(member.room_id)' in d)=0 or position('online_storm_after_kill' in d)=0
       or position('perform online_storm_save' in d)=0
    then raise exception 'Storm combat hooks missing';end if;
   when 'online_world_pre_worn_gear' then
    hook:=$old$if m.floor<>1 then$old$;
    d:=replace(d,hook,$new$if m.floor=4 then
     if coalesce((auth.jwt()->>'is_anonymous')::boolean,true) then raise exception 'スーパーアカウント専用です。';end if;
     perform online_storm_boss_test_warp(m);
     return online_world_pre_boss_test_warp('poll','{}');
    end if;$new$||hook);
   when 'online_world_v7' then
    hook:='elsif m.floor=3 then cx:=33;cy:=47;end if;';
    d:=replace(d,hook,
     $new$elsif m.floor=3 then cx:=33;cy:=47;
   elsif m.floor=4 then
    select (value->>'x')::int,(value->>'y')::int into cx,cy
    from jsonb_array_elements(online_storm_plan()->'props') where value->>'id'='entry_crystal';
   end if;$new$);
   when 'online_magma_interact' then
    hook:=$old$update online_presence set location='town',seen_at=clock_timestamp() where character_id=m.character_id;$old$;
    d:=replace(d,hook,$new$
  update online_adventure_rooms r set snapshot=jsonb_set(r.snapshot,'{discovered}',
    coalesce(r.snapshot->'discovered','[]')||'["depth4"]'::jsonb)
  where r.id=m.room_id and not coalesce(r.snapshot->'discovered'?'depth4',false);
  perform online_storm_enter(m.id);
  update online_presence set seen_at=clock_timestamp() where character_id=m.character_id;$new$);
   when 'online_board_listing' then
    hook:='if r.recruit_floor=3 then';
    d:=replace(d,hook,$new$if r.recruit_floor=4 then
     select snapshot#>>'{bossEncounter,phase}' into phase from online_adventure_storm where room_id=r.id;
    els$new$||hook);
    d:=replace(d,$old$r.recruit_floor=3 and phase='cleared'$old$,$new$r.recruit_floor in (3,4) and phase='cleared'$new$);
   when 'online_adventure_board' then
    d:=replace(d,$old$'completed',exists(select 1 from online_adventure_magma f$old$,
     $new$'completed',exists(select 1 from online_adventure_storm f$new$);
  end case;
  if d=original then raise exception 'Could not install storm hook for %',proc;end if;
  execute d;
 end loop;

 select oid::regprocedure into strict proc from pg_proc where pronamespace='public'::regnamespace
  and proname like 'online_world%' and position('perform online_magma_interact(m,' in prosrc)>0;
 d:=replace(pg_get_functiondef(proc),chr(13),'');original:=d;
 d:=replace(d,$old$(target_floor=3 or p.location='dungeon' and m.floor in (2,3))$old$,
  $new$(target_floor in (3,4) or p.location='dungeon' and m.floor in (2,3,4))$new$);
 d:=replace(d,'or m.floor=3 and abs(m.x-33)+abs(m.y-47)>2)',
  'or m.floor=3 and abs(m.x-33)+abs(m.y-47)>2 or m.floor=4 and not online_storm_at_entrance(m.x,m.y))');
 hook:='if target_floor=3 then';
 d:=replace(d,hook,$new$
   if p.location='dungeon' and m.floor=4 then
    s:=online_storm_state(rid);
    if online_magma_in_area(online_storm_plan()->'arena',m.x,m.y) and
     (s#>>'{bossEncounter,phase}'='opening' or s#>>'{bossEncounter,phase}'='battle' and
      (action in ('room_return','room_finish','room_teleport','room_enter') or action='use_item' and payload->>'kind'='warp'))
    then raise exception 'ボス戦中はここから移動できません。';end if;
    if action='interact' or action='room_stairs' then
     perform online_storm_interact(m,case when action='room_stairs' then 'storm_exit' else payload->>'id' end);
     action:='poll';payload:='{}';
    elsif action='use_item' and payload->>'kind'='dynamite' then
     perform online_storm_dynamite(m);action:='poll';payload:='{}';
    elsif action='move' then
     perform online_storm_walk(m,p,gen_random_uuid(),1,jsonb_build_object('steps',jsonb_build_array(payload)));
     action:='poll';payload:='{}';
    end if;
   end if;
   if target_floor=4 then
    if p.location not in ('town','dungeon') then raise exception '町かダンジョンから開始してください。';end if;
    if p.location='dungeon' and (m.floor=2 and abs(m.x-35)+abs(m.y-68)>2
     or m.floor=1 and abs(m.x-49)+abs(m.y-74)>2
     or m.floor=3 and abs(m.x-33)+abs(m.y-47)>2
     or m.floor=4 and not online_storm_at_entrance(m.x,m.y))
    then raise exception '入口クリスタルの近くで操作してください。';end if;
    if not exists(select 1 from online_adventure_rooms where id=rid and snapshot->'discovered'?'depth4')
    then raise exception 'その層にはまだ到達していません。';end if;
    if p.location='town' and abs(p.x-3)+abs(p.y-9)>3
    then raise exception '町の冒険掲示板に近づいてください。';end if;
    perform online_storm_enter(m.id);
    update online_presence set location='dungeon',seen_at=clock_timestamp() where user_id=auth.uid();
    action:='poll';payload:='{}';
   els$new$||hook);
 d:=replace(d,$old$elsif result#>>'{adventure,floor}'='3' then$old$,
  $new$elsif result#>>'{adventure,floor}' in ('3','4') then$new$);
 if d=original or position('perform online_storm_enter' in d)=0 or position('perform online_storm_interact' in d)=0
 then raise exception 'Storm world routes missing';end if;
 execute d;

 select oid::regprocedure into strict proc from pg_proc where pronamespace='public'::regnamespace and proname like 'online_world%'
  and position($hook$quantity:=coalesce((c.inventory->>'warp')$hook$ in prosrc)>0;
 d:=replace(pg_get_functiondef(proc),chr(13),'');original:=d;
 hook:=$old$quantity:=coalesce((c.inventory->>'warp')::int,0);$old$;
 d:=replace(d,hook,$new$if m.floor=4 then
   s:=online_storm_state(m.room_id);
   if online_magma_in_area(online_storm_plan()->'arena',m.x,m.y) and s#>>'{bossEncounter,phase}' in ('opening','battle')
   then raise exception 'ボス戦中はここから移動できません。';end if;
  end if;$new$||hook);
 d:=replace(d,'when m.floor=3 then 33 else 5 end;',
  $new$when m.floor=3 then 33 when m.floor=4 then (online_storm_plan()#>>'{spawn,x}')::int else 5 end;$new$);
 d:=replace(d,'when m.floor=3 then 46 else 8 end;',
  $new$when m.floor=3 then 46 when m.floor=4 then (online_storm_plan()#>>'{spawn,y}')::int else 8 end;$new$);
 d:=replace(d,'and not(m.floor in(1,3) and exists','and not(m.floor in(1,3,4) and exists');
 d:=replace(d,'elsif m.floor=3 then perform online_explore_step(m.room_id,3,spot.x,spot.y,online_magma_plan());end if;',
  $new$elsif m.floor=3 then perform online_explore_step(m.room_id,3,spot.x,spot.y,online_magma_plan());
   elsif m.floor=4 then perform online_explore_step(m.room_id,4,spot.x,spot.y,online_storm_plan());end if;$new$);
 if d=original or position('online_storm_plan()' in d)=0 then raise exception 'Storm recall route missing';end if;
 execute d;
end$migration$;

alter table public.online_adventure_rooms drop constraint online_adventure_rooms_recruit_floor_check;
alter table public.online_adventure_rooms add constraint online_adventure_rooms_recruit_floor_check check(recruit_floor between 1 and 4);

do $$declare f record;begin
 for f in select oid::regprocedure as signature from pg_proc
  where pronamespace='public'::regnamespace and proname like 'online_storm_%'
 loop execute format('revoke all on function %s from public,anon,authenticated',f.signature);end loop;
end$$;

notify pgrst,'reload schema';
commit;
