begin;
set local lock_timeout = '5s';

-- Floor 1 holds the shared checkpoints. Floor 3 stores only its own combat state.
create table public.online_adventure_magma (
 room_id uuid primary key references public.online_adventure_rooms(id) on delete cascade,
 snapshot jsonb not null
);
alter table public.online_adventure_magma enable row level security;
revoke all on public.online_adventure_magma from public,anon,authenticated;

insert into public.online_adventure_config (id,data) values ('floor3',$layout$
{
  "width": 66,
  "height": 52,
  "spawn": {"x":33,"y":46},
  "arena": {"x":23,"y":3,"w":21,"h":12},
  "rows": [
    "##################################################################",
    "##################################################################",
    "##################################################################",
    "#########################AAAAAAAAAAAAAAAAA########################",
    "#######################AAAAAAAAAAAAAAAAAAAAA######################",
    "#######################AAAAAAAAAAAAAAAAAAAAA######################",
    "#######################AAMMAAAAAAAAAAAAAMMAA######################",
    "#######################AAMMAAAAAAAAAAAAAMMAA######################",
    "#######################AAAAAAAAAAAAAAAAAAAAA######################",
    "#######################AAMMAAAAAAAAAAAAAMMAA######################",
    "#######################AAMMAAAAAAAAAAAAAMMAA######################",
    "#######################AAAAAAAAAAAAAAAAAAAAA################..####",
    "#######################AAAAAAAAAAAAAAAAAAAAA#########.........####",
    "#####....##############AAAAAAAAAAAAAAAAAAAAA#########.........####",
    "########.#################AAAAAAAAAAAAAAA############..###########",
    "########.....###################RRR############VV####..###########",
    "###########..###################PPP#######VVVVVVVV###..###########",
    "###########.....VVVVVVVV#####...PPP..#####VVVVVVVV.....###########",
    "##########......VVVVVVVV#####...PPP..#####VVVVVVVV.....###########",
    "##########..###VVVVVVVVV#MMM#MMM...MMMMM##VVVVVVVV################",
    "##########..###VVVVVVVVV....PPP.....PPP...VVVVVVVV################",
    "##########..####VVVVVVVV....PPP.....PPP...VVVVVVVV################",
    "##########..#BBBB..##########.........#######...##################",
    "##########.BBBBBBBBBMMMBBB####..##..#########...##################",
    "##########.BBBBBBBBBBBBBBB####..##..#########...##################",
    "##########.BBBBBBBBBBBBBBB......##..............########.....#####",
    "###########BBBBBBBBBBBBBBB......##..............#########..#######",
    "###########BBBBBBBBBBBBBBB#MMMM####MMMM..##..#..#########..#######",
    "###########BBBBBBBBBBBBBBB#MMMM####MMMM..##..#..#########..#######",
    "###########BBBBBBBBBBBBBBB#MMM#####MMMM..#####.............#######",
    "###########BBBBBBBBBBBBBBB.....########..#####.............#######",
    "###########BBBBBBBBBBBBBBB.....###.......#####..###..#############",
    "######.......####..#####..#BBBBBBBBBBBBB.#####..###..#..##########",
    "######.......####..#####..#BMMMMPPPMMMMM######..###..#..##########",
    "######..#########..#####..#BMMMMPPPMMMMMB#####BBBBBBBBBB##########",
    "######..######BBBB.#####.BBBMMMMPPPMMMMMMMB###BBBMMMMBMM...#######",
    "######..#BBBBBBBBBBB.....BMMMMMMPPPMMMMMMMB###BBBMMMMBBB...#######",
    "######..#BBBBMMMBBBB.....BMMMMMMPPPMMMMMMMB###BBBMMMMMMB#..#######",
    "######...BBBBMMMBBBB##..#BMMMMMMPPPBBBBBBBB###BBBMMMMMMB#..#######",
    "######...BBBBBBBMMBB##..#BBBBBBBBBBBBBBBBBB###BBPPPPPPPB#..##.####",
    "#######.#BBBBBBBMMBB##........................BBBBBBBBBB......####",
    "#######.#BBBBBBBBBBB##........................BBBBBBBBBBBBB#######",
    "#######.#BBBBBBBBBBB##...#######...#########....###.BBBBBBB#######",
    "####....###############..####HHHHHHHHHHH####....MMMMBBBBBBB#######",
    "#######################..##HHHHHHHHHHHHHHH......MMMM##############",
    "###########################HHHHHHHHHHHHHHH....####################",
    "###########################HHHHHHHHHHHHHHH########################",
    "###########################HHHHHHHHHHHHHHH########################",
    "###########################HHHHHHHHHHHHHHH########################",
    "##############################HHHHHHHHH###########################",
    "##################################################################",
    "##################################################################"
  ],
  "areas": [
    {"id":"entry","name":"灰灯の詰所","x":27,"y":43,"w":15,"h":7,"sign":{"x":34,"y":44}},
    {"id":"ash","name":"灰の回廊","x":9,"y":36,"w":11,"h":7,"sign":{"x":13,"y":40}},
    {"id":"foundry","name":"焼鉄工房","x":11,"y":23,"w":15,"h":9,"sign":{"x":17,"y":25}},
    {"id":"kiln","name":"熔岩溜まり","x":25,"y":32,"w":18,"h":8,"sign":{"x":33,"y":38}},
    {"id":"east","name":"煤の水路","x":46,"y":34,"w":13,"h":10,"sign":{"x":51,"y":40}},
    {"id":"west_valve","name":"西の圧力室","x":15,"y":17,"w":9,"h":5,"sign":{"x":22,"y":20.6}},
    {"id":"east_valve","name":"東の圧力室","x":42,"y":15,"w":8,"h":7,"sign":{"x":48,"y":20.6}},
    {"id":"approach","name":"熔冠の大門","x":29,"y":16,"w":9,"h":7,"sign":{"x":33,"y":19}},
    {"id":"boss","name":"熔冠竜の間","x":23,"y":3,"w":21,"h":12,"sign":{"x":33,"y":4.45}}
  ],
  "props": [
    {"id":"entry_crystal","kind":"portal","x":33,"y":47,"size":80},
    {"id":"magma_hearth","kind":"hearth","x":37,"y":46,"size":76},
    {"id":"magma_valve_west","kind":"valve","x":20,"y":19,"size":65},
    {"id":"magma_valve_east","kind":"valve","x":45,"y":19,"size":65},
    {"id":"magma_gate","kind":"gate","x":33,"y":15},
    {"id":"magma_start","kind":"start","x":33,"y":13},
    {"id":"magma_chest_ash_end","kind":"chest","x":4,"y":43,"size":43,"chestType":"common"},
    {"id":"magma_chest_quarry","kind":"chest","x":7,"y":32,"size":43,"chestType":"common"},
    {"id":"magma_chest_burned_steps","kind":"chest","x":5,"y":13,"size":43,"chestType":"common"},
    {"id":"magma_chest_foundry","kind":"chest","x":24,"y":24,"size":43,"chestType":"common"},
    {"id":"magma_chest_west_end","kind":"chest","x":15,"y":19,"size":43,"chestType":"common"},
    {"id":"magma_chest_hotwell","kind":"chest","x":25,"y":38,"size":43,"chestType":"common"},
    {"id":"magma_chest_drain","kind":"chest","x":38,"y":39,"size":43,"chestType":"common"},
    {"id":"magma_chest_east_gallery","kind":"chest","x":61,"y":11,"size":43,"chestType":"common"},
    {"id":"magma_chest_chimney","kind":"chest","x":60,"y":25,"size":43,"chestType":"common"},
    {"id":"magma_chest_south_end","kind":"chest","x":61,"y":39,"size":43,"chestType":"common"},
    {"id":"magma_chest_arena","kind":"chest","x":39,"y":7,"size":43,"chestType":"rare"},
    {"id":"magma_reward","kind":"chest","x":35,"y":7,"size":60,"chestType":"rare"},
    {"id":"magma_exit","kind":"stairs","x":33,"y":4,"size":88}
  ],
  "effectPanels": [
    {"id":"magma_panel_speed","kind":"speed_up","x":34,"y":45},
    {"id":"magma_panel_foundry_heal","kind":"heal","x":21,"y":26},
    {"id":"magma_panel_arena_heal","kind":"heal","x":38,"y":12}
  ],
  "gate": {"x":32,"y":15,"w":3,"h":1},
  "bossPad": {"x":33,"y":13},
  "boss": {"id":"magma_dragon","key":"magma_dragon","name":"熔冠竜イグニオン","x":33,"y":6,"max":710,"hp":710,"atk":25,"def":10,"dir":"down","moveIntervalMs":360,"attackIntervalMs":1450,"boss":true},
  "valves": [{"id":"magma_valve_west","x":20,"y":19},{"id":"magma_valve_east","x":45,"y":19}],
  "enemies": [
    {"id":"magma_bat_1","key":"magma_bat","name":"火の粉の亡霊","x":30,"y":41,"max":34,"hp":34,"atk":10,"def":2,"dir":"down","moveIntervalMs":155,"attackIntervalMs":715},
    {"id":"magma_bat_2","key":"magma_bat","name":"火の粉の亡霊","x":40,"y":41,"max":34,"hp":34,"atk":10,"def":2,"dir":"down","moveIntervalMs":155,"attackIntervalMs":715},
    {"id":"magma_salamander_3","key":"magma_salamander","name":"熔岩トカゲ","x":17,"y":41,"max":57,"hp":57,"atk":15,"def":5,"dir":"down","moveIntervalMs":245,"attackIntervalMs":950},
    {"id":"magma_golem_4","key":"magma_golem","name":"熔岩核","x":10,"y":38,"max":76,"hp":76,"atk":19,"def":9,"dir":"down","moveIntervalMs":355,"attackIntervalMs":1250},
    {"id":"magma_bat_5","key":"magma_bat","name":"火の粉の亡霊","x":6,"y":35,"max":34,"hp":34,"atk":10,"def":2,"dir":"down","moveIntervalMs":155,"attackIntervalMs":715},
    {"id":"magma_bat_6","key":"magma_bat","name":"火の粉の亡霊","x":22,"y":36,"max":34,"hp":34,"atk":10,"def":2,"dir":"down","moveIntervalMs":155,"attackIntervalMs":715},
    {"id":"magma_salamander_7","key":"magma_salamander","name":"熔岩トカゲ","x":14,"y":28,"max":57,"hp":57,"atk":15,"def":5,"dir":"down","moveIntervalMs":245,"attackIntervalMs":950},
    {"id":"magma_golem_8","key":"magma_golem","name":"熔岩核","x":24,"y":29,"max":76,"hp":76,"atk":19,"def":9,"dir":"down","moveIntervalMs":355,"attackIntervalMs":1250},
    {"id":"magma_bat_9","key":"magma_bat","name":"火の粉の亡霊","x":11,"y":19,"max":34,"hp":34,"atk":10,"def":2,"dir":"down","moveIntervalMs":155,"attackIntervalMs":715},
    {"id":"magma_bat_10","key":"magma_bat","name":"火の粉の亡霊","x":23,"y":20,"max":34,"hp":34,"atk":10,"def":2,"dir":"down","moveIntervalMs":155,"attackIntervalMs":715},
    {"id":"magma_salamander_11","key":"magma_salamander","name":"熔岩トカゲ","x":30,"y":25,"max":57,"hp":57,"atk":15,"def":5,"dir":"down","moveIntervalMs":245,"attackIntervalMs":950},
    {"id":"magma_bat_12","key":"magma_bat","name":"火の粉の亡霊","x":36,"y":39,"max":34,"hp":34,"atk":10,"def":2,"dir":"down","moveIntervalMs":155,"attackIntervalMs":715},
    {"id":"magma_golem_13","key":"magma_golem","name":"熔岩核","x":33,"y":34,"max":76,"hp":76,"atk":19,"def":9,"dir":"down","moveIntervalMs":355,"attackIntervalMs":1250},
    {"id":"magma_salamander_14","key":"magma_salamander","name":"熔岩トカゲ","x":47,"y":38,"max":57,"hp":57,"atk":15,"def":5,"dir":"down","moveIntervalMs":245,"attackIntervalMs":950},
    {"id":"magma_bat_15","key":"magma_bat","name":"火の粉の亡霊","x":52,"y":41,"max":34,"hp":34,"atk":10,"def":2,"dir":"down","moveIntervalMs":155,"attackIntervalMs":715},
    {"id":"magma_golem_16","key":"magma_golem","name":"熔岩核","x":55,"y":42,"max":76,"hp":76,"atk":19,"def":9,"dir":"down","moveIntervalMs":355,"attackIntervalMs":1250},
    {"id":"magma_bat_17","key":"magma_bat","name":"火の粉の亡霊","x":58,"y":36,"max":34,"hp":34,"atk":10,"def":2,"dir":"down","moveIntervalMs":155,"attackIntervalMs":715},
    {"id":"magma_salamander_18","key":"magma_salamander","name":"熔岩トカゲ","x":56,"y":29,"max":57,"hp":57,"atk":15,"def":5,"dir":"down","moveIntervalMs":245,"attackIntervalMs":950},
    {"id":"magma_bat_19","key":"magma_bat","name":"火の粉の亡霊","x":46,"y":28,"max":34,"hp":34,"atk":10,"def":2,"dir":"down","moveIntervalMs":155,"attackIntervalMs":715},
    {"id":"magma_golem_20","key":"magma_golem","name":"熔岩核","x":47,"y":23,"max":76,"hp":76,"atk":19,"def":9,"dir":"down","moveIntervalMs":355,"attackIntervalMs":1250},
    {"id":"magma_salamander_21","key":"magma_salamander","name":"熔岩トカゲ","x":46,"y":18,"max":57,"hp":57,"atk":15,"def":5,"dir":"down","moveIntervalMs":245,"attackIntervalMs":950},
    {"id":"magma_bat_22","key":"magma_bat","name":"火の粉の亡霊","x":54,"y":16,"max":34,"hp":34,"atk":10,"def":2,"dir":"down","moveIntervalMs":155,"attackIntervalMs":715},
    {"id":"magma_salamander_23","key":"magma_salamander","name":"熔岩トカゲ","x":58,"y":13,"max":57,"hp":57,"atk":15,"def":5,"dir":"down","moveIntervalMs":245,"attackIntervalMs":950},
    {"id":"magma_sentinel","key":"magma_sentinel","name":"溶鉄番兵バルド","x":18,"y":27,"max":210,"hp":210,"atk":21,"def":11,"dir":"down","moveIntervalMs":330,"attackIntervalMs":1200,"elite":true}
  ],
  "decor": [
    {"x":13,"y":37,"art":"vent"},
    {"x":16,"y":40,"art":"crystal"},
    {"x":28,"y":28,"art":"vent"},
    {"x":28,"y":35,"art":"crystal"},
    {"x":38,"y":35,"art":"vent"},
    {"x":50,"y":37,"art":"vent"},
    {"x":53,"y":38,"art":"crystal"},
    {"x":26,"y":7,"art":"statue"},
    {"x":41,"y":7,"art":"statue"},
    {"x":25,"y":10,"art":"brazier"},
    {"x":41,"y":10,"art":"brazier"}
  ]
}
$layout$::jsonb)
on conflict(id) do update set data=excluded.data;

