/** Oversized artwork must not consume a primary click on a walkable grid cell. */
export function townArtClaimsClick(primary:boolean,cell:{x:number;y:number},blocked:(x:number,y:number)=>boolean,occupied:(x:number,y:number)=>boolean){
 return !primary||blocked(cell.x,cell.y)||occupied(cell.x,cell.y);
}
