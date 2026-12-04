import type {Atlas, Frame, Point} from './motion';

type Stance = {hand:Point; off:Point; angle:number};
const relaxed: Stance = {hand:[-8,-14],off:[8,-14],angle:2.4};
const armed: Record<string, Stance> = {
 dagger: relaxed,
 longsword: {hand:[-9,-16],off:[8,-14],angle:-2.02},
 katana: {hand:[-9,-17],off:[8,-14],angle:-2},
 greatsword: {hand:[-2,-20],off:[1.6,-16.5],angle:-2.22},
 lance: {hand:[-9,-18],off:[8,-14],angle:-1.98},
 dual_sword: {hand:[-8.7,-15],off:[8.7,-15],angle:2.42},
 bow: {hand:[-10,-22],off:[8,-14],angle:-1.8},
 handgun: {hand:[-9,-17],off:[8,-14],angle:2.44},
};

export function portraitStance(type:string, holdsWeapon:boolean, shield:boolean):Stance {
 const pose = holdsWeapon ? armed[type] ?? relaxed : relaxed;
 return shield ? {...pose, off:[8,-17]} : pose;
}

const HIP = -17;
type Grounding = {split:number; left:number; right:number; foot:number};
const groundings = new WeakMap<Atlas, Grounding>();

function grounding(body:Atlas, frame:Frame):Grounding {
 const saved = groundings.get(body);
 if(saved) return saved;
 const source = body.image as HTMLCanvasElement;
 const pixels = source.getContext('2d')!.getImageData(frame.sx,frame.sy,frame.cw,frame.ch).data;
 const coverage = Math.max(2,Math.ceil(1.1 / body.scale));
 const minX = Math.max(0,Math.ceil(frame.root[0]-11/body.scale));
 const maxX = Math.min(frame.cw-1,Math.floor(frame.root[0]+11/body.scale));
 const firstRow = Math.max(0,Math.ceil(frame.root[1]+HIP/body.scale));
 const footRows = [];
 for(let y=firstRow;y<frame.ch;y++) {
  let low = Infinity, high = -Infinity, count = 0;
  for(let x=minX;x<=maxX;x++)if(pixels[(y*frame.cw+x)*4+3]>=160){
   low=Math.min(x,low);high=Math.max(x,high);count++;
  }
  if(count>=coverage)footRows.push({y,low,high});
 }
 const last = footRows[footRows.length-1];
 const base = last ? (last.y-frame.root[1])*body.scale : 0;
 // A planted boot may project across the torso centre. Cut beside its silhouette.
 let split = frame.root[0];
 if(last && (last.high-last.low)*body.scale<6.4) {
  const forward = footRows.filter(row=>last.y-row.y<=2/body.scale);
  const edge = (last.low+last.high)/2>=frame.root[0] ?
   Math.min(...forward.map(row=>row.low))-.6/body.scale :
   Math.max(...forward.map(row=>row.high))+.6/body.scale;
  split = Math.max(frame.root[0]-3/body.scale,Math.min(frame.root[0]+3/body.scale,edge));
 }
 const bottom:Point = [-Infinity,-Infinity];
 for(let y=firstRow;y<frame.ch;y++) {
  const level=(y-frame.root[1])*body.scale;
  let left = 0, right = 0;
  for(let x=minX;x<=maxX;x++){
   if(pixels[(y*frame.cw+x)*4+3]<160)continue;
   if(x<split)left++;else right++;
  }
  if(left>=coverage)bottom[0]=level;
  if(right>=coverage)bottom[1]=level;
 }
 const [left,right] = bottom.every(Number.isFinite)?bottom:[base,base];
 const foot = Math.max(left,right) - (Math.abs(left-right)>=1.1 ? .11*Math.abs(left-right) : 0);
 const result={split:(split-frame.root[0])*body.scale,left,right,foot};
 groundings.set(body,result);
 return result;
}

export function drawPortraitStand(g:CanvasRenderingContext2D, body:Atlas, frame:Frame, draw:()=>void) {
 const {left,right,split,foot} = grounding(body,frame);
 if(Math.abs(left-right)<1.1){draw();return;}
 g.save();
 g.beginPath();g.rect(-120,-120,240,120+HIP);g.clip();
 draw();g.restore();
 for (const [x,width,sole] of [[-120,120+split,left],[split,120-split,right]]) {
  const scale = Math.min(1.75,Math.max(.86,(foot-HIP)/(sole-HIP)));
  g.save();
  g.beginPath();g.rect(x,HIP,width,foot-HIP+.8);g.clip();
  g.translate(0,HIP);g.scale(1,scale);g.translate(0,-HIP);
  draw();g.restore();
 }
}

export function portraitGround(body:Atlas) {
 return grounding(body,body.frames[0]).foot;
}
