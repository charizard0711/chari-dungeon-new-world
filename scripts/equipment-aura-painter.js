// Offline painter for the SSS aura atlases. Render inside Chromium via build-equipment-aura.mjs.
import {gear, loadItem} from '/src/online/moonlit/gear.js'
const sin=Math.sin,cos=Math.cos,pi=Math.PI,rand=i=>Math.abs(sin(i*178.412+1.338)*521.416)%1
const surface=(w,h)=>{const a=document.createElement('canvas');a.width=w;a.height=h;return a.getContext('2d')}
const colors={
 violet:['#380596','#7102f9','#ad3dff','#e598ff','#fff3ff'],
 crimson:['#7e0313','#e10420','#ff3427','#ffaf52','#fff9d4'],
 ice:['#063ba7','#007fea','#00eaff','#86ffff','#ffffff'],
 sun:['#b84400','#ff8c00','#ffda0a','#fff78b','#ffffff']}
function glow(c,x,y,w,h,col,amp=1){
 c.save();c.translate(x,y);c.scale(w,h);c.globalAlpha*=amp
 const g=c.createRadialGradient(0,0,0,0,0,1)
 g.addColorStop(0,col);g.addColorStop(.36,col+'88');g.addColorStop(1,col+'00')
 c.fillStyle=g;c.fillRect(-1,-1,2,2);c.restore()
}
function flare(c,x,y,r,col,a){
 c.save();c.translate(x,y);c.rotate(a)
 glow(c,0,0,r*1.5,r*1.5,col,.65)
 c.fillStyle='#fff';c.beginPath()
 for(let j=0;j<16;j++){const d=j%2?r*.064:j%4?r*.33:j%8?r:r*.72;c.lineTo(d*cos(j*pi/8),d*sin(j*pi/8))}
 c.fill();c.restore()
}
function ribbon(c,points,width,style){
 const n=points.length-1
 c.beginPath()
 for(const side of [1,-1])for(let i=0;i<=n;i++){
   const j=side===1?i:n-i,p=points[j],u=points[Math.min(n,j+1)],v=points[Math.max(0,j-1)]
   const dx=u[0]-v[0],dy=u[1]-v[1],s=side*width*sin(pi*j/n)**.84/(Math.hypot(dx,dy)||1)
   c.lineTo(p[0]+dy*s,p[1]-dx*s)
 }
 c.closePath();c.fillStyle=style;c.fill()
}
const stream=(n,fn)=>Array.from({length:n+1},(_,i)=>fn(i/n))

function bladeKit(suit,P){
 const h=suit.held,pad=128,w=h.image.width+2*pad,H=h.image.height+2*pad
 const g=surface(w,H),mask=surface(w,H),lit=surface(w,H)
 const grip=h.grip.map(a=>a+pad),length=Math.hypot(h.tip[0]-h.grip[0],h.tip[1]-h.grip[1])
 mask.drawImage(h.image,pad,pad)
 mask.globalCompositeOperation='source-in'
 for(const [radius,index] of [[28,1],[13,2],[5,3],[2,4]]){
   mask.fillStyle=P[index];mask.fillRect(0,0,w,H)
   lit.filter='blur('+radius+'px)';lit.drawImage(mask.canvas,0,0)
 }
 lit.filter='none';lit.drawImage(h.image,pad,pad)
 const dressed={...suit,weapon:{...suit.weapon,grade:'S'},held:{...h,grip,image:g.canvas}}
 return t=>{
   g.setTransform(1,0,0,1,0,0);g.clearRect(0,0,w,H)
   g.drawImage(lit.canvas,0,0);g.save();g.translate(...grip);g.rotate(h.angle);g.scale(length/300,length/300)
   const pulse=.6+.33*sin(t*5.3)+.07*sin(t*21)
   g.globalCompositeOperation='screen'
   glow(g,166,0,182,64,P[2],.44+.26*pulse)
   glow(g,175,0,161,17,P[3],.89)
   ribbon(g,[[44,0],[100,0],[222,0],[302,0]],3.2+1.2*pulse,'#ffffff')
   for(let i=0;i<13;i++){
     const v=(rand(i)*2+t*(.7+rand(i+12)*.7))%1,s=i%2?1:-1,k=rand(i+28)
     const path=stream(18,u=>{
       const a=v*.81+u*.19
       return [25+a*292,s*(sin(pi*a)**.6*(13+9*k+16*u*u)+sin(16*a+i-7*t)*(3+5*u)+10*u*u)]
     })
     g.globalAlpha=sin(v*pi)**.55
     ribbon(g,path,3.5*k+1.7,P[2]);ribbon(g,path.slice(4),1.2*k+.5,P[4])
   }
   g.globalAlpha=1
   for(const s of [-1,1]){
     ribbon(g,stream(40,u=>[39+266*u,s*sin(pi*u)**.6*(17+sin(13*u-t*5)*5)]),1.6,P[4])
   }
   const u=(t*.79)%1
   glow(g,38,0,87,87,P[2]);glow(g,305,0,36,32,P[2],.72)
   g.save()
   g.translate(43,0)
   for(let k=0;k<9;k++){
     g.rotate(2*pi/9)
     const v=Math.max(0,sin(t*3.1+k))
     g.globalAlpha=.39*v+.25*pulse
     ribbon(g,[[4,0],[33,0],[68+42*v,0]],1.3+1.7*pulse,P[3])
   }
   g.restore()
   flare(g,42,-1,54+38*pulse,P[3],.7+t*.28)
   flare(g,300,0,13+10*(1-pulse),P[3],.5)
   g.globalAlpha=sin(pi*u)
   flare(g,65+230*u,14*sin(pi*u),26,P[3],-t*2)
   g.restore()
   return dressed
 }
}

