import assert from 'node:assert/strict'
import {readFileSync,readdirSync,writeFileSync} from 'node:fs'
import {tsImport} from 'tsx/esm/api'
import {stops} from './expedition-stops.mjs'
const {entryCourt,courtFootprint}=await tsImport('../src/online/adventure/entryCourt.ts',import.meta.url)

const dir='src/online/adventure/'
const get=f=>JSON.parse(readFileSync(dir+f,'utf8'))
const plans=[...Array.from({length:28},(_,i)=>get(readdirSync(dir).find(f=>f.startsWith('floor'+(3+i)+'-')&&f.endsWith('.json')))),...get('arcMaps.json')]
for(const [i,{changes,chest,area}] of get('arcAnnex.json').entries()){
 const p=plans[i+1]
 for(const {i,row} of changes)p.rows[i]=row
 p.props.push(chest)
 p.areas.push(area)
}

// Half-width of each course from north to south. The extra ledges are functional:
// there is room to kite past the sentinel, even with a closed chest on the dais.
const chambers={
 forge:[2,2,4,4,4,4,2,2],
 kite:[0,1,3,5,4,3,2,1,0],
 vault:[2,3,3,3,5,5,3,3,2],
 petal:[1,2,1,4,5,4,2,3,2],
 cross:[1,1,1,4,4,4,1,1,1],
 port:[5,5,3,3,3,5,5],
 twins:[3,5,5,4,3,3,4,5,5,3],
 diamond:[0,1,2,3,4,3,2,1,0],
 gear:[1,3,4,3,5,5,3,4,3,1],
 bolt:[1,2,3,4,5,3,2,1,0],
 leaf:[0,1,2,3,4,4,3,2,1],
 scales:[1,1,5,5,2,2,3,3],
 spring:[2,4,5,5,5,4,2],
 shard:[0,1,2,2,3,3,2,2,1,0],
 bell:[1,2,3,3,3,4,5,1],
 shell:[2,4,5,5,4,3,2,1],
 claw:[2,4,4,5,4,3,2,1,1],
 orbit:[2,3,4,4,4,4,4,3,2]
}

