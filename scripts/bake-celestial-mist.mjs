// Rebuild the two-layer SSS mist loops with node scripts/bake-celestial-mist.mjs.
// The offline pass keeps the game cost at two shared textured quads per player.
import {chromium} from 'playwright';
import {mkdirSync,writeFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
const target=fileURLToPath(new URL('../public/online/moonlit/mist-v1/',import.meta.url));
const tones={
 crimson:['#3b051a','#740c24','#cb1730','#ff4145','#ffd0c1','#ff665d'],
 jade:['#053522','#025330','#07964c','#51f896','#d3ffdc','#83ffb5'],
 aqua:['#071c4c','#0c3381','#214bcd','#368dff','#cae9ff','#83c5ff'],
 ember:['#4b1612','#862821','#cb4835','#ff7649','#ffdfc3','#ffa179']
};
const browser=await chromium.launch({channel:'chrome',headless:true,args:['--mute-audio']});
try{
  const page=await browser.newPage();
  await page.goto('about:blank?mute=1');
  mkdirSync(target,{recursive:true});
  for(const [name,tone] of Object.entries(tones)){
    const data=await page.evaluate(bake,tone);
    const image=Buffer.from(data.split(',')[1],'base64');
    writeFileSync(target+name+'.webp',image);
    console.log(name,image.length);
  }
}finally{await browser.close()}

function bake(tone){
 const styles=[tone],tau=2*Math.PI,{sin,cos,abs,max,min,floor,pow}=Math;
 const clamp=v=>max(0,min(1,v)),fract=v=>v-floor(v),rand=q=>fract(sin(q*127.1+43.7)*43758.54531);
  const make=(w,h)=>{const c=document.createElement('canvas');c.width=w;c.height=h;return c.getContext('2d')};
 const lights=new Map();
 function glow(g,x,y,w,h,col,a){
   if(!lights.has(col)){
     const d=make(128,128),k=d.createRadialGradient(64,64,0,64,64,64);
     k.addColorStop(0,col);k.addColorStop(.22,col+'bc');k.addColorStop(.62,col+'37');k.addColorStop(1,col+'00');
     d.fillStyle=k;d.fillRect(0,0,128,128);lights.set(col,d.canvas);
   }
   g.globalAlpha=clamp(a);g.drawImage(lights.get(col),x-w,y-h,2*w,2*h);
 }
 function line(g,x,y,X,Y,col,a,w){
   g.globalAlpha=clamp(a);g.strokeStyle=col;g.lineWidth=w;g.beginPath();g.moveTo(x,y);g.lineTo(X,Y);g.stroke();
 }
 const N=512,field=new Float32Array(N*N),curl=new Float32Array(N*N);
 const fade=v=>v*v*(3-2*v);
 const mix=(a,b,t)=>a+(b-a)*t;
 for(let n=4;n<=256;n*=2){
   const step=N/n,m=n-1,amp=1.35*pow(4/n,.84);
   const v=Float32Array.from({length:n*n},(_,i)=>rand(i+n*.31)*2-1);
   for(let y=0;y<N;y++){
     const j=floor(y/step),v0=j*n,v1=((j+1)&m)*n,w=fade(y/step-j);
     for(let x=0;x<N;x++){
       const i=floor(x/step),u=fade(x/step-i),ip=(i+1)&m;
       field[y*N+x]+=amp*mix(mix(v[v0+i],v[v0+ip],u),mix(v[v1+i],v[v1+ip],u),w);
     }
   }
 }
 function nn(x,y){
   const i=floor(x),j=floor(y),ix=i&511,iy=(j&511)*N,ii=(i+1)&511,jj=((j+1)&511)*N;
   return mix(mix(field[iy+ix],field[iy+ii],x-i),mix(field[jj+ix],field[jj+ii],x-i),y-j);
 }
 for(let y=0;y<N;y++)for(let x=0;x<N;x++)curl[y*N+x]=nn(x+29*nn(x+71,y-128),y+33*nn(y+31,x-213));
 const W=236,H=256,buff=make(W,H),pixels=buff.createImageData(W,H),out=pixels.data;
 function rgb(str){const n=parseInt(str.slice(1),16);return [n>>16,(n>>8)&255,n&255]}
 const ramps=styles.map(colors=>{
   const row=new Uint8ClampedArray(1024),col=colors.map(rgb);
   const alpha=[0,105,187,225,255];
   for(let i=0;i<256;i++){
     const f=i/64,t=floor(f);
     for(let c=0;c<3;c++)row[4*i+c]=mix(col[t][c],col[t+1][c],f-t);
     row[4*i+3]=mix(alpha[t],alpha[t+1],f-t);
   }
   return row;
 });
 function vapor(g,k,t,pulse){
   const palette=ramps[k],rise=t*(79),sx=0;
   for(let j=0,l=0;j<H;j++){
     const y=H-j-9,h=y/240,crest=1-fade(clamp((h-.44)/.56));
     const low=fade(clamp((y+7)/30)),shape=crest*low,cloud=1-fade(clamp(y/90));
     const freq=rise-y,fy=floor(freq*1.23),wind=sin(.03*y-t*2)*8+nn(sx,freq*.92)*13;
     const wide=47+sin(h*3.4)*13+sin(freq*.043+1.7)*5+pulse*8;
     const path=sin(.034*y-t*1.8)*14;
     for(let i=0;i<W;i++,l+=4){
       const x=i-W*.5,side=x<0?-1:1;
       const dx=x-wind*h;
       const lowNoise=curl[(((fy+186)&511)<<9)+((i+sx)&511)];
       const a=x*2.18+sx+lowNoise*21, b=freq*1.32+path*.41;
       const q=nn(a,b),v=nn(a*1.7+q*30+132,b*1.42+rise*.34+q*14);
       const d=abs(dx+q*10+v*4)-wide;
       const taper=clamp((119-abs(x))*.038),center=clamp(1-abs(dx)*.013);
       const fog=clamp(.76+lowNoise*.43+v*.19+q*.28);
       const w0=1/(1+.00215*d*d);
       const fold=v*.43+q*.65+lowNoise*.35+sin(freq*.04+side)*.16;
       const filament=1/(1+39*fold*fold);
       const drift=d-lowNoise*14-v*6;
       const silk=1/(1+.083*drift*drift);
       const veil=(.24+.39*fog+.16*filament)*w0;
       const f=clamp(1-abs(x)*.0086);
       const wisp=1/(1+.08*(d+v*9-path*.48+q*6)**2);
       let density=(veil*.92+(.31*silk+.47*filament*w0+.23*wisp)*fog+.20*center*fog)*shape;
       density+=cloud*low*(.28+.66*fog)*f+.13*center*shape;
       density*=taper*(.95+.17*pulse)*clamp(1.32-h*h*.62);
       const pos=(min(255,max(0,density*214))|0)*4;
       out[l]=palette[pos];out[l+1]=palette[pos+1];out[l+2]=palette[pos+2];out[l+3]=palette[pos+3];
     }
   }
   buff.putImageData(pixels,0,0);g.globalAlpha=1;
   g.drawImage(buff.canvas,-130,-271,260,281);
 }
 function grains(g,p,t,k,pulse,near){
   const n=near?18:62;
   for(let i=0;i<n;i++){
     const id=i+(near?487:0);
     const z=rand(id+45),f=fract(rand(id+17)+t*(.28+.37*z));
     const s=sin(Math.PI*f),y=8-f*(near?86:113+rand(id+29)*154);
     const x=(rand(id+23)-.5)*(near?148:184)*(1+.24*f)+sin(id+f*5.7)*12+f*(-5);
     const a=(.31+.67*sin(t*3+id)**2)*s;
     const r=.38+z*z*1.21;
     const c=i%4?p[5]:p[4];
     glow(g,x,y,r*4.6,r*4.6,c,a*.61);
     line(g,x,y,x+cos(id+f*5.7)*r,y-r*(.66+.4+pulse*4),c,a,r);
     if(i%14===0){
       glow(g,x,y,9,1.4,c,a*.77);glow(g,x,y,1.4,8,c,a*.76);
     }
   }
 }
 function threads(g,p,t,k,frontPlane,burst){
    const n=frontPlane?3:8;
    for(let i=0;i<n;i++){
      const f=fract(i*.619+t*(.38+.05*(i%4))),s=i%2===0?-1:1;
      const b=sin(f*Math.PI),seed=i;
      const height=frontPlane?61:143+rand(seed)*78;
      const slide=frontPlane?0:11;
      const x0=(frontPlane?36:43)+rand(seed+8)*23;
      const hue=i%3===0?p[5]:p[4];
      g.beginPath();
      for(let z=0;z<34;z++){
         const v=z/33,u=(f*.64+v*.36);
         const y=4-u*height;
         const x=s*(x0+sin(u*8+i*.2-t*2)*14+13*burst+slide*nn(i*42,t*34+y*1.1))*(1-u*.21);
         if(!z)g.moveTo(x,y);else g.lineTo(x,y);
      }
      g.globalAlpha=b*(frontPlane?.19:.22);g.strokeStyle=hue;g.lineWidth=.44+rand(seed)*.9;g.stroke();
    }
 }
 const width=112,height=208,count=48,fps=24;
 const atlas=make(8*width,6*height),cel=make(width,height);
 function layer(t,front){
   const g=cel;
   g.save();
   g.beginPath();g.rect(0,front?144:0,width,front?64:144);g.clip();
   g.translate(56,front?194:126);g.scale(.394,.425);
   g.lineCap='round';
   if(!front){
     glow(g,0,-84,143,167,tone[0],.71);
     glow(g,0,-2,135,33,tone[2],.71);
     vapor(g,0,t,0);
     g.globalCompositeOperation='screen';
     glow(g,0,-9,116,19,tone[3],.88);
     glow(g,-7,-116,78,92,tone[3],.41);
     for(let i=0;i<37;i++){
       const a=rand(i)*tau,d=.33+.72*rand(i+11),z=sin(t*1.52+i);
       const x=(82+11*z)*d*cos(a),y=(13+3*z)*d*sin(a)-2;
       glow(g,x,y,4+15*rand(i+4),1.2+3*rand(i+8),tone[4],.18+z*.16);
     }
   }else{
     glow(g,-41,-30,52,44,tone[3],.44+.11*sin(t*4));
     glow(g,41,-51,42,57,tone[3],.33+.12*cos(t*4));
     glow(g,0,-1,113,9,tone[4],.47);
     glow(g,0,0,136,29,tone[3],.22);
   }
   threads(g,tone,t,0,front,0);grains(g,tone,t,0,0,front);
   g.restore();
 }
 // Blend the tail into the start, including particle positions and velocities.
 for(let j=0;j<count;j++){
   const x=j%8*width,y=floor(j/8)*height;
   const blend=fade(clamp((j-36)/12));
   for(const [time,alpha] of [[j/fps,1-blend],[(j-count)/fps,blend]]){
     if(!alpha)continue;
     cel.clearRect(0,0,width,height);
     layer(2.187+time,false);layer(2.187+time,true);
     atlas.globalCompositeOperation='lighter';atlas.globalAlpha=alpha;
     atlas.drawImage(cel.canvas,x,y);
   }
 }
 return atlas.canvas.toDataURL('image/webp',.94);
}