create function public.online_magma_plan() returns jsonb
language sql stable set search_path=public,pg_temp as $$
 select data from online_adventure_config where id='floor3'
$$;

create function public.online_magma_state(rid uuid) returns jsonb
language sql stable set search_path=public,pg_temp as $$
 select coalesce(
  (select snapshot from online_adventure_magma where room_id=rid),
  jsonb_build_object('version',1,'enemies',online_magma_plan()->'enemies',
   'keys','[]'::jsonb,'opened','[]'::jsonb,'discovered','["depth3"]'::jsonb,'events','[]'::jsonb,'messages','[]'::jsonb,
   'telegraphs','[]'::jsonb,'bossEncounter','{"phase":"waiting","at":0}'::jsonb,'magmaValves','{}'::jsonb,
   'effectPanels',coalesce(online_magma_plan()->'effectPanels','[]'::jsonb),
   'magmaGateOpen',false,'magmaMidbossDown',false,'stairs',false,'seq',0,'tick',0,'trapDisabled',true)
 )
$$;

create function public.online_magma_save(rid uuid,s jsonb) returns void
language sql set search_path=public,pg_temp as $$
 insert into online_adventure_magma values(rid,s)
 on conflict(room_id) do update set snapshot=excluded.snapshot
 where online_adventure_magma.snapshot is distinct from excluded.snapshot
