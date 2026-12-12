import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
for(const [i,tag] of ['wind','light','water','twin'].entries()){
 const floor=i+7;
 const m=JSON.parse(readFileSync('src/online/adventure/floor'+floor+'-'+tag+'.json','utf8'));
 const {width:w,height:h,rows,spawn,bossPad,crests,props,eventPads,railway,effectPanels,enemies,boss}=m;
 const cell=({x,y})=>y*w+x;
 const neighbors=k=>[k+1,k-1,k+w,k-w];
 const tile=k=>rows[Math.floor(k/w)]?.[k%w];
 const fixed=new Set(props.filter(p=>['chest','portal'].includes(p.kind)).map(cell));
 const gates=new Set(railway.stations.flatMap(s=>[cell({x:s.gateX,y:s.gateY}),cell({x:s.gateX+1,y:s.gateY})]));
 function walk(from,open,alt,rail=false){
   const q=[cell(from)],found=new Set(q);
   for(let i=0;i<q.length;i++)for(const k of neighbors(q[i])){
     if(found.has(k)||fixed.has(k)||gates.has(k)&&!rail)continue;
     if(('.HPA'+(open?'R':'')+(alt?'X':'Y')).includes(tile(k)??'!')){found.add(k);q.push(k);}
   }
   return found;
 }
 const points=new Set();
 for(const p of [spawn,...props,...effectPanels,...enemies,...eventPads,boss]){
   assert(!points.has(cell(p)),floor+' overlap '+p.id);points.add(cell(p));
   assert('.AHPR'.includes(tile(cell(p))),floor+' invalid '+p.id+' '+tile(cell(p)));
 }
 assert.equal(new Set(enemies.map(p=>p.key)).size,2);
 assert.equal(effectPanels.filter(p=>p.bossPanel).length,4);
 assert.equal(m.rows.length,h);assert(rows.every(r=>r.length===w));
 for(const alt of [false,true]){
   const field=walk(spawn,false,alt),all=walk(spawn,true,alt,true);
   assert(!field.has(cell(bossPad))&&all.has(cell(bossPad)),floor+' gate failed');
   for(const p of [...crests,...eventPads,...enemies,...effectPanels.filter(p=>!p.bossPanel)]){
     assert(field.has(cell(p)),floor+' missing '+p.id+' alt='+alt);
   }
   for(const p of fixed)assert(neighbors(p).some(k=>field.has(k)),floor+' chest '+p%w+','+Math.floor(p/w)+' alt='+alt);
   for(const s of railway.stations){
     const pad=cell({x:s.padX,y:s.padY});
     assert(!field.has(pad)&&all.has(pad),floor+' station '+s.id);
   }
   for(let k=0;k<h*w;k++)if(('.AHPR'+(alt?'X':'Y')).includes(tile(k))&&!fixed.has(k))assert(all.has(k),floor+' island '+k%w+','+Math.floor(k/w));
 }
 for(const [i,p] of railway.route.entries()){
   assert.equal(tile(cell(p)),'T');
   if(i)assert(neighbors(cell(p)).includes(cell(railway.route[i-1])));
 }
 assert(readFileSync('supabase/migrations/202612120006_online_elemental_layouts.sql','utf8').includes(JSON.stringify(m)));
 console.log('PASS',floor,tag,crests.length,'mechanisms',enemies.length,'enemies',railway.route.length,'track tiles');
}
