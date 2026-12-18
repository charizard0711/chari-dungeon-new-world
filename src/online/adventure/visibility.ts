export interface SightSource{x:number;y:number;character_id?:string;}
export type SightState={lightTurns?:Record<string,number>;keys?:string[];bossEncounter?:{phase:string}};
/** Supercover ray: a wall is visible, but nothing beyond it; closed corners do not leak. */
export function lineOfSight(x0:number,y0:number,x1:number,y1:number,wall:(x:number,y:number)=>boolean){
 let x=x0,y=y0,mx=0,my=0;const dx=Math.abs(x1-x0),dy=Math.abs(y1-y0),sx=Math.sign(x1-x0),sy=Math.sign(y1-y0);
 while(mx<dx||my<dy){const decision=(1+2*mx)*dy-(1+2*my)*dx;if(decision===0){const targetWall=x+sx===x1&&y+sy===y1&&wall(x1,y1);if(!targetWall&&(wall(x+sx,y)||wall(x,y+sy)))return false;x+=sx;y+=sy;mx++;my++;}else if(decision<0){x+=sx;mx++;}else{y+=sy;my++;}if(x===x1&&y===y1)return true;if(wall(x,y))return false;}return true;
}
/** In the open ruins, a tile can be seen past a single projecting corner.
 * Trace to both lateral edges, inset by 0.1 tiles to avoid grazing a seam.
 * Coordinates use tenths of a tile so exact corner ties stay deterministic. */
export function ruinsLineOfSight(x0:number,y0:number,x1:number,y1:number,wall:(x:number,y:number)=>boolean){
 if(lineOfSight(x0,y0,x1,y1,wall))return true;
 const dx=Math.abs(x1-x0),dy=Math.abs(y1-y0);
 if(!dx||!dy||wall(x1,y1))return false;
 const sx=Math.sign(x1-x0),sy=Math.sign(y1-y0);
 for(const offset of [-4,4]){
  const width=10*dx+offset,height=10*dy-offset;
  let x=x0,y=y0;
  while(x!==x1||y!==y1){
   const nextX=(2*Math.abs(x-x0)+1)*height;
   const nextY=(2*Math.abs(y-y0)+1)*width;
   if(nextX===nextY&&(wall(x+sx,y)||wall(x,y+sy)))break;
   if(nextX<=nextY)x+=sx;
   if(nextY<=nextX)y+=sy;
   if(x===x1&&y===y1)return true;
   if(wall(x,y))break;
  }
 }
 return false;
}
/** The viewport clips range; walls alone limit ordinary sight. Lantern light is shared. */
export function partyHasLight(allies:SightSource[],state:SightState={}){return allies.some(p=>(state.lightTurns?.[p.character_id??'']??0)>0);}
export function partyCanSee(x:number,y:number,allies:SightSource[],radius=Infinity,wall?:(x:number,y:number)=>boolean,state:SightState={},trace=lineOfSight){return allies.some(p=>Math.max(Math.abs(x-p.x),Math.abs(y-p.y))<=radius&&((state.lightTurns?.[p.character_id??'']??0)>0||!wall||trace(p.x,p.y,x,y,wall)));}
export function partySightRadius(_snapshot:unknown){return Infinity;}
export function enemyVisible(hidden:boolean,allies:SightSource[],state:SightState={}){return !hidden||partyHasLight(allies,state);}

/** Eclipse keeps each player and nearby tiles lit and marks reachable brazier targets. */
export function eclipseLightAt(x:number,y:number,allies:readonly SightSource[],braziers:readonly SightSource[]){
 return allies.some(p=>Math.max(Math.abs(p.x-x),Math.abs(p.y-y))<=3)
  ||braziers.some(p=>p.x===x&&p.y===y);
}

export const WALL_SURFACE_NEIGHBORS = [
 [-1,0],[1,0],[0,-1],[0,1],[-1,-1],[1,-1],[-1,1],[1,1],
] as const;

/** Reveal wall surfaces alongside visible floor, without extending floor/entity sight.
 * Only original visible ground contributes: wall visibility never propagates.
 */
export function terrainVisibility(width:number,height:number,canSee:(x:number,y:number)=>boolean,ground:(x:number,y:number)=>boolean,bounds?:{x:number;y:number;r:number;b:number},joinedOnly=false){
 const visible=new Set<number>();
 const add=(x:number,y:number)=>{if(x>=0&&y>=0&&x<width&&y<height)visible.add(y*width+x);};
 for(let y=Math.max(0,(bounds?.y??0)-1);y<Math.min(height,(bounds?.b??height-1)+2);y++)for(let x=Math.max(0,(bounds?.x??0)-1);x<Math.min(width,(bounds?.r??width-1)+2);x++){
  if(!canSee(x,y))continue;add(x,y);
  if(ground(x,y))for(const [dx,dy]of WALL_SURFACE_NEIGHBORS){
   // A diagonal cap needs both adjacent faces. If a hidden path runs
   // between the tile and the cap, it would look like a floating block.
   if(joinedOnly&&dx&&dy&&(ground(x+dx,y)||ground(x,y+dy)))continue;
   if(!ground(x+dx,y+dy))add(x+dx,y+dy);
  }
 }
 return(x:number,y:number)=>visible.has(y*width+x);
}
