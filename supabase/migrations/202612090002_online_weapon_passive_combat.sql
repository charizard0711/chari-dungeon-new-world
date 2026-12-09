begin;
set local lock_timeout='5s';

alter table public.online_characters
 add column weapon_passive jsonb,
 add column weapon_passive_state jsonb not null default '{}',
 add column weapon_guard_at bigint not null default 0;
alter table public.online_adventure_members add column weapon_walk_tiles bigint not null default 0;

create function public.online_cache_equipped_weapon_passive() returns trigger
language plpgsql set search_path=public,pg_temp as $$
begin
 new.weapon_passive:=null;
 if new.gear->>'weapon'='true' then
  select value->'passive'||jsonb_build_object('id',value->>'id') into new.weapon_passive
   from jsonb_array_elements(coalesce(new.instances->'weapon','[]'))
   where value->>'id'=new.gear->>'weapon_instance_id' limit 1;
 end if;
 if tg_op='UPDATE' and new.weapon_passive is distinct from old.weapon_passive then
  new.weapon_passive_state:='{}';
 end if;
 return new;
end$$;
create trigger online_cache_equipped_weapon_passive before insert or update of instances,gear
 on public.online_characters for each row execute function public.online_cache_equipped_weapon_passive();
update public.online_characters set gear=gear where gear->>'weapon'='true';

create function public.online_count_weapon_walk() returns trigger
language plpgsql set search_path=public,pg_temp as $$
declare distance int:=abs(new.x-old.x)+abs(new.y-old.y);
begin
 if new.floor=old.floor and distance between 1 and 3 and new.rail_trip is null and old.rail_trip is null
  and new.boss_warp_revision=old.boss_warp_revision then
  new.weapon_walk_tiles:=old.weapon_walk_tiles+distance;
 end if;
 return new;
end$$;
create trigger online_count_weapon_walk before update of x,y on public.online_adventure_members
 for each row execute function public.online_count_weapon_walk();

create function public.online_weapon_passive_value(passive jsonb,low int,high int) returns int
language sql immutable set search_path=public,pg_temp as $$
 select round(low+(high-low)*(greatest(1,least(10,coalesce((passive->>'level')::int,1)))-1)/9.0)::int
$$;

create function public.online_weapon_speed(passive jsonb,runtime jsonb,movement boolean) returns numeric
language sql stable set search_path=public,pg_temp as $$
 select 1 + case when movement and passive->>'code'='V'
  and coalesce((runtime->>'until')::bigint,0)>online_adventure_now_ms()
 then online_weapon_passive_value(passive,18,32)/100.0 when not movement and passive->>'code'='B'
 then online_weapon_passive_value(passive,1,4)/100.0 when not movement and passive->>'code'='L'
  and coalesce((runtime->>'until')::bigint,0)>online_adventure_now_ms()
 then online_weapon_passive_value(passive,7,17)/100.0 else 0 end
$$;

create function public.online_weapon_take_hit() returns trigger
language plpgsql set search_path=public,pg_temp as $$
declare stamp bigint;
begin
 if new.hp>=old.hp or old.hp<=0 then return new;end if;
 if old.weapon_passive->>'code'='N' then
  stamp:=online_adventure_now_ms();
  new.weapon_passive_state:=new.weapon_passive_state||jsonb_build_object('damageAt',stamp);
 elsif old.weapon_passive->>'code'='Y' and new.hp<=0 then
  stamp:=online_adventure_now_ms();
  if old.weapon_guard_at<=stamp and exists(select 1 from online_presence p where p.character_id=new.id and p.location='dungeon') then
   new.hp:=greatest(1,round(online_equipment_hp(new.gear)*online_weapon_passive_value(old.weapon_passive,10,28)/100.0)::int);
   new.weapon_guard_at:=stamp+120000;
  end if;
 end if;
 return new;