function sparks(c,q,P,t){
 c.save();c.translate(...q.hand);c.rotate(q.angle)
 for(let i=0;i<18;i++){
   const v=(rand(i)+t*(.77+rand(i+32)))%1
   const x=q.length*(.11+v*.96),y=(i%2?1:-1)*(10+rand(i+18)*27+v*22+sin(v*8+i)*6)
   c.globalAlpha=sin(pi*v)
   glow(c,x,y,10,6,P[2]);ribbon(c,[[x-10,y],[x,y],[x+3,y]],1.7,P[4])
 }
 c.restore()
}
// Keep the game's animated mist and foot light. Bend its upper flow inwards
// so that each puff rounds the shoulders and drifts over the crown.

const vapour=surface(300,640), bank=surface(380,610)
function smooth(a,b,x){
 const u=Math.min(1,Math.max(0,(x-a)/(b-a)))
 return u*u*(3-2*u)
}
function headFlow(c,P,t,source,x,y){
 const g=vapour,f=bank
 g.setTransform(1,0,0,1,150,560);g.clearRect(-150,-560,300,640)
 g.save();g.scale(300/57.6,300/57.6);g.drawImage(source,x,y,112,144,-26.88,-107.1,53.76,122.4);g.restore()
 f.setTransform(1,0,0,1,190,520);f.clearRect(-190,-520,380,610)
 const drift=h=>smooth(245,450,h)*(9*sin(2.4*t-h*.032)+4*sin(3.7*t-h*.063))
 for(let y=0;y<640;y++){
   const h=560-y,bend=smooth(232,408,h),width=300*(1-.78*bend+.042*sin(h*.045-t*4)*bend)
   f.globalAlpha=1-smooth(376,477,h)
   f.drawImage(g.canvas,0,y,300,1,drift(h)-width/2,-h,width,1)
 }
 f.globalAlpha=1
 const track=(u,s,seed)=>{
   const h=46+u*383
   const k=smooth(.465,.854,u)
   const sw=5*sin(14*u-4*t+seed)+3*cos(24*u-t*6+seed)
   const x=69+18*sin(u*pi)-(69+18*sin(u*pi))*k+sw*(1-.65*k)
   return [drift(h)+s*x,-h+6*sin(6*u+seed+2*t)]
 }
 for(const s of [-1,1]){
   for(let i=0;i<7;i++){
     const seed=rand(i+16*s),v=(t*(.52+.12*seed)+i/7+.09*s+1)%1
     const a=sin(pi*v)**.65
     const path=stream(28,j=>{
       const u=v*.72+.28*j
       const [x,y]=track(u,s,seed*6)
       return [x+s*((seed-.5)*32+6*sin(j*6+v*12+seed))*(1-.7*smooth(.65,1,u)),y]
     })
     f.globalAlpha=a*.32
     ribbon(f,path,9+6*seed,P[2])
     f.globalAlpha=a*.48
     ribbon(f,path.slice(5),2+2*seed,P[3])
   }
   for(let j=0;j<12;j++){
     const u=(t*(.43+rand(j)*.22)+rand(j+21*s))%1
     const [x,y]=track(u,s,j)
     f.globalAlpha=sin(pi*u)**.6*.7
     glow(f,x+(rand(33+j)-.5)*43,y,5,9,P[3])
   }
 }
 f.globalAlpha=1
 glow(f,drift(363),-363,44,74,P[2],.4)
 glow(f,drift(395),-395,24,56,P[3],.22)
 c.save()
 c.drawImage(f.canvas,-190,-520)
 c.globalCompositeOperation='screen';c.globalAlpha=.45
 c.filter='blur(4px)';c.drawImage(f.canvas,-190,-520)
 c.restore()
}

