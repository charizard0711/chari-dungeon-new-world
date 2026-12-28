import {dressLegs} from './trousers.js';
import {fitBack} from './mantle.js';
import {paintRelaxedHands} from './femaleContours.js';
import {refineFemaleBase} from './legProfile.js';
import {clipMale} from './simpleMale.js';
import {clipFemale} from './simpleFemale.js';
import {bounds} from './bounds.js';
import {maleBoots} from './bootsM.js';
import {femaleBoots} from './bootsF.js';
import {coatBoots} from './bootsC.js';
import {mistBoots} from './bootsH.js';
export const legs={...maleBoots,...femaleBoots,...coatBoots,...mistBoots};
function line(x,y,u,v,r,q){
 const a=u-x,b=v-y,k=1/Math.max(1,a*a+b*b);
 return (i,j)=>{
    const f=clamp(((i-x)*a+(j-y)*b)*k);
    const h=i-x-a*f,t=j-y-b*f,d=r+(q-r)*f;
    return h*h+t*t<d*d;
 };
}
function paths(a,pad=0){
 const bands=[];
 for(let j=0;j<a.length;j+=6){
   const [x,y,u,v,f,g]=a.slice(j,j+6);
   bands.push(line(x,y,u,v,19+pad,13+pad),line(u,v,f,g,14+pad,13+pad));
 }
 return (x,y)=>{for(let i=0;i<bands.length;i++)if(bands[i](x,y))return true;return false;};
}
// One complete painting per beat. Store the fabric, steel, glove, hair and gem
// indices separately, so style changes never have to move a single body part.
const clamp=x=>Math.max(0,Math.min(1,x));
const swatches={red:'#b55543',silver:'#d5e3ee',black:'#303148',gold:'#f4c66b',blue:'#467fd0',brown:'#935937'};
const ramps=new Map(),registered=new Map(),finished=new Map();
// A synchronized crowd uses several painted poses per player. Bound by
// actual pixels instead of evicting the first swing during the next one.
let usedPixels=0;
const maxPixels=8*1024*1024;
export function clearPaint(){
 registered.clear();finished.clear();usedPixels=0;
}
function rgb(hex){return [1,3,5].map(i=>parseInt(hex.slice(i,i+2),16))}
function lru(map,key,val,n){
 if(map.size>=n)map.delete(map.keys().next().value);
 map.set(key,val);return val;
}
function ramp(hex){
 if(!hex)return null;
 if(ramps.has(hex))return ramps.get(hex);
 const mid=rgb(hex),lut=new Uint8ClampedArray(768);
 const lum=mid[0]*.3+mid[1]*.56+mid[2]*.14;
 const brightness=lum>210?103:96+lum*.18;
 for(let i=0;i<256;i++){
   const k=clamp(i/brightness),f=clamp((i-brightness)/(248-brightness));
   for(let j=0;j<3;j++){
     const m=(mid[j]*.89+lum*.11)*.94;
     const a=(j===2?12:j===1?5:9)*(1-k);
     lut[i*3+j]=a+m*Math.pow(k,1.11)+(255-m)*Math.pow(f,.82);
   }
 }
 ramps.set(hex,lut);return lut;
}
function choose(item,star){return star?item.starColors:item.colors}
export function thread(look){
 const {armor,hair,gloves,boots,star}=look;
 const code=armor.key.slice(6);
 const dark=code==='shade'||code==='eclipse';
 const dyed=(slot,item)=>!item?null:star[slot]||item.key!==slot+'_arcane'?choose(item,star[slot])[0]:null;
 // Both dark sets now use the fitted silhouette. Preserve the leather and
 // brass finish of Shade so that it stays distinct from the violet plate.
 const colors=dark
   ? star.armor ? [armor.starColors[0],code==='shade'?'#396178':'#8bb7ce','#7bffdf']
     : code==='shade' ? ['#48295c','#593e38','#d9a758'] : []
   : choose(armor,star.armor);
 const [cloth,metal,trim]=colors;
 const gem=null;
 const pal=[null,cloth,metal,trim,swatches[hair]&&hair!=='red'?swatches[hair]:null,dyed('gloves',gloves),dyed('boots',boots),gem,
     metal,star.gloves?gloves.starColors[2]:!gloves||gloves.cell===3?null:gloves.colors[2],
     star.boots?boots.starColors[2]:!boots||boots.cell===3?null:boots.colors[2]];
 return {tag:[code,look.bare,!!boots,!!gloves,...pal].join(':'),pal:pal.map(ramp),plain:!look.bare&&!!boots&&!!gloves&&pal.every(p=>!p),boots:!!boots,gloves:!!gloves};
}
function registration(sheet,id,im,rect,m){
 const tag=sheet+id;
 if(registered.has(tag))return registered.get(tag);
 const [x,y,w,h]=rect,[ax,ay,bx,by,hx,hy,cx,cy,center,ground]=m;
 const c=document.createElement('canvas');c.width=w;c.height=h;
 const ctx=c.getContext('2d',{willReadFrequently:true});
 ctx.drawImage(im,x,y,w,h,0,0,w,h);
 const {data:d}=ctx.getImageData(0,0,w,h);
 const portrait=new Uint8Array(w*h),label=new Uint8Array(w*h),shade=new Uint8Array(w*h);
 const cloak=/^(coat|mist)/.test(sheet),girl=/^(lady|f|mist)/.test(sheet);
 const rest=sheet.endsWith('rest'),back=sheet.endsWith('north'),profile=sheet.endsWith('east');
 const prone=rest&&(id>=9&&id<=11||id>=13);
 const boot=paths(legs[sheet][id]);
 for(let a=0;a<label.length;a++){
   const j=a<<2;if(!d[j+3])continue;
   const u=x+a%w,v=y+(a/w|0),r=d[j],g=d[j+1],b=d[j+2];
   let l=(r*72+g*125+b*59)>>8;
   const dx=u-hx,dy=v-hy;
   // Keep the original face, hairline and ears even where the metal mask touches them.
   if(cloak?Math.abs(dx)<=16&&Math.abs(dy)<=16:(dx-(profile?5:0))**2/1089+dy**2/1444<=1)portrait[a]=1;
   const gold=r>g*1.09&&g>b*1.07&&r>74;
   const hair=dy<39&&dy>-(girl?73:43)&&Math.abs(dx)<(girl?120:44);
   const gauntlet=(u-ax)**2+(v-ay)**2<420||(u-bx)**2+(v-by)**2<420;
   const silk=cloak?r>g*1.37&&b>g*1.05:b>g*1.42+6&&b>r*1.045;
   let p=0;
   const locks=r>g*1.27&&r>b*1.13+1;
   const hairZone=!cloak||Math.abs(dx)<25&&Math.abs(dy)<24||girl&&Math.abs(dx)>35&&dy<47&&r>g*1.61&&b>g*.71;
   const inFace=(!back||rest)&&Math.abs(dx-(profile?7:0))<(profile?18:17)&&dy>=(cloak?-7:-3)&&dy<(cloak?19:32);
   if(inFace&&(r>g*1.02&&r>b*1.05||g>125&&b<r*1.14))p=0;
   else if(hair&&locks&&hairZone){
     const skin=(!back||rest)&&Math.abs(dx-(profile?10:0))<(profile?14:16)&&dy>=-3&&dy<39&&g>b*.97&&r>75;
     const trim=cloak&&gold&&(r-g<56||g>b*1.5);
     p=skin||trim?0:4;
   }else if(!back&&(u-cx)**2+(v-cy)**2<95&&(b>g*1.13||cloak))p=7;
   else if(gauntlet&&!silk){p=gold||l>178?9:5;l*=1.12;}
   else if(!silk&&boot(u,v)){
     p=gold||l>172?10:6;l*=1.06;
   }
   else if(cloak){
     const border=gold&&(r-g>19||g-b>22);
     const core=Math.abs(u-cx)<42&&v>cy-16&&v<cy+50;
     p=border?3:core||silk?8:1;
     if(!border)l*=1.14;
   }else{
     p=gold||l>167&&r>g*.95&&b<r*1.09?3:silk?1:2;
     if(p===1)l*=1.14;
   }
   label[a]=p;shade[a]=Math.min(255,l);
 }
 // Smooth the dye mask, never the illustration. Chroma noise in the shadows
 // otherwise switches neighboring threads between silk and steel each frame.
 const mix=new Uint8Array(w*h),edge=cloak?8:2;
 const near=[-w-1,-w,-w+1,-1,1,w-1,w,w+1];
 for(let a=w+1;a<label.length-w-1;a++){
   const p=label[a];if(p!==1&&p!==edge&&p!==3)continue;
   let count=0,other=0;
   for(let j=0;j<8;j++){
      const q=label[a+near[j]];
      if(q===1||q===edge){count++;if(q!==p)other++;}
   }
   if(p===3){
     if(count===8&&shade[a]<121)label[a]=label[a-1];
   }else if(other>=2){
     mix[a]=Math.min(255,Math.round(255*other/(count+1.5)));
   }
 }
 return lru(registered,tag,{label,shade,d,mix,edge,portrait},32);
}
// Men's hair and skin share red shadows. Trace the hairline on the base
// sheet relative to the head marker so dye never follows the jaw or throat.
const front='M-29 0 Q-27 -37 0 -36 Q27 -37 30 -2 L22 10 14 12 13 1 9 2 7 -6 3 -7 0 -4 0 3 -6 0 -13 1 -15 12 -23 10Z';
const side='M-30 -2 Q-22 -34 4 -31 Q33 -27 30 -4 L23 3 21 -6 17 -9 13 -8 12 -4 15 1 9 -1 2 5 0 -1 -5 -2 -7 2 -6 8 -18 12 -27 9Z';
const rear='M-26 -1 Q-26 -29 0 -27 Q27 -28 26 1 Q24 24 0 21 Q-24 24 -26 -1';
const tilted='M-28 0 Q-28 -33 0 -32 Q27 -31 28 2 L21 9 15 -4 11 -9 4 -6 1 2 4 5 -1 6 -3 17 -14 14 -24 8Z';
const prone='M-28 0 Q-27 -29 -1 -29 L0 0 8 5 10 20 Q-27 23 -28 0';
const raised='M-29 1 Q-20 -33 4 -28 Q23 -26 24 -8 L11 -15 9 -4 2 1 -4 2 -3 10 -14 23 -25 15Z';
const hairlines={
 south:[front,[0,0,0,2,1,1,1,0,-2,-2,2,5,3,4,1,3],[0,0,-2,0,1,0,2,-1,-1,6,0,2,0,1,1,0]],
 east:[side,[0,-2,-2,-2,-2,-2,-2,-3,-4,-3,-3,-3,-3,-7,-6,1],[0,0,1,2,0,0,0,0,3,5,4,5,5,8,6,5]],
 north:[rear,[0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0],[0,-1,0,0,1,0,0,1,3,6,-5,2,1,-1,0,-1]],
 rest:[[front,front,front,front,raised,front,front,rear,tilted,tilted,
  'M-32 0 Q-28 -31 0 -29 L19 -13 1 -10 0 1 4 12 -2 21 -22 20Z',prone,raised,side,raised,prone],
  [-5,-4,-3,-1,-2,-2,-3,4,0,0,0,0,0,2,2,0],[-1,0,1,2,0,8,14,0,0,0,0,0,0,1,2,0]]
};
function maleHairMask(g,sheet,id,rect,m){
 const [line,x,y]=hairlines[sheet];
 g.clearRect(0,0,rect[2],rect[3]);
 g.save();
 g.translate(m[4]-rect[0]+x[id],m[5]-rect[1]+y[id]);
 g.fillStyle='#fff';
 if(sheet==='east'&&id===9){g.beginPath();g.ellipse(0,-5,26,18,-.12,0,2*Math.PI);g.clip();}
 if(sheet==='south'&&id===9){g.beginPath();g.rect(-30,-30,52,44);g.clip();}
 g.fill(new Path2D(Array.isArray(line)?line[id]:line));
 g.restore();
 return g.getImageData(0,0,rect[2],rect[3]).data;
}
// The painted shadow under the chin is as red as the source hair.
// Keep the throat out of the dye mask, in face-relative sheet coordinates.
function exposedNeck(sheet,id,x,y){
 if(sheet==='fnorth')return false;
 if(sheet==='feast'){
   const nape=[-19,-24,-25,-22,-21,-20,-19,-21,-25,-21,-21,-23,-26,-22,-23,-21][id];
   return y>=13&&x>=nape-Math.max(0,y-16)*.55;
 }
 if(sheet==='frest'&&id>=8){
   if(id===11||id===15)return x>=14&&y>=-23;
   if(id===12||id===14)return y>=12&&x>=-10;
   return x+y>=17&&x>=-9;
 }
 if(y>=9&&Math.abs(x)<=7)return true;
 const shift=sheet==='lady'?(id===11?6:id===8||id===9?-3:0):0;
 const radius=sheet==='frest'?14:11;
 return y>=16&&Math.abs(x-shift)<=radius+Math.max(0,y-18)*.6;
}
export function fabric(suit,sheet,id,rect,m){
 const {tag,plain,pal}=suit.dye;
 if(plain&&!sheet.endsWith('north'))return null;
 const relaxed=suit.female&&suit.bare&&!suit.held&&!suit.guard&&!suit.dye.gloves&&id===0&&(sheet==='lady'||sheet==='fnorth');
 const key=tag+'_'+(suit.garment?suit.garment.id+':'+suit.garment.rare:'skin')+'_'+(suit.art?.id??'')+'_'+sheet+id+(relaxed?'_open':'');
 const hit=finished.get(key);
 if(hit){finished.delete(key);finished.set(key,hit);return hit;}
 const [,,w,h]=rect;
 const underlayerOnly=!suit.atlas[sheet];
 const {label,shade,d,mix,edge,portrait}=underlayerOnly?{label:new Uint8Array(w*h)}:registration(sheet,id,suit.atlas[sheet],rect,m);
 const cel=document.createElement('canvas');cel.width=w;cel.height=h;
 const g=cel.getContext('2d',{willReadFrequently:true});
 const data=g.createImageData(w,h),out=data.data;if(d)out.set(d);
 for(let i=0;!underlayerOnly&&i<label.length;i++){
   const p=label[i],map=suit.face&&portrait[i]?suit.face[p]:pal[p];if(!map)continue;
   const j=i*4,k=shade[i]*3,retain=p===2?.22:p===7?.03:.09;
   if(mix[i]){
     const alt=(suit.face&&portrait[i]?suit.face:pal)[p===1?edge:1];
     if(alt){
       const b=mix[i]/255;
       for(let n=0;n<3;n++){
         const tone=map[k+n]*(1-b)+alt[k+n]*b;
         out[j+n]=tone+retain*(d[j+n]-tone);
       }
       continue;
     }
   }
   out[j]=map[k]+retain*(d[j]-map[k]);
   out[j+1]=map[k+1]+retain*(d[j+1]-map[k+1]);
   out[j+2]=map[k+2]+retain*(d[j+2]-map[k+2]);
 }
 // Use the painted underlayer for an empty torso, retaining only worn
 // extremities. For armored poses retain the registered silhouette at cuffs.
 const {boots,gloves}=suit.dye;
 if(suit.base?.[sheet]){
   g.drawImage(suit.base[sheet],rect[0],rect[1],w,h,0,0,w,h);
   const skin=g.getImageData(0,0,w,h).data;
   if(suit.female&&(suit.bare||!boots))refineFemaleBase(skin,sheet,id,rect,m,boots,suit.bare);
   if(!suit.bare&&(!boots||sheet.endsWith('north'))){
     // Clip the cape before adding bare feet, so the boots' old outline
     // cannot crop the toes in a lunge.
     g.clearRect(0,0,w,h);
     g.save();
     const scale=(bounds[sheet][0][3]-4)/300;
     g.translate(m[8]-rect[0],m[9]-rect[1]);g.scale(scale,scale);
     (suit.female?clipFemale:clipMale)(g,sheet,id);
     g.fillStyle='#fff';g.fillRect(-500,-500,1000,1000);
     g.restore();
     const mask=g.getImageData(0,0,w,h).data;
     for(let j=3;j<out.length;j+=4)out[j]*=mask[j]/255;
   }
   if(!suit.bare&&sheet.endsWith('north'))fitBack(out,skin,w,h,rect,m,pal,300/(bounds[sheet][0][3]-4),suit.female,gloves,id,boots?paths(legs[sheet][id],2):null);
   const hair=pal[4],boot=paths(legs[sheet][id],suit.greave?0:9);
   const locks=suit.bare&&!suit.female&&hair?maleHairMask(g,sheet,id,rect,m):null;
   const [ax,ay,bx,by,hx,hy,,,,my]=m;
   const lining=suit.garment?.lining;
   const prone=sheet.endsWith('rest')&&id>=9;
   const joints=legs[sheet][id];
   // The last two prone poses put the feet to the right of the pelvis.
   // The horizontal cutoff must follow the knee, never the bottom of the cel.
   const proneCuff=prone&&suit.greave&&(id===11||id===15)
     ?Math.max(joints[0],joints[6]??joints[0])+7:Infinity;
   const cuff=suit.greave&&!sheet.endsWith('rest')
      ?Math.max(joints[1],joints[7]??joints[1])+12:my-65;
   for(let i=0;i<label.length;i++){
     const p=label[i],j=i*4;
     if(!suit.bare){
       const u=rect[0]+i%w,v=rect[1]+Math.floor(i/w);
       const hand=!gloves&&Math.min((u-ax)**2+(v-ay)**2,(u-bx)**2+(v-by)**2)<320;
       const foot=!boots&&boot(u,v);
       if(!hand&&!foot)continue;
       if(!foot&&!skin[j+3]&&p!==5&&p!==9&&p!==6&&p!==10)continue;
     }
     if((boots&&!suit.greave&&(p===6||p===10))||(gloves&&(p===5||p===9)))continue;
     const r=skin[j],green=skin[j+1],b=skin[j+2];
     const dy=rect[1]+Math.floor(i/w)-m[5];
     const dx=rect[0]+i%w-m[4];
     const u=hx+dx,v=hy+dy;
     if(u>proneCuff){out[j+3]=0;continue;}
     if(u>proneCuff-33){
       const near=Math.min((u-joints[0])**2+(v-joints[1])**2,
         (u-joints[6])**2+(v-joints[7])**2);
       if(near>460&&u>proneCuff-20){out[j+3]=0;continue;}
     }
     // Painted boots and the bare animation have slightly different
     // stride widths. Extend the boot material to the moving calf outline.
     if(boots&&!prone&&v>my-85&&skin[j+3]&&
        (u-ax)**2+(v-ay)**2>420&&(u-bx)**2+(v-by)**2>420){
       // Only the registered boot should reach the floor, never the
       // wider toes of the barefoot pose underneath it.
       if(v>cuff||(!sheet.endsWith("rest")&&!boot(u,v))){out[j+3]=0;continue;}
       const k=Math.floor(green*.56)*3;
       const material=pal[6]||ramp('#493634');
       for(let ch=0;ch<3;ch++)out[j+ch]=material[k+ch];
     }else if(lining&&!prone&&skin[j+3]&&r>green&&green>b&&
        (dy>29||Math.abs(dx)>29&&green>74)&&v<my-124&&green>b*1.02&&
        (u-ax)**2+(v-ay)**2>246&&(u-bx)**2+(v-by)**2>246){
       const light=.28+green/280+.15*Math.sin((dy+dx*.4)*.45);
       for(let ch=0;ch<3;ch++)out[j+ch]=lining[ch]*light;
     }else if(suit.bare&&hair&&dy<45&&Math.abs(dx)<(suit.female?118:40)&&
        (suit.female?r>green*1.46&&b>green*.68&&!exposedNeck(sheet,id,dx,dy):locks[j+3]>120)){
       const k=((r*72+green*125+b*59)>>8)*3;
       out[j]=hair[k];out[j+1]=hair[k+1];out[j+2]=hair[k+2];
     }else if((suit.art?.id==='shade'||suit.art?.id==='prism')&&r>green&&green>b){
       const violet=suit.art.id==='shade';
       out[j]=green*(violet?.83:.72);out[j+1]=green*(violet?.7:1.03);out[j+2]=green*(violet?1.02:1.24);
     }else{out[j]=r;out[j+1]=green;out[j+2]=b;}
     out[j+3]=skin[j+3];
   }
 }else if(!boots||!gloves){
   for(let i=0;i<label.length;i++){
     const p=label[i];
     if((!boots&&(p===6||p===10))||(!gloves&&(p===5||p===9))){
       const j=i*4,l=shade[i];
       out[j]=Math.min(251,42+l*1.65);out[j+1]=18+l*1.23;out[j+2]=14+l*.94;
     }
   }
 }
 g.putImageData(data,0,0);
 if(suit.garment)dressLegs(g,suit,sheet,id,rect,m,legs[sheet][id]);
 if(relaxed)paintRelaxedHands(g,rect,m,sheet);
 usedPixels+=w*h;
 while(usedPixels>maxPixels&&finished.size){
   const oldest=finished.keys().next().value;
   const entry=finished.get(oldest);
   usedPixels-=entry.width*entry.height;
   finished.delete(oldest);
 }
 finished.set(key,cel);
 return cel;
}