end$$;
create trigger online_weapon_take_hit before update of hp on public.online_characters
 for each row execute function public.online_weapon_take_hit();

create function public.online_weapon_guard_damage(amount int,attacker text,passive jsonb,runtime jsonb)
returns int language sql stable set search_path=public,pg_temp as $$
 select case when amount>0 and passive->>'code'='O' and attacker=runtime->>'guardSource'
  and coalesce((runtime->>'guardUntil')::bigint,0)>online_adventure_now_ms()
 then greatest(1,round(amount*(1-online_weapon_passive_value(passive,6,14)/100.0))::int)
 else amount end
$$;

create function public.online_weapon_hit(
 c online_characters,m online_adventure_members,enemy jsonb,kind text,amount int,
 runtime jsonb,first_hit boolean,moved_at timestamptz,stamp bigint,
 out damage int,out state jsonb,out target jsonb,out heal int,out echo int
) language plpgsql set search_path=public,pg_temp as $$
declare
 passive jsonb:=c.weapon_passive; code text:=passive->>'code'; normal boolean:=kind='attack';
 bosstype boolean:=coalesce((enemy->>'boss')::boolean,false) or coalesce((enemy->>'elite')::boolean,false);
 maxhp int; percent int:=0; count_hits int; every int;
begin
 damage:=amount;state:=runtime;target:=enemy;heal:=0;echo:=0;
 if code is null or amount<=0 or kind not in ('attack','skill') then return;end if;
 if normal and first_hit and code in ('M','O','P','S','U') then
  every:=case when code in('M','S') then 5 else 4 end;
  count_hits:=1+coalesce((state->>'count')::int,0);
  state:=state||jsonb_build_object('count',count_hits%every);
 end if;
 case code
 when 'A' then if normal then percent:=online_weapon_passive_value(passive,1,3);end if;
 when 'C' then if normal and first_hit and random()<online_weapon_passive_value(passive,3,8)/100.0 then percent:=50;end if;
 when 'D' then if not coalesce(enemy->'contributors','{}')?c.id::text then percent:=online_weapon_passive_value(passive,6,16);end if;
 when 'E' then if (enemy->>'hp')::int<=(enemy->>'max')::int*.30 then percent:=online_weapon_passive_value(passive,4,10);end if;
 when 'F' then if c.hp>=online_equipment_hp(c.gear)*.80 then percent:=online_weapon_passive_value(passive,4,10);end if;
 when 'G' then if not bosstype and not coalesce((enemy->>'retainer')::boolean,false) then percent:=online_weapon_passive_value(passive,5,12);end if;
 when 'H' then if bosstype then percent:=online_weapon_passive_value(passive,5,13);end if;
 when 'I' then
  if m.weapon_walk_tiles-coalesce((state->>'walk')::bigint,0)>=2 then percent:=online_weapon_passive_value(passive,7,18);end if;
  state:=state||jsonb_build_object('walk',m.weapon_walk_tiles);
 when 'J' then if moved_at<=clock_timestamp()-interval '2 seconds' then percent:=online_weapon_passive_value(passive,6,14);end if;
 when 'K' then
  if first_hit then
   count_hits:=case when state->>'target'=enemy->>'id' then least(4,1+coalesce((state->>'streak')::int,0)) else 0 end;
   state:=state||jsonb_build_object('target',enemy->>'id','streak',count_hits);
   percent:=count_hits*online_weapon_passive_value(passive,2,5);
  end if;
 when 'M' then
  if count_hits=every then maxhp:=online_equipment_hp(c.gear);heal:=greatest(1,round(maxhp*online_weapon_passive_value(passive,1,4)/100.0)::int);end if;
 when 'N' then
  if coalesce((state->>'damageAt')::bigint,0)>coalesce((state->>'usedDamageAt')::bigint,0)
     and coalesce((state->>'readyAt')::bigint,0)<=stamp then
   percent:=online_weapon_passive_value(passive,20,55);
   state:=state||jsonb_build_object('readyAt',stamp+6000,'usedDamageAt',state->'damageAt');
  end if;
 when 'O' then if count_hits=every then state:=state||jsonb_build_object('guardSource',enemy->>'id','guardUntil',stamp+4000);end if;
 when 'P' then
  if count_hits=every then target:=enemy||jsonb_build_object('weaponSlowUntil',stamp+2000,
    'weaponSlowPercent',online_weapon_passive_value(passive,15,35)/(case when bosstype then 2.0 else 1.0 end));end if;
 when 'Q' then if kind='skill' then percent:=online_weapon_passive_value(passive,12,28);end if;
 when 'R' then if c.hp<=online_equipment_hp(c.gear)*.35 then percent:=online_weapon_passive_value(passive,14,32);end if;
 when 'S' then if count_hits=every then echo:=online_weapon_passive_value(passive,40,90);end if;
 when 'U' then if count_hits=every then echo:=online_weapon_passive_value(passive,35,80);end if;
 when 'V' then
  if coalesce((state->>'until')::bigint,0)>stamp and coalesce((state->>'attack')::boolean,false) then
   percent:=online_weapon_passive_value(passive,25,50);state:=state||'{"attack":false}';
  end if;
 when 'W' then if kind='skill' then echo:=online_weapon_passive_value(passive,35,65);end if;
 when 'X' then
  if normal and coalesce((enemy->>'boss')::boolean,false) and (enemy->>'hp')::int<=(enemy->>'max')::int*.50
   and coalesce((state->>'readyAt')::bigint,0)<=stamp then
   percent:=online_weapon_passive_value(passive,50,110);state:=state||jsonb_build_object('readyAt',stamp+8000);
  end if;
 when 'Z' then
  if kind='skill' then state:=state||jsonb_build_object('until',stamp+8000);
  elsif coalesce((state->>'until')::bigint,0)>stamp and coalesce((state->>'readyAt')::bigint,0)<=stamp then
   echo:=online_weapon_passive_value(passive,40,75);state:=state||jsonb_build_object('readyAt',stamp+1000);
  end if;
 else null;
 end case;
 damage:=round(amount*(1+percent/100.0))::int;
