import {paintStance} from './femaleContours.js';
import {femaleBoots} from './bootsF.js';

// Pelvis centre for each pose, in source sheet pixels.
// The seated and prone poses have their own anchors, independent of the torso.
export const hips={
 lady:[[160,162],[472,164],[784,168],[1101,158],[160,480],[474,478],[783,482],[1111,480],[158,798],[472,801],[772,805],[1093,816],[161,1114],[466,1114],[786,1114],[1098,1114]],
 fnorth:[[153,162],[463,164],[778,164],[1095,163],[150,479],[464,476],[777,477],[1096,485],[153,800],[469,804],[776,801],[1106,811],[159,1118],[468,1118],[781,1119],[1101,1119]],
 feast:[[160,167],[476,173],[790,176],[1115,176],[164,487],[480,489],[807,489],[1122,498],[170,813],[475,814],[780,821],[1111,832],[152,1129],[463,1130],[758,1129],[1093,1130]],
 frest:[[159,174],[468,180],[787,195],[1104,217],[161,478],[476,496],[791,540],[1091,561],[135,826],[453,845],[764,848],[1094,845],[149,1104],[412,1181],[737,1171],[1089,1168]]
};
const ease=t=>t<=0?0:t>=1?1:t*t*(3-2*t);

// Only runs when composing a new cached cel. Follow the original leg axes so
// the toes, weapon grips and boot seams do not shift between animation frames.
export function refineFemaleBase(pixels,sheet,id,rect,m,boots,bare){
 const [sx,sy,w,h]=rect,[hx,hy]=hips[sheet][id],points=femaleBoots[sheet][id];
 const strength=new Float32Array(w*h);
 function segment(x,y,u,v,start,end,r){
  const dx=u-x,dy=v-y,len=Math.max(1,dx*dx+dy*dy);
  const x0=Math.max(0,Math.floor(Math.min(x,u)-r)-sx),x1=Math.min(w,Math.ceil(Math.max(x,u)+r)-sx);
  const y0=Math.max(0,Math.floor(Math.min(y,v)-r)-sy),y1=Math.min(h,Math.ceil(Math.max(y,v)+r)-sy);
  for(let j=y0;j<y1;j++)for(let i=x0;i<x1;i++){
   const a=i+sx-x,b=j+sy-y,t=Math.max(0,Math.min(1,(a*dx+b*dy)/len));
   const d=Math.hypot(a-t*dx,b-t*dy);
   const value=(start+(end-start)*t)*ease((r-d)/13)*ease(1-Math.max(0,(a*dx+b*dy)/len-1)*3);
   const k=j*w+i;
   if(value>strength[k])strength[k]=value;
  }
 }
 for(let j=0;j<points.length;j+=6){
  const [x,y,u,v]=points.slice(j,j+4);
  // Keep knees round, taper around the calf and leave the sole planted.
  segment(hx,hy,x,y,3.5,boots?0:2.5,49);
  if(!boots){
   const cx=x+(u-x)*.45,cy=y+(v-y)*.45;
   segment(x,y,cx,cy,2.4,3.65,30);
   segment(cx,cy,u,v,3.65,.85,25);
  }
 }
 const [ax,ay,bx,by,faceX,faceY,cx,cy]=m;
 const dx=hx-cx,dy=hy-cy,len=Math.max(1,Math.hypot(dx,dy));
 if(bare){
  const shoulder=sheet==='feast'?12:31;
  for(const [x,y] of [[ax,ay],[bx,by]]){
   const side=(x-cx)*dy-(y-cy)*dx>0?1:-1;
   segment(cx+(side*dy*shoulder-10*dx)/len,cy-(side*dx*shoulder+10*dy)/len,x,y,3.7,1.8,36);
  }
  segment(cx,cy,hx,hy,1.4,2.1,41);
 }
 const src=pixels.slice();
 for(let i=0;i<strength.length;i++){
  if(!strength[i]||!src[4*i+3])continue;
  const x=i%w,y=Math.floor(i/w),a=x+sx,b=y+sy;
  const hand=Math.min((a-m[0])**2+(b-m[1])**2,(a-m[2])**2+(b-m[3])**2);
  const inset=strength[i]*ease((hand-196)/380)*ease(((a-faceX)**2+(b-faceY)**2-900)/740);
  if(!inset)continue;
  // Find the outer contour, including the inner edge between the two legs.
  let nx=0,ny=0;
  for(let dy=-8;dy<=8;dy+=4)for(let dx=-8;dx<=8;dx+=4){
   if(dx*dx+dy*dy>80)continue;
   const alpha=x+dx<0||x+dx>=w||y+dy<0||y+dy>=h?0:src[(i+dy*w+dx)*4+3];
   nx+=dx*(255-alpha);ny+=dy*(255-alpha);
  }
  const norm=Math.max(6200,Math.hypot(nx,ny));
  const px=x+nx*inset/norm,py=y+ny*inset/norm;
  const ix=Math.floor(px),iy=Math.floor(py),fx=px-ix,fy=py-iy;
  let alpha=0,r=0,g=0,bv=0;
  for(let j=0;j<2;j++)for(let k=0;k<2;k++){
   if(ix+k<0||ix+k>=w||iy+j<0||iy+j>=h)continue;
   const pos=((iy+j)*w+ix+k)*4;
   const weight=src[pos+3]*(j?fy:1-fy)*(k?fx:1-fx);
   alpha+=weight;r+=src[pos]*weight;g+=src[pos+1]*weight;bv+=src[pos+2]*weight;
  }
  const p=i*4;
  pixels[p+3]=alpha;
  if(!alpha)continue;
  // Blend only skin tones, leaving the navy fabric, metallic trim and joins intact.
  const skin=r>g*1.07&&g>bv&&bv>g*.68&&r>110*alpha;
  const softness=skin ? Math.min(.69,.24*inset) : 0;
  pixels[p]=r/alpha*(1-softness)+235*softness;
  pixels[p+1]=g/alpha*(1-softness)+175*softness;
  pixels[p+2]=bv/alpha*(1-softness)+142*softness;
  if(bare&&skin){
   const t=((a-cx)*dx+(b-cy)*dy)/(len*len);
   const side=Math.abs((a-cx)*dy-(b-cy)*dx)/len;
   const mix=.68*ease((t-.19)*8)*ease((.86-t)*8)*ease((26-side)/9);
   const navel=sheet==='lady'?Math.exp(-((side/1.6)**2+((t-.49)/.045)**2)):0;
   const shade=39*(side/23)**2+14*Math.abs(t-.52)+navel*58;
   pixels[p]+=(247-shade-pixels[p])*mix;
   pixels[p+1]+=(189-shade-pixels[p+1])*mix;
   pixels[p+2]+=(154-shade-pixels[p+2])*mix;
  }
 }
 if(id===0)paintStance(pixels,sheet,rect,m,bare,!boots);
}
