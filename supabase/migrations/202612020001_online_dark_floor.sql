begin;
set local lock_timeout = '5s';

-- The final floor saves its own combat and per-player loot separately.
create table public.online_adventure_dark (
 room_id uuid primary key references public.online_adventure_rooms(id) on delete cascade,
 snapshot jsonb not null
);
alter table public.online_adventure_dark enable row level security;
revoke all on public.online_adventure_dark from public,anon,authenticated;

insert into public.online_adventure_config (id,data) values ('floor5',$layout$
{
  "width": 70,
  "height": 60,
  "spawn": {"x":35,"y":53},
  "arena": {"x":22,"y":3,"w":27,"h":15},
  "rows": [
    "MMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMM",
    "MMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMM",
    "MMMMMMMMMMMMMMMMMMMMMMMM#######################MMMMMMMMMMMMMMMMMMMMMMM",
    "MMMMMMMMMMMMMMMMMMMMM####AAAAAAAAAAAAAAAAAAAAA####MMMMMMMMMMMMMMMMMMMM",
    "MMMMMMMMMMMMMMMMMMMMM##A#AAAAAAAAAAAAAAAAAAAAA#A##MMMMMMMMMMMMMMMMMMMM",
    "MMMMMMMMMMMMMMMMMMMMM##A#AMMAAMMAAAAAAAAMMAMMA#A##MMMMMMMMMMMMMMMMMMMM",
    "MMMMMMMMMMMMMMMMMMMMM##AAAAAAAAAAAAAAAAAAAAAAAAA##MMMMMMMMMMMMMMMMMMMM",
    "MMMMMMMMMMMMMMMMMMMMM##AAAAAAAAAAAAAAAAAAAAAAAAA##MMMMMMMMMMMMMMMMMMMM",
    "MMMMMMMMMMMMMMMMMMMMM##AAAAAAAAMAAAAAAAAAAAAAAAA##MMMMMMMMMMMMMMMMMMMM",
    "MMMMMMMMMMMMMMMMMMMMM##AAAAAAAAMAAAAAAAAAAAAAAAA##MMMMMMMMMMMMMMMMMMMM",
    "MMMMMMMMMMMMMMMMMMMMM##AAMMAAAAAAAAAAAAMAAAAMMAA##MMMMMMMMMMMMMMMMMMMM",
    "MMMMMMMMMMMMMMMMMMMMM##AAAAAAAAAAAAAAAAMAAAAAAAA##MMMMMMMMMMMMMMMMMMMM",
    "MMMMMMMMMMMMMMMMMMMMM####AAAAAAAAAAAAAAAAAAAAA####MMMMMMMMMMMMMMMMMMMM",
    "MMMMMMMMMMMMMMMMMMMMM####AAAAAAAAAAAAAAAAAAAAA####MMMMMMMMMMMMMMMMMMMM",
    "MMMMMMMMMMMMMMMMMMMMM##AAAAAA##AAAAAAAAA##AAAAAA##MMMMMMMMMMMMMMMMMMMM",
    "MMMMMMMMMMMMMMMMMMMMM##AAAAAA##AAAAAAAAA##AAAAAA##MMMMMMMMMMMMMMMMMMMM",
    "MMMMMMMMMMMMMMMMMMMMM##AAAAAAAAAAAAAAAAAAAAAAAAA##MMMMMMMMMMMMMMMMMMMM",
    "MMMMMM.MMMMMMMMMMMMMM#####AAAAAAAAAAAAAAAAAAA#####MMMMMMMMMMMM...MMMMM",
    "MMMMMM.MMMMMMMMMMMMMM#############RRR#############MMMMMMMMMMMMMM.MMMMM",
    "MMMMMM.MM..############MMMMMMMMM##...##MMMMMMMMMMMMMMMMMMMMMMMMM.MMMMM",
    "MMMMMM..............##############...#######################..PPPMMMMM",
    "MMMMMMMMM...........###########VVVVVVVVV####################..PPPMMMMM",
    "MMMMMMMMM##VVVVVVVV############VVVVVV##V###########VVVVVVVPPPPPPPMMMMM",
    "MMMMMMMMM#.VVVVVV#VVV#........#VVVVVVVVV###...#####VV##VVVPPPPMMMMMMMM",
    "MMMMMMMMM#.VVVV###VVV#........#VV##VVVVV###........VV##VVVVV#MMMMMMMMM",
    "MMMMMMMMM#.VVVVVVVVVV....######VVVVVVVVV###........VVVVVV#VV#MMMMMMMMM",
    "MMMMMMMMM#.V#VVVVVVVV......#######.....PPPPPP.P.###VVVVVVVVV#MMMMMMMMM",
    "MMMMMMMMM#.V#VVVVVV........##########..PPPPPP.P.###VVVV#VVVV.MMMMMMMMM",
    "MMMMMMMMM#....#...#######..##########.........P.###VVVV#VVVV.MMMMMMMMM",
    "MMMMMMMM##....#...#######.PPPPP..#####...#####P....VVVVVVVVV.MMMM..MMM",
    "MMMMMMMM##....PPPPPP##....PPPPP..#####...#####........#VVVVV.###M..MMM",
    "MMMMMMMM##...##...P###...#####...####....##################..###M..MMM",
    "MMMMMMMM##...##..#P##BBBBB####...#...........#######..........##M.MMMM",
    "MMMMMMMM##...##..#P##BBBBB####...PPPPPP......#######..###..PP..PPPMMMM",
    "MMMMMMMM##......BBPBBBBBBMM###.MM#...###......###.##.......PP..PPPMMMM",
    "MMMMMMMM##...###BBB##BBBBB####...#..PPPPPP..........MMMMM##PP..#MMMMMM",
    "MMMMMMMM##......BBB##BBBBB########...#######........MMMMM##PP..#MMMMMM",
    "MMMMMMMM##......BBBBBBBBBB########...#######....MM..MMMMM####.M#MMMMMM",
    "MMMMMMMM##...###BBBBBBBBBBBB######...########PPPP...MMMMM####.M#MMMMMM",
    "MMMMMMMM#....###BBBBBBBB##BB######..............##.............#MMMMMM",
    "MMMMMMM......###BBBBBBBBBBMM##..#....MM.........###....##PPPPP.#MMMMMM",
    "MMMMMMM.##...########..BBBBB##..#...............#........PPPPP.PPPPMMM",
    "MMMMMMM.##....................###.......###....PP..............PPPPMMM",
    "MMMMMM..#####...........PPP...##...............PP......#########MM.MMM",
    "MMMMMMMM################PPP..................MMPP.M....#########MM.MMM",
    "MMMMMMMMMMMMMMM##################PPPPP#########PP......###MMMMMM...MMM",
    "MMMMMMMMMMMMMMMMMMMMMMMMMMMMMMM##PPPPP####.....PP##......#MMMMMMMMMMMM",
    "MMMMMMMMMMMMMMMMMMMMMMMMMMMMMMM##PPPPP####...............#MMMMMMMMMMMM",
    "MMMMMMMMMMMMMMMMMMMMMMMMMMMMMMM##PPPPP##M###########.....#MMMMMMMMMMMM",
    "MMMMMMMMMMMMMMMMMMMMMMMMMMM######HHHHH############.PP....#MMMMMMMMMMMM",
    "MMMMMMMMMMMMMMMMMMMMMMMMMMM###HHHHHHHHHHHH########.PP#####MMMMMMMMMMMM",
    "MMMMMMMMMMMMMMMMMMMMMMMMMMM#HHHHHHHHHHHHHHHH#MMMMM.PPMMMMMMMMMMMMMMMMM",
    "MMMMMMMMMMMMMMMMMMMMMMMMMMM#HHHHHHHHHHHHHHHH#MMMMM.PP...MMMMMMMMMMMMMM",
    "MMMMMMMMMMMMMMMMMMMMMMMMMMM#HHHHHHHHHHHHHHHH#MMMMM........MMMMMMMMMMMM",
    "MMMMMMMMMMMMMMMMMMMMMMMMMMM#HHHHHHHHHHHHHHHH#MMMMMMMMMMMMMMMMMMMMMMMMM",
    "MMMMMMMMMMMMMMMMMMMMMMMMMMM#HHHHHHHHHHHHHHHH#MMMMMMMMMMMMMMMMMMMMMMMMM",
    "MMMMMMMMMMMMMMMMMMMMMMMMMMM#HHHHHHHHHHHHHHHH#MMMMMMMMMMMMMMMMMMMMMMMMM",
    "MMMMMMMMMMMMMMMMMMMMMMMMMMM###HHHHHHHHHHHH###MMMMMMMMMMMMMMMMMMMMMMMMM",
    "MMMMMMMMMMMMMMMMMMMMMMMMMMM##################MMMMMMMMMMMMMMMMMMMMMMMMM",
    "MMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMMM"
  ],
  "areas": [
    {"id":"entry","name":"黒曜の拠点","x":27,"y":49,"w":18,"h":10,"sign":{"x":35,"y":51}},
    {"id":"south","name":"沈黙の回廊","x":24,"y":40,"w":23,"h":9,"sign":{"x":35,"y":42}},
    {"id":"west_lower","name":"追憶の地下墓所","x":6,"y":28,"w":21,"h":17,"sign":{"x":13,"y":40}},
    {"id":"warden","name":"封印守の間","x":15,"y":31,"w":17,"h":15,"sign":{"x":22,"y":35}},
    {"id":"west","name":"西の封印廊","x":9,"y":19,"w":16,"h":11,"sign":{"x":19,"y":23.4}},
    {"id":"north","name":"北の封印廊","x":28,"y":19,"w":13,"h":11,"sign":{"x":39,"y":23}},
    {"id":"east","name":"東の封印廊","x":50,"y":20,"w":13,"h":15,"sign":{"x":53,"y":29.6}},
    {"id":"east_lower","name":"落日の礼拝堂","x":40,"y":30,"w":27,"h":24,"sign":{"x":53,"y":41.8}},
    {"id":"gate","name":"冥王の大門","x":32,"y":18,"w":7,"h":4,"sign":{"x":35,"y":20}},
    {"id":"arena","name":"冥王の玉座","x":21,"y":3,"w":29,"h":15,"sign":{"x":35,"y":5.5}}
  ],
  "props": [
    {"id":"entry_crystal","kind":"portal","x":35,"y":55,"size":80},
    {"id":"dark_hearth","kind":"hearth","x":39,"y":53,"size":76},
    {"id":"dark_seal_west","kind":"seal","x":14,"y":25,"size":72},
    {"id":"dark_seal_east","kind":"seal","x":55,"y":26,"size":72},
    {"id":"dark_seal_north","kind":"seal","x":35,"y":23,"size":72},
    {"id":"dark_gate","kind":"gate","x":35,"y":18},
    {"id":"dark_start","kind":"start","x":35,"y":16},
    {"id":"dark_brazier_nw","kind":"brazier","x":27,"y":7,"size":66},
    {"id":"dark_brazier_ne","kind":"brazier","x":43,"y":7,"size":66},
    {"id":"dark_brazier_sw","kind":"brazier","x":27,"y":13,"size":66},
    {"id":"dark_brazier_se","kind":"brazier","x":43,"y":13,"size":66},
    {"id":"dark_chest_burial_vault","kind":"chest","x":6,"y":43,"size":43,"chestType":"common"},
    {"id":"dark_chest_sealed_scriptorium","kind":"chest","x":6,"y":17,"size":43,"chestType":"rare"},
    {"id":"dark_chest_iron_gallery","kind":"chest","x":24,"y":23,"size":43,"chestType":"common"},
    {"id":"dark_chest_watch_cistern","kind":"chest","x":26,"y":42,"size":43,"chestType":"common"},
    {"id":"dark_chest_dark_artery","kind":"chest","x":43,"y":32,"size":43,"chestType":"common"},
    {"id":"dark_chest_west_annex","kind":"chest","x":11,"y":32,"size":43,"chestType":"common"},
    {"id":"dark_chest_widow_ledge","kind":"chest","x":62,"y":17,"size":43,"chestType":"common"},
    {"id":"dark_chest_riven_stairs","kind":"chest","x":66,"y":29,"size":43,"chestType":"common"},
    {"id":"dark_chest_forgotten_vestry","kind":"chest","x":64,"y":45,"size":43,"chestType":"rare"},
    {"id":"dark_chest_lost_quarry","kind":"chest","x":57,"y":53,"size":43,"chestType":"common"},
    {"id":"dark_chest_occult_aisle","kind":"chest","x":48,"y":29,"size":43,"chestType":"common"},
    {"id":"dark_exit","kind":"stairs","x":35,"y":4,"size":88},
    {"id":"dark_reward","kind":"chest","x":39,"y":8,"size":62,"chestType":"rare"}
  ],
  "effectPanels": [
    {"id":"dark_panel_speed","kind":"speed_up","x":32,"y":52},
    {"id":"dark_panel_warden_heal","kind":"heal","x":24,"y":36},
    {"id":"dark_panel_arena_heal","kind":"heal","x":39,"y":15}
  ],
  "gate": {"x":34,"y":18,"w":3,"h":1},
  "bossPad": {"x":35,"y":16},
  "boss": {"id":"dark_lord","key":"dark_lord","name":"ダークロード","x":35,"y":8,"max":1280,"hp":1280,"atk":40,"def":15,"dir":"down","moveIntervalMs":285,"attackIntervalMs":1380,"boss":true},
  "seals": [{"id":"dark_seal_west","x":14,"y":25},{"id":"dark_seal_east","x":55,"y":26},{"id":"dark_seal_north","x":35,"y":23}],
  "braziers": [{"id":"dark_brazier_nw","x":27,"y":7},{"id":"dark_brazier_ne","x":43,"y":7},{"id":"dark_brazier_sw","x":27,"y":13},{"id":"dark_brazier_se","x":43,"y":13}],
  "enemies": [
    {"id":"dark_wraith_1","key":"dark_wraith","name":"黒霧のレイス","x":34,"y":46,"max":79,"hp":79,"atk":20,"def":4,"dir":"down","moveIntervalMs":176,"attackIntervalMs":760},
    {"id":"dark_hound_2","key":"dark_hound","name":"冥府の猟犬","x":37,"y":43,"max":92,"hp":92,"atk":23,"def":6,"dir":"down","moveIntervalMs":173,"attackIntervalMs":870},
    {"id":"dark_knight_3","key":"dark_knight","name":"黒曜の衛兵","x":28,"y":43,"max":138,"hp":138,"atk":28,"def":12,"dir":"down","moveIntervalMs":338,"attackIntervalMs":1180},
    {"id":"dark_wraith_4","key":"dark_wraith","name":"黒霧のレイス","x":17,"y":42,"max":79,"hp":79,"atk":20,"def":4,"dir":"down","moveIntervalMs":176,"attackIntervalMs":760},
    {"id":"dark_hound_5","key":"dark_hound","name":"冥府の猟犬","x":11,"y":35,"max":92,"hp":92,"atk":23,"def":6,"dir":"down","moveIntervalMs":173,"attackIntervalMs":870},
    {"id":"dark_knight_6","key":"dark_knight","name":"黒曜の衛兵","x":18,"y":37,"max":138,"hp":138,"atk":28,"def":12,"dir":"down","moveIntervalMs":338,"attackIntervalMs":1180},
    {"id":"dark_wraith_7","key":"dark_wraith","name":"黒霧のレイス","x":16,"y":31,"max":79,"hp":79,"atk":20,"def":4,"dir":"down","moveIntervalMs":176,"attackIntervalMs":760},
    {"id":"dark_knight_8","key":"dark_knight","name":"黒曜の衛兵","x":22,"y":34,"max":138,"hp":138,"atk":28,"def":12,"dir":"down","moveIntervalMs":338,"attackIntervalMs":1180},
    {"id":"dark_hound_9","key":"dark_hound","name":"冥府の猟犬","x":23,"y":32,"max":92,"hp":92,"atk":23,"def":6,"dir":"down","moveIntervalMs":173,"attackIntervalMs":870},
    {"id":"dark_wraith_10","key":"dark_wraith","name":"黒霧のレイス","x":18,"y":26,"max":79,"hp":79,"atk":20,"def":4,"dir":"down","moveIntervalMs":176,"attackIntervalMs":760},
    {"id":"dark_hound_11","key":"dark_hound","name":"冥府の猟犬","x":16,"y":22,"max":92,"hp":92,"atk":23,"def":6,"dir":"down","moveIntervalMs":173,"attackIntervalMs":870},
    {"id":"dark_wraith_12","key":"dark_wraith","name":"黒霧のレイス","x":26,"y":27,"max":79,"hp":79,"atk":20,"def":4,"dir":"down","moveIntervalMs":176,"attackIntervalMs":760},
    {"id":"dark_knight_13","key":"dark_knight","name":"黒曜の衛兵","x":31,"y":31,"max":138,"hp":138,"atk":28,"def":12,"dir":"down","moveIntervalMs":338,"attackIntervalMs":1180},
    {"id":"dark_wraith_14","key":"dark_wraith","name":"黒霧のレイス","x":35,"y":26,"max":79,"hp":79,"atk":20,"def":4,"dir":"down","moveIntervalMs":176,"attackIntervalMs":760},
    {"id":"dark_hound_15","key":"dark_hound","name":"冥府の猟犬","x":36,"y":22,"max":92,"hp":92,"atk":23,"def":6,"dir":"down","moveIntervalMs":173,"attackIntervalMs":870},
    {"id":"dark_knight_16","key":"dark_knight","name":"黒曜の衛兵","x":43,"y":25,"max":138,"hp":138,"atk":28,"def":12,"dir":"down","moveIntervalMs":338,"attackIntervalMs":1180},
    {"id":"dark_hound_17","key":"dark_hound","name":"冥府の猟犬","x":51,"y":26,"max":92,"hp":92,"atk":23,"def":6,"dir":"down","moveIntervalMs":173,"attackIntervalMs":870},
    {"id":"dark_wraith_18","key":"dark_wraith","name":"黒霧のレイス","x":59,"y":28,"max":79,"hp":79,"atk":20,"def":4,"dir":"down","moveIntervalMs":176,"attackIntervalMs":760},
    {"id":"dark_knight_19","key":"dark_knight","name":"黒曜の衛兵","x":57,"y":32,"max":138,"hp":138,"atk":28,"def":12,"dir":"down","moveIntervalMs":338,"attackIntervalMs":1180},
    {"id":"dark_wraith_20","key":"dark_wraith","name":"黒霧のレイス","x":53,"y":32,"max":79,"hp":79,"atk":20,"def":4,"dir":"down","moveIntervalMs":176,"attackIntervalMs":760},
    {"id":"dark_hound_21","key":"dark_hound","name":"冥府の猟犬","x":60,"y":39,"max":92,"hp":92,"atk":23,"def":6,"dir":"down","moveIntervalMs":173,"attackIntervalMs":870},
    {"id":"dark_knight_22","key":"dark_knight","name":"黒曜の衛兵","x":50,"y":39,"max":138,"hp":138,"atk":28,"def":12,"dir":"down","moveIntervalMs":338,"attackIntervalMs":1180},
    {"id":"dark_hound_23","key":"dark_hound","name":"冥府の猟犬","x":52,"y":47,"max":92,"hp":92,"atk":23,"def":6,"dir":"down","moveIntervalMs":173,"attackIntervalMs":870},
    {"id":"dark_wraith_24","key":"dark_wraith","name":"黒霧のレイス","x":56,"y":48,"max":79,"hp":79,"atk":20,"def":4,"dir":"down","moveIntervalMs":176,"attackIntervalMs":760},
    {"id":"dark_hound_25","key":"dark_hound","name":"冥府の猟犬","x":46,"y":40,"max":92,"hp":92,"atk":23,"def":6,"dir":"down","moveIntervalMs":173,"attackIntervalMs":870},
    {"id":"dark_wraith_26","key":"dark_wraith","name":"黒霧のレイス","x":61,"y":23,"max":79,"hp":79,"atk":20,"def":4,"dir":"down","moveIntervalMs":176,"attackIntervalMs":760},
    {"id":"dark_knight_27","key":"dark_knight","name":"黒曜の衛兵","x":65,"y":32,"max":138,"hp":138,"atk":28,"def":12,"dir":"down","moveIntervalMs":338,"attackIntervalMs":1180},
    {"id":"dark_warden","key":"dark_warden","name":"黒廟の番人","x":22,"y":37,"max":375,"hp":375,"atk":31,"def":15,"dir":"down","moveIntervalMs":301,"attackIntervalMs":1100,"elite":true}
  ],
  "decor": [
    {"x":28,"y":51,"art":"pillar"},
    {"x":42,"y":51,"art":"pillar"},
    {"x":32,"y":50,"art":"lantern"},
    {"x":38,"y":50,"art":"lantern"},
    {"x":30,"y":42,"art":"statue"},
    {"x":41,"y":42,"art":"statue"},
    {"x":19,"y":35,"art":"pillar"},
    {"x":24,"y":39,"art":"pillar"},
    {"x":13,"y":31,"art":"lantern"},
    {"x":16,"y":24,"art":"statue"},
    {"x":33,"y":24,"art":"lantern"},
    {"x":37,"y":22,"art":"statue"},
    {"x":54,"y":24,"art":"statue"},
    {"x":54,"y":33,"art":"pillar"},
    {"x":46,"y":34,"art":"lantern"},
    {"x":55,"y":40,"art":"statue"},
    {"x":25,"y":10,"art":"pillar"},
    {"x":45,"y":10,"art":"pillar"},
    {"x":25,"y":6,"art":"statue"},
    {"x":45,"y":6,"art":"statue"},
    {"x":31,"y":5,"art":"lantern"},
    {"x":40,"y":5,"art":"lantern"},
    {"x":30,"y":14,"art":"statue"},
    {"x":40,"y":14,"art":"statue"},
    {"x":35,"y":3,"art":"throne"}
  ],
  "hazards": [
    {"x":33,"y":46},
    {"x":23,"y":43},
    {"x":14,"y":30},
    {"x":29,"y":29},
    {"x":40,"y":35},
    {"x":60,"y":40},
    {"x":62,"y":22}
  ]
}
$layout$::jsonb)
on conflict(id) do update set data=excluded.data;