end$$;

create function public.online_weapon_slow_interval(enemy jsonb,base int,stamp bigint)
returns int language sql immutable set search_path=public,pg_temp as $$
 select case when coalesce((enemy->>'weaponSlowUntil')::bigint,0)>stamp
 then round(base / (1-coalesce((enemy->>'weaponSlowPercent')::numeric,0)/100))::int else base end
$$;

create function public.online_weapon_echo_tick(s jsonb,rid uuid,floor_no int,stamp bigint)
returns jsonb language plpgsql set search_path=public,pg_temp as $$
declare
 echoes jsonb:=s->'weaponEchoes';pending jsonb:='[]';fx jsonb:='[]';pulse jsonb;enemy jsonb;
 enemies jsonb:=s->'enemies';pos int;damage int;hp int;x int;y int;actor uuid;code text;plan jsonb;
 origin_x int;origin_y int;wx int;wy int;dx int;dy int;span int;
begin
 if echoes is null then return s;end if;
 for pulse in select value from jsonb_array_elements(echoes) loop
  if (pulse->>'due')::bigint>stamp then pending:=pending||jsonb_build_array(pulse);continue;end if;
  if stamp-(pulse->>'due')::bigint>2500 or s#>>'{bossEncounter,phase}' in ('opening','returning') then continue;end if;
  actor:=(pulse->>'actor')::uuid;code:=pulse->>'code';
  if not exists(select 1 from online_adventure_members a join online_characters c on c.id=a.character_id
   join online_presence p on p.character_id=a.character_id
   where a.room_id=rid and a.floor=floor_no and a.character_id=actor and a.finished_at is null
    and a.rail_trip is null and p.location='dungeon' and c.hp>0
    and a.boss_warp_revision=coalesce((pulse->>'warpRevision')::bigint,0)) then continue;end if;
  for pos,enemy in select ordinality::int-1,value from jsonb_array_elements(enemies) with ordinality loop
   hp:=coalesce((enemy->>'hp')::int,0);if hp<=0 then continue;end if;
   x:=(enemy->>'x')::int;y:=(enemy->>'y')::int;
   if code='S' then
    if enemy->>'id'=pulse->>'target' or abs(x-(pulse->>'x')::int)+abs(y-(pulse->>'y')::int)>2 then continue;end if;
    if floor_no=1 and online_in_boss_room(x,y)<>online_in_boss_room((pulse->>'x')::int,(pulse->>'y')::int) then continue;end if;
    plan:=coalesce(plan,case floor_no when 2 then online_snow_plan() when 3 then online_magma_plan()
       when 4 then online_storm_plan() when 5 then online_dark_plan() else
       (select data from online_adventure_config where id='floor1') end);
    if not online_spirit_skill_reachable(floor_no,plan,s,'{}',online_spirit_skill_in_arena(floor_no,plan,
     (pulse->>'x')::int,(pulse->>'y')::int),(pulse->>'x')::int,(pulse->>'y')::int,x,y) then continue;end if;
   elsif code='W' then
    origin_x:=(pulse->>'x')::int;origin_y:=(pulse->>'y')::int;
    wx:=x-origin_x;wy:=y-origin_y;dx:=(pulse->>'dx')::int;dy:=(pulse->>'dy')::int;
    if not (case pulse->>'weaponType'
     when 'greatsword' then greatest(abs(wx),abs(wy))=1
     when 'lance' then (wx=0 or wy=0) and abs(wx)+abs(wy)<=2
     when 'longsword' then wx*dx+wy*dy=1 and abs(wx*dy-wy*dx)<=1
     else wx*dy=wy*dx and wx*dx+wy*dy between 1 and (pulse->>'reach')::int end) then continue;end if;
    span:=greatest(abs(wx),abs(wy));
    if exists(select 1 from generate_series(1,span) step where online_adventure_blocked(
     origin_x+round(wx*step::numeric/nullif(span,0))::int,origin_y+round(wy*step::numeric/nullif(span,0))::int,floor_no,s))
     then continue;end if;
   elsif enemy->>'id'<>pulse->>'target' then continue;
   end if;
   if floor_no=5 and not online_dark_targetable(s,enemy,stamp) then continue;end if;
   damage:=least(hp,coalesce((pulse->'damageByTile'->>format('%s,%s',x,y))::int,(pulse->>'damage')::int));
   if floor_no=5 then damage:=online_dark_damage_limit(s,enemy,damage);end if;
   if floor_no=1 and enemy->>'id'='vesper' and coalesce((s#>>'{bossEncounter,smashCount}')::int,0)<2 then
    damage:=least(damage,greatest(0,hp-ceil((enemy->>'max')::numeric*(2-coalesce((s#>>'{bossEncounter,smashCount}')::int,0))/3)::int));
   end if;
   if damage<=0 then continue;end if;
   enemy:=enemy||jsonb_build_object('hp',hp-damage,'contributors',
    coalesce(enemy->'contributors','{}')||jsonb_build_object(actor::text,true));
   enemies:=jsonb_set(enemies,array[pos::text],enemy);
   if jsonb_array_length(fx)<32 then
    fx:=fx||jsonb_build_array(jsonb_build_object('id',(pulse->>'id')||':'||(enemy->>'id'),'code',code,'x',x,'y',y,'at',stamp,'damage',damage));
   end if;
   if floor_no=5 then s:=online_dark_progress(s,enemy);end if;
   if hp=damage then
    perform online_floor_kill(rid,floor_no,actor,enemy);
    case floor_no
     when 5 then s:=online_dark_after_kill(s,enemy,stamp);
     when 4 then s:=online_storm_after_kill(s,enemy,stamp);
     when 3 then s:=online_magma_after_kill(s,enemy,stamp);
     when 2 then
      if enemy->>'id'='snow-bear' then s:=s||'{"snowCore":true}';end if;
      if enemy->>'id'='glacio' then s:=s||jsonb_build_object('stairs',true,'telegraphs','[]'::jsonb,'iceWalls','[]'::jsonb,
       'bossEncounter',jsonb_build_object('phase','cleared','at',stamp));end if;
     else
      if enemy->>'id'='vesper' then
       s:=s||jsonb_build_object('stairs',true,'telegraphs','[]'::jsonb,
        'bossEncounter',jsonb_build_object('phase','cleared','at',stamp));
       update online_adventure_rooms set status='cleared' where id=rid;
       insert into online_adventure_rewards(room_id,character_id)
        select rid,a.character_id from online_adventure_members a where a.room_id=rid and a.finished_at is null
        on conflict do nothing;
      end if;
    end case;
    if enemy?'dropKey' and not coalesce(s->'keys','[]')?(enemy->>'dropKey') then
     s:=s||jsonb_build_object('keys',coalesce(s->'keys','[]')||jsonb_build_array(enemy->>'dropKey'));
    end if;
   end if;
  end loop;
 end loop;
 s:=s||jsonb_build_object('enemies',enemies);
 if jsonb_array_length(pending)>0 then s:=s||jsonb_build_object('weaponEchoes',pending);else s:=s-'weaponEchoes';end if;
 if jsonb_array_length(fx)>0 then s:=s||jsonb_build_object('weaponEchoHits',fx);end if;
 return s;
end$$;

do $wiring$
declare edit record;definition text;
begin
 for edit in select * from (values
  ('public.online_character_attack_ms(uuid)',$old$online_equipment_haste(case when coalesce((c.gear->>'gloves')::boolean,false)then g.grade end)$old$,
   $new$(online_equipment_haste(case when coalesce((c.gear->>'gloves')::boolean,false)then g.grade end)*online_weapon_speed(c.weapon_passive,c.weapon_passive_state,false))$new$),
  ('public.online_move_step_ms(uuid)',$old$online_equipment_haste(case when coalesce((c.gear->>'boots')::boolean,false)then k.grade end)$old$,
   $new$(online_equipment_haste(case when coalesce((c.gear->>'boots')::boolean,false)then k.grade end)*online_weapon_speed(c.weapon_passive,c.weapon_passive_state,true))$new$),
  ('public.online_world_adventures(text,jsonb)',$old$prior_floor int;entry_cfg jsonb;entry_state jsonb;$old$,
   $new$prior_floor int;entry_cfg jsonb;entry_state jsonb;
    passive_runtime jsonb;passive_hit record;passive_at bigint;passive_first boolean;passive_echo int;
    passive_heal int;passive_kills int;passive_charge int;passive_w_damage jsonb;passive_w_base int;$new$),
  ('public.online_world_adventures(text,jsonb)',$old$items:=s->'enemies';hit:=false;damage:=0;impact_cells:='[]'::jsonb;$old$,
   $new$items:=s->'enemies';hit:=false;damage:=0;impact_cells:='[]'::jsonb;
    passive_runtime:=c.weapon_passive_state;passive_at:=online_adventure_now_ms();
    if passive_runtime->>'scope' is distinct from room.id::text||':'||member.floor then
     passive_runtime:=jsonb_build_object('scope',room.id::text||':'||member.floor,'damageAt',passive_runtime->'damageAt');
    end if;
    passive_first:=true;passive_heal:=0;passive_kills:=0;passive_charge:=0;
    passive_w_damage:='{}';passive_w_base:=null;$new$),
  ('public.online_world_adventures(text,jsonb)',$old$enemy:=enemy||jsonb_build_object('hitTurn',$old$,
   $new$passive_echo:=0;
    if c.weapon_passive is not null and action in ('attack','skill') and n>0 then
     select * into passive_hit from online_weapon_hit(c,member,enemy,action,n,passive_runtime,passive_first,pres.moved_at,passive_at);
     n:=passive_hit.damage;passive_runtime:=passive_hit.state;enemy:=passive_hit.target;
     passive_heal:=passive_heal+passive_hit.heal;passive_echo:=passive_hit.echo;passive_first:=false;
    end if;
    enemy:=enemy||jsonb_build_object('hitTurn',$new$),
  ('public.online_world_adventures(text,jsonb)',$old$damage:=damage+n;hit:=true;$old$,
   $new$if n>0 and passive_echo>0 and c.weapon_passive->>'code'='W' then
      passive_w_base:=coalesce(passive_w_base,greatest(1,round(n*passive_echo/100.0)::int));
      passive_w_damage:=passive_w_damage||jsonb_build_object(
       format('%s,%s',enemy->>'x',enemy->>'y'),greatest(1,round(n*passive_echo/100.0)::int));
     elsif n>0 and passive_echo>0 and jsonb_array_length(coalesce(s->'weaponEchoes','[]'))<32 then
      s:=s||jsonb_build_object('weaponEchoes',coalesce(s->'weaponEchoes','[]')||jsonb_build_array(jsonb_build_object(
       'id',gen_random_uuid(),'actor',c.id,'code',c.weapon_passive->>'code','target',enemy->>'id','warpRevision',member.boss_warp_revision,
       'x',enemy->'x','y',enemy->'y','damage',greatest(1,round(n*passive_echo/100.0)::int),
       'due',passive_at+case c.weapon_passive->>'code' when 'U' then 220 when 'Z' then 130 else 0 end)));
     end if;
     damage:=damage+n;hit:=true;$new$),
  ('public.online_world_adventures(text,jsonb)',$old$seq:=coalesce((s->>'seq')::int,0)+1;events:=coalesce(s->'events','[]')||jsonb_build_array(jsonb_build_object('id',seq,'character_id',c.id,'damage',damage,'dir',kind,$old$,
   $new$if passive_w_base is not null and jsonb_array_length(coalesce(s->'weaponEchoes','[]'))<32 then
     s:=s||jsonb_build_object('weaponEchoes',coalesce(s->'weaponEchoes','[]')||jsonb_build_array(jsonb_build_object(
      'id',gen_random_uuid(),'actor',c.id,'code','W','warpRevision',member.boss_warp_revision,
      'x',member.x,'y',member.y,'dx',dx,'dy',dy,'weaponType',attack_type,'reach',reach,
      'damage',passive_w_base,'damageByTile',passive_w_damage,'due',passive_at+800)));
    end if;
    seq:=coalesce((s->>'seq')::int,0)+1;events:=coalesce(s->'events','[]')||jsonb_build_array(jsonb_build_object('id',seq,'character_id',c.id,'damage',damage,'dir',kind,$new$),
  ('public.online_world_adventures(text,jsonb)',$old$perform online_floor_kill(room.id,member.floor,c.id,enemy);$old$,
   $new$if action in ('attack','skill') then passive_kills:=passive_kills+1;end if;
     perform online_floor_kill(room.id,member.floor,c.id,enemy);$new$),
  ('public.online_world_adventures(text,jsonb)',$old$update online_adventure_members set attack_at=clock_timestamp(),dir=kind where id=member.id;$old$,
   $new$if c.weapon_passive is not null and action in ('attack','skill') then
     if passive_kills>0 then
      case c.weapon_passive->>'code'
       when 'L' then passive_runtime:=passive_runtime||jsonb_build_object('until',passive_at+8000);
       when 'V' then passive_runtime:=passive_runtime||jsonb_build_object('until',passive_at+5000,'attack',true);
       when 'T' then if coalesce((passive_runtime->>'readyAt')::bigint,0)<=passive_at then
        passive_runtime:=passive_runtime||jsonb_build_object('readyAt',passive_at+3000);
        passive_charge:=online_weapon_passive_value(c.weapon_passive,8,18);
       end if;
       else null;
      end case;
     end if;
     if passive_runtime is distinct from c.weapon_passive_state or passive_heal>0 or passive_charge>0 then
      update online_characters set weapon_passive_state=passive_runtime,
       hp=least(online_equipment_hp(gear),hp+passive_heal),
       skill_steps_remaining=case when action='attack' then greatest(0,skill_steps_remaining-passive_charge) else skill_steps_remaining end
      where id=c.id;
     end if;
    end if;
    update online_adventure_members set attack_at=clock_timestamp(),dir=kind where id=member.id;$new$),
  ('public.online_world_adventures(text,jsonb)',$old$skill_steps_remaining=coalesce((cat.skill->>'chargeSteps')::int,100),hp=$old$,
   $new$skill_steps_remaining=greatest(0,coalesce((cat.skill->>'chargeSteps')::int,100)-passive_charge),hp=$new$)
 ) hooks(signature,needle,patch)
 loop
  definition:=replace(pg_get_functiondef(edit.signature::regprocedure),chr(13),'');
  if array_length(string_to_array(definition,edit.needle),1)<>2 then
   raise exception 'Weapon passive combat hook changed in % (%)',edit.signature,edit.needle;
  end if;
  execute replace(definition,edit.needle,replace(edit.patch,chr(13),''));
 end loop;
end$wiring$;

do $ticks$
declare floor_no integer; signature text; definition text; needle text; replacement text; source text; guard_expression text;
begin
 for floor_no in 1..5 loop
  signature:=format('public.online_%s_tick(uuid)',(array['adventure','snow','magma','storm','dark'])[floor_no]);
  definition:=replace(pg_get_functiondef(signature::regprocedure),chr(13),'');
  needle:=case floor_no when 1 then $hook$b:=s->'bossEncounter';$hook$
   when 2 then $hook$es:=s->'enemies';$hook$ else $hook$phase:=s#>>'{bossEncounter,phase}';arena:=cfg->'arena';enemies:=s->'enemies';$hook$ end;
  if array_length(string_to_array(definition,needle),1)<>2 then raise exception 'Weapon echo tick hook changed: %',signature;end if;
  replacement:=format('s:=online_weapon_echo_tick(s,rid,%s,%s);',floor_no,case when floor_no=1 then 'nowms' else 'stamp' end);
  if floor_no=2 then replacement:=replacement||$shape$phase:=s#>>'{bossEncounter,phase}';$shape$;end if;
  definition:=replace(definition,needle,replacement||needle);

  source:=case floor_no when 1 then 't' when 2 then 'warning_record' else 'warning' end;
  guard_expression:=case floor_no
   when 1 then $old$online_wind_warning_damage(greatest(2,(t->>'damage')::int-online_adventure_defence(id)),spirit_element,t,s->'enemies',gear)$old$
   when 2 then $old$online_wind_warning_damage(greatest(1,(warning_record->>'damage')::int-online_adventure_defence(id)),spirit_element,warning_record,es,gear)$old$
   else $old$online_wind_warning_damage(greatest(1,(warning->>'damage')::int-online_adventure_defence(id)),spirit_element,warning,enemies,gear)$old$ end;
  if array_length(string_to_array(definition,guard_expression),1)<>2 then raise exception 'Weapon mitigation hook changed: %',signature;end if;
  definition:=replace(definition,guard_expression,format(
   $patch$online_weapon_guard_damage(%s,%s->>'source',weapon_passive,weapon_passive_state)$patch$,guard_expression,source));
  if floor_no=2 then
   guard_expression:=$old$case when spirit_element is null and not online_wind_shield_equipped(gear) then greatest(1,(e->>'atk')::int-online_adventure_defence(id))$old$||
    chr(10)||$old$    else online_wind_received_damage(greatest(1,(e->>'atk')::int-online_adventure_defence(id)),spirit_element,online_enemy_attack_element(e),gear) end$old$;
   if array_length(string_to_array(definition,guard_expression),1)<>2 then raise exception 'Weapon snow melee mitigation hook changed';end if;
   definition:=replace(definition,guard_expression,format(
    $patch$online_weapon_guard_damage(%s,e->>'id',weapon_passive,weapon_passive_state)$patch$,guard_expression));
  end if;
  needle:=case floor_no
   when 1 then 'nowms+move_ms'
   when 2 then $old$stamp+(e->>'moveIntervalMs')::int$old$
   when 5 then $old$stamp+greatest(160,coalesce((enemy->>'moveIntervalMs')::int,350)-case when rose then 105 when src='dark_lord' then (boss_phase-1)*55 else 0 end)$old$
   else $old$stamp+coalesce((enemy->>'moveIntervalMs')::int,350)$old$ end;
  if array_length(string_to_array(definition,needle),1)<>2 then raise exception 'Weapon slow hook changed: %',signature;end if;
  replacement:=format('%s+online_weapon_slow_interval(%s,%s,%s)',
   case when floor_no=1 then 'nowms' else 'stamp' end,case when floor_no<=2 then 'e' else 'enemy' end,
   substring(needle,strpos(needle,'+')+1),case when floor_no=1 then 'nowms' else 'stamp' end);
  execute replace(definition,needle,replacement);
 end loop;
 for signature in select unnest(array['public.online_enemy_step_cached(uuid,text,uuid,jsonb,jsonb)','public.online_enemy_step_state(uuid,text,uuid,jsonb)']) loop
  definition:=replace(pg_get_functiondef(signature::regprocedure),chr(13),'');
  guard_expression:=$old$case when spirit_element is null and not online_wind_shield_equipped(gear) then dmg else online_wind_received_damage(dmg,spirit_element,online_enemy_attack_element(e),gear) end$old$;
  if array_length(string_to_array(definition,guard_expression),1)<>2 then raise exception 'Weapon melee mitigation hook changed: %',signature;end if;
  execute replace(definition,guard_expression,format(
   $patch$online_weapon_guard_damage(%s,e->>'id',weapon_passive,weapon_passive_state)$patch$,guard_expression));
 end loop;
 definition:=replace(pg_get_functiondef('public.online_motion_state(uuid)'::regprocedure),chr(13),'');
 needle:=$old$'hp',c.hp,'skillStepsRemaining'$old$;
 if array_length(string_to_array(definition,needle),1)<>2 then raise exception 'Weapon speed pulse hook changed';end if;
 execute replace(definition,needle,$new$'hp',c.hp,
  'attackCooldownMs',case when c.weapon_passive->>'code'='L' then online_character_attack_ms(cid) end,
  'moveStepMs',case when c.weapon_passive->>'code'='V' then online_move_step_ms(cid) end,'skillStepsRemaining'$new$);
end$ticks$;

revoke all on function public.online_cache_equipped_weapon_passive(),public.online_count_weapon_walk(),
 public.online_weapon_passive_value(jsonb,int,int),public.online_weapon_speed(jsonb,jsonb,boolean),
 public.online_weapon_take_hit(),public.online_weapon_guard_damage(int,text,jsonb,jsonb),
 public.online_weapon_hit(online_characters,online_adventure_members,jsonb,text,int,jsonb,boolean,timestamptz,bigint),
 public.online_weapon_slow_interval(jsonb,int,bigint),public.online_weapon_echo_tick(jsonb,uuid,int,bigint)
 from public,anon,authenticated;

commit;
