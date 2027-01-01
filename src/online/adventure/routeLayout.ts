type Point = {x:number; y:number};
export type RoutePlan = {
 rows: readonly string[];
 spawn: Point;
 gate: Point & {w:number};
 areas: readonly (Point & {id:string; sign:Point; w:number; h:number})[];
 props: readonly Point[];
 decor: readonly Point[];
 crests?: readonly Point[];
 valves?: readonly Point[];
 relays?: readonly Point[];
 seals?: readonly Point[];
 eventPads?: readonly Point[];
};

type Seat = Point & {anchor:Point};
type Feature = Seat & {kind:'landmark'|'lamp'|'finial'|'garden'|'mosaic'; size:number};

const sides = [[0,1],[1,0],[-1,0],[0,-1]] as const;
const near = (a:Point,b:Point,dx:number,dy=dx)=>Math.abs(a.x-b.x)<=dx && Math.abs(a.y-b.y)<=dy;
const distance = (a:Point,b:Point)=>Math.abs(a.x-b.x)+Math.abs(a.y-b.y);
const noise = (x:number,y:number,id:number)=>((x*4153+y*691+id*2987)^(x*y*1889+id*241))>>>0;

/** Seat the silhouettes on the *outside* of the playable grid. Sight is
 * checked on the adjoining walkable cell. A valve remains a valve even
 * when its wall is still hidden by the visibility mask. */
export function planRouteArt(id:number,plan:RoutePlan){
 const {rows,spawn,gate,areas,decor}=plan;
 const switches=plan.crests??plan.valves??plan.relays??plan.seals??[];
 const waypost=areas.find(a=>a.id==='waypost'+id);
 const fixtures:Feature[]=[];
 const tile=(x:number,y:number)=>rows[y]?.[x];
 const wall=(x:number,y:number)=>tile(x,y)==='#'||tile(x,y)==='M';
 const open=(x:number,y:number)=>tile(x,y)==='.'||tile(x,y)==='V';
 const reserved=[...decor,...areas.map(a=>a.sign),...switches,...plan.props,...(plan.eventPads??[])];
 const end=spawn.y-(id===3?10:7);
 const free=(p:Point,r:number)=>!fixtures.some(f=>f.kind!=='mosaic'&&near(p,f,Math.max(r,f.kind==='landmark'?3:0)));
 const ledges:Seat[]=[];
 const niches:Seat[]=[];
 for(let y=gate.y+3;y<end;y++){
  for(let x=2;x<rows[y].length-2;x++){
   if(!wall(x,y))continue;
   const side=sides.find(([dx,dy])=>open(x+dx,y+dy));
   if(!side)continue;
   const p={x,y,anchor:{x:x+side[0],y:y+side[1]}};
   if(p.anchor.y>=end||reserved.some(d=>near(p,d,1)))continue;
   if(wall(x,y-1))ledges.push(p);
   if(!wall(x,y-1)||!wall(x,y-2))continue;
   // A niche is either a lintel over an unbroken wall, or a recess
   // along a vertical face. Leave room for the full three-tile canopy.
   const center=x-side[0];
   const clear=[-1,0,1].every(dx=>wall(center+dx,y)&&wall(center+dx,y-1)&&wall(center+dx,y-2));
   if(clear&&!reserved.some(d=>near({x:center,y:y-1},d,1)))niches.push(p);
  }
 }
 // Give the first puzzle and the new optional branch a recognizable silhouette.
 // Pick the wall beside (or just behind) the device, not the foot of the room.
 function monument(p:Point){
  const score=(a:Seat)=>{
   const dx=a.x-p.x,dy=a.y-p.y;
   return Math.abs(dx)+Math.abs(dy-1)*2+(dy>2?8:0)+(dy<-2?9:0)+(dx<0&&dy<0?3:0);
  };
  const best=niches.filter(a=>!fixtures.some(f=>distance(f,a)<17))
   .sort((a,b)=>score(a)-score(b))[0];
  if(!best || (fixtures.length && distance(best,p)>12))return;
  fixtures.push({...best,kind:'landmark',size:best.x===best.anchor.x?142:137});
 }
 if(switches.length)monument(switches[0]);
 if(waypost)monument(waypost.sign);
 // An inlaid seal marks the working area of each objective. Never extend
 // it over a gorge, a raised bridge or a rail, even when that bridge is up.
 function mosaic(x:number,y:number,size:number){
  const p={x,y};
  if(y+1>=end||y<=gate.y+1||fixtures.some(f=>f.kind==='mosaic'&&near(f,p,3)))return;
  for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++){
   if(!(id===3?'.P':'.V').includes(tile(x+dx,y+dy)??'#'))return;
  }
  fixtures.push({x,y,anchor:p,kind:'mosaic',size});
 }
 if(id===15||id===20)mosaic(gate.x+Math.floor(gate.w/2),switches[0].y,140);
 for(const p of switches)mosaic(p.x,p.y,126);
 if(waypost)mosaic(waypost.sign.x,waypost.y+Math.floor(waypost.h/2),132);
 // Pairs of stone finials mark the mouths of narrow passages.
 const width=rows[0].length;
 const byCell=new Map(ledges.map(p=>[p.y*width+p.x,p]));
 for(const p of ledges){
  if(fixtures.length>=22)break;
  const {x,y}=p;
  if(!open(x+1,y)||!open(x,y+1)||!free(p,3))continue;
  for(const span of [3,4,5]){
   const q=byCell.get(y*width+x+span);
   if(!q||q.x<x||!free(q,3)||!open(q.x,y+1))continue;
   if(!Array.from({length:span-1},(_,i)=>open(x+1+i,y)).every(Boolean))continue;
   for(const seat of [p,q])fixtures.push({...seat,kind:'finial',size:74});
   break;
  }
 }
 // Deterministic irregular spacing prevents the lights looking like a
 // second set of switches. Keep a bounded number of visible-checks.
 ledges.sort((a,b)=>noise(a.x,a.y,id)%997-noise(b.x,b.y,id)%997);
 for(const p of ledges){
  if(fixtures.length>=62)break;
  if(!free(p,3))continue;
  const choice=noise(p.x,p.y,id)%7;
  const kind=choice<3?'garden':choice<6?'lamp':'finial';
  fixtures.push({...p,kind,size:kind==='garden'?53:kind==='finial'?73:62});
 }
 return fixtures;
}
