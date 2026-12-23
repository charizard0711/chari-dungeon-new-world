import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {ADVENTURE_CONFIG as map,adventureBlocked} from '../src/online/adventure/layout';
import panels from '../src/online/adventure/panelConfig.json';
const sql=readFileSync('supabase/migrations/202612180002_online_floor1_route.sql','utf8');
// Apply the later server/ramil.sql and server/entry-rock.sql layout changes.
const route=JSON.parse(sql.split('$route$')[1]);
route.props=route.props.filter((p:{id:string})=>p.id!=='spring');
Object.assign(route.props.find((p:{id:string})=>p.id==='surveyor'),{x:92,y:65});
for(const e of route.enemies){
 if(!e.elite&&!e.boss)e.hp=e.max=Math.round(e.max*7/10);
 if(e.id==='m1')e.x=65;
 if(e.id==='m2')e.x=74;
}
assert.deepEqual(route,map);
assert.deepEqual(JSON.parse(sql.split('$panels$')[1]),panels);
const key=(x:number,y:number)=>x+','+y;
function reach(keys:string[],start=map.spawn,phase='waiting',bridge='down'){
 const seen=new Set<string>(),queue=[start];
 for(const {x,y} of queue){
  if(seen.has(key(x,y))||adventureBlocked(x,y,{keys,bridge:{phase:bridge,rock:bridge==='up'?map.cooperative.panel:undefined},bossEncounter:{phase}}))continue;
  seen.add(key(x,y));
  queue.push({x:x+1,y},{x:x-1,y},{x,y:y+1},{x,y:y-1});
 }
 return seen;
}
const lamps=map.objects.filter(p=>p.atlas==='detail'&&p.frame===4);
assert.equal(lamps.length,9);
for(const lamp of lamps){
 assert.ok(adventureBlocked(lamp.x,lamp.y,{}));
 assert.ok(!adventureBlocked(lamp.x,lamp.y+1,{}));
}
const before=reach([]),after=reach(['amber']),arena=reach(['amber'],map.boss.arrival),closed=reach(['amber'],map.spawn,'battle');
assert.deepEqual(map.enemies.filter(e=>e.elite).map(e=>e.id),['guardian']);
assert.ok(!map.enemies.some(e=>e.key==='m_spider'));
for(const e of [...map.enemies,...panels]){
 assert.ok(after.has(key(e.x,e.y))||arena.has(key(e.x,e.y)),e.id);
}
const raised=reach([],map.spawn,'waiting','up');
assert.ok(before.has(key(map.cooperative.panel.x,map.cooperative.panel.y)));
assert.ok(!before.has('72,67')&&before.has('71,67'));
assert.ok(!before.has('91,65')&&raised.has('91,65')&&!raised.has('92,65'));
for(let x=73;x<=82;x++)assert.ok(before.has(key(x,67)));
for(const a of map.areas){
 if(a.id==='coop'){
  assert.ok(!after.has(key(a.sx,a.sy))&&raised.has(key(a.sx,a.sy)));
  continue;
 }
 assert.equal(before.has(key(a.sx,a.sy)),a.id!=='boss',a.id);
 assert.ok((a.id==='boss'?arena:after).has(key(a.sx,a.sy)),a.id);
}
assert.ok(before.has('25,12')&&!closed.has('47,15')&&!after.has('47,15')&&arena.has('47,15')&&!arena.has('25,12'));
for(const p of map.props.filter(p=>p.kind==='chest')){
 assert.ok([[1,0],[-1,0],[0,1],[0,-1]].some(([dx,dy])=>arena.has(key(p.x+dx,p.y+dy))||(p.id==="coop_gold"?raised:after).has(key(p.x+dx,p.y+dy))),p.id);
}
assert.ok(reach(['amber'],{x:56,y:-4}).has('47,15'));
assert.ok(!reach([],{x:56,y:-4}).has('47,15'));
assert.ok(reach([],{x:49,y:77}).has('49,82'));
assert.ok(!adventureBlocked(51,101,{railGates:{entry:true}}));
console.log('PASS: map parity, stone guardian, one-way portal, rear gate, train, all rooms, enemies, panels and chests');
