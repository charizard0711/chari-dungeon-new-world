import {plazaBlocked} from './gardenPlaza';
export const TILE=48,MIN_X=-24,MAX_X=48,MIN_Y=-23,MAX_Y=41;
export type Point={x:number;y:number};
export type Prop=Point&{kind:string;w:number;h:number;solid:boolean;garden?:number};
export const houses=['north','east','west','south'].flatMap((district,d)=>[0,1,2].map(i=>{
 const right=d%2===1,bottom=d>=2,index=right?i:2-i,tier=[1,5,9][index],w=[3,5,7][index],h=[3,5,7][index];
 const plotX=(right?16:-22)+i*10,plotY=bottom?24:-21,doorX=plotX+5,doorY=plotY+8;
 return{id:`${district}-${tier}`,district,tier,price:[500000,2500000,10000000][index],x:doorX-Math.floor(w/2),y:doorY-h+1,w,h,doorX,doorY,plotX,plotY,art:index*4+d};
}));
export const props:Prop[]=[];
const occupied=new Set<string>(),key=(x:number,y:number)=>`${x},${y}`;
function add(kind:string,x:number,y:number,w=1,h=1,solid=true,garden?:number){if(solid&&occupied.has(key(x,y)))return;props.push({kind,x,y,w,h,solid,garden});if(solid)occupied.add(key(x,y));}
// Continuous visible perimeter, with a three-tile gate in each cardinal direction.
for(let x=MIN_X;x<=MAX_X;x++)for(const y of [MIN_Y,MAX_Y])if(Math.abs(x-12)>1)add('wallH',x,y);
for(let y=MIN_Y+1;y<MAX_Y;y++)for(const x of [MIN_X,MAX_X])if(Math.abs(y-9)>1)add('wallV',x,y);
for(const h of houses){
 for(let x=h.plotX;x<=h.plotX+9;x++){add('wallH',x,h.plotY-1);if(x!==h.doorX)add('wallH',x,h.plotY+12);}
 for(let y=h.plotY;y<h.plotY+12;y++)for(const x of [h.plotX,h.plotX+9])add('wallV',x,y);
 // Each plan uses exactly the same solid cells as its original lot. Only the art,
 // height, and arrangement of the planting along the walls change by district.
 const d=h.art%4;
 const plant=(kind:string,dx:number,dy:number,w:number,height:number,solid=true)=>{
  add(kind,h.plotX+dx,h.plotY+dy,w,height,solid,d);
 };
 plant('gate',5,12,2.6,2.1,false);
 const tree=(x:number,y:number,w=2.13)=>plant('oak',x,y,w,w*1.05);
 const fir=(x:number,y:number)=>plant('cypress',x,y,1.15,2.42);
 const bush=(x:number,y:number)=>plant('shrub',x,y,1.4,1.19);
 const blooms=(x:number,y:number)=>plant('flowers',x,y,1.22,1.02);
 const post=(x:number,y:number)=>plant('post',x,y,.72,1.36);
 const lamp=(x:number)=>plant('lamp',x,11,.76,2.12);
 for(const x of [1,8]){
  if(d===0){
   // North: formal fir garden with blue hydrangea edging.
   fir(x,1);tree(x,4);fir(x,7);bush(x,9);blooms(x,10);
  }else if(d===1){
   // East: cypresses behind sunlit yellow crowns and warm stone planters.
   fir(x,1);fir(x,4);tree(x,7);blooms(x,9);bush(x,10);
  }else if(d===2){
   // West: flowering cherries over the outer curve of the stepping stones.
   tree(x,1);fir(x,4);bush(x,7);tree(x,9,h.tier===9?1.87:2.35);bush(x,10);
  }else{
   // South: cool layered foliage with a pair of stone urns.
   tree(x,1);fir(x,4);tree(x,7,1.9);bush(x,9);blooms(x,10);
  }
 }
 if(d===0){
  plant('banner',2,11,1.14,2.3);bush(3,10);blooms(3,11);lamp(7);
 }else if(d===1){
  bush(2,11);fir(3,10);blooms(3,11);lamp(7);
 }else if(d===2){
  bush(2,11);blooms(3,10);post(3,11);lamp(7);
 }else{
  plant('statue',2,11,1.06,1.81);bush(3,10);blooms(3,11);lamp(7);
 }
 if(h.tier===1){tree(3,3,2.55);bush(7,5);}
 if(h.tier===9)blooms(8,8);
}
// Planted promenades flank the central plaza. All trunks/flower beds are solid.
for(const x of [-20,-15,-10,34,39,44])for(const y of [-4,2,16,22]){
 add('oak',x,y,2.8,3.4);add('flowers',x+2,y+1,1.5,1.1);add('shrub',x,y+2,1.4,1.3);
}
for(const x of [-7,30])for(const y of [-4,3,15,22]){add('lamp',x,y,.9,2.4);add('bench',x+(x<0?-2:2),y,2,1.3);}
for(const y of [-6,22])for(const x of [-17,-5,7,17,29,41])add('lamp',x,y,.9,2.4);
for(const x of [-22,46])for(const y of [-17,-7,4,15,27,37])add('banner',x,y,1.2,2.6);
for(const x of [-23,47])for(let y=-19;y<=37;y+=3)if(Math.abs(y-9)>3)add('oak',x,y,2.5,3.1);
for(let x=-20;x<=44;x+=3)if(Math.abs(x-12)>4)for(const y of [-22,40])add('shrub',x,y,2,1.7);
for(const y of [-3,20])for(let x=0;x<=24;x+=3)if(Math.abs(x-12)>3){add('flowers',x,y,1.6,1.2);add('shrub',x+1,y,1.6,1.5);}
for(const x of [-1,25])for(let y=1;y<=17;y+=3)if(Math.abs(y-9)>2)add('shrub',x,y,1.8,1.6);
for(const x of [-13,-8,32,37])for(const y of [-2,4,14,20]){add('flowers',x,y,1.5,1.2);add('shrub',x+1,y+1,1.7,1.6);}
export function ground(x:number,y:number):'stone'|'grass'|'path'{
 if(x>=0&&x<=24&&y>=0&&y<=18)return 'stone';
 if(Math.abs(x-12)<=2||Math.abs(y-9)<=2||y>=-7&&y<=-5||y>=21&&y<=23||x>=-5&&x<=-3&&y>=-7&&y<=23||x>=27&&x<=29&&y>=-7&&y<=23||x>=-19&&x<=-17&&y>=-8&&y<=23||x>=41&&x<=43&&y>=-8&&y<=23||y>=37&&y<=39)return 'path';
 for(const h of houses)if((y===h.doorY+1&&Math.abs(x-h.doorX)<=1)||(x===h.doorX&&y>h.doorY&&y<=h.plotY+14))return 'path';
 return 'grass';
}
export function blocked(x:number,y:number){
 if(x<MIN_X||x>MAX_X||y<MIN_Y||y>MAX_Y||occupied.has(key(x,y)))return true;
 if(houses.some(h=>x>=h.x&&x<h.x+h.w&&y>=h.y&&y<=h.doorY))return true;
 return plazaBlocked(x,y);
}
// Fill the four rectangular green strips around the plaza; keep every road open.
for(let y=-4;y<=20;y+=2)for(let x=-2;x<=26;x+=2){
 if(x>=0&&x<=24&&y>=0&&y<=18)continue;
 if(ground(x,y)==='grass'&&Math.abs(x-12)>3&&Math.abs(y-9)>3)add('oak',x,y,2.4,3);
}

// Dense woodland inside the four rectangular parks beside the plaza.
for(const [left,right]of [[-16,-6],[30,40]])for(const [top,bottom]of [[-4,6],[12,20]])for(let y=top;y<=bottom;y+=2)for(let x=left;x<=right;x+=2)if(ground(x,y)==='grass')add('oak',x,y,2.5,3.1);
