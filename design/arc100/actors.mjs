// Run from the project root. Optional arguments are sheet IDs such as b50 m50.
import fs from 'node:fs'
import {chromium} from 'playwright'
const dir='design/arc100/', root='public/assets/online/', out=root+'acting-v1/'
fs.mkdirSync(out,{recursive:true})
fs.mkdirSync('tmp/arc100',{recursive:true})
const browser=await chromium.launch({channel:'chrome',headless:true,args:['--mute-audio']})
const url=f=>'data:image/'+f.split('.').pop()+';base64,'+fs.readFileSync(f).toString('base64')
const stats={}
const only=process.argv.slice(2)
const polish=only.includes('--sovereigns')
// Rebuild the corrected boss atlases with node design/arc100/actors.mjs --sovereigns.
const jobs=Array.from({length:50},(_,i)=>['m'+(51+i),'b'+(51+i)]).flat()
try {
const p=await browser.newPage()
for(const id of jobs){
 if(polish ? !id.startsWith('b') || only.length>1&&!only.includes(id) : only.length&&!only.includes(id))continue
 const f=Number(id.slice(1)),kind=id[0],boss=kind==='b',mob=kind==='m'||kind==='a'
 const base=51+6*Math.floor((f-51)/6)
 const art=dir+id+'.png',extra=dir+'c'+base+'.png',old=dir+'r'+base+'.png',step=dir+'d'+base+'.png'
 const names=mob?['scout'+f,'guard'+f]:['boss'+f]
 if(!only.length&&names.every(k=>fs.existsSync(out+k+'.webp')))continue
 if(!fs.existsSync(art)||boss&&![old,extra,step].every(k=>fs.existsSync(k))){console.warn('pending',id);continue}
 try{
 const data=await p.evaluate(async({id,kind,boss,mob,main,old,step,ceremony,f,polish,base})=>{
  const canvas=(w,h)=>{const c=document.createElement('canvas');c.width=w;c.height=h;return c.getContext('2d',{willReadFrequently:true})}
  const load=async src=>{const a=new Image;a.src=src;await a.decode();return a}
  function split(im,n,m,source=id){
   const W=im.width,H=im.height,g=canvas(W,H);g.drawImage(im,0,0)
   const pixels=g.getImageData(0,0,W,H),rgba=pixels.data
   // Some transparent exports retained a bright rectangular matte. Remove
   // it before slicing, or low-alpha noise changes the detected gutters.
   if(polish && /^(b(54|56|57|58|60|62|64|67|71|73|76|81|84|85|86|88|94|98|100)|c(51|69|99)|d(51|63|87)|r(75|81|87))$/.test(source)){
    for(let pos=3;pos<rgba.length;pos+=4){
     const lo=Math.min(rgba[pos-1],rgba[pos-2],rgba[pos-3])
     const hi=Math.max(rgba[pos-1],rgba[pos-2],rgba[pos-3])
     if(source==='b73'){
      rgba[pos]=rgba[pos]<235?0:rgba[pos]
      continue
     }
     const soft=!/^b(54|57|60|67|76|81|84)$/.test(source)
     const material=soft
      ? Math.min(1,Math.max(0,(hi-lo-10)/24,(205-lo)/42,(rgba[pos]-235)/15))
      : Math.min(1,Math.max(0,(hi-lo-13)/23,(195-lo)/35,(rgba[pos]-239)/11))
     const alpha=soft?(rgba[pos]-145)/86:(rgba[pos]-165)/70
     rgba[pos]=Math.round(255*material*Math.min(1,Math.max(0,alpha)))
    }
    g.putImageData(pixels,0,0)
   }
   const alpha=(x,y)=>rgba[(x+y*W)*4+3]
   function cuts(count,length,line){
    const inc=length/count,b=[0]
    for(let i=1;i<count;i++){
     let lowest=Infinity,best=0
     for(let j=Math.floor((i-.36)*inc);j<(i+.36)*inc;j++){
      const score=line(j)+.012*((j-i*inc)/inc)**2
      if(score<lowest){lowest=score;best=j}
     }
     b.push(best)
    }
    return [...b,length]
   }
   const rows=cuts(m,H,y=>{let s=0;for(let x=0;x<W;x++)s+=alpha(x,y)**2;return s/(W*65025)})
   const frames=[]
   for(let j=0;j<m;j++){
    const y=rows[j],h=rows[j+1]-y
    const cols=cuts(n,W,x=>{let s=0;for(let yy=y;yy<y+h;yy++)s+=alpha(x,yy)**2;return s/(h*65025)})
    for(let i=0;i<n;i++){
     const x=cols[i],w=cols[i+1]-x
     const patch=g.getImageData(x,y,w,h),a=patch.data
     // Remove the diffuse matte from the scarab and ibis before finding islands.
     if(id==='m32')for(let k=3;k<a.length;k+=4)a[k]=Math.max(0, (a[k]-158)*255/97)
     const labels=new Uint32Array(w*h),queue=new Int32Array(w*h),sizes=[0]
     let main=0,best=0
     for(let k=0;k<w*h;k++){
      if(labels[k]||a[k*4+3]<32)continue
      const component=sizes.length
      let head=0,tail=1,sx=0,sy=0
      labels[k]=component;queue[0]=k
      while(head<tail){
       const l=queue[head++],u=l%w,v=Math.floor(l/w);sx+=u;sy+=v
       for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++){
        if(u+dx<0||u+dx>=w||v+dy<0||v+dy>=h)continue
        const r=l+dx+dy*w
        if(!labels[r]&&a[4*r+3]>=32){labels[r]=component;queue[tail++]=r}
       }
      }
      sizes.push(tail)
      const rank=tail/(1+10*((sx/tail/w-.5)**2+(sy/tail/h-.5)**2))
      if(rank>best){best=rank;main=component}
     }
     let left=w,right=-1,top=h,bottom=-1,total=0,edge=0
     for(let k=0;k<w*h;k++){
      const u=k%w,v=Math.floor(k/w),l=labels[k],border=u<2||u>=w-2||v<2||v>=h-2
      if(!l||l!==main&&(sizes[l]<sizes[main]*.005||border)){a[4*k+3]=0;continue}
      if(a[k*4+3]<90)continue
      if(border)edge++
      left=Math.min(left,u);right=Math.max(right,u);top=Math.min(top,v);bottom=Math.max(bottom,v);total++
     }
     if(!total)throw Error(id+' empty cell '+j+','+i)
     const sprite=canvas(w,h);sprite.putImageData(patch,0,0)
     frames.push({im:sprite.canvas,x:left,y:top,w:right-left+1,h:bottom-top+1,total,edge})
    }
   }
   return frames
  }
  const sheet=split(await load(main),mob?4:6,mob?8:6)
  if(boss){
   const row=(f-51)%6
   const strip=async (src,kind)=>split(await load(src),6,6,kind+base).slice(row*6,row*6+6)
   const r=await strip(old,'r'),d=await strip(step,'d')
   for(const n of [0,2,4])sheet.push(r[n],d[n],d[n+1],r[n+1])
   sheet.push(...await strip(ceremony,'c'))
  }
  if(kind==='c')sheet.splice(0,18)
  const size=boss||kind==='c'?224:kind==='e'?192:128,columns=boss?9:mob?4:6
  const files=[]
  for(const sprites of mob?[sheet.slice(0,16),sheet.slice(16)]:[sheet]){
   const ctx=canvas(size*columns,size*sprites.length/columns)
   ctx.imageSmoothingQuality='high'
   const span=mob?4:6
   for(const [i,s] of sprites.entries()){
    const row=i-i%span,group=sprites.slice(row,row+span)
    const dims=group.map(t=>Math.max(t.h,t.w)).sort((a,b)=>a-b)
    const factor=s.original?1/s.w:Math.min(.91/Math.max(s.w,s.h),.84/dims[Math.floor(span/2)])
    const w=size*s.w*factor,h=size*s.h*factor
    const x=i%columns*size+(size-w)/2,y=Math.floor(i/columns)*size+size*(s.original?1:.94)-h
    ctx.drawImage(s.im,s.x,s.y,s.w,s.h,Math.round(x),Math.round(y),Math.round(w),Math.round(h))
   }
   for(let i=0;i<sprites.length;i++){
    const pixels=ctx.getImageData(i%columns*size,Math.floor(i/columns)*size,size,size).data
    let visible=0
    for(let j=3;j<pixels.length;j+=4)if(pixels[j]>100)visible++
    if(visible<size*size*.025||visible>size*size*.88)throw Error(id+' invalid frame '+i+': '+visible)
   }
   files.push({data:ctx.canvas.toDataURL('image/webp',.94).split(',')[1],stats:sprites.map(({w,h,total,edge})=>[w,h,total,edge])})
  }
  return files
 },{id,f,boss,mob,kind,base,polish,main:url(art),old:boss?url(old):null,step:boss?url(step):null,ceremony:boss?url(extra):null})
 for(const [i,key] of names.entries()){
  fs.writeFileSync(out+key+'.webp',Buffer.from(data[i].data,'base64'))
  stats[key]=data[i].stats
 }
 console.log(id,names.join(' '))
 }catch(e){console.error('FAILED',id,e.message);process.exitCode=1}
}
fs.writeFileSync(polish?'tmp/arc100/sovereigns.json':'tmp/arc100/report.json',JSON.stringify(stats))
}finally{await browser.close()}
