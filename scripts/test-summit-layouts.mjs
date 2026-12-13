import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

const sql=readFileSync('supabase/migrations/202612130004_online_summit_layouts.sql','utf8');
const registry=readFileSync('src/online/adventure/elementalLayout.ts','utf8');
const specs=JSON.parse(readFileSync('src/online/adventure/summitSpecs.json','utf8'));
assert.deepEqual(specs.map(s=>s.floor),[21,22,23,24,25,26,27,28,29,30]);
assert.equal(new Set(specs.map(s=>s.event)).size,10);
const plans=new Set();
for(const spec of specs){
 const {floor,prefix}=spec,file='floor'+floor+'-'+prefix+'.json';
 const m=JSON.parse(readFileSync('src/online/adventure/'+file,'utf8'));
 const {width:w,height:h,rows,spawn,arena,bossPad,crests,props,eventPads,shelters,railway,effectPanels,enemies,boss}=m;
 const check=(ok,what)=>assert(ok,floor+'F '+what);
 const cell=({x,y})=>y*w+x;
 const tile=k=>rows[Math.floor(k/w)]?.[k%w];
 const neighbors=k=>[k-w,k+w,...(k%w>0?[k-1]:[]),...(k%w<w-1?[k+1]:[])];
 const point=k=>'('+k%w+','+Math.floor(k/w)+')';
 const fixed=new Set(props.filter(p=>['chest','portal'].includes(p.kind)).map(cell));
 const gates=new Set(railway.stations.flatMap(s=>[s.gateY*w+s.gateX,s.gateY*w+s.gateX+1]));
 const walk=(from,alt,open=false,rail=false)=>{
   const q=[cell(from)],dist=new Map([[q[0],0]]);
   const valid='.HPA'+(open?'R':'')+(alt?'X':'Y');
   for(let i=0;i<q.length;i++){
     for(const k of neighbors(q[i])){
       if(dist.has(k)||fixed.has(k)||gates.has(k)&&!rail||!valid.includes(tile(k)??'!'))continue;
       dist.set(k,dist.get(q[i])+1);q.push(k);
     }
   }
   return dist;
 };
 check(m.floor===floor&&m.prefix===prefix,'floor metadata');
 check(m.rows.length===h&&rows.every(r=>r.length===w&&/^[.AMHTPRXY#]+$/.test(r)),'unknown tile');
 check(rows.some(r=>r.includes('X'))&&rows.some(r=>r.includes('Y')),'missing causeways');
 check(!plans.has(rows.join('')),'duplicate maze');
 plans.add(rows.join(''));
 check(registry.includes(file),'not in elementalLayout');
 check(sql.includes("('floor"+floor+"',$map$"+JSON.stringify(m)+"$map$::jsonb)"),'server/client mismatch');
 const ids=new Set(),points=new Map();
 for(const p of [spawn,...props,...effectPanels,...enemies,...eventPads,...m.minions,boss,...m.decor,...shelters]){
   const k=cell(p),label=(p.id??p.art??'shelter/spawn')+' '+point(k);
   if(p.id){
     check(!ids.has(p.id),'duplicate ID '+p.id);ids.add(p.id);
     check(p.id==='entry_crystal'||p.id.startsWith(prefix+'_'),'foreign ID '+p.id);
   }
   check(!points.has(k),'overlap '+label+' with '+points.get(k));
   check('.AHPR'.includes(tile(k)),label+' on '+tile(k));
   points.set(k,label);
 }
 check(props.some(p=>p.kind==='portal'&&p.id==='entry_crystal'),'missing entry portal');
 for(const [kind,key,p] of [['gate','gate',null],['stairs','exit',null],['start','start',bossPad]]){
   check(props.some(s=>s.kind===kind&&s.id===prefix+'_'+key&&(!p||cell(p)===cell(s))),'missing '+kind);
 }
 check(props.filter(p=>p.kind==='chest'&&p.event).length===1&&props.filter(p=>p.kind==='chest').length>=5,'chest count');
 check(enemies.length===24&&new Set(enemies.map(p=>p.key)).size===2,'mob population');
 check(effectPanels.filter(p=>p.bossPanel).length===4&&shelters.length>=2,'arena support');
 for(const p of [...shelters,...m.minions,boss,bossPad,...effectPanels.filter(p=>p.bossPanel)])check(tile(cell(p))==='A','arena boundary');
 check(crests.length>=2&&eventPads.length>=2,'missing devices');
 for(const group of [crests,eventPads])group.forEach((p,j)=>check(p.order===j+1,'pad ordering'));
 check(m.minions.length===spec.minions&&m.minions.every(p=>p.escort&&!p.boss),'escort count');
 check(m.minions.every(p=>p.key===spec.scout||p.key===spec.guard),'escort sprite');
 check(m.element===spec.element&&m.secondary===spec.secondary&&boss.key===spec.boss,'elements & boss');
 check(m.event===spec.event&&m.order===spec.order,'event metadata');
 check(eventPads.length===[3,3,2,2,2,2,3,3,3,7][floor-21],'event pad count');
 check(effectPanels.length===8,'panel count');
 check(neighbors(cell({x:35,y:74})).every(k=>tile(k)==='.'),'landing zone');
 for(const alt of [false,true]){
   const field=walk(spawn,alt),bossRoom=walk(spawn,alt,true),all=walk(spawn,alt,true,true);
   const where=' alt='+alt;
   check(!field.has(cell(bossPad))&&bossRoom.has(cell(bossPad)),'front gate'+where);
   // The entrance and boss stations must not bypass the gate or shorten the approach.
   check(bossRoom.get(cell(bossPad))>=76,'station shortcut'+where);
   const routeViaCrest=crests.map(p=>field.get(cell(p))+walk(p,alt,true).get(cell(bossPad)));
   check(Math.max(...routeViaCrest)>100,'no exploration required'+where);
   for(const p of [...crests,...eventPads,...enemies,...effectPanels.filter(p=>!p.bossPanel)]){
     check(field.has(cell(p)),p.id+' inaccessible'+where);
   }
   for(const k of fixed)check(neighbors(k).some(q=>field.has(q)),'unreachable chest or portal '+point(k)+where);
   for(const s of railway.stations){
     const pad=cell({x:s.padX,y:s.padY});
     check(!bossRoom.has(pad)&&all.has(pad),'station leak or inaccessible '+s.id+where);
   }
   if(floor===23)check(walk(eventPads[0],alt).get(cell(eventPads[1]))===16,'obstructed cataract trial');
   for(let k=0;k<h*w;k++)if(('.AHPR'+(alt?'X':'Y')).includes(tile(k))&&!fixed.has(k))check(all.has(k),'island '+point(k)+where);
 }
 // A solo player can step on all crests, solve the bonus event and return to the
 // front gate without ever walking over the wrong switch or an unopened chest.
 const exclusive=new Set([...crests,...eventPads].map(cell));
 function segment(from,to,alt,open=false){
   const q=[cell(from)],dist=new Map([[q[0],0]]);
   const valid='.H'+(open?'RA':'')+(alt?'X':'Y');
   for(let i=0;i<q.length;i++){
     const k=q[i];
     if(k===cell(to))return dist.get(k);
     for(const n of neighbors(k)){
       if(dist.has(n)||fixed.has(n)||gates.has(n)||!valid.includes(tile(n)??'!')||exclusive.has(n)&&n!==cell(to))continue;
       dist.set(n,dist.get(k)+1);q.push(n);
     }
   }
   return Infinity;
 }
 let source=spawn,mode=false,steps=0;
 function enter(target){
   const distance=segment(source,target,mode,target===bossPad);
   check(Number.isFinite(distance),'cannot walk from '+point(cell(source))+' to '+point(cell(target)));
   steps+=distance;source=target;
   if(crests.includes(target))mode=!mode;
 }
 for(const p of crests)enter(p);
 check(Number.isFinite(segment(source,bossPad,mode,true)),'cannot bypass optional event');
 const order=({reverse:[3,2,1],pendulum:[2,1,3],echo:[1,2,1]})[m.event]??eventPads.map(p=>p.order);
 const required=({alternate:[true,false],eclipse:[false,true,false],still:[false,false],surge:[true,true,true]})[m.event];
 for(const [i,number] of order.entries()){
   const target=eventPads[number-1];
   if(required&&required[i]!==mode){
     const cost=p=>segment(source,p,mode)+segment(p,target,!mode);
     enter([...crests].filter(p=>p!==source).sort((a,b)=>cost(a)-cost(b))[0]);
   }
   if(floor===23&&i===1)check(segment(source,target,mode)<=16,'timed route requires detour');
   enter(target);
 }
 const bonus=props.find(p=>p.event&&p.kind==='chest');
 const landing=neighbors(cell(bonus)).map(k=>({x:k%w,y:Math.floor(k/w)})).filter(p=>!exclusive.has(cell(p)));
 enter(landing.sort((a,b)=>segment(source,a,mode)-segment(source,b,mode))[0]);
 enter(bossPad);
 check(steps>=120&&steps<600,'unreasonable solo route length '+steps);
 for(const [i,p] of railway.route.entries()){
   check(tile(cell(p))==='T','track gap at '+point(cell(p)));
   if(i)check(neighbors(cell(p)).includes(cell(railway.route[i-1])),'track continuity');
 }
 console.log('PASS',floor,m.name,'solo route',steps,'gate distance',...[false,true].map(alt=>walk(spawn,alt,true).get(cell(bossPad))));
}
