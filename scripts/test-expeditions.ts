import assert from 'node:assert/strict';
import {MAGMA_FLOOR,magmaBlocked} from '../src/online/adventure/magmaLayout';
import {STORM_FLOOR} from '../src/online/adventure/stormLayout';
import {DARK_FLOOR} from '../src/online/adventure/darkLayout';
import {SAKURA_FLOOR} from '../src/online/adventure/sakuraLayout';
import {ELEMENTAL_FLOORS} from '../src/online/adventure/elementalLayout';
import {adventureBlocked} from '../src/online/adventure/layout';
import {courtFootprint,entryCourt,entryCourtBlocked} from '../src/online/adventure/entryCourt';
import {onlineLabel} from '../src/localeOnline';
import {waystationSeats} from '../src/online/seats';
import patches from '../src/online/adventure/expeditions.json';

type Point={x:number;y:number;id?:string};
const key=({x,y}:Point)=>x+256*y;
const offsets=[1,-1,256,-256];
const plans=[MAGMA_FLOOR,STORM_FLOOR,DARK_FLOOR,SAKURA_FLOOR,...ELEMENTAL_FLOORS];
const entryLayouts=new Set<string>(),labels=new Set<string>();
let spans=0;
const errors:string[]=[];
for(const [i,p] of plans.entries()){
 const floor=i+3,patch=patches[i],court=entryCourt(floor)!;
 const check=(ok:unknown,what:string)=>{if(!ok)errors.push(floor+'F '+what)};
 assert.deepEqual(p.spawn,court.spawn);
 const closed={floor};
 const open={floor,magmaGateOpen:true,stormGateOpen:true,darkGateOpen:true,sakuraGateOpen:true,elementGateOpen:true};
 const railGates={boss:true,entry:true};
 function flood(state:Parameters<typeof adventureBlocked>[2],mask=false,valve=false){
  const seen=new Set<number>();
  const q=[key(p.spawn)];
  for(const k of q){
   if(seen.has(k))continue;
   const x=k&255,y=k>>8;
   if(valve?magmaBlocked(x,y,{magmaValves:{magma_valve_west:1}}):adventureBlocked(x,y,state))continue;
   if(mask&&'XY'.includes(p.rows[y][x]))continue;
   seen.add(k);
   for(const d of offsets)q.push(k+d);
  }
  return (a:Point,adjacent=false)=>adjacent?offsets.some(d=>seen.has(key(a)+d)):seen.has(key(a));
 }
 const before=flood(closed),after=flood(open),byRail=flood({...open,railGates});
 const persistent=floor>=31?flood(closed,true):before;
 const alt=floor>=7?flood({...closed,elementAlt:true}):before;
 const approach=p.rows.slice(court.y-7,court.y+court.h).join('\n');
 entryLayouts.add(approach);
 const blocks=courtFootprint(court);
 assert.equal(new Set(blocks.map(key)).size,11);
 for(const b of blocks){
  check(entryCourtBlocked(floor,b.x,b.y)&&adventureBlocked(b.x,b.y,closed)&&adventureBlocked(b.x,b.y,open),'court collision '+key(b));
  check(before(b,true),'no escape from historic save '+b.x+','+b.y);
 }
 const chairs=waystationSeats(floor);
 assert.equal(chairs.length,2);
 for(const offset of [0,1]){
  const seat={x:court.bench.x+offset,y:court.bench.y+1};
  assert.deepEqual(seat,{x:chairs[offset].standX,y:chairs[offset].standY});
  check(before(seat)&&after(seat)&&!p.props.some(q=>key(q)===key(seat)),'bench exit '+offset);
 }
 check(before(court.crystal,true)&&before(court.exit),'spawn to crystal and court exit');
 check(!before(p.bossPad),'boss gate bypass');
 check(after(p.bossPad)&&after(p.boss),'boss unreachable');
 check(persistent(patch.chest,true)&&alt(patch.chest,true),'cache approach');
 check(before({x:patch.chest.x,y:patch.chest.y+1}),'cache preview point');
 check(persistent(patch.guard)&&alt(patch.guard),'guard approach');
 check(!before(patch.chest)&&!adventureBlocked(patch.chest.x,patch.chest.y,closed,[patch.chest.id]),'cache after open');
 check(!p.enemies.some(e=>e.x>=court.x&&e.x<court.x+court.w&&e.y>=court.y&&e.y<court.y+court.h),'enemy spawn on safe path');
 const label=p.areas.at(-1)!.name;
 labels.add(label);
 for(const lang of ['en','ko','zh-CN'] as const)check(onlineLabel(label,lang),'missing '+lang+' translation for '+label);
 if('railway' in p){
  const ride=flood({...closed,railGates});
  for(const s of p.railway.stations){
   const pad={x:s.padX,y:s.padY};
   check(!after(pad),'gate bypass '+s.id);
   check(byRail(pad),'rail pad blocked '+s.id);
   if(s.id==='entry')check(ride(pad),'personal gate blocked before boss');
  }
 }
 for(const e of [...p.enemies,...p.effectPanels])check(after(e),e.id);
 for(const prop of p.props.filter(p=>p.kind==='chest'))check(after(prop,true),prop.id);
 if('crests' in p)for(const c of p.crests)check(persistent(c)&&alt(c),'crest '+c.id);
 if('eventPads' in p)for(const pad of p.eventPads)check(persistent(pad)&&alt(pad),'event pad '+pad.id);
 if('seals' in p)for(const c of p.seals)check(before(c,true),c.id);
 if('relays' in p)for(const c of p.relays)check(before(c,true),c.id);
 if('valves' in p){
  const mid=flood(closed,false,true),sentinel=p.enemies.find(e=>e.elite)!;
  check(before(p.valves[0],true)&&!before(sentinel),'west valve bypass');
  check(mid(sentinel)&&mid(p.valves[1],true)&&!mid({x:84,y:39}),'east valve bypass');
 }
 if(floor>=31)for(const [y,row] of p.rows.entries())for(const [x,v] of [...row].entries()){
  if(!'XY'.includes(v))continue;
  spans++;
  check(before({x,y})===(v==='Y')&&alt({x,y})===(v==='X'),'phase bridge '+x+','+y);
 }
}
assert.deepEqual(errors,[]);
assert.equal(entryLayouts.size,99);
assert.equal(labels.size,99);
assert(spans>500);
console.log('PASS 99 distinct court approaches, cache guards, collisions, escape, seals, panels, rail and boss access, '+spans+' deep phase tiles');
