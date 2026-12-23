import type {Dir} from '../../types';

// Tile centers (x) and feet (y), in seconds on the encounter timeline.
// All attacks are stationary, along one tile axis, including the final pincer.
type Mark=[number,number,number];
export const partyMarks=[[49.5,14],[52.5,14],[47.5,13],[49.5,11]];
export const impact=[23.66,22.75,24.56,22.18];
export const rescue=[51.5,12];
export const rescueHit=28.64;
export const paths:Record<'onyx'|'scarlet',Mark[]>={
 onyx:[[20.55,54.5,11],[21.53,50.5,11],[22.52,50.5,11],[23.10,50.5,14],
  [24.04,50.5,14],[24.64,50.5,12],[29.49,50.5,12],[30.21,51.5,12]],
 scarlet:[[20.96,54.5,14],[22.85,54.5,14],[23.35,54.5,13],[24.84,54.5,13],
  [25.31,54.5,12],[33.20,54.5,12],[34.57,54.5,6.45],[35.58,50.5,6.45]]
};
export function walkPath(t:number,path:Mark[],dir:Dir){
 let [start,x,y]=path[0],distance=0;
 for(const [end,X,Y] of path.slice(1)){
  if(t<=start)break;
  if(X!==x&&Y!==y)throw Error('Diagonal staging');
  const p=Math.min(1,(t-start)/(end-start)),q=p*p*(3-2*p);
  const length=Math.abs(X-x)+Math.abs(Y-y);
  distance+=q*length*48;
  if(length)dir=X<x?'left':X>x?'right':Y<y?'up':'down';
  if(p<1)return {x:x+(X-x)*q,y:y+(Y-y)*q,dir,distance,moving:length>0};
  start=end;x=X;y=Y;
 }
 return {x,y,dir,distance,moving:false};
}
export function attacks(count:number){
 const list=[];
 for(const role of ['onyx','scarlet'] as const){
  const bow=role==='scarlet';
  for(const index of [...(bow?[1,2]:[3,0]).filter(i=>i<count),-1]){
   const target=index<0?rescue:partyMarks[index],hit=index<0?rescueHit:impact[index];
   const contact=hit-(bow?.41:0);
   const {x,y}=walkPath(contact,paths[role],'left');
   const dx=target[0]-x,dy=target[1]-y;
   if((dx===0)===(dy===0)||Math.abs(dx+dy)>(bow?7:2))throw Error('Invalid strike');
   const dir:Dir=dx<0?'left':dx>0?'right':dy<0?'up':'down';
   list.push({role,index,target,hit,contact,x,y,dir});
  }
 }
 return list;
}

// Remain beside the activation panel, leaving its four approaches open.
// Include interpolation anchors as well as the latest confirmed player tiles.
type Tile={x:number;y:number};
export function waitingSpot(occupied:Tile[],previous:Tile={x:45,y:15}){
 // A neighboring player can stand beside her. Yield only the actual tile.
 const free=(p:Tile)=>!occupied.some(a=>Math.round(a.x)===p.x&&Math.round(a.y)===p.y);
 if(free(previous))return previous;
 return [{x:45,y:16},{x:45,y:14},{x:44,y:15},{x:44,y:16},{x:44,y:14}]
  .filter(free).sort((a,b)=>distance(previous,a)-distance(previous,b))[0]??previous;
}
const distance=(a:Tile,b:Tile)=>Math.abs(a.x-b.x)+Math.abs(a.y-b.y);
export function healerStep(from:Tile,goal:Tile,occupied:Tile[]){
 const blocked=new Set(occupied.map(p=>Math.round(p.x)+64*Math.round(p.y)));
 const queue=[{...from,first:from,steps:0}],seen=new Set([from.x+64*from.y]);
 let best=Infinity,choice=from;
 for(let i=0;i<queue.length;i++){
  const p=queue[i];
  const score=distance(p,goal)*2+p.steps*.2;
  if(score<best&&!blocked.has(p.x+64*p.y)){best=score;choice=p.first}
  if(score===best&&distance(p,goal)===0)break;
  for(const [dx,dy] of [[0,1],[1,0],[-1,0],[0,-1]]){
   const x=p.x+dx,y=p.y+dy,id=x+64*y;
   if(x<43||x>56||y<7||y>18||seen.has(id)||blocked.has(id))continue;
   seen.add(id);queue.push({x,y,first:i?p.first:{x,y},steps:p.steps+1});
  }
 }
 return choice;
}