const blocked=t=>'M#'.includes(t)
const ground=t=>'.P'.includes(t)
const cardinal=[[1,0],[0,1],[-1,0],[0,-1]]
const key=(x,y)=>y*256+x
const steps=(x,y)=>cardinal.map(([a,b])=>[x+a,y+b])
function expedition(p,n){
 const stop=stops[n-3],court=entryCourt(n)
 assert.equal(stop.n,n)
 assert.deepEqual(court.spawn,p.spawn)
 const g=p.rows.map(row=>Array.from(row))
 const original=(x,y)=>p.rows[y]?.[x]
 const get=(x,y)=>g[y]?.[x]
 const footprints=courtFootprint(court)
 const obstacles=[...p.props,...p.effectPanels,...p.enemies,...(p.crests??[]),...p.decor,...(p.eventPads??[])]
 const taken=new Set(obstacles.filter(e=>e.kind!=='hearth').map(e=>key(e.x,e.y)))
 const occupied=(x,y)=>taken.has(key(x,y))
 const paint=(x,y,v='.')=>{
  assert(get(x,y)&&x>=1&&x<p.width-1&&y>=23&&y<=court.y+court.h-1,[n,x,y].join(':'))
  if(blocked(get(x,y)))g[y][x]=v
 }
 function rect(x,y,w,h,v='.'){
  for(let j=y;j<y+h;j++)for(let i=x;i<x+w;i++)paint(i,j,v)
 }
 // Carve only original voids; never overwrite an old walkable tile, switch or gate.
 function path(points,w=2){
  const offset=Math.floor((w-1)/2)
  let [a,b]=points[0]
  for(const [x,y] of points){
   assert(a===x||b===y,'Non-orthogonal path on '+n)
   for(;;){
    rect(a-offset,b-offset,w,w)
    if(a===x&&b===y)break
    a+=Math.sign(x-a);b+=Math.sign(y-b)
   }
  }
 }
 const {x,y,w,h}=court
 const surface=n===3||n===6?'.':'H'
 for(let i=0;i<w;i++)for(let j=0;j<h;j++){
  const rim=Math.min(i,w-1-i),dy=Math.min(j,h-1-j)
  if(!dy&&(rim<1||rim===1&&n===3))continue
  paint(x+i,y+j,surface)
  if(surface==='H'&&get(x+i,y+j)==='.')g[y+j][x+i]='H'
 }
 for(const {x,y} of footprints){
  assert(['.','P','H'].includes(get(x,y)),'Missing court tile '+[n,x,y])
  assert(!occupied(x,y)||n===6&&p.decor.some(q=>q.x===x&&q.y===y),'Reserved court tile '+[n,x,y])
 }

 // Unlike the broad arc routes, the first four maps have hand-fitted short
 // circuits that respect the furnace valves, lightning relays and garden pond.
 if(n===3){
  path([[21,95],[21,82],[12,82],[12,72]],3)
  path([[21,82],[30,82],[30,71]],3)
  path([[11,64],[11,48],[25,48],[25,52],[40,52],[40,65]],3)
 }else if(n===4){
  path([[46,78],[46,74],[38,74],[38,66]])
  path([[35,66],[50,66],[50,61],[56,61],[56,65],[61,65],[61,75],[57,75]])
  path([[50,64],[50,59],[40,59],[40,55]])
 }else if(n===5){
  path([[33,82],[33,79],[44,79],[44,76],[57,76],[57,69],[50,69]])
  path([[57,76],[62,76],[62,60],[56,60]])
 }else if(n===6){
  path([[29,78],[29,74],[24,74],[24,67]])
  path([[45,77],[45,73],[52,73],[52,69]])
  path([[21,60],[28,60],[28,56],[23,56],[23,52]])
 }else{
  // The stair is always readable from the crystal. Side routes imitate the
  // local architecture, framing pools of void and giving the party two lanes.
  const mirror=n%2===0?-1:1, reach=7+(n%4), apex=77+n%3
  const line=(pts,w=2)=>path(pts.map(([x,y])=>[32+x*mirror,y]),w)
  const pair=(pts,w)=>{line(pts,w);line(pts.map(([x,y])=>[-x,y]),w)}
  path([[32,84],[32,79]],3)
  switch(stop.entrance){
   case 'horns':
    pair([[reach,84],[reach,79],[6,79],[6,apex-3],[2,apex-3]])
    break
   case 'sail':
    line([[-reach,84],[-reach,80],[-5,80],[-5,77],[3,77]],3)
    line([[reach-2,84],[reach-2,81],[0,81]])
    break
   case 'maw':
    pair([[8,85],[8,apex],[4,apex],[4,81],[0,81]])
    break
   case 'chapel':
    pair([[6,84],[6,76],[0,76]])
    pair([[0,80],[reach+1,80]])
    break
   case 'quay':
    line([[-reach-3,85],[-reach-3,81],[reach,81],[reach,83]])
    line([[reach-3,82],[reach-3,77],[2,77]])
    break
   case 'bridge':
    pair([[reach,84],[reach,80],[0,80]])
    pair([[5,80],[5,apex-4],[1,apex-4]])
    break
   case 'roots':
    line([[-8,85],[-8,78],[-12,78],[-12,75],[-6,75],[-6,77],[1,77]])
    line([[6,84],[6,80],[reach,80],[reach,77],[2,77]])
    break
   case 'tower':
    pair([[0,81],[reach,81],[reach,84]])
    pair([[0,apex-1],[4,apex-1],[4,81]])
    break
   case 'mill':
    line([[7,83],[7,79],[-reach,79],[-reach,76],[-4,76],[-4,84]])
    rect(29,77,7,5)
    break
   case 'split':
    pair([[8,85],[8,81],[12,81],[12,apex-2],[3,apex-2],[3,77],[0,77]])
    break
   case 'sun':
    pair([[0,81],[5,81],[5,apex-1],[reach,apex-1],[reach,84]])
    rect(30,75,5,7)
    break
   case 'frozen':
    line([[reach+1,84],[reach+1,80],[-4,80],[-4,76],[-8,76],[-8,84]])
    line([[4,80],[4,apex-3],[0,apex-3]])
    break
   case 'spring':
    pair([[reach,84],[reach,80],[5,80],[5,78],[0,78]])
    break
   case 'fragments':
    line([[-8,84],[-8,79],[-12,79],[-12,apex-3],[-5,apex-3],[-5,77],[1,77]])
    line([[8,85],[8,81],[4,81],[4,79],[0,79]])
    break
   case 'balance':
    pair([[0,80],[11,80],[11,77],[14,77],[14,73],[3,73]])
    pair([[7,84],[7,80]],3)
    if(n===20){
     // Suspended pans, an upper crossbeam and a matching pair of lower courts.
     pair([[14,73],[14,69],[10,69],[10,66],[4,66],[4,62],[0,62]])
     pair([[11,80],[18,80],[18,78]])
    }
    break
   case 'crown':
    pair([[reach,85],[reach,76],[reach-3,76],[reach-3,80],[0,80]])
    pair([[0,77],[4,77],[4,74],[0,74]],3)
    break
   default:throw new Error(stop.entrance)
  }
  // Outboard landing pads along the rear, clear of the station's gate wall.
  const wing=2+n%3
  const cx=mirror>0?20:41
  rect(cx,85,4,wing,'H')
  if(['balance','crown','chapel','bridge'].includes(stop.entrance))rect(64-cx-3,85,4,wing,'H')
 }

 const {x:cx,y:cy,shape}=stop
 const shapeRows=chambers[shape]
 const radius=Math.max(...shapeRows),top=cy-Math.floor(shapeRows.length/2)
 assert(blocked(original(cx,cy)),'Original occupied at '+[n,cx,cy])
 const reserved=[...p.props,...p.effectPanels,...(p.crests??[]),...(p.eventPads??[]),...p.enemies]
 if(n>=7){
  const hits=[]
  // Find two straight leads approaching the stop from different sides,
  // resolving near misses with a dogleg. Do not splice into an existing
  // phase bridge, rail platform or arena.
  for(let y=25;y<=80;y++)for(let x=3;x<=65;x++){
   if(!ground(original(x,y))||occupied(x,y))continue
   const a=x-cx,b=y-cy
   if(!a&&!b)continue
   const turn=Math.abs(a)>Math.abs(b)?[x,cy]:[cx,y]
   const [dx,dy]=turn
   const side=Math.abs(a)>Math.abs(b)?(a<0?'w':'e'):(b<0?'n':'s')
   const dist=Math.abs(a)+Math.abs(b)
   if(dist>28)continue
   const free=(x,y)=>!steps(x,y).some(([X,Y])=>'XY'.includes(original(X,Y)))
   let ok=true
   for(let j=Math.min(cy,dy);j<=Math.max(cy,dy);j++)ok&&=free(cx,j)
   for(let i=Math.min(cx,dx);i<=Math.max(cx,dx);i++)ok&&=free(i,cy)
   if(!ok)continue
   hits.push({x,y,side,turn,score:dist+Math.min(Math.abs(a),Math.abs(b))*.4})
  }
  hits.sort((a,b)=>a.score-b.score)
  const a=hits[0],b=hits.find(t=>t.side!==a.side&&Math.abs(t.x-a.x)+Math.abs(t.y-a.y)>9&&t.score<=24)
  assert(a,'No safe path to '+[n,cx,cy])
  for(const t of [a,b])if(t)path([[cx,cy],t.turn,[t.x,t.y]])
 }
 for(const [k,r] of shapeRows.entries()){
  const skew=shape==='bolt'?2-Math.floor(k/2):shape==='leaf'?Math.floor(k/3)-1:0
  const yy=top+k
  rect(cx+skew-r,yy,2*r+1,1)
 }
 const area={x:cx-radius,y:top,w:2*radius+1,h:shapeRows.length,id:'waypost'+n,name:stop.name,sign:{x:cx,y:cy-2}}
 const chest={id:'waycache_'+n,x:cx,y:cy,kind:'chest',chestType:'common',size:43}
 const at=reserved.find(q=>q.x===cx&&q.y===cy)
 assert(!at,'Cache conflicts with '+JSON.stringify(at)+' on '+n)
 const guardPos=[[cx-2,cy+1],[cx+2,cy+1],[cx,cy+2],[cx-1,cy-1]].find(([x,y])=>ground(get(x,y))&&blocked(original(x,y))&&!occupied(x,y))
 assert(guardPos,'No sentinel berth '+n)
 const guard={id:'wayguard_'+n,x:guardPos[0],y:guardPos[1]}
 // Keep signs on open floor, away from both items and labels.
 const marks=[...p.areas.map(a=>a.sign).filter(Boolean),...reserved,guard,chest]
 for(const [a,b] of [[0,-2],[0,2],[0,-1],[2,0],[-2,0]]){
  if(ground(get(cx+a,cy+b))&&!marks.some(q=>Math.abs(q.x-cx-a)<=2&&Math.abs(q.y-cy-b)<=1)){
   area.sign={x:cx+a,y:cy+b};break
  }
 }
 taken.add(key(cx,cy))
 for(const t of footprints)taken.add(key(t.x,t.y))

 // Deep floors: add an optional retractable causeway where a shortcut
 // actually saves distance. No crest, chest or permanent lane is removed.
 if(n>=31){
  const walk=(x,y)=>ground(get(x,y))&&!occupied(x,y)
  const spans=[]
  const work=new Int16Array(256*100),q=new Int32Array(work.length)
  function measure(start,finish){
   work.fill(-1)
   q[0]=start;work[start]=0
   let count=1
   for(let i=0;i<count;i++){
    const k=q[i],v=work[k]
    if(k===finish)return v
    for(const d of [-1,1,-256,256]){
     const u=k+d
     if(work[u]===-1&&walk(u&255,u>>8)){work[u]=v+1;q[count++]=u}
    }
   }
   return -1
  }
  for(let y=26;y<=73;y++)for(let x=5;x<=63;x++)for(const vertical of [true,false]){
   const dx=+!vertical,dy=+vertical
   if(!walk(x,y)||!walk(x+dy,y+dx)||!blocked(get(x+dx,y+dy)))continue
   let d=1
   while(d<17&&blocked(get(x+d*dx,y+d*dy))&&blocked(get(x+d*dx+dy,y+d*dy+dx)))d++
   if(d<4||d>=17)continue
   const a=x+d*dx,b=y+d*dy
   if(a>64||b>74||!walk(a,b)||!walk(a+dy,b+dx))continue
   let ok=true
   for(let step=1;step<d;step++){
    const t=x+step*dx,u=y+step*dy
    if(!blocked(get(t-dy,u-dx))||!blocked(get(t+2*dy,u+2*dx)))ok=false
   }
   if(!ok)continue
   const gain=measure(key(x,y),key(a,b))-d
   if(gain>=6)spans.push({x,y,d,dx,dy,gain})
  }
  const candidates=spans.sort((a,b)=>b.gain-a.gain||a.d-b.d)
  const chosen=[]
  for(const t of candidates){
   if(chosen.some(s=>Math.abs(s.x-t.x)+Math.abs(s.y-t.y)<19))continue
   let ok=true
   for(let i=1;i<t.d;i++)for(let j=-1;j<=2;j++){
    if(!blocked(get(t.x+i*t.dx+j*t.dy,t.y+i*t.dy+j*t.dx)))ok=false
   }
   if(!ok)continue
   for(let i=1;i<t.d;i++)rect(t.x+i*t.dx,t.y+i*t.dy,1+t.dy,1+t.dx,chosen.length?'Y':'X')
   chosen.push(t)
   if(chosen.length===2)break
  }
 }
 // Seal the new lip only; existing waterways and railway remain unchanged.
 for(let y=23;y<=court.y+court.h-1;y++)for(let x=1;x<p.width-1;x++){
  if(!blocked(original(x,y))||blocked(get(x,y)))continue
  for(let j=y-1;j<=y+1;j++)for(let i=x-1;i<=x+1;i++)if(get(i,j)==='M')g[j][i]='#'
 }
 const rows=Object.fromEntries(g.map((r,i)=>[i,r.join('')]).filter(([i,row])=>row!==p.rows[i]))
 const entry={x,y,w,h}
 const decor=p.decor.filter(d=>!(n===3&&d.x>=x&&d.x<x+w&&d.y>=y&&d.y<100||n===6&&d.y>=y))
 return {rows,area,chest,guard,entry,decor:decor.length!==p.decor.length?decor:null}
}
assert.equal(stops.length,plans.length)
const oldNames=new Set(plans.flatMap(p=>p.areas.map(a=>a.name)))
for(const stop of stops){
 assert(!oldNames.has(stop.name)&&stop.label.length===3,stop.name)
 oldNames.add(stop.name)
}
const expeditions=plans.map((p,i)=>expedition(p,i+3))
writeFileSync(dir+'expeditions.json','[\n'+expeditions.map(e=>JSON.stringify(e)).join(',\n')+'\n]\n')
writeFileSync(dir+'../localeExpeditions.ts','// Generated by scripts/build-expeditions.mjs\nexport const expeditionLabels:Record<string,[string,string,string]>={\n'+stops.map(s=>' '+JSON.stringify(s.name)+':'+JSON.stringify(s.label)+',').join('\n')+'\n};\n')

