// Usage: node design/waystations/pack.mjs [justice monuments1 ...]
// For the 3-per-sheet landing / hurt / defeat poses: node design/waystations/pack.mjs c0 c1 ... c32
// Per-floor texture files keep the map asset cache small. Original transparent artwork
// and prompts stay in design/. Align to the alpha silhouette, not to the nominal cell.
import { chromium } from 'playwright'
import fs from 'node:fs'
import { fileURLToPath } from 'node:url'
const art=fileURLToPath(new URL('.',import.meta.url))
const out=fileURLToPath(new URL('../../public/assets/online/waystations/',import.meta.url))
const temp=fileURLToPath(new URL('../../tmp/waystations/',import.meta.url))
for(const dir of [temp,out])fs.mkdirSync(dir,{recursive:true})
const browser=await chromium.launch({channel:'chrome',headless:true,args:['--mute-audio']})
try{
 const p=await browser.newPage()
 const names=process.argv.length>2?process.argv.slice(2):fs.readdirSync(art).filter(n=>n.endsWith('.png')).map(n=>n.slice(0,-4))
 for(const name of names){
  const finale=/^c\d+$/.test(name)
  const src=fs.readFileSync(art+(finale?'../curtain/':'')+name+'.png','base64')
  const sheet=await p.evaluate(async({src,name,finale})=>{
   const im=new Image();im.src='data:image/png;base64,'+src;await im.decode()
   function draw(w,h){
    const c=document.createElement('canvas');c.width=w;c.height=h
    const ctx=c.getContext('2d',{willReadFrequently:true});ctx.imageSmoothingQuality='high'
    return ctx
   }
   const w=im.width,h=im.height,ctx=draw(w,h)
   ctx.drawImage(im,0,0)
   const pixels=ctx.getImageData(0,0,w,h),a=pixels.data
   // A few pale actors have a soft neutral matte that would read as a square
   // against a dark boss arena. Preserve opaque highlights and colored edges.
   if(finale){
    for(let i=3;i<a.length;i+=4){
     const lo=Math.min(a[i-3],a[i-2],a[i-1]),hi=Math.max(a[i-3],a[i-2],a[i-1])
     const material=Math.max((hi-lo-8)/24,(208-lo)/42,(a[i]-232)/19)
     a[i]=Math.round(255*Math.min(1,Math.max(0,material))*Math.min(1,Math.max(0,(a[i]-132)/85)))
    }
    ctx.putImageData(pixels,0,0)
   }
   const train=name==='express'||name.startsWith('train')
   const side=train?2:3,frames=[[4,4,360,180],[4,188,360,180],[552,4,180,360],[368,4,180,360]]
   const atlas=train?draw(736,372):null
   const actors=finale?Array.from({length:3},()=>draw(1248,416)):null
   function split(lo,hi,cost){
    const cuts=[lo],s=(hi-lo)/side
    for(let n=1;n<side;n++){
     const ideal=lo+s*n
     let best=Infinity,t=0
     for(let j=Math.ceil(ideal-s*.24);j<ideal+s*.24;j++){
      const d=cost(j)+.65*((j-ideal)/s)**2
      if(d<best){best=d;t=j}
     }
     cuts.push(t)
    }
    return [...cuts,hi]
   }
   const alpha=(x,y)=>a[4*(x+y*w)+3]
   const masks=[]
   const rows=split(0,h,y=>{let d=0;for(let x=0;x<w;x++)d+=alpha(x,y)**2;return d/(w*65025)})
   const stats=[],files=[],sizes=[]
   const contact=draw(576,576)
   contact.fillStyle='#192334';contact.fillRect(0,0,576,576)
   for(let row=0;row<side;row++){
    const top=rows[row],bottom=rows[row+1]
    const cols=split(0,w,x=>{let d=0;for(let y=top;y<bottom;y++)d+=alpha(x,y)**2;return d/((bottom-top)*65025)})
    for(let col=0;col<side;col++){
     const i=row*side+col,x0=cols[col],y0=top,W=cols[col+1]-x0,H=bottom-top
     const tile=ctx.getImageData(x0,y0,W,H),data=tile.data
     // Connected components suppress stray pixels at the edge of an adjacent cell.
     const tags=new Uint32Array(W*H),work=new Uint32Array(W*H)
     const comps=[]
     for(let j=0;j<tags.length;j++){
      if(tags[j]||data[j*4+3]<19)continue
      const label=comps.length+1
      let left=W,right=-1,up=H,down=-1,k=0,n=1
      tags[j]=label;work[0]=j
      while(k<n){
       const z=work[k++],x=z%W,y=(z/W)|0
       left=Math.min(left,x);right=Math.max(right,x);up=Math.min(up,y);down=Math.max(down,y)
       for(const v of [x>0?z-1:-1,x<W-1?z+1:-1,z-W,z+W]){
        if(v<0||v>=tags.length||tags[v]||data[v*4+3]<19)continue
        tags[v]=label;work[n++]=v
       }
      }
      comps.push({left,right,up,down,n,label})
     }
     const sorted=comps.slice().sort((a,b)=>b.n-a.n)
     const keep=new Set(sorted.filter((c,j)=>!j||c.n>70&&c.right>W*.07&&c.left<W*.93&&c.up<H*.93&&c.down>H*.07).map(c=>c.label))
     let left=W,right=-1,up=H,down=-1
     for(let j=0;j<tags.length;j++){
      if(!keep.has(tags[j])){data[4*j+3]=0;continue}
      const x=j%W,y=(j/W)|0
      left=Math.min(left,x);right=Math.max(right,x);up=Math.min(up,y);down=Math.max(down,y)
     }
     const sw=right-left+1,sh=down-up+1
     if(sw<35||sh<35)throw Error('Missing sprite '+name+'-'+i)
     const source=draw(W,H);source.putImageData(tile,0,0)
     const scale=finale?358/Math.max(sw,sh):train?Math.min((frames[i][2]-4)/sw,(frames[i][3]-4)/sh):Math.min(1,(name.startsWith('monuments')||name.startsWith('depots')||name==='justice'?392:288)/Math.max(sw,sh))
     const dw=Math.round(sw*scale),dh=Math.round(sh*scale)
     const target=draw(dw+4,dh+4)
     target.drawImage(source.canvas,left,up,sw,sh,2,2,dw,dh)
     const s=finale?.455:179/Math.max(dw+4,dh+4)
     contact.drawImage(target.canvas,col*192+96-(dw+4)*s/2,row*192+188-(dh+4)*s,(dw+4)*s,(dh+4)*s)
     if(finale){
      actors[row].drawImage(target.canvas,col*416+Math.round(208-dw/2)-2,389-dh)
     }else if(train){
      const [x,y,w,h]=frames[i]
      atlas.drawImage(target.canvas,x+Math.floor((w-dw-4)/2),y+Math.floor((h-dh-4)/2))
     }else files.push(target.canvas.toDataURL('image/webp',.935).split(',')[1])
     sizes.push([dw+4,dh+4])
     stats.push([x0+left,y0+up,sw,sh,sorted[0]?.n])
    }
   }
   if(finale)for(const pose of actors)files.push(pose.canvas.toDataURL('image/webp',.955).split(',')[1])
   if(train)files.push(atlas.canvas.toDataURL('image/webp',.945).split(',')[1])
   return {files,stats,sizes,check:contact.canvas.toDataURL('image/jpeg',.94).split(',')[1]}
  },{src,name,finale})
  for(let i=0;i<sheet.files.length;i++){
   const key=sheet.files.length===1?name:name.startsWith('monuments')?'relic'+((+name.slice(9)-1)*9+i+3):name+i
   const file=finale?'../sovereigns-v1/finale'+(3+3*Number(name.slice(1))+i):key
   fs.writeFileSync(out+file+'.webp',Buffer.from(sheet.files[i],'base64'))
  }
  fs.writeFileSync(temp+name+'.jpg',Buffer.from(sheet.check,'base64'))
  fs.writeFileSync(temp+name+'.json',JSON.stringify(sheet.stats))
  console.log(name,sheet.sizes.map(n=>n.join('x')).join(' '))
 }
}finally{await browser.close()}