// Trace the outer edge in weapon space, including the two limbs of curved bows.
function tracedKit(suit,P,kind){
 const h=suit.held, bow=kind==='bow',hammer=kind==='hammer',gun=kind==='handgun'
 const small=gun||kind==='dagger'||kind==='twin_daggers'
 const size=360,ratio=size/h.length,theta=h.angle+(bow?pi/2:0)
 const origin=[bow?292:180,284],w=668,height=568
 const mask=surface(w,height), base=surface(w,height), g=surface(w,height)
 mask.save();mask.translate(...origin);mask.rotate(-theta);mask.scale(ratio,ratio)
 mask.drawImage(h.image,-h.grip[0],-h.grip[1]);mask.restore()
 const data=mask.getImageData(0,0,w,height).data,columns=[]
 for(let x=0;x<w;x++){
   let hi=-1,lo=height,total=0,count=0
   for(let y=0;y<height;y++)if(data[4*(x+y*w)+3]>110){
      hi=y;lo=Math.min(lo,y);total+=y;count++
   }
   if(count>1)columns.push({x,lo,hi,center:total/count})
 }
 if(!columns.length)throw Error('No mask for '+suit.weapon.key)
 const start=columns[0].x,end=columns.at(-1).x
 const near=(x,k)=>columns[Math.min(columns.length-1,Math.max(0,Math.round((x-start)/(end-start)*(columns.length-1))))][k]
 const edge=(x,k)=>(near(x-4,k)+2*near(x,k)+near(x+4,k))/4
 const core=surface(w,height);core.drawImage(mask.canvas,0,0);core.globalCompositeOperation='source-in'
 for(const [blur,i] of [[24,1],[11,2],[4,3],[1.6,4]]){
    core.fillStyle=P[i];core.fillRect(0,0,w,height)
    base.filter='blur('+blur+'px)';base.drawImage(core.canvas,0,0)
 }
 base.filter='none';base.drawImage(mask.canvas,0,0)
 const dressed={...suit,weapon:{...suit.weapon,grade:'S'},held:{...h,grip:origin,angle:bow?-pi/2:0,
   length:size,tip:[origin[0]+ratio*Math.hypot(h.tip[0]-h.grip[0],h.tip[1]-h.grip[1]),origin[1]],image:g.canvas}}
 const roots=bow?[[origin[0],start],[origin[0],end]]:[[origin[0]+18,end]]
 const hub=bow?origin[0]:hammer?end-85:gun?end-18:kind==='lance'?end-95:origin[0]+52
 const center=(x)=>edge(x,'center')
 const hubY=center(hub)
 return t=>{
   g.clearRect(0,0,w,height);g.drawImage(base.canvas,0,0)
   g.save();g.globalCompositeOperation='screen'
   const pulse=.5+.5*sin(t*5.4)
   for(const [from,to] of roots){
     const along=u=>from+(to-from)*u
     const track=(u,key='center')=>[along(u),edge(along(u),key)]
     g.globalAlpha=.66
     ribbon(g,stream(70,u=>track(u)),gun?7:4,P[3])
     ribbon(g,stream(68,u=>track(u)),gun?3:1.9,P[4])
     for(const sign of [-1,1]){
       const k=sign<0?'lo':'hi'
       for(let i=0;i<7;i++){
         const v=(rand(11*i+sign)+(t*(.74+.38*rand(i+5))))%1
         const path=stream(24,u=>{
           const progress=(v*.77+u*.23)
           const [x,y]=track(progress,k)
           return [x,y+sign*(3+sin(progress*19-t*6+i)*4+(5+16*rand(i))*u*u)]
         })
         g.globalAlpha=sin(pi*v)**.65
         ribbon(g,path,3.8,P[2]);ribbon(g,path.slice(4),1.35,P[4])
         const [x,y]=path[19]
         glow(g,x,y,12,12,P[2],.62)
         if(i%2)flare(g,x,y+sign*(10+17*v),5+5*rand(i),P[3],t)
       }
     }
     g.globalAlpha=1
     const v=(t*.81)%1
     const [x,y]=track(v)
     glow(g,x,y,48,33,P[2],.64);glow(g,...track(.98),31,31,P[2],.6)
     flare(g,...track(.98),15+10*pulse,P[3],.5)
     g.globalAlpha=sin(pi*v)
     flare(g,x,y,23,P[3],t)
   }
   g.globalAlpha=1
   if(hammer){
     for(const edgeKey of ['hi','lo']){
       let p=columns.filter(a=>a.x>end-155).sort((a,b)=>edgeKey==='hi'?b.hi-a.hi:a.lo-b.lo)[0]
       glow(g,p.x,p[edgeKey],40,42,P[2],.9)
       flare(g,p.x,p[edgeKey],19+pulse*10,P[3],t)
     }
   }
   glow(g,hub,hubY,small?122:88,small?112:79,P[2],.56+pulse*.23)
   flare(g,hub,hubY,(small?62:34)+pulse*24,P[3],.5+t*.33)
   if(small){
     for(let i=0;i<12;i++){
       const u=(t*(.7+rand(i)*.44)+rand(20+i))%1,s=i%2?1:-1
       const x=origin[0]+(end-origin[0])*(.13+.98*u),y=edge(x,s>0?'hi':'lo')+s*(14+u*46+18*rand(7+i))
       g.globalAlpha=sin(pi*u)**.6
       glow(g,x,y,23,16,P[2]);ribbon(g,[[x-42,y-14*s],[x,y],[x+18,y+4*s]],4,P[4])
       if(i%4===1)flare(g,x,y,19,P[3],t)
     }
   }
   g.restore();return dressed
 }
}


