export const directions={up:[0,-1],right:[1,0],down:[0,1],left:[-1,0]} as const;
export type Heading=keyof typeof directions;
export function heading(x:number,y:number,facing:Heading):Heading{
 return Math.abs(x)>Math.abs(y)?(x>0?'right':'left'):y?(y>0?'down':'up'):facing;
}

const ray:Record<string,number>={
 flash_point:3,dawn_blade:5,mountain_split:4,haze_double:4,thunder_draw:6,glacier_pike:5,rail_cannon:7,
 shadow_pin:3,thunder_trio:6,phantom_fang:4,ricochet:5,incendiary:5,frost_bloom:7,fallen_star:7,
 line:4,pierce:7,panel:1,
};
const fan:Record<string,number>={frost_heave:3,lance_shower:5,ice_knives:4,black_feathers:4,thunder_maul:2,ibis_return:1};
const basic:Record<string,number>={katana:3,dagger:3,bow:7,handgun:3,dual_sword:5,twin_daggers:5};
const ranged:Record<string,number>={bow:6,handgun:5,lance:4};
type Tile='wall'|'enemy'|'ally'|'open';

// Offsets from the caster. The server resolves collisions again at cast time.
export function footprint(key:string,type:string,dir:Heading,cell:(x:number,y:number)=>Tile){
 const [dx,dy]=directions[dir], tiles=new Map<number,{x:number;y:number}>();
 let directional=false;
 const add=(x:number,y:number)=>tiles.set(x*32+y,{x,y});
 function area(radius:number,shape:'square'|'diamond'|'cross'='square',self=false){
  for(let x=-radius;x<=radius;x++)for(let y=-radius;y<=radius;y++){
   if(!self&&!x&&!y || shape==='diamond'&&Math.abs(x)+Math.abs(y)>radius || shape==='cross'&&x&&y)continue;
   add(x,y);
  }
 }
 function strip(end:number,width=0,start=1){
  directional=true;
  let hit=0;
  for(let j=start;j<=end;j++){
   const x=j*dx,y=j*dy,kind=width?'open':cell(x,y);
   if(!width&&(kind==='wall'||(key==='line'||key==='panel')&&kind!=='open'))break;
   for(let i=-width;i<=width;i++)if(j||i)add(x-i*dy,y+i*dx);
   if(key==='pierce'&&kind!=='open')break;
   if(kind==='enemy'){
    hit=j;
    if(['incendiary','frost_bloom','shadow_pin','thunder_trio','phantom_fang','ricochet'].includes(key)||
       key==='base'&&['bow','handgun','dagger'].includes(type))break;
   }
  }
  if(hit&&['incendiary','frost_bloom','fallen_star'].includes(key)){
   for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++)add(hit*dx+i,hit*dy+j);
  }
 }
 switch(key){
  case 'heal':add(0,0);break;
  case 'great_heal':area(6,'diamond',true);break;
  case 'burst':for(let x=-5;x<=4;x++)for(let y=-5;y<=4;y++)add(x,y);break;
  case 'nova':area(1,'square',true);break;
  case 'surge':case 'time_maelstrom':case 'tidal_return':case 'gale_dance':case 'bell_chime':area(2);break;
  case 'thunder_cross':case 'flame_cross':area(3,'cross');break;
  case 'inferno_fall':strip(2,1,0);break;
  case 'tectonic_crash':strip(4,1,2);break;
  case 'base':
   if(type==='lance')area(2,'cross');
   else if(type==='longsword')strip(1,1);
   else if(basic[type])strip(basic[type]);
   else area(1);
   break;
  case 'second':
   if(ranged[type])strip(ranged[type]);
   else if(['hammer','greatsword'].includes(type))area(2,'diamond');
   else if(['katana','longsword'].includes(type))strip(2,1);
   else area(1);
   break;
  case 'ultimate':
   if(ranged[type])strip(7,1);
   else if(['katana','dual_sword','dagger','twin_daggers'].includes(type))area(4,'diamond');
   else area(type==='hammer'?3:2);
   break;
  default:
   if(ray[key])strip(ray[key]);
   else if(fan[key])strip(fan[key],1);
   else area(1);
 }
 return {tiles:[...tiles.values()],directional};
}
