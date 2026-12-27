import type Phaser from 'phaser';
import {TOWN_TILE as tile} from './townLayout';

export interface Spell {
 absorbed?:number;
 heals?:{id:string;x:number;y:number;amount:number}[];marked?:{id:string;x:number;y:number}[];
 focus?:string;ally?:string;miss?:boolean;until?:number;
 code:string;variant?:boolean;distance?:number|null; family:string; amount?:number; x:number;y:number;target?:string;wake:number}
interface Cast {mastery?:Spell;character_id:string;dir:string}
const tau=Math.PI*2;
const colors:Record<string,number>={hammer:0xffab35,greatsword:0xff6a47,katana:0xe9afff,bow:0xff6d25,handgun:0xffd772,lance:0x89deff,dagger:0x9976ff,twin_daggers:0xfa529e,dual_sword:0x29bcff,longsword:0xffe482};
export function showMastery(scene:Phaser.Scene,actors:Map<string,any>,hit:Cast){
 const f=hit.mastery;if(!f||f.code==='base'&&f.family!=='hammer')return false;
 const heal=f.code==='heal',ult=f.code==='ultimate',heavy=f.family==='hammer';
 const source=actors.get(hit.character_id)?.anchor;
 const target=actors.get(f.target??hit.character_id)?.anchor;
 const tint=heal?0x43ffba:f.code==='eclipse'?0xca68ff:colors[f.family]??0x91eaff;
 const dx=hit.dir==='right'?1:hit.dir==='left'?-1:0,dy=hit.dir==='down'?1:hit.dir==='up'?-1:0;
 const second=f.code==='second';
 const line=['line','pierce'].includes(f.code)||(ult||second)&&['lance','bow','handgun'].includes(f.family);
 const radius=heal?34:ult?heavy?148:106:['starfall','eclipse'].includes(f.code)?144:f.code==='nova'?96:54;
 const g=scene.add.graphics().setBlendMode('ADD').setDepth(380);
 const label=heal?scene.add.text(0,0,'+'+f.amount,{fontFamily:'Arial',fontSize:'21px',fontStyle:'bold',color:'#aaffd8',stroke:'#03291f',strokeThickness:4}).setOrigin(.5).setDepth(381):null;
 const reduce=matchMedia('(prefers-reduced-motion: reduce)').matches;
 scene.tweens.addCounter({from:0,to:1,duration:heal?1380:ult?1060:720,onUpdate:tw=>{
  const t=tw.getValue()??0,u=Math.min(1,t/.32),v=Math.max(0,(t-.28)/.72),fade=1-v*v;
  const x=target?.active?target.x:(f.x+.5)*tile,y=target?.active?target.y+22:(f.y+1)*tile;
  g.clear().setPosition(x,y);
  label?.setPosition(x,y-87-22*v).setAlpha(fade);
  if(reduce){g.lineStyle(2,tint,fade).strokeEllipse(0,0,62,30);return;}
  if(heal&&source?.active){
   for(let j=0;j<3;j++)for(let i=0;i<16;i++){
    const p=t*2.8-i*.018-j*.065;if(p<0||p>1)continue;
    const h=Math.sin(Math.PI*p);
    g.fillStyle(j?tint:0xffffff,1-i/16).fillCircle((source.x-x)*(1-p)+h*Math.cos(p*9+j*2)*15,(source.y-y-36)*(1-p)-25*p-h*46,4-i*.2);
   }
  }
  const r=radius*(.25+.75*u);
  for(let j=0;j<3;j++){
   g.lineStyle(j===0?2:1,tint,fade*(j?.45:.9)).strokeEllipse(0,0,r*(2-j*.16),r*(.92-j*.08));
   for(let i=0;i<6;i++){
    const a=i*tau/6+t*(j===1?-2:2),b=a+tau/3;
    g.lineStyle(1,tint,fade*.5).lineBetween(r*Math.cos(a),.46*r*Math.sin(a),r*Math.cos(b),.46*r*Math.sin(b));
   }
  }
  if(line){
   const len=(second?(f.family==='bow'?6:f.family==='handgun'?5:4):f.code==='line'?4:7)*tile*u;
   for(const width of [30,14,4])g.lineStyle(width,width===4?0xffffff:tint,(4/width)*fade).lineBetween(0,-18,dx*len,dy*len-18);
  }else if(heavy&&!heal||ult||f.code==='starfall'){
   for(let i=0;i<(ult?9:5);i++){
    const a=tau*i/(ult?9:5),px=i?r*.7*Math.cos(a):0,py=i?r*.36*Math.sin(a):0;
    const p=Math.max(0,1-Math.abs(t-.28-i*.026)*5);
    g.lineStyle(12,tint,.38*p).lineBetween(px,py-180*p,px,py);
    g.lineStyle(3,0xfff7de,p).lineBetween(px,py-180*p,px,py);
    for(let j=1;j<6;j++){
     const q=a+Math.sin(i*13+j)*.16;
     g.lineStyle(2,tint,fade).lineBetween(Math.cos(a)*r*j/6,Math.sin(a)*r*j/10,Math.cos(q)*r*(j+1)/6,Math.sin(q)*r*(j+1)/10);
    }
   }
  }
  const count=ult?42:20;
  for(let i=0;i<count;i++){
   const a=i*2.4+t*(heal?2:.4),p=(t+i*.137)%1,d=r*(.33+p*.85);
   const px=d*Math.cos(a),py=.5*d*Math.sin(a)-(heal?100*p:Math.sin(p*Math.PI)*32);
   const s=Math.sin(p*Math.PI)*fade;
   g.lineStyle(2,tint,s).lineBetween(px,py,px,py+10*s);
   g.fillStyle(0xffffff,s).fillCircle(px,py,1.8*s);
   if(heal){g.lineStyle(2,0xaeffcd,s).lineBetween(px-5*s,py+5*s,px+5*s,py+5*s);}
  }
  const glow=Math.max(0,1-Math.abs(t-.37)*6);
  g.fillStyle(tint,glow*.34).fillEllipse(0,-10,r*2,r);
  if(heal)g.fillStyle(0xb4ffe4,fade*u*.75).fillRect(-3,-80,6,22).fillRect(-11,-72,22,6);
 },onComplete:()=>{g.destroy();label?.destroy();}});
 return heal;
}