const type=w=>w.key.startsWith('w_hammer_')?'hammer':w.type
const emerald=['#00444e','#00a579','#22ff9a','#adffdc','#ffffff']
const azure=['#221087','#1640e7','#319aff','#b1eaff','#ffffff']
const finishTint={w_astral_twin_daggers:colors.crimson,w_astral_dual_sword:emerald,w_wind_sss:emerald,
 w_astral_dagger:colors.violet,w_hw_emedral:azure,w_astral_handgun:azure,w_dark_bow_sss:colors.violet,
 w_hammer_6:azure,w_hammer_8:colors.violet,w_astral_lance:['#a42100','#ff5f04','#ffa515','#ffe29b','#ffffef']}
const tint=(w,star)=>star?colors.ice:finishTint[w.key]||colors.sun

export const keys=gear.weapon.filter(w=>w.grade==='SSS').map(w=>w.key)
const png=g=>g.canvas.toDataURL('image/webp',.94).split(',')[1]
export async function weapon(key,star){
 const weapon=gear.weapon.find(w=>w.key===key)
 const held=await loadItem(weapon,star),P=tint(weapon,star),hero=key==='w_hero_sword'
 const suit={weapon,held},kit=hero?bladeKit(suit,P):tracedKit(suit,P,type(weapon))
 // Unit is the original weapon length. Preserve its grip and local forward axis.
 const g=surface(288*6,228*4)
 g.imageSmoothingQuality='high'
 for(let i=0;i<24;i++){
   const t=i/12,h=kit(t).held,x=i%6*288,y=Math.floor(i/6)*228
   g.save();g.beginPath();g.rect(x+1,y+1,286,226);g.clip()
   g.translate(x+94,y+114);g.scale(144,144)
   g.save();g.rotate(-h.angle);g.scale(1/h.length,1/h.length)
   g.drawImage(h.image,-h.grip[0],-h.grip[1]);g.restore()
   if(hero){
     const size=274.94
     g.scale(1/size,1/size)
     sparks(g,{hand:[0,0],angle:0,length:size*Math.hypot(held.tip[0]-held.grip[0],held.tip[1]-held.grip[1])/held.length},P,t)
   }
   g.restore()
 }
 return png(g)
}
// At 24 fps the same volume travels one full period in 48 frames.
// Sample in actor coordinates so the mist curls over the crown instead
// of scaling the two sides of a single silhouette.
function violetMist(sheet) {
 const noise=new Float32Array(256*8)
 for(let i=0;i<noise.length;i++)noise[i]=2*rand(i)-1
 function field(x,y){
   const a=Math.floor(x),b=Math.floor(y),u=smooth(0,1,x-a),v=smooth(0,1,y-b)
   const x0=a&255,x1=(a+1)&255,y0=(b&7)*256,y1=((b+1)&7)*256
   return (1-v)*((1-u)*noise[y0+x0]+u*noise[y0+x1])+v*((1-u)*noise[y1+x0]+u*noise[y1+x1])
 }
 const bell=z=>Math.exp(-z*z)
 const frame=sheet.createImageData(112,144),rgba=frame.data
 for(let i=0;i<48;i++){
   const t=i/48,angle=t*2*pi
   for(let row=0;row<144;row++){
     const h=(126-row)*.85/.192
     const air=smooth(165,402,h),fade=smooth(-38,7,h)
     const drift=air*(16*sin(angle-h*.024)+7*sin(2*angle-h*.047))
     const rise=h/54-t*8
     for(let col=0;col<112;col++){
       const x=(col-55.5)*2.5
       const flow=field(x/61+21,h/108-8*t)
       const eddy=field(x/30+flow+72,rise+.55*flow)
       const fine=field(x/15+.6*eddy+45,rise*2+flow)
       const depth=.58*flow+.28*eddy+.14*fine
       const dx=x-drift-(8+air*19)*depth
       const altitude=h+depth*49+eddy*12
       const side=dx<0?-1:1
       const curl=smooth(210+12*side,400+15*side,altitude)
       const span=64+7*sin(h*.022-side*angle)-60*curl
       const dist=Math.abs(dx)-span
       const taper=1-smooth(293,460,altitude)
       const base=bell(dx/(86-33*air))*bell((h-180)/220)
       const crown=bell(dx/41)*bell((altitude-326)/74)
       const veil=bell(dist/(35+15*depth))*taper
       const light=bell((dist+7*eddy)/(13+8*air))*taper
       const foot=bell(x/81)*bell((h-2)/19)
       const flicker=field(dx/12+125+eddy*.72,rise+1.1*flow)
       const ribbon=light*smooth(-.16,.88,flicker+.38*depth)
       const density=(.42*base+.37*crown+.46*veil+.21*light)*(1+.56*depth)+.2*ribbon
       const strength=Math.min(1,(.55*light+.20*veil+.48*ribbon+.15*crown)*(.8+.4*depth)+.45*foot)
       const k=4*(row*112+col)
       rgba[k]=91+101*strength+42*ribbon
       rgba[k+1]=11+72*strength+64*ribbon
       rgba[k+2]=178+99*strength+32*base
       rgba[k+3]=255*fade*Math.min(.91,.94*density+.48*foot)*(1-smooth(383,484,altitude))*(1-smooth(107,137,Math.abs(x)))
     }
   }
   const ox=i%8*112,oy=Math.floor(i/8)*208
   sheet.putImageData(frame,ox,oy)
   sheet.save()
   sheet.beginPath();sheet.rect(ox,oy,112,144);sheet.clip()
   sheet.translate(ox+56,oy+126);sheet.scale(.192/.48,.192/.85)
   for(let j=0;j<27;j++){
     const u=(rand(j+30)+t*(j%4===0?2:1))%1
     const h=u*(310+112*rand(j+51)),s=j%2?1:-1
     const x=s*(51+52*rand(j+61))*(1-.74*smooth(230,436,h))+8*sin(13*u+j)
     sheet.globalAlpha=.8*sin(u*pi)**.8
     glow(sheet,x,-h,6,12,'#c578ff')
     glow(sheet,x,-h,2.5,5+rand(j)*5,'#ffe3ff')
   }
   sheet.restore()
 }
}