create function public.online_dark_plan() returns jsonb
language sql stable set search_path=public,pg_temp as $$
 select data from online_adventure_config where id='floor5'
$$;

create function public.online_dark_state(rid uuid) returns jsonb
language sql stable set search_path=public,pg_temp as $$
 select coalesce(
  (select snapshot from online_adventure_dark where room_id=rid),
  jsonb_build_object('version',1,'enemies',online_dark_plan()->'enemies',
   'keys','[]'::jsonb,'opened','[]'::jsonb,'discovered','["depth5"]'::jsonb,'events','[]'::jsonb,'messages','[]'::jsonb,
   'telegraphs','[]'::jsonb,'bossEncounter','{"phase":"waiting","at":0}'::jsonb,'darkSeals','{}'::jsonb,
   'effectPanels',coalesce(online_dark_plan()->'effectPanels','[]'::jsonb),
   'darkGateOpen',false,'darkMidbossDown',false,'darkBraziers','{}'::jsonb,'darkBossPhase',1,'darkEclipsesDone',1,'stairs',false,'seq',0,'tick',0,'trapDisabled',true)
 )
$$;

create function public.online_dark_save(rid uuid,s jsonb) returns void
language sql set search_path=public,pg_temp as $$
 insert into online_adventure_dark values(rid,s)
 on conflict(room_id) do update set snapshot=excluded.snapshot
 where online_adventure_dark.snapshot is distinct from excluded.snapshot