$$;

create function public.online_magma_in_area(area jsonb,px int,py int) returns boolean
language sql immutable as $$
 select coalesce(px>=(area->>'x')::int and px<(area->>'x')::int+(area->>'w')::int
  and py>=(area->>'y')::int and py<(area->>'y')::int+(area->>'h')::int,false)
$$;

create function public.online_magma_blocked(cfg jsonb,s jsonb,x int,y int) returns boolean
language sql stable set search_path=public,pg_temp as $$
 select online_snow_tile(cfg,x,y) in ('#','M')
 or (online_magma_in_area(cfg->'gate',x,y) and
    (s->>'magmaGateOpen' is distinct from 'true' or s#>>'{bossEncounter,phase}' in ('opening','battle')))
 or exists(select 1 from jsonb_array_elements(cfg->'props') p
  where (p->>'x')::int=x and (p->>'y')::int=y and
   (p->>'kind' in ('portal','valve','chest','hearth') and (p->>'id'<>'magma_reward' or s->>'stairs'='true') or
    p->>'kind'='stairs' and s->>'stairs'='true'))
$$;

create function public.online_magma_blocked_at(x int,y int,s jsonb) returns boolean
language sql stable set search_path=public,pg_temp as $$
 select online_magma_blocked(online_magma_plan(),s,x,y)
$$;

create function public.online_magma_occupied(rid uuid,cid uuid,px int,py int) returns boolean
language sql stable set search_path=public,pg_temp as $$
 select exists(select 1 from online_adventure_members m
  join online_presence p on p.character_id=m.character_id
  join online_characters c on c.id=m.character_id
  where m.room_id=rid and m.floor=3 and m.finished_at is null and m.character_id<>cid
   and m.x=px and m.y=py and p.location='dungeon' and p.seen_at>now()-interval '8 seconds' and c.hp>0)
$$;

create function public.online_magma_landing(cfg jsonb,s jsonb,rid uuid,cid uuid,
 out x int, out y int) language sql stable set search_path=public,pg_temp as $$
 select p.x,p.y
 from generate_series((cfg#>>'{spawn,x}')::int-2,(cfg#>>'{spawn,x}')::int+2) px(x)
 cross join generate_series((cfg#>>'{spawn,y}')::int-2,(cfg#>>'{spawn,y}')::int+2) py(y)
 cross join lateral (select px.x,py.y) p
 where not online_magma_blocked(cfg,s,p.x,p.y)
  and not online_snow_enemy_at(s,p.x,p.y) and not online_magma_occupied(rid,cid,p.x,p.y)
 order by abs(p.x-(cfg#>>'{spawn,x}')::int)+abs(p.y-(cfg#>>'{spawn,y}')::int),p.y,p.x limit 1
$$;

create function public.online_magma_enter(mid uuid) returns void
language plpgsql set search_path=public,pg_temp as $$
declare member online_adventure_members;cfg jsonb:=online_magma_plan();landing record;
begin
 select * into strict member from online_adventure_members where id=mid;
 select * into landing from online_magma_landing(cfg,online_magma_state(member.room_id),member.room_id,member.character_id);
 if landing.x is null then raise exception '転送先が混み合っています。';end if;
 update online_adventure_members set floor=3,x=landing.x,y=landing.y,dir='down',rail_trip=null where id=mid;
 perform online_explore_step(member.room_id,3,landing.x,landing.y,cfg);
end$$;

create function public.online_magma_gear(weapon_only boolean) returns online_catalog
language plpgsql set search_path=public,pg_temp as $$
declare item online_catalog; roll numeric:=random();
begin
 select * into item from online_catalog where category=case when weapon_only then 'weapon' else category end
  and category in ('weapon','armor','shield','necklace','gloves','boots')
  and grade=case when roll<.15 then 'B' else 'C' end
 order by random() limit 1;
 if item.key is null then return online_snow_gear(weapon_only);end if;
 return item;
end$$;

create function public.online_magma_after_kill(s jsonb,e jsonb,stamp bigint) returns jsonb
language sql immutable as $$
 select case e->>'id'
  when 'magma_sentinel' then s||'{"magmaMidbossDown":true}'::jsonb
  when 'magma_dragon' then s||jsonb_build_object('stairs',true,'telegraphs','[]'::jsonb,
    'bossEncounter',jsonb_build_object('phase','cleared','at',stamp))
  else s end
$$;

-- An opening is permanent, so a disconnect or repeat visit cannot close the gate.
create function public.online_magma_interact(m online_adventure_members,keytext text) returns void
language plpgsql set search_path=public,pg_temp as $$
declare
 cfg jsonb:=online_magma_plan();s jsonb:=online_magma_state(m.room_id);prop jsonb;kind text;
 stamp bigint:=online_adventure_now_ms(); valvez jsonb; ownerz jsonb; others int; worker record;
 used jsonb; roll numeric; rare boolean; gift online_catalog; gate boolean;
begin
 select value into prop from jsonb_array_elements(cfg->'props') where value->>'id'=keytext;
 if prop is null or abs(m.x-(prop->>'x')::int)+abs(m.y-(prop->>'y')::int)>2 then raise exception '対象の近くで操作してください。';end if;
 if not exists(select 1 from online_characters where id=m.character_id and hp>0) then raise exception '今は操作できません。';end if;
 kind:=prop->>'kind';
 if kind in('portal','start') then return;end if;
 if kind='valve' then
  if s->>'magmaGateOpen'='true' then return;end if;
  if s->>'magmaMidbossDown' is distinct from 'true' then raise exception '先に炉を守る中ボスを倒してください。';end if;
  valvez:=coalesce(s->'magmaValves','{}')||jsonb_build_object(keytext,stamp+45000);
  ownerz:=coalesce(s->'magmaValveOperators','{}')||jsonb_build_object(keytext,m.character_id::text);
  select count(distinct ownerz->>(v->>'id')) into others
  from jsonb_array_elements(cfg->'valves') v where coalesce((valvez->>(v->>'id'))::bigint,0)>stamp;
  gate:=not exists(select 1 from jsonb_array_elements(cfg->'valves') v where coalesce((valvez->>(v->>'id'))::bigint,0)<=stamp);
  s:=s||jsonb_build_object('magmaValves',valvez,'magmaValveOperators',ownerz,'magmaGateOpen',gate);
  if gate and others>=2 then
   s:=s||'{"magmaValvesSynchronized":true}'::jsonb;
   -- Give one cooperation bonus on the transition. No client can award it again.
   for worker in select distinct value::uuid as cid from jsonb_each_text(ownerz) where value is not null loop
    if exists(select 1 from online_adventure_members a where a.room_id=m.room_id and a.floor=3
        and a.finished_at is null and a.character_id=worker.cid) then
     perform online_give_equipment(worker.cid,online_floor_rare_item(),false);
    end if;
   end loop;
  end if;
 elsif kind='hearth' then
  used:=coalesce(s->'magmaHearthUsed','[]');
  if used?m.character_id::text then raise exception 'この炉は使用済みです。';end if;
  update online_characters set hp=online_character_hp_max(id) where id=m.character_id and hp<online_character_hp_max(id);
  if not found then raise exception '体力は満タンです。';end if;
  s:=s||jsonb_build_object('magmaHearthUsed',used||jsonb_build_array(m.character_id::text));
 elsif kind='chest' then
  if keytext='magma_reward' and s->>'stairs' is distinct from 'true' then raise exception '先に炎の竜を倒してください。';end if;
  used:=coalesce(s#>array['personalChests',m.character_id::text],'[]');
  if used?keytext then raise exception 'この宝箱は開封済みです。';end if;
  rare:=coalesce(prop->>'chestType'='rare',false);
  roll:=random();
  if keytext='magma_reward' or roll<(case when rare then .30 else .08 end) then
   gift:=online_magma_gear(true);perform online_give_equipment(m.character_id,gift.key,random()<.01);
  elsif roll<(case when rare then .40 else .12 end) then
   perform online_give_equipment(m.character_id,online_floor_rare_item(),false);
  else perform online_give_equipment(m.character_id,online_floor_consumable(),false);
  end if;
  s:=s||jsonb_build_object('personalChests',coalesce(s->'personalChests','{}')||
   jsonb_build_object(m.character_id::text,used||jsonb_build_array(keytext)));
 elsif kind='stairs' then
  if s->>'stairs' is distinct from 'true' then raise exception '先に炎の竜を倒してください。';end if;
  update online_presence set location='town',seen_at=clock_timestamp() where character_id=m.character_id;
 end if;
 perform online_magma_save(m.room_id,s);
end$$;

create function public.online_magma_pattern(cfg jsonb,pattern int,ex int,ey int,tx int,ty int)
returns jsonb language sql stable set search_path=public,pg_temp as $$
 with direction as (
  select case when abs(tx-ex)>abs(ty-ey) then sign(tx-ex) else 0 end as dx,
         case when abs(tx-ex)>abs(ty-ey) then 0 when ty=ey then 1 else sign(ty-ey) end as dy
 ), cells as (
  select x,y,(x-ex)*dx+(y-ey)*dy as forward,abs((x-ex)*dy-(y-ey)*dx) as side
  from generate_series(ex-9,ex+9) gx(x) cross join generate_series(ey-9,ey+9) gy(y) cross join direction
  where online_magma_in_area(cfg->'arena',x,y)
   and online_snow_tile(cfg,x,y) not in ('#','M')
 )
 select coalesce(jsonb_agg(jsonb_build_object('x',x,'y',y) order by y,x),'[]'::jsonb)
 from cells
 where (x,y)<>(ex,ey) and case pattern
   when 0 then forward between 1 and 8 and side<=(forward+1)/2
   when 1 then (x=ex or y=ey) and abs(x-ex)+abs(y-ey)<=8
   else abs(x-tx)+abs(y-ty)<=1
      or abs(x-greatest((cfg#>>'{arena,x}')::int+2,tx-4))+abs(y-ty)<=1
      or abs(x-least((cfg#>>'{arena,x}')::int+(cfg#>>'{arena,w}')::int-3,tx+4))+abs(y-ty)<=1
 end
$$;

create function public.online_magma_tick(rid uuid) returns void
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
 s:=online_magma_state(rid);
 stamp:=online_adventure_now_ms();
 last_stamp:=coalesce((s->>'realtimeAt')::bigint,0);
 if stamp-last_stamp<105 then return;end if;
 cfg:=online_magma_plan();prev:=s;
 phase:=s#>>'{bossEncounter,phase}';arena:=cfg->'arena';enemies:=s->'enemies';
 select coalesce(jsonb_agg(jsonb_build_object('id',m.character_id,'x',m.x,'y',m.y,
    'hidden',coalesce(c.invisible_until>clock_timestamp(),false))),'[]'::jsonb)
 into people from online_adventure_members m join online_presence p on p.character_id=m.character_id
 join online_characters c on c.id=m.character_id
 where m.room_id=rid and m.floor=3 and m.finished_at is null and p.location='dungeon'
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
  where m.room_id=rid and m.floor=3 and m.finished_at is null and c.hp<=0
 loop
  select * into landing from online_magma_landing(cfg,s,rid,target.character_id);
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
  select coalesce(jsonb_agg(value),'[]') into enemies from jsonb_array_elements(enemies) where value->>'id'<>'magma_dragon';
  select coalesce(jsonb_agg(value),'[]') into warnings from jsonb_array_elements(warnings) where value->>'source'<>'magma_dragon';
  s:=s||jsonb_build_object('bossEncounter',jsonb_build_object('phase',phase,'at',stamp));
 elsif phase='opening' and stamp>=coalesce((s#>>'{bossEncounter,at}')::bigint,0)+2800 then
  phase:='battle';
  enemies:=enemies||jsonb_build_array(cfg->'boss'||jsonb_build_object('nextAttackAt',stamp+800,'nextMoveAt',stamp+1000));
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
   and (src='magma_dragon' or abs(p.x-px)+abs(p.y-py)<=8) and p.y<(cfg#>>'{spawn,y}')::int-1
   and (src='magma_dragon' or abs(p.x-px)+abs(p.y-py)<=2 or not exists(
    select 1 from generate_series(1,greatest(abs(p.x-px),abs(p.y-py))-1) sight(n)
    where online_magma_blocked(cfg,s,px+round((p.x-px)*n::numeric/greatest(abs(p.x-px),abs(p.y-py)))::int,
     py+round((p.y-py)*n::numeric/greatest(abs(p.x-px),abs(p.y-py)))::int)))
  order by abs(p.x-px)+abs(p.y-py),p.id limit 1;
  if not found then continue;end if;
  distance:=abs(target.x-px)+abs(target.y-py);
  heading:=case when abs(target.x-px)>abs(target.y-py) then (case when target.x>px then 'right' else 'left' end)
    when target.y>=py then 'down' else 'up' end;
  cooldown:=coalesce((enemy->>'attackIntervalMs')::int,1000);
  if stamp>=coalesce((enemy->>'nextAttackAt')::bigint,0) and (src='magma_dragon' and greatest(abs(target.x-px),abs(target.y-py))<=8 or distance<=1) then
   if src='magma_dragon' then
    pattern:=coalesce((enemy->>'pattern')::int,0)%3;
    tiles:=online_magma_pattern(cfg,pattern,px,py,target.x,target.y);
    v:=online_snow_cast(src,(array['灼熱の火炎放射','火炉の十字衝撃','降り注ぐ溶岩弾'])[pattern+1],stamp,
     (array[1350,1550,1750])[pattern+1],(enemy->>'atk')::int+(pattern*3),tiles,pattern,
     case when pattern=0 then 'fire' else 'magma' end);
    enemy:=enemy||jsonb_build_object('pattern',pattern+1);
    cooldown:=greatest(cooldown,(v->>'resolvesAt')::bigint-stamp+420);
   else
    v:=online_snow_cast(src,'灼熱の一撃',stamp,case when enemy->>'elite'='true' then 650 else 420 end,
     (enemy->>'atk')::int,jsonb_build_array(jsonb_build_object('x',target.x,'y',target.y)),0,'hit');
   end if;
   warnings:=warnings||jsonb_build_array(v||jsonb_build_object('dir',heading,'originX',px,'originY',py));
   enemy:=enemy||jsonb_build_object('dir',heading,'nextAttackAt',stamp+cooldown,'attackBeat',stamp,'target',target.id);
  elsif stamp>=coalesce((enemy->>'nextMoveAt')::bigint,0) and distance>1 then
   select cell.x,cell.y into step from (values(px+1,py),(px-1,py),(px,py+1),(px,py-1)) cell(x,y)
   where online_magma_in_area(arena,cell.x,cell.y)=online_magma_in_area(arena,px,py)
    and cell.y<(cfg#>>'{spawn,y}')::int-1 and not online_magma_blocked(cfg,s,cell.x,cell.y)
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
  perform online_magma_save(rid,s||jsonb_build_object('realtimeAt',stamp));end if;
end$$;

create function public.online_magma_walk(m online_adventure_members,p online_presence,session uuid,seq int,payload jsonb)
returns jsonb language plpgsql set search_path=public,pg_temp as $$
declare
 cfg jsonb:=online_magma_plan();s jsonb;previous jsonb;stamp timestamptz:=clock_timestamp();nowms bigint:=online_adventure_now_ms();
 credit_at timestamptz;ms int;available int;step jsonb;panel jsonb;used jsonb;path jsonb:='[]'::jsonb;ack jsonb;
 accepted int:=0;stopped boolean:=false;nx int;ny int;dx int;dy int;
begin
 perform online_magma_tick(m.room_id);
 select * into m from online_adventure_members where id=m.id;
 s:=online_magma_state(m.room_id);previous:=s;
 ms:=online_speed_panel_step(online_move_step_ms(m.character_id),s,m.character_id,nowms);
 credit_at:=greatest(p.moved_at,stamp-make_interval(secs=>3*ms/1000.0));
 available:=greatest(0,least(3,floor(extract(epoch from(stamp-credit_at))*1000/ms)::int));
 for step in select value from jsonb_array_elements(payload->'steps') limit available loop
  if s#>>'{bossEncounter,phase}'='opening' and online_magma_in_area(cfg->'arena',m.x,m.y) then stopped:=true;exit;end if;
  nx:=(step->>'x')::int;ny:=(step->>'y')::int;dx:=nx-m.x;dy:=ny-m.y;
  if nx is null or ny is null or abs(dx)+abs(dy)<>1 or online_magma_blocked(cfg,s,nx,ny)
    or online_snow_enemy_at(s,nx,ny) or online_magma_occupied(m.room_id,m.character_id,nx,ny)
  then stopped:=true;exit;end if;
  update online_adventure_members set x=nx,y=ny,
   dir=case when dx<0 then 'left' when dx>0 then 'right' when dy<0 then 'up' else 'down' end
   where id=m.id returning * into m;
  accepted:=accepted+1;
  path:=path||jsonb_build_array(jsonb_build_object('x',nx,'y',ny));
  perform online_explore_step(m.room_id,3,nx,ny,cfg);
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
   and s->>'magmaGateOpen'='true' and s#>>'{bossEncounter,phase}'='waiting'
  then
   s:=s||jsonb_build_object('bossEncounter',jsonb_build_object('phase','opening','at',nowms));
   stopped:=true;exit;
  end if;
 end loop;
 if accepted>0 then
  update online_characters set skill_steps_remaining=greatest(0,skill_steps_remaining-accepted) where id=m.character_id and skill_steps_remaining>0;
  if s is distinct from previous then perform online_magma_save(m.room_id,s);end if;
 end if;
 update online_presence set seen_at=stamp,moved_at=case when accepted=0 then moved_at
   else credit_at+make_interval(secs=>accepted*ms/1000.0) end where user_id=p.user_id;
 ack:=jsonb_build_object('ack',jsonb_build_object('sequence',seq,'accepted',accepted,'route',path,'stopped',stopped,
   'retryAfterMs',case when available=0 then greatest(1,ms-floor(extract(epoch from(stamp-credit_at))*1000)::int) else 0 end));
 insert into online_motion_channels values(m.character_id,session,seq,ack)
 on conflict(character_id) do update set session_id=excluded.session_id,sequence=excluded.sequence,reply=excluded.reply;
 return online_motion_state(m.character_id)||ack;
end$$;

create function public.online_magma_dynamite(m online_adventure_members) returns void
language plpgsql set search_path=public,pg_temp as $$
declare s jsonb:=online_magma_state(m.room_id);cfg jsonb:=online_magma_plan();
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
   perform online_floor_kill(m.room_id,3,m.character_id,e);
   s:=online_magma_after_kill(s,e,stamp);
  end if;
 end loop;
 perform online_magma_save(m.room_id,s||jsonb_build_object('enemies',es,'blasts',
  jsonb_build_array(jsonb_build_object('at',stamp,'x',m.x,'y',m.y,'floor',3,'actor',m.character_id))));
end$$;

-- The public SUPER action checks the account before calling this floor-specific helper.
create function public.online_magma_boss_test_warp(m online_adventure_members) returns void
language plpgsql set search_path=public,pg_temp as $$
declare
 cfg jsonb:=online_magma_plan();s jsonb;target record;
 px int:=(cfg#>>'{bossPad,x}')::int;py int:=(cfg#>>'{bossPad,y}')::int;
begin
 perform pg_advisory_xact_lock(hashtextextended('online-room:'||m.room_id::text,0));
 select * into m from online_adventure_members where id=m.id and floor=3 and finished_at is null for update;
 if not found then raise exception 'ダンジョン内で使用してください。';end if;
 if not exists(select 1 from online_characters where id=m.character_id and hp>0) then
  raise exception '復活してから使用してください。';
 end if;
 s:=online_magma_state(m.room_id);
 if s#>>'{bossEncounter,phase}' in ('opening','battle') then raise exception '戦闘・演出中は使用できません。';end if;
 if s#>>'{bossEncounter,phase}'='cleared' then raise exception 'すでにこのボスは討伐済みです。';end if;
 s:=s||jsonb_build_object('magmaMidbossDown',true,'magmaGateOpen',true,'enemies',coalesce((
  select jsonb_agg(enemy order by ordinal) from jsonb_array_elements(s->'enemies') with ordinality e(enemy,ordinal)
  where enemy->>'id'<>'magma_dragon'
 ),'[]'::jsonb));
 select cell.x,cell.y into target
 from (values(px,py+1,0),(px-1,py+1,1),(px+1,py+1,2),(px-1,py,3),(px+1,py,4)) cell(x,y,priority)
 where not online_magma_blocked(cfg,s,cell.x,cell.y) and not online_snow_enemy_at(s,cell.x,cell.y)
  and not online_magma_occupied(m.room_id,m.character_id,cell.x,cell.y)
 order by cell.priority limit 1;
 if not found then raise exception 'ボス部屋の転送先が埋まっています。';end if;
 perform online_magma_save(m.room_id,s);
 update online_adventure_members set x=target.x,y=target.y,dir='up' where id=m.id;
 update online_presence set dir='up',seen_at=clock_timestamp() where character_id=m.character_id;
 perform online_explore_step(m.room_id,3,target.x,target.y,cfg);
end$$;

-- Existing combat, movement receipts and shared exploration remain the normal entry points.
do $migration$
declare d text;hook text;original text;proc regprocedure;
begin
 for proc in select oid::regprocedure from pg_proc where pronamespace='public'::regnamespace
  and proname in ('online_explore_step','online_dungeon_walk','online_combat_pulse','online_motion_state',
   'online_frame_blocked','online_adventure_blocked','online_floor_kill','online_world_adventures',
   'online_world_v7','online_world_pre_worn_gear','online_snow_interact','online_world','online_board_listing','online_adventure_board')
 loop
  d:=replace(pg_get_functiondef(proc),chr(13),'');original:=d;
  case (select proname::text from pg_proc where oid=proc::oid)
   when 'online_explore_step' then
    d:=replace(d,'case when f=3 then 13 else(cfg->>''width'')::int end','(cfg->>''width'')::int');
    d:=replace(d,'case when f=3 then 11 else(cfg->>''height'')::int end','(cfg->>''height'')::int');
   when 'online_dungeon_walk' then
    hook:='if m.floor=2 then return online_snow_walk(m,p,session,seq,payload);end if;';
    d:=replace(d,hook,hook||'if m.floor=3 then return online_magma_walk(m,p,session,seq,payload);end if;');
   when 'online_combat_pulse' then
    hook:='if m.floor=2 then perform online_snow_tick(m.room_id);';
    d:=replace(d,hook,'if m.floor=3 then perform online_magma_tick(m.room_id);elsif m.floor=2 then perform online_snow_tick(m.room_id);');
   when 'online_motion_state' then
    d:=replace(d,$old$elsif m.floor=3 then s:=s||'{"enemies":[],"telegraphs":[],"events":[]}'::jsonb;end if;$old$,
      $new$elsif m.floor=3 then s:=online_magma_state(m.room_id)||jsonb_build_object('messages',coalesce(s->'messages','[]'));
       m.rail_gates:='{}';end if;$new$);
   when 'online_frame_blocked' then
    d:=replace(d,'elsif f=3 then return px<1 or py<1 or px>11 or py>9 or (px,py)=(5,6);',
      'elsif f=3 then return online_magma_blocked_at(px,py,s);');
   when 'online_adventure_blocked' then
    d:=replace(d,'when f=3 then px<1 or py<1 or px>11 or py>9 or (px,py)=(5,6) else',
      'when f=3 then online_magma_blocked_at(px,py,s) else');
   when 'online_floor_kill' then
    d:=replace(d,'if floor_no not in(1,2) then return;end if;','if floor_no not in(1,2,3) then return;end if;');
    d:=replace(d,'if floor_no=2 then reward:=online_snow_gear(false);else','if floor_no=3 then reward:=online_magma_gear(false);elsif floor_no=2 then reward:=online_snow_gear(false);else');
    d:=replace(d,'amount int:=case when boss then 300','amount int:=case when boss and floor_no=3 then 500 when boss then 300');
   when 'online_world_adventures' then
    d:=replace(d,'if member.floor=2 then', $new$if member.floor=3 then
      s:=online_magma_state(member.room_id);
      if s#>>'{bossEncounter,phase}'='opening' and online_magma_in_area(online_magma_plan()->'arena',member.x,member.y)
      then raise exception '登場演出中は行動できません。';end if;
     elsif member.floor=2 then$new$);
    -- The previous replace matches the attack branch and the poll sentinel in this installed definition.
    d:=replace(d,$new$if member.floor=3 then
      s:=online_magma_state(member.room_id);
      if s#>>'{bossEncounter,phase}'='opening' and online_magma_in_area(online_magma_plan()->'arena',member.x,member.y)
      then raise exception '登場演出中は行動できません。';end if;
     elsif member.floor=2 then$new$||' perform online_snow_tick(member.room_id);',
      'if member.floor=3 then perform online_magma_tick(member.room_id);elsif member.floor=2 then perform online_snow_tick(member.room_id);');
    hook:='perform online_floor_kill(room.id,member.floor,c.id,enemy);';
    if strpos(d,hook)=0 then raise exception 'Magma attack reward hook missing';end if;
    d:=replace(d,hook,hook||' if member.floor=3 then s:=online_magma_after_kill(s,enemy,online_adventure_now_ms());end if;');
    hook:=$old$if member.floor=2 and action in('attack','skill') then perform online_snow_save(room.id,s);else$old$;
    if strpos(d,hook)=0 then raise exception 'Magma attack save hook missing';end if;
    d:=replace(d,hook,$new$if member.floor=3 and action in ('attack','skill','wait') then perform online_magma_save(room.id,s);
     elsif member.floor=2 and action in('attack','skill') then perform online_snow_save(room.id,s);else$new$);
    d:=replace(d,$old$elsif action='wait' then$old$,$new$elsif action='wait' then
     if member.floor=3 then s:=online_magma_state(member.room_id);end if;$new$);
   when 'online_world_pre_worn_gear' then
    hook:='if m.floor<>1 then';
    d:=replace(d,hook,$new$if m.floor=3 then
     if coalesce((auth.jwt()->>'is_anonymous')::boolean,true) then raise exception 'スーパーアカウント専用です。';end if;
     perform online_magma_boss_test_warp(m);
     return online_world_pre_boss_test_warp('poll','{}');
    end if;$new$||hook);
   when 'online_world_v7' then
    d:=replace(d,'elsif m.floor=3 then cx:=5;cy:=6;end if;','elsif m.floor=3 then cx:=33;cy:=47;end if;');
   when 'online_snow_interact' then
    d:=replace(d,$old$update online_adventure_members set floor=3,x=5,y=8,dir='down' where id=m.id;$old$,'perform online_magma_enter(m.id);');
   when 'online_world' then
    d:=replace(d,'least(2,online_board_room_floor(r.snapshot))','online_board_room_floor(r.snapshot)');
   when 'online_board_listing' then
    d:=replace(d,$old$if r.recruit_floor=2 then$old$,$new$if r.recruit_floor=3 then
     select snapshot#>>'{bossEncounter,phase}' into phase from online_adventure_magma where room_id=r.id;
    elsif r.recruit_floor=2 then$new$);
    d:=replace(d,$old$if phase in ('opening','battle','returning') then$old$,
     $new$if phase in ('opening','battle','returning') or (r.recruit_floor=3 and phase='cleared') then$new$);
   when 'online_adventure_board' then
    d:=replace(d,$old$'parked',m.board_parked,'goal'$old$,$new$'parked',m.board_parked,
     'completed',exists(select 1 from online_adventure_magma f where f.room_id=r.id and f.snapshot->>'stairs'='true'),'goal'$new$);
  end case;
  if d=original then raise exception 'Could not install magma hook for %',proc;end if;
  execute d;
 end loop;

 select oid::regprocedure into strict proc from pg_proc where pronamespace='public'::regnamespace
  and proname like 'online_world%' and position('result:=online_snow_packet(result,m);' in prosrc)>0
  and position('if target_floor=3 then' in prosrc)>0;
 d:=replace(pg_get_functiondef(proc),chr(13),'');
 hook:=$old$if m.id is not null and (target_floor=3 or p.location='dungeon' and m.floor=2) then$old$;
 d:=replace(d,hook,$new$if m.id is not null and (target_floor=3 or p.location='dungeon' and m.floor in (2,3)) then$new$);
 hook:='if target_floor=3 then';
 if strpos(d,hook)=0 then raise exception 'Magma entry hook missing';end if;
 d:=replace(d,hook,$new$
   if p.location='dungeon' and m.floor=3 then
    s:=online_magma_state(rid);
    if online_magma_in_area(online_magma_plan()->'arena',m.x,m.y) and
     (s#>>'{bossEncounter,phase}'='opening' or s#>>'{bossEncounter,phase}'='battle' and
      (action in ('room_return','room_finish','room_teleport','room_enter') or action='use_item' and payload->>'kind'='warp'))
    then raise exception 'ボス戦中はここから移動できません。';end if;
    if action='interact' or action='room_stairs' then
     perform online_magma_interact(m,case when action='room_stairs' then 'magma_exit' else payload->>'id' end);
     action:='poll';payload:='{}';
    elsif action='use_item' and payload->>'kind'='dynamite' then
     perform online_magma_dynamite(m);action:='poll';payload:='{}';
    elsif action='move' then
     perform online_magma_walk(m,p,gen_random_uuid(),1,jsonb_build_object('steps',jsonb_build_array(payload)));
     action:='poll';payload:='{}';
    end if;
   end if;
   if target_floor=3 then$new$);
 d:=replace(d,$old$'use_item','room_return','room_teleport'$old$,$new$'use_item','room_return','room_finish','room_teleport'$new$);
 d:=replace(d,'m.floor=3 and abs(m.x-5)+abs(m.y-6)>2','m.floor=3 and abs(m.x-33)+abs(m.y-47)>2');
 d:=replace(d,$old$if target_floor=3 then
$old$,$new$if target_floor=3 then
    if p.location not in ('town','dungeon') then raise exception '町かダンジョンから開始してください。';end if;
$new$);
 d:=replace(d,$old$update online_adventure_members set floor=3,x=5,y=8,dir='down',rail_trip=null where id=m.id;$old$,
  $new$if p.location='town' and abs(p.x-3)+abs(p.y-9)>3 then raise exception '町の冒険掲示板に近づいてください。';end if;
    perform online_magma_enter(m.id);$new$);
 hook:=$old$result:=jsonb_set(result,'{adventure,snapshot}',(result#>'{adventure,snapshot}')||'{"enemies":[],"telegraphs":[],"events":[]}'::jsonb);$old$;
 if strpos(d,hook)=0 then raise exception 'Magma world packet hook missing';end if;
 d:=replace(d,hook||chr(10)||$old$   result:=jsonb_set(result,'{trainingHits}','[]');$old$,
  $new$select * into m from online_adventure_members where character_id=(result#>>'{active,id}')::uuid and finished_at is null;
   result:=online_snow_packet(result,m)||jsonb_build_object('serverTime',online_adventure_now_ms());
   result:=jsonb_set(result,'{adventure,railUnlocked}','false'::jsonb);$new$);
 if strpos(d,hook)>0 then raise exception 'Magma world packet was not patched';end if;
 execute d;

 select oid::regprocedure into strict proc from pg_proc where pronamespace='public'::regnamespace and proname like 'online_world%'
  and position($hook$quantity:=coalesce((c.inventory->>'warp')$hook$ in prosrc)>0;
 d:=replace(pg_get_functiondef(proc),chr(13),'');
 hook:=$old$quantity:=coalesce((c.inventory->>'warp')::int,0);$old$;
 d:=replace(d,hook,$new$if m.floor=3 then
   s:=online_magma_state(m.room_id);
   if online_magma_in_area(online_magma_plan()->'arena',m.x,m.y) and s#>>'{bossEncounter,phase}' in ('opening','battle')
   then raise exception 'ボス戦中はここから移動できません。';end if;
  end if;$new$||hook);
 d:=replace(d,'when m.floor=2 then 35 else 5 end;','when m.floor=2 then 35 when m.floor=3 then 33 else 5 end;');
 d:=replace(d,'when m.floor=2 then 67 else 8 end;','when m.floor=2 then 67 when m.floor=3 then 46 else 8 end;');
 d:=replace(d,'and not(m.floor=1 and exists','and not(m.floor in(1,3) and exists');
 d:=replace(d,$old$if m.floor=1 then perform online_maze_sync(m.room_id);end if;$old$,
  $new$if m.floor=1 then perform online_maze_sync(m.room_id);
   elsif m.floor=3 then perform online_explore_step(m.room_id,3,spot.x,spot.y,online_magma_plan());end if;$new$);
 execute d;
end$migration$;

alter table public.online_adventure_rooms drop constraint online_adventure_rooms_recruit_floor_check;
alter table public.online_adventure_rooms add constraint online_adventure_rooms_recruit_floor_check check(recruit_floor between 1 and 3);

-- Move occupants of the previous preview chamber to the new entrance.
-- Preserve their old exploration bytes in the private, room-scoped map row.
update public.online_adventure_members set x=33,y=46,dir='down' where floor=3 and x between 1 and 11 and y between 1 and 9;
alter table public.online_adventure_maps add column legacy_preview_tiles bytea;
update public.online_adventure_maps
set legacy_preview_tiles=tiles,
    tiles=decode(repeat('00', (((public.online_magma_plan()->>'width')::int
          *(public.online_magma_plan()->>'height')::int)+7)/8),'hex'),
    revision=revision+1
where floor=3 and length(tiles)=18;

do $$declare f record;begin
 for f in select oid::regprocedure as signature from pg_proc
  where pronamespace='public'::regnamespace and proname like 'online_magma_%'
 loop execute format('revoke all on function %s from public,anon,authenticated',f.signature);end loop;
end$$;

notify pgrst,'reload schema';
commit;