export async function armor(color){
 const img=new Image();img.src='/online/moonlit/mist-v1/'+(color==='violet'?'crimson':color)+'.webp';await img.decode()
 const src=surface(img.width,img.height);src.drawImage(img,0,0)
 if(color==='violet'){
   const rgba=src.getImageData(0,0,img.width,img.height),d=rgba.data
   for(let i=0;i<d.length;i+=4){const peak=d[i],low=d[i+1];d[i]=low+.61*(peak-low);d[i+2]=peak}
   src.putImageData(rgba,0,0)
 }
 const P=({aqua:colors.ice,jade:emerald,ember:finishTint.w_astral_lance})[color]||colors[color]
 const sheet=surface(img.width,img.height)
 if(color==="violet")violetMist(sheet)
 for(let i=0;i<48;i++){
   const x=i%8*112,y=Math.floor(i/8)*208
   sheet.save();sheet.beginPath();sheet.rect(x,y,112,144);sheet.clip()
   sheet.translate(x+56,y+126);sheet.scale(.192/.48,.192/.85)
   if(color!=='violet')headFlow(sheet,P,i/24,src.canvas,x,y)
   sheet.restore()
   sheet.globalAlpha=color==='violet' ? .4 : 1
   sheet.drawImage(src.canvas,x,y+144,112,64,x,y+144,112,64)
   sheet.globalAlpha=1
 }
 return png(sheet)
}