const patches=expeditions.map((e,i)=>{
 const floor=i+3,p=plans[i]
 const oldRows=Object.fromEntries(Object.keys(e.rows).map(k=>[k,p.rows[k]]))
 const courtBlocks=Object.fromEntries(courtFootprint(entryCourt(floor)).map(t=>[t.x+','+t.y,true]))
 return JSON.stringify({floor,...e,oldRows,courtBlocks})
})
const sql=`-- Generated by scripts/build-expeditions.mjs. Apply after arc-zero.sql.
-- All world deltas and collision rules change atomically. Existing room snapshots
-- and character coordinates are retained. Sentinels spawn on fresh floor loads.
begin;
do $expedition$
declare
  patch jsonb; cfg jsonb; terrain jsonb; districts jsonb; n int;
  hook text; fn regprocedure; body text; needle text; replacement text;
begin
  for patch in select value from jsonb_array_elements($maps$[
${patches.join(',\n')}
  ]$maps$::jsonb) loop
    n:=(patch->>'floor')::int;
    select data into strict cfg from online_adventure_config where id='floor'||n for update;
    if cfg?'courtBlocks' then
      if cfg->'courtBlocks'<>patch->'courtBlocks' or
         not (cfg->'props' @> jsonb_build_array(patch->'chest')) or
         not (cfg->'areas' @> jsonb_build_array(patch->'area')) or
         not (cfg->'enemies' @> jsonb_build_array(patch->'guard')) or
         exists(select from jsonb_each(patch->'rows') r where cfg->'rows'->(r.key::int) is distinct from r.value)
      then raise exception 'Unexpected court data on floor %',n; end if;
      continue;
    end if;
    if exists(select from jsonb_each(patch->'oldRows') r where cfg->'rows'->(r.key::int) is distinct from r.value)
       or jsonb_array_length(cfg->'enemies')<1
    then raise exception 'Unexpected base plan on floor %',n; end if;
    select jsonb_agg(coalesce(patch->'rows'->((idx-1)::text),line) order by idx)
      into terrain from jsonb_array_elements(cfg->'rows') with ordinality as a(line,idx);
    select jsonb_agg(case when n not in (4,5) and district->>'id'='entry'
      then district||(patch->'entry') else district end order by idx)
      into districts from jsonb_array_elements(cfg->'areas') with ordinality as a(district,idx);
    update online_adventure_config set data=cfg||jsonb_build_object(
      'rows',terrain,'areas',districts||jsonb_build_array(patch->'area'),
      'props',(cfg->'props')||jsonb_build_array(patch->'chest'),
      'enemies',(cfg->'enemies')||jsonb_build_array((cfg->'enemies'->0)||(patch->'guard')),
      'decor',coalesce(nullif(patch->'decor','null'::jsonb),cfg->'decor'),
      'courtBlocks',patch->'courtBlocks'
    ) where id='floor'||n;
  end loop;

  -- Apply the same destination-only rule in walk, frame and skill checks.
  -- Thus a member already on an upgraded tile can always step off it.
  foreach hook in array array['magma','storm','dark','sakura','element'] loop
    fn:=('public.online_'||hook||'_blocked(jsonb,jsonb,integer,integer,jsonb)')::regprocedure;
    body:=pg_get_functiondef(fn);
    if position('courtBlocks' in body)>0 then continue; end if;
    needle:=case when hook='element' then 'if tile in (' else 'select online_snow_tile(cfg,x,y) in (' end;
    if position(needle in body)=0 then raise exception 'Expected collision hook missing in %',fn; end if;
    replacement:=case when hook='element' then 'if ' else 'select ' end||
      'coalesce((cfg->''courtBlocks'')?(x::text||'',''||y::text),false) or '||
      case when hook='element' then 'tile in (' else 'online_snow_tile(cfg,x,y) in (' end;
    execute replace(body,needle,replacement);
  end loop;
end $expedition$;
commit;
`
writeFileSync('server/expeditions.sql',sql)