$$;

create function public.online_dark_blocked(cfg jsonb,s jsonb,x int,y int) returns boolean
language sql stable set search_path=public,pg_temp as $$
 select online_snow_tile(cfg,x,y) in ('#','M')
 or (online_magma_in_area(cfg->'gate',x,y) and
    (s->>'darkGateOpen' is distinct from 'true' or s#>>'{bossEncounter,phase}' in ('opening','battle')))
 or exists(select 1 from jsonb_array_elements(cfg->'props') p
  where (p->>'x')::int=x and (p->>'y')::int=y and
   (p->>'kind' in ('portal','seal','brazier','chest','hearth') and (p->>'id'<>'dark_reward' or s->>'stairs'='true') or
    p->>'kind'='stairs' and s->>'stairs'='true'))
$$;

create function public.online_dark_blocked_at(x int,y int,s jsonb) returns boolean
language sql stable set search_path=public,pg_temp as $$
 select online_dark_blocked(online_dark_plan(),s,x,y)
$$;

create function public.online_dark_occupied(rid uuid,cid uuid,px int,py int) returns boolean
language sql stable set search_path=public,pg_temp as $$
 select exists(select 1 from online_adventure_members m
  join online_presence p on p.character_id=m.character_id
  join online_characters c on c.id=m.character_id
  where m.room_id=rid and m.floor=5 and m.finished_at is null and m.character_id<>cid
   and m.x=px and m.y=py and p.location='dungeon' and p.seen_at>now()-interval '8 seconds' and c.hp>0)
$$;

create function public.online_dark_landing(cfg jsonb,s jsonb,rid uuid,cid uuid,
 out x int, out y int) language sql stable set search_path=public,pg_temp as $$
 select p.x,p.y
 from generate_series((cfg#>>'{spawn,x}')::int-2,(cfg#>>'{spawn,x}')::int+2) px(x)
 cross join generate_series((cfg#>>'{spawn,y}')::int-2,(cfg#>>'{spawn,y}')::int+2) py(y)
 cross join lateral (select px.x,py.y) p
 where not online_dark_blocked(cfg,s,p.x,p.y)
  and not online_snow_enemy_at(s,p.x,p.y) and not online_dark_occupied(rid,cid,p.x,p.y)
 order by abs(p.x-(cfg#>>'{spawn,x}')::int)+abs(p.y-(cfg#>>'{spawn,y}')::int),p.y,p.x limit 1
$$;

create function public.online_dark_enter(mid uuid) returns void
language plpgsql set search_path=public,pg_temp as $$
declare member online_adventure_members;cfg jsonb:=online_dark_plan();landing record;
begin
 select * into strict member from online_adventure_members where id=mid;
 select * into landing from online_dark_landing(cfg,online_dark_state(member.room_id),member.room_id,member.character_id);
 if landing.x is null then raise exception '転送先が混み合っています。';end if;
 update online_adventure_members set floor=5,x=landing.x,y=landing.y,dir='down',rail_trip=null where id=mid;
 perform online_explore_step(member.room_id,5,landing.x,landing.y,cfg);
end$$;

create function public.online_dark_gear(weapon_only boolean) returns online_catalog
language plpgsql set search_path=public,pg_temp as $$
declare item online_catalog; roll numeric:=random();
begin
 select * into item from online_catalog where category=case when weapon_only then 'weapon' else category end
  and category in ('weapon','armor','shield','necklace','gloves','boots')
  and grade=case when roll<.15 then 'A' when roll<.65 then 'B' else 'C' end
 order by random() limit 1;
 if item.key is null then return online_storm_gear(weapon_only);end if;
 return item;
end$$;

create function public.online_dark_after_kill(s jsonb,e jsonb,stamp bigint) returns jsonb
language sql immutable as $$
 select case e->>'id'
  when 'dark_warden' then s||'{"darkMidbossDown":true}'::jsonb
  when 'dark_lord' then s||jsonb_build_object('stairs',true,'telegraphs','[]'::jsonb,
    'bossEncounter',jsonb_build_object('phase','cleared','at',stamp))
  else s end
$$;

-- Phase thresholds hold at two-thirds and one-third until their attacks resolve.
create function public.online_dark_damage_limit(s jsonb,enemy jsonb,damage int) returns int
language sql immutable as $$
 select case when enemy->>'id'<>'dark_lord' or coalesce((s->>'darkEclipsesDone')::int,1)>=3 then damage
 else least(damage,greatest(0,(enemy->>'hp')::int-
  ceil((enemy->>'max')::numeric*(3-coalesce((s->>'darkEclipsesDone')::int,1))/3)::int)) end
$$;

create function public.online_dark_progress(s jsonb,enemy jsonb) returns jsonb
language sql immutable as $$
 select case when enemy->>'id'='dark_lord' and (enemy->>'hp')::int>0 then s||jsonb_build_object(
  'darkBossPhase',greatest(coalesce((s->>'darkBossPhase')::int,1),
   case when (enemy->>'hp')::int<=ceil((enemy->>'max')::numeric/3) then 3
        when (enemy->>'hp')::int<=ceil((enemy->>'max')::numeric*2/3) then 2 else 1 end))
 else s end
$$;

create function public.online_dark_safe_tiles(cfg jsonb,s jsonb,impact_at bigint) returns jsonb
language sql stable set search_path=public,pg_temp as $$
 with lit as (
  select (b->>'x')::int bx,(b->>'y')::int by
  from jsonb_array_elements(cfg->'braziers') b
  where coalesce((s#>>array['darkBraziers',b->>'id'])::bigint,0)>=impact_at
 ), tiles as (
  select distinct bx+dx as x,by+dy as y from lit
  cross join generate_series(-2,2) dx cross join generate_series(-2,2) dy
  where abs(dx)+abs(dy)<=2
 )
 select coalesce(jsonb_agg(jsonb_build_object('x',x,'y',y) order by y,x),'[]'::jsonb)
 from tiles where online_magma_in_area(cfg->'arena',x,y) and online_snow_tile(cfg,x,y) not in ('#','M')
$$;

-- An opening is permanent, so a disconnect or repeat visit cannot close the gate.
create function public.online_dark_interact(m online_adventure_members,keytext text) returns void
language plpgsql set search_path=public,pg_temp as $$
declare
 cfg jsonb:=online_dark_plan();s jsonb:=online_dark_state(m.room_id);prop jsonb;kind text;
 stamp bigint:=online_adventure_now_ms(); seals jsonb; operators jsonb; others int; worker record;
 used jsonb; roll numeric; rare boolean; gift online_catalog; gate boolean; warnings jsonb;
begin
 select value into prop from jsonb_array_elements(cfg->'props') where value->>'id'=keytext;
 if prop is null or abs(m.x-(prop->>'x')::int)+abs(m.y-(prop->>'y')::int)>2 then raise exception '対象の近くで操作してください。';end if;
 if not exists(select 1 from online_characters where id=m.character_id and hp>0) then raise exception '今は操作できません。';end if;
 kind:=prop->>'kind';
 if kind in('portal','start') then return;end if;
 if kind='seal' then
  if s->>'darkGateOpen'='true' then return;end if;
  if s->>'darkMidbossDown' is distinct from 'true' then raise exception '先に黒廟の番人を倒してください。';end if;
  seals:=coalesce(s->'darkSeals','{}')||jsonb_build_object(keytext,stamp+45000);
  operators:=coalesce(s->'darkSealOperators','{}')||jsonb_build_object(keytext,m.character_id::text);
  select count(distinct operators->>(v->>'id')) into others
  from jsonb_array_elements(cfg->'seals') v where coalesce((seals->>(v->>'id'))::bigint,0)>stamp;
  gate:=not exists(select 1 from jsonb_array_elements(cfg->'seals') v where coalesce((seals->>(v->>'id'))::bigint,0)<=stamp);
  s:=s||jsonb_build_object('darkSeals',seals,'darkSealOperators',operators,'darkGateOpen',gate);
  if gate and others>=2 then
   s:=s||'{"darkSealsSynchronized":true}'::jsonb;
   -- Give one cooperation bonus on the transition. No client can award it again.
   for worker in select distinct value::uuid as cid from jsonb_each_text(operators) where value is not null loop
    if exists(select 1 from online_adventure_members a where a.room_id=m.room_id and a.floor=5
        and a.finished_at is null and a.character_id=worker.cid) then
     perform online_give_equipment(worker.cid,online_floor_rare_item(),false);
    end if;
   end loop;
  end if;
 elsif kind='brazier' then
  if s#>>'{bossEncounter,phase}' not in ('waiting','battle') then return;end if;
  s:=s||jsonb_build_object('darkBraziers',coalesce(s->'darkBraziers','{}')||jsonb_build_object(keytext,stamp+18000));
  -- Lighting during the cast changes the server warning and the protection at impact.
  select coalesce(jsonb_agg(case when warning->>'kind'='eclipse' and stamp<(warning->>'resolvesAt')::bigint then warning||
   jsonb_build_object('safeTiles',online_dark_safe_tiles(cfg,s,(warning->>'resolvesAt')::bigint))
   else warning end order by ordinal),'[]'::jsonb)
  into warnings from jsonb_array_elements(s->'telegraphs') with ordinality t(warning,ordinal);
  s:=s||jsonb_build_object('telegraphs',warnings);
 elsif kind='hearth' then
  used:=coalesce(s->'darkHearthUsed','[]');
  if used?m.character_id::text then raise exception 'この祭壇は使用済みです。';end if;
  update online_characters set hp=online_character_hp_max(id) where id=m.character_id and hp<online_character_hp_max(id);
  if not found then raise exception '体力は満タンです。';end if;
  s:=s||jsonb_build_object('darkHearthUsed',used||jsonb_build_array(m.character_id::text));
 elsif kind='chest' then
  if keytext='dark_reward' and s->>'stairs' is distinct from 'true' then raise exception '先にダークロードを倒してください。';end if;
  used:=coalesce(s#>array['personalChests',m.character_id::text],'[]');
  if used?keytext then raise exception 'この宝箱は開封済みです。';end if;
  rare:=coalesce(prop->>'chestType'='rare',false);
  roll:=random();
  if keytext='dark_reward' or roll<(case when rare then .30 else .08 end) then
   gift:=online_dark_gear(true);perform online_give_equipment(m.character_id,gift.key,random()<.01);
  elsif roll<(case when rare then .40 else .12 end) then
   perform online_give_equipment(m.character_id,online_floor_rare_item(),false);
  else perform online_give_equipment(m.character_id,online_floor_consumable(),false);
  end if;
  s:=s||jsonb_build_object('personalChests',coalesce(s->'personalChests','{}')||
   jsonb_build_object(m.character_id::text,used||jsonb_build_array(keytext)));
 elsif kind='stairs' then
  if s->>'stairs' is distinct from 'true' then raise exception '先にダークロードを倒してください。';end if;
  update online_presence set location='town',seen_at=clock_timestamp() where character_id=m.character_id;
 end if;
 perform online_dark_save(m.room_id,s);
end$$;

create function public.online_dark_pattern(cfg jsonb,pattern int,ex int,ey int,tx int,ty int)
returns jsonb language sql stable set search_path=public,pg_temp as $$
 with direction as (
  select case when abs(tx-ex)>abs(ty-ey) then sign(tx-ex) else 0 end as dx,
         case when abs(tx-ex)>abs(ty-ey) then 0 when ty=ey then 1 else sign(ty-ey) end as dy
 ), cells as (
  select x,y,(x-ex)*dx+(y-ey)*dy as forward,abs((x-ex)*dy-(y-ey)*dx) as side
  from generate_series(ex-10,ex+10) gx(x) cross join generate_series(ey-10,ey+10) gy(y) cross join direction
  where online_magma_in_area(cfg->'arena',x,y) and online_snow_tile(cfg,x,y) not in ('#','M')
 )
 select coalesce(jsonb_agg(jsonb_build_object('x',x,'y',y) order by y,x),'[]'::jsonb)
 from cells
 where (x,y)<>(ex,ey) and case pattern
   when 0 then forward between 1 and 8 and side<=(forward+2)/2
   when 1 then (x=ex or y=ey) and abs(x-ex)+abs(y-ey)<=9
      or abs(x-ex)=abs(y-ey) and abs(x-ex)<=3
   else abs(x-tx)+abs(y-ty)<=3
 end
$$;

create function public.online_dark_tick(rid uuid) returns void
language plpgsql security definer set search_path=public,pg_temp as $$
declare
 cfg jsonb;s jsonb;prev jsonb;
 stamp bigint;last_stamp bigint;
 phase text;arena jsonb;people jsonb;enemies jsonb;
 warnings jsonb:='[]';warning jsonb;enemy jsonb;target record;step record;landing record;v jsonb;
 px int;py int;distance int;pattern int;idx int;src text;heading text;tiles jsonb;cooldown int;boss_phase int;eclipses_done int;
begin
 -- World polling skips busy rooms while dedicated movement/attack calls serialize updates.
 if not pg_try_advisory_xact_lock(hashtextextended('online-room:'||rid::text,0)) then return;end if;
 s:=online_dark_state(rid);
 stamp:=online_adventure_now_ms();
 last_stamp:=coalesce((s->>'realtimeAt')::bigint,0);
 if stamp-last_stamp<105 and not exists(select 1 from jsonb_array_elements(s->'telegraphs') due(spell)
  where (due.spell->>'resolvesAt')::bigint<=stamp) then return;end if;
 cfg:=online_dark_plan();prev:=s;
 phase:=s#>>'{bossEncounter,phase}';arena:=cfg->'arena';enemies:=s->'enemies';
 select coalesce(jsonb_agg(jsonb_build_object('id',m.character_id,'x',m.x,'y',m.y,
    'hidden',coalesce(c.invisible_until>clock_timestamp(),false))),'[]'::jsonb)
 into people from online_adventure_members m join online_presence p on p.character_id=m.character_id
 join online_characters c on c.id=m.character_id
 where m.room_id=rid and m.floor=5 and m.finished_at is null and p.location='dungeon'
  and p.seen_at>clock_timestamp()-interval '8 seconds' and c.hp>0;
 if jsonb_array_length(people)=0 and phase not in('opening','battle') then return;end if;

 for warning in select value from jsonb_array_elements(s->'telegraphs') loop
  if not exists(select 1 from jsonb_array_elements(enemies) e
    where e->>'id'=warning->>'source' and (e->>'hp')::int>0) then continue;end if;
  if (warning->>'resolvesAt')::bigint>stamp then warnings:=warnings||jsonb_build_array(warning);continue;end if;
  -- After a disconnected client returns, overdue warnings are dropped instead of stacking on that request.
  if stamp-(warning->>'resolvesAt')::bigint>2500 then continue;end if;
  if warning->>'kind'='eclipse' then
   s:=s||jsonb_build_object('darkEclipsesDone',greatest(coalesce((s->>'darkEclipsesDone')::int,1),(warning->>'bossPhase')::int));
  end if;
  for target in select p.* from jsonb_to_recordset(people) as p(id uuid,x int,y int)
   where case when warning->>'kind'='eclipse' then online_magma_in_area(arena,p.x,p.y)
      and not(warning->'safeTiles' @> jsonb_build_array(jsonb_build_object('x',p.x,'y',p.y)))
     else warning->'tiles' @> jsonb_build_array(jsonb_build_object('x',p.x,'y',p.y)) end
  loop
   update online_characters set hp=greatest(0,hp-greatest(1,(warning->>'damage')::int-online_adventure_defence(id)))
    where id=target.id and hp>0 and coalesce(invulnerable_until,'epoch')<=clock_timestamp();
  end loop;
 end loop;

 for target in select m.id,m.character_id from online_adventure_members m
  join online_characters c on c.id=m.character_id
  where m.room_id=rid and m.floor=5 and m.finished_at is null and c.hp<=0
 loop
  select * into landing from online_dark_landing(cfg,s,rid,target.character_id);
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
  select coalesce(jsonb_agg(value),'[]') into enemies from jsonb_array_elements(enemies) where value->>'id'<>'dark_lord';
  select coalesce(jsonb_agg(value),'[]') into warnings from jsonb_array_elements(warnings) where value->>'source'<>'dark_lord';
  s:=s||jsonb_build_object('bossEncounter',jsonb_build_object('phase',phase,'at',stamp),
    'darkBossPhase',1,'darkEclipsesDone',1,'darkBraziers','{}'::jsonb);
 elsif phase='opening' and stamp>=coalesce((s#>>'{bossEncounter,at}')::bigint,0)+2800 then
  phase:='battle';
  enemies:=enemies||jsonb_build_array(cfg->'boss'||jsonb_build_object('nextAttackAt',stamp+800,'nextMoveAt',stamp+950));
  s:=s||jsonb_build_object('bossEncounter',jsonb_build_object('phase',phase,'at',stamp));
 end if;

 boss_phase:=coalesce((s->>'darkBossPhase')::int,1);
 eclipses_done:=coalesce((s->>'darkEclipsesDone')::int,1);
 for idx in 0..jsonb_array_length(enemies)-1 loop
  enemy:=enemies->idx;
  if (enemy->>'hp')::int<=0 then continue;end if;
  src:=enemy->>'id';px:=(enemy->>'x')::int;py:=(enemy->>'y')::int;
  if stamp<coalesce((enemy->>'nextMoveAt')::bigint,0)
    and stamp<coalesce((enemy->>'nextAttackAt')::bigint,0) and (src<>'dark_lord' or boss_phase<=eclipses_done) then continue;end if;
  if exists(select 1 from jsonb_array_elements(warnings) t where t->>'source'=src) then continue;end if;
  select p.* into target from jsonb_to_recordset(people) p(id uuid,x int,y int,hidden boolean)
  where not p.hidden and online_magma_in_area(arena,p.x,p.y)=online_magma_in_area(arena,px,py)
   and (src='dark_lord' or abs(p.x-px)+abs(p.y-py)<=8) and p.y<(cfg#>>'{spawn,y}')::int-1
   and (src='dark_lord' or abs(p.x-px)+abs(p.y-py)<=2 or not exists(
    select 1 from generate_series(1,greatest(abs(p.x-px),abs(p.y-py))-1) sight(n)
    where online_dark_blocked(cfg,s,px+round((p.x-px)*n::numeric/greatest(abs(p.x-px),abs(p.y-py)))::int,
     py+round((p.y-py)*n::numeric/greatest(abs(p.x-px),abs(p.y-py)))::int)))
  order by abs(p.x-px)+abs(p.y-py),p.id limit 1;
  if not found then continue;end if;
  distance:=abs(target.x-px)+abs(target.y-py);
  heading:=case when abs(target.x-px)>abs(target.y-py) then (case when target.x>px then 'right' else 'left' end)
    when target.y>=py then 'down' else 'up' end;
  cooldown:=coalesce((enemy->>'attackIntervalMs')::int,1000);
  if src='dark_lord' and boss_phase>eclipses_done then
   v:=online_snow_cast(src,'黒蝕',stamp,3100,(enemy->>'atk')::int+32,'[]',3,'eclipse')||
    jsonb_build_object('arenaWide',true,'safeTiles',online_dark_safe_tiles(cfg,s,stamp+3100),'bossPhase',boss_phase);
   warnings:=warnings||jsonb_build_array(v||jsonb_build_object('dir',heading,'originX',px,'originY',py));
   enemy:=enemy||jsonb_build_object('dir',heading,'nextAttackAt',stamp+3650,'attackBeat',stamp,'target',target.id);
  elsif stamp>=coalesce((enemy->>'nextAttackAt')::bigint,0) and (src='dark_lord' and greatest(abs(target.x-px),abs(target.y-py))<=10 or distance<=1) then
   if src='dark_lord' then
    pattern:=coalesce((enemy->>'pattern')::int,0)%3;
    tiles:=online_dark_pattern(cfg,pattern,px,py,target.x,target.y);
    v:=online_snow_cast(src,(array['闇刃の薙ぎ払い','黒十字斬り','影紋爆発'])[pattern+1],stamp,
     (array[1550,1710,1690])[pattern+1]-(boss_phase-1)*120,
     (enemy->>'atk')::int+(pattern*3)+(boss_phase-1)*4,tiles,pattern,'dark');
    enemy:=enemy||jsonb_build_object('pattern',pattern+1);
    cooldown:=greatest(cooldown-(boss_phase-1)*170,(v->>'resolvesAt')::bigint-stamp+420);
   else
    v:=online_snow_cast(src,'闇の一撃',stamp,case when enemy->>'elite'='true' then 650 else 420 end,
     (enemy->>'atk')::int,jsonb_build_array(jsonb_build_object('x',target.x,'y',target.y)),0,'hit');
   end if;
   warnings:=warnings||jsonb_build_array(v||jsonb_build_object('dir',heading,'originX',px,'originY',py));
   enemy:=enemy||jsonb_build_object('dir',heading,'nextAttackAt',stamp+cooldown,'attackBeat',stamp,'target',target.id);
  elsif stamp>=coalesce((enemy->>'nextMoveAt')::bigint,0) and distance>1 then
   select cell.x,cell.y into step from (values(px+1,py),(px-1,py),(px,py+1),(px,py-1)) cell(x,y)
   where online_magma_in_area(arena,cell.x,cell.y)=online_magma_in_area(arena,px,py)
    and cell.y<(cfg#>>'{spawn,y}')::int-1 and not online_dark_blocked(cfg,s,cell.x,cell.y)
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
   enemy:=enemy||jsonb_build_object('nextMoveAt',stamp+greatest(160,coalesce((enemy->>'moveIntervalMs')::int,350)-case when src='dark_lord' then (boss_phase-1)*55 else 0 end));
  end if;
  enemies:=jsonb_set(enemies,array[idx::text],enemy);
 end loop;
 s:=s||jsonb_build_object('enemies',enemies,'telegraphs',warnings);
 if s is distinct from prev then
  perform online_dark_save(rid,s||jsonb_build_object('realtimeAt',stamp));end if;
end$$;

create function public.online_dark_walk(m online_adventure_members,p online_presence,session uuid,seq int,payload jsonb)
returns jsonb language plpgsql set search_path=public,pg_temp as $$
declare
 cfg jsonb:=online_dark_plan();s jsonb;previous jsonb;stamp timestamptz:=clock_timestamp();nowms bigint:=online_adventure_now_ms();
 credit_at timestamptz;ms int;available int;step jsonb;panel jsonb;used jsonb;path jsonb:='[]'::jsonb;ack jsonb;
 accepted int:=0;stopped boolean:=false;nx int;ny int;dx int;dy int;hazards jsonb;
begin
 perform online_dark_tick(m.room_id);
 select * into m from online_adventure_members where id=m.id;
 s:=online_dark_state(m.room_id);previous:=s;hazards:=cfg->'hazards';
 ms:=online_speed_panel_step(online_move_step_ms(m.character_id),s,m.character_id,nowms);
 credit_at:=greatest(p.moved_at,stamp-make_interval(secs=>3*ms/1000.0));
 available:=greatest(0,least(3,floor(extract(epoch from(stamp-credit_at))*1000/ms)::int));
 for step in select value from jsonb_array_elements(payload->'steps') limit available loop
  if s#>>'{bossEncounter,phase}'='opening' and online_magma_in_area(cfg->'arena',m.x,m.y) then stopped:=true;exit;end if;
  nx:=(step->>'x')::int;ny:=(step->>'y')::int;dx:=nx-m.x;dy:=ny-m.y;
  if nx is null or ny is null or abs(dx)+abs(dy)<>1 or online_dark_blocked(cfg,s,nx,ny)
    or online_snow_enemy_at(s,nx,ny) or online_dark_occupied(m.room_id,m.character_id,nx,ny)
  then stopped:=true;exit;end if;
  update online_adventure_members set x=nx,y=ny,
   dir=case when dx<0 then 'left' when dx>0 then 'right' when dy<0 then 'up' else 'down' end
   where id=m.id returning * into m;
  accepted:=accepted+1;
  path:=path||jsonb_build_array(jsonb_build_object('x',nx,'y',ny));
  perform online_explore_step(m.room_id,5,nx,ny,cfg);
  if nowms%5200<1500 and hazards @> jsonb_build_array(jsonb_build_object('x',nx,'y',ny))
   and coalesce((s#>>array['darkShocks',m.character_id::text])::bigint,0)+2600<=nowms then
   update online_characters set hp=greatest(1,hp-5) where id=m.character_id and hp>1
    and coalesce(invulnerable_until,'epoch')<=clock_timestamp();
   if found then
    s:=s||jsonb_build_object('darkShocks',coalesce(s->'darkShocks','{}')||jsonb_build_object(m.character_id::text,nowms));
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
   and s->>'darkGateOpen'='true' and s#>>'{bossEncounter,phase}'='waiting'
  then
   s:=s||jsonb_build_object('bossEncounter',jsonb_build_object('phase','opening','at',nowms));
   stopped:=true;exit;
  end if;
 end loop;
 if accepted>0 then
  update online_characters set skill_steps_remaining=greatest(0,skill_steps_remaining-accepted) where id=m.character_id and skill_steps_remaining>0;
  if s is distinct from previous then perform online_dark_save(m.room_id,s);end if;
 end if;
 update online_presence set seen_at=stamp,moved_at=case when accepted=0 then moved_at
   else credit_at+make_interval(secs=>accepted*ms/1000.0) end where user_id=p.user_id;
 ack:=jsonb_build_object('ack',jsonb_build_object('sequence',seq,'accepted',accepted,'route',path,'stopped',stopped,
   'retryAfterMs',case when available=0 then greatest(1,ms-floor(extract(epoch from(stamp-credit_at))*1000)::int) else 0 end));
 insert into online_motion_channels values(m.character_id,session,seq,ack)
 on conflict(character_id) do update set session_id=excluded.session_id,sequence=excluded.sequence,reply=excluded.reply;
 return online_motion_state(m.character_id)||ack;
end$$;

create function public.online_dark_dynamite(m online_adventure_members) returns void
language plpgsql set search_path=public,pg_temp as $$
declare s jsonb:=online_dark_state(m.room_id);cfg jsonb:=online_dark_plan();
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
  amount:=online_dark_damage_limit(s,e,amount);
  e:=e||jsonb_build_object('hp',greatest(0,hp-amount),'contributors',
   coalesce(e->'contributors','{}')||jsonb_build_object(m.character_id::text,true));
  es:=jsonb_set(es,array[i::text],e);s:=online_dark_progress(s,e);
  if (e->>'hp')::int=0 then
   perform online_floor_kill(m.room_id,5,m.character_id,e);
   s:=online_dark_after_kill(s,e,stamp);
  end if;
 end loop;
 perform online_dark_save(m.room_id,s||jsonb_build_object('enemies',es,'blasts',
  jsonb_build_array(jsonb_build_object('at',stamp,'x',m.x,'y',m.y,'floor',5,'actor',m.character_id))));
end$$;

-- The public SUPER action checks the account before calling this floor-specific helper.
create function public.online_dark_boss_test_warp(m online_adventure_members) returns void
language plpgsql set search_path=public,pg_temp as $$
declare
 cfg jsonb:=online_dark_plan();s jsonb;target record;
 px int:=(cfg#>>'{bossPad,x}')::int;py int:=(cfg#>>'{bossPad,y}')::int;
begin
 perform pg_advisory_xact_lock(hashtextextended('online-room:'||m.room_id::text,0));
 select * into m from online_adventure_members where id=m.id and floor=5 and finished_at is null for update;
 if not found then raise exception 'ダンジョン内で使用してください。';end if;
 if not exists(select 1 from online_characters where id=m.character_id and hp>0) then
  raise exception '復活してから使用してください。';
 end if;
 s:=online_dark_state(m.room_id);
 if s#>>'{bossEncounter,phase}' in ('opening','battle') then raise exception '戦闘・演出中は使用できません。';end if;
 if s#>>'{bossEncounter,phase}'='cleared' then raise exception 'すでにこのボスは討伐済みです。';end if;
 s:=s||jsonb_build_object('darkMidbossDown',true,'darkGateOpen',true,'enemies',coalesce((
  select jsonb_agg(enemy order by ordinal) from jsonb_array_elements(s->'enemies') with ordinality e(enemy,ordinal)
  where enemy->>'id'<>'dark_lord'
 ),'[]'::jsonb));
 select cell.x,cell.y into target
 from (values(px,py+1,0),(px-1,py+1,1),(px+1,py+1,2),(px-1,py,3),(px+1,py,4)) cell(x,y,priority)
 where not online_dark_blocked(cfg,s,cell.x,cell.y) and not online_snow_enemy_at(s,cell.x,cell.y)
  and not online_dark_occupied(m.room_id,m.character_id,cell.x,cell.y)
 order by cell.priority limit 1;
 if not found then raise exception 'ボス部屋の転送先が埋まっています。';end if;
 perform online_dark_save(m.room_id,s);
 update online_adventure_members set x=target.x,y=target.y,dir='up' where id=m.id;
 update online_presence set dir='up',seen_at=clock_timestamp() where character_id=m.character_id;
 perform online_explore_step(m.room_id,5,target.x,target.y,cfg);
end$$;

-- The entry crystal and recall both use the new floor's entrance.
create function public.online_dark_at_entrance(px int,py int) returns boolean
language sql stable set search_path=public,pg_temp as $$
 select exists(select 1 from jsonb_array_elements(online_dark_plan()->'props') p
  where p->>'id'='entry_crystal' and abs(px-(p->>'x')::int)+abs(py-(p->>'y')::int)<=2)
$$;

-- The new client explicitly opts in. The original action still returns to town.
create function public.online_dark_advance_from_storm(m online_adventure_members) returns void
language plpgsql set search_path=public,pg_temp as $$
begin
 if m.floor is distinct from 4 then raise exception '第4層の階段の近くで操作してください。';end if;
 perform online_storm_interact(m,'storm_exit');
 update online_adventure_rooms r set snapshot=jsonb_set(r.snapshot,'{discovered}',
   coalesce(r.snapshot->'discovered','[]')||'["depth5"]'::jsonb)
 where r.id=m.room_id and not coalesce(r.snapshot->'discovered'?'depth5',false);
 perform online_dark_enter(m.id);
 update online_presence set location='dungeon',seen_at=clock_timestamp() where character_id=m.character_id;
end$$;

-- Extend the existing authenticated operations and room-scoped checkpoints.
create or replace function public.online_board_room_floor(s jsonb) returns int
language sql immutable as $$
 select case when s->'discovered' ? 'depth5' then 5 when s->'discovered' ? 'depth4' then 4
  when s->'discovered' ? 'depth3' then 3 when s->'discovered' ? 'depth2' then 2 else 1 end
$$;

do $migration$
declare d text;original text;hook text;proc regprocedure;
begin
 for proc in select oid::regprocedure from pg_proc where pronamespace='public'::regnamespace
  and proname in ('online_dungeon_walk','online_combat_pulse','online_motion_state','online_frame_blocked',
   'online_adventure_blocked','online_floor_kill','online_world_adventures','online_world_pre_worn_gear',
   'online_world_v7','online_board_listing','online_adventure_board')
 loop
  d:=replace(pg_get_functiondef(proc),chr(13),'');original:=d;
  case (select proname::text from pg_proc where oid=proc::oid)
   when 'online_dungeon_walk' then
    hook:='if m.floor=4 then return online_storm_walk(m,p,session,seq,payload);end if;';
    d:=replace(d,hook,hook||'if m.floor=5 then return online_dark_walk(m,p,session,seq,payload);end if;');
   when 'online_combat_pulse' then
    hook:='if m.floor=4 then perform online_storm_tick(m.room_id);';
    d:=replace(d,hook,'if m.floor=5 then perform online_dark_tick(m.room_id);els'||hook);
   when 'online_motion_state' then
    hook:='elsif m.floor=4 then s:=online_storm_state(m.room_id)';
    d:=replace(d,hook,$new$elsif m.floor=5 then s:=online_dark_state(m.room_id)||jsonb_build_object('messages',coalesce(s->'messages','[]'));
       m.rail_gates:='{}';
  $new$||hook);
   when 'online_frame_blocked' then
    hook:='elsif f=4 then return online_storm_blocked_at(px,py,s);';
    d:=replace(d,hook,'elsif f=5 then return online_dark_blocked_at(px,py,s);'||hook);
   when 'online_adventure_blocked' then
    hook:='when f=4 then online_storm_blocked_at(px,py,s)';
    d:=replace(d,hook,'when f=5 then online_dark_blocked_at(px,py,s) '||hook);
   when 'online_floor_kill' then
    d:=replace(d,'if floor_no not in(1,2,3,4) then return;end if;','if floor_no not in(1,2,3,4,5) then return;end if;');
    d:=replace(d,'if floor_no=4 then reward:=online_storm_gear(false);',
     'if floor_no=5 then reward:=online_dark_gear(false);elsif floor_no=4 then reward:=online_storm_gear(false);');
    d:=replace(d,'amount int:=case when boss and floor_no=4 then 650',
     'amount int:=case when boss and floor_no=5 then 900 when boss and floor_no=4 then 650');
   when 'online_world_adventures' then
    -- Match the attack block's newline independently from the inline wait action.
    hook:=$regex$\mif member[.]floor=4 then$regex$||chr(10)||
      $regex$[[:blank:]]*s:=online_storm_state[(]member[.]room_id[)];$regex$;
    if d !~ hook then raise exception 'Dark floor attack snapshot hook missing';end if;
    d:=regexp_replace(d,hook,$new$if member.floor=5 then
      s:=online_dark_state(member.room_id);
      if s#>>'{bossEncounter,phase}'='opening' and online_magma_in_area(online_dark_plan()->'arena',member.x,member.y)
      then raise exception '登場演出中は行動できません。';end if;
     els\&$new$);
    d:=replace(d,'if member.floor=4 then s:=online_storm_state(member.room_id);',
     'if member.floor=5 then s:=online_dark_state(member.room_id);elsif member.floor=4 then s:=online_storm_state(member.room_id);');
    hook:='damage:=damage+n;hit:=true;';
    if strpos(d,hook)=0 then raise exception 'Dark floor damage hook missing';end if;
    d:=replace(d,hook,'if member.floor=5 then n:=online_dark_damage_limit(s,enemy,n);end if;'||hook);
    hook:='items:=jsonb_set(items,array[i::text],enemy);';
    if strpos(d,hook)=0 then raise exception 'Dark floor phase hook missing';end if;
    d:=replace(d,hook,hook||'if member.floor=5 then s:=online_dark_progress(s,enemy);end if;');
    d:=replace(d,'if member.floor=4 then s:=online_storm_after_kill(s,enemy,online_adventure_now_ms());',
     'if member.floor=5 then s:=online_dark_after_kill(s,enemy,online_adventure_now_ms());elsif member.floor=4 then s:=online_storm_after_kill(s,enemy,online_adventure_now_ms());');
    d:=replace(d,$old$if member.floor=4 and action in ('attack','skill','wait') then perform online_storm_save(room.id,s);$old$,
     $new$if member.floor=5 and action in ('attack','skill','wait') then perform online_dark_save(room.id,s);
     elsif member.floor=4 and action in ('attack','skill','wait') then perform online_storm_save(room.id,s);$new$);
    d:=replace(d,'if member.floor=4 then perform online_storm_tick(member.room_id);',
     'if member.floor=5 then perform online_dark_tick(member.room_id);elsif member.floor=4 then perform online_storm_tick(member.room_id);');
    if position('online_dark_after_kill' in d)=0 or position('perform online_dark_save' in d)=0
    then raise exception 'Dark floor combat persistence hooks missing';end if;
   when 'online_world_pre_worn_gear' then
    hook:='if m.floor<>1 then';
    d:=replace(d,hook,$new$if m.floor=5 then
     if coalesce((auth.jwt()->>'is_anonymous')::boolean,true) then raise exception 'スーパーアカウント専用です。';end if;
     perform online_dark_boss_test_warp(m);
     return online_world_pre_boss_test_warp('poll','{}');
    end if;$new$||hook);
   when 'online_world_v7' then
    hook:=$old$from jsonb_array_elements(online_storm_plan()->'props') where value->>'id'='entry_crystal';$old$;
    d:=replace(d,hook,hook||$new$
   elsif m.floor=5 then
    select (value->>'x')::int,(value->>'y')::int into cx,cy
    from jsonb_array_elements(online_dark_plan()->'props') where value->>'id'='entry_crystal';$new$);
   when 'online_board_listing' then
    hook:='if r.recruit_floor=4 then';
    d:=replace(d,hook,$new$if r.recruit_floor=5 then
     select snapshot#>>'{bossEncounter,phase}' into phase from online_adventure_dark where room_id=r.id;
    els$new$||hook);
    d:=replace(d,$old$r.recruit_floor in (3,4) and phase='cleared'$old$,$new$r.recruit_floor in (3,4,5) and phase='cleared'$new$);
   when 'online_adventure_board' then
    d:=replace(d,$old$'completed',exists(select 1 from online_adventure_storm f$old$,
     $new$'completed',exists(select 1 from online_adventure_dark f$new$);
  end case;
  if d=original then raise exception 'Could not install dark floor hook for %',proc;end if;
  execute d;
 end loop;

 select oid::regprocedure into strict proc from pg_proc where pronamespace='public'::regnamespace
  and proname like 'online_world%' and position('perform online_storm_interact(m,' in prosrc)>0;
 d:=replace(pg_get_functiondef(proc),chr(13),'');original:=d;
 d:=replace(d,$old$(target_floor in (3,4) or p.location='dungeon' and m.floor in (2,3,4))$old$,
  $new$(target_floor in (3,4,5) or p.location='dungeon' and m.floor in (2,3,4,5))$new$);
 hook:='or m.floor=4 and not online_storm_at_entrance(m.x,m.y))';
 d:=replace(d,hook,'or m.floor=4 and not online_storm_at_entrance(m.x,m.y) or m.floor=5 and not online_dark_at_entrance(m.x,m.y))');
 hook:=$old$perform online_storm_interact(m,case when action='room_stairs' then 'storm_exit' else payload->>'id' end);$old$;
 if position(hook in d)=0 then raise exception 'Dark floor continuation hook missing';end if;
 d:=replace(d,hook,$new$if payload->'nextFloor'='5'::jsonb and (action='room_stairs' or payload->>'id'='storm_exit') then
      perform online_dark_advance_from_storm(m);
     else
      $new$||hook||$new$
     end if;$new$);
 hook:='if target_floor=4 then';
 d:=replace(d,hook,$new$
   if p.location='dungeon' and m.floor=5 then
    s:=online_dark_state(rid);
    if online_magma_in_area(online_dark_plan()->'arena',m.x,m.y) and
     (s#>>'{bossEncounter,phase}'='opening' or s#>>'{bossEncounter,phase}'='battle' and
      (action in ('room_return','room_finish','room_teleport','room_enter') or action='use_item' and payload->>'kind'='warp'))
    then raise exception 'ボス戦中はここから移動できません。';end if;
    if action='interact' or action='room_stairs' then
     perform online_dark_interact(m,case when action='room_stairs' then 'dark_exit' else payload->>'id' end);
     action:='poll';payload:='{}';
    elsif action='use_item' and payload->>'kind'='dynamite' then
     perform online_dark_dynamite(m);action:='poll';payload:='{}';
    elsif action='move' then
     perform online_dark_walk(m,p,gen_random_uuid(),1,jsonb_build_object('steps',jsonb_build_array(payload)));
     action:='poll';payload:='{}';
    end if;
   end if;
   if target_floor=5 then
    if p.location not in ('town','dungeon') then raise exception '町かダンジョンから開始してください。';end if;
    if p.location='dungeon' and (m.floor=2 and abs(m.x-35)+abs(m.y-68)>2
     or m.floor=1 and abs(m.x-49)+abs(m.y-74)>2
     or m.floor=3 and abs(m.x-33)+abs(m.y-47)>2
     or m.floor=4 and not online_storm_at_entrance(m.x,m.y)
     or m.floor=5 and not online_dark_at_entrance(m.x,m.y))
    then raise exception '入口クリスタルの近くで操作してください。';end if;
    if not exists(select 1 from online_adventure_rooms where id=rid and snapshot->'discovered'?'depth5')
    then raise exception 'その層にはまだ到達していません。';end if;
    if p.location='town' and abs(p.x-3)+abs(p.y-9)>3
    then raise exception '町の冒険掲示板に近づいてください。';end if;
    perform online_dark_enter(m.id);
    update online_presence set location='dungeon',seen_at=clock_timestamp() where user_id=auth.uid();
    action:='poll';payload:='{}';
   els$new$||hook);
 d:=replace(d,$old$elsif result#>>'{adventure,floor}' in ('3','4') then$old$,
  $new$elsif result#>>'{adventure,floor}' in ('3','4','5') then$new$);
 if d=original or position('perform online_dark_enter' in d)=0 or position('perform online_dark_interact' in d)=0
 then raise exception 'Dark floor world routes missing';end if;
 execute d;

 select oid::regprocedure into strict proc from pg_proc where pronamespace='public'::regnamespace and proname like 'online_world%'
  and position($hook$quantity:=coalesce((c.inventory->>'warp')$hook$ in prosrc)>0;
 d:=replace(pg_get_functiondef(proc),chr(13),'');original:=d;
 hook:=$old$quantity:=coalesce((c.inventory->>'warp')::int,0);$old$;
 d:=replace(d,hook,$new$if m.floor=5 then
   s:=online_dark_state(m.room_id);
   if online_magma_in_area(online_dark_plan()->'arena',m.x,m.y) and s#>>'{bossEncounter,phase}' in ('opening','battle')
   then raise exception 'ボス戦中はここから移動できません。';end if;
  end if;$new$||hook);
 d:=replace(d,$old$when m.floor=4 then (online_storm_plan()#>>'{spawn,x}')::int else 5 end;$old$,
  $new$when m.floor=4 then (online_storm_plan()#>>'{spawn,x}')::int when m.floor=5 then (online_dark_plan()#>>'{spawn,x}')::int else 5 end;$new$);
 d:=replace(d,$old$when m.floor=4 then (online_storm_plan()#>>'{spawn,y}')::int else 8 end;$old$,
  $new$when m.floor=4 then (online_storm_plan()#>>'{spawn,y}')::int when m.floor=5 then (online_dark_plan()#>>'{spawn,y}')::int else 8 end;$new$);
 d:=replace(d,'and not(m.floor in(1,3,4) and exists','and not(m.floor in(1,3,4,5) and exists');
 d:=replace(d,'elsif m.floor=4 then perform online_explore_step(m.room_id,4,spot.x,spot.y,online_storm_plan());end if;',
  $new$elsif m.floor=4 then perform online_explore_step(m.room_id,4,spot.x,spot.y,online_storm_plan());
   elsif m.floor=5 then perform online_explore_step(m.room_id,5,spot.x,spot.y,online_dark_plan());end if;$new$);
 if d=original or position('online_dark_plan()' in d)=0 then raise exception 'Dark floor recall route missing';end if;
 execute d;
end$migration$;

alter table public.online_adventure_rooms drop constraint online_adventure_rooms_recruit_floor_check;
alter table public.online_adventure_rooms add constraint online_adventure_rooms_recruit_floor_check check(recruit_floor between 1 and 5);

do $$declare f record;begin
 for f in select oid::regprocedure as signature from pg_proc
  where pronamespace='public'::regnamespace and proname like 'online_dark_%'
 loop execute format('revoke all on function %s from public,anon,authenticated',f.signature);end loop;
end$$;

notify pgrst,'reload schema';
commit;
