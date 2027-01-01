// Pack the 3x3 original full-body drawings. Always process from the transparent source.
// node design/sovereigns/bake.mjs [--stride|--closing] [floor numbers] from the project root.
import fs from 'node:fs'
import assert from 'node:assert/strict'
import {chromium} from 'playwright'
const input='design/sovereigns/',output='public/assets/online/sovereigns-v1/',tmp='tmp/sovereigns/'
for(const d of [output,tmp])fs.mkdirSync(d,{recursive:true})
const walking=process.argv.includes('--stride'),closing=process.argv.includes('--closing')
const selection=process.argv.slice(2).filter(s=>s!=='--stride').map(Number)
const src=walking?'stride':'b',kind=walking?'stride':'boss'
const files=closing?[0]:fs.readdirSync(input).map(f=>(walking?/^stride(\d+)\.png$/:/^b(\d+)\.png$/).exec(f)).filter(Boolean)
 .map(m=>+m[1]).filter(f=>selection.length?selection.includes(f):!fs.existsSync(output+kind+f+'.webp')).sort((a,b)=>a-b)
const b=await chromium.launch({channel:'chrome',args:['--mute-audio'],headless:true})
try {
 const p=await b.newPage()
 for(const floor of files){
  try{
   const r=await p.evaluate(async({source,floor,walking,closing})=>{
    const canvas=(w,h)=>{const c=document.createElement('canvas');c.width=w;c.height=h;const g=c.getContext('2d',{willReadFrequently:true});g.imageSmoothingQuality='high';return g}
    const src=new Image();src.src=source;await src.decode()
    const W=src.width,H=src.height,g=canvas(W,H)
    g.drawImage(src,0,0)
    const data=g.getImageData(0,0,W,H).data
    // Some exports retain a semi-transparent white halo in otherwise empty gutters.
    const matte=new Set(walking?[]:[4,57,62,67,81,94])
    if(matte.has(floor)){
     for(let j=3;j<data.length;j+=4){
      const lo=Math.min(data[j-1],data[j-2],data[j-3]),hi=Math.max(data[j-1],data[j-2],data[j-3])
      const material=Math.min(1,Math.max(0,(hi-lo-9)/24,(205-lo)/42,(data[j]-235)/15))
      data[j]=Math.round(255*material*Math.min(1,Math.max(0,(data[j]-146)/86)))
     }
     g.putImageData(new ImageData(data,W,H),0,0)
    }
    function cuts(L,N,w){
     const edges=[0],step=L/N
     for(let i=1;i<N;i++){
      let score=Infinity,pos=0
      for(let j=Math.ceil(step*(i-.29));j<=step*(i+.29);j++){
       const v=w(j)+.025*((j-i*step)/step)**2
       if(v<score){score=v;pos=j}
      }
      edges.push(pos)
     }
     return [...edges,L]
    }
    const cell=416,target=canvas(cell*3,cell*3),report=[]
    const rows=cuts(H,3,y=>{let s=0;for(let x=0;x<W;x++)s+=data[4*(y*W+x)+3]**2;return s/(65025*W)})
    const preview=canvas(3*150,3*150);preview.fillStyle='#153142';preview.fillRect(0,0,450,450)
    for(let row=0;row<3;row++){
     const y=rows[row],h=rows[row+1]-y
     const cols=cuts(W,3,x=>{let s=0;for(let k=0;k<h;k++)s+=data[4*((k+y)*W+x)+3]**2;return s/(65025*h)})
     const poses=[]
     for(let col=0;col<3;col++){
      const x=cols[col],w=cols[col+1]-x
      const src=g.getImageData(x,y,w,h),rgba=src.data
      // Connected components separate full figures from stray particles and adjacent figures.
      const labels=new Uint32Array(w*h),queue=new Int32Array(w*h),parts=[null]
      let largest=0,best=0
      for(let k=0;k<w*h;k++){
       if(labels[k]||rgba[4*k+3]<42)continue
       const id=parts.length;let head=0,tail=1,sx=0,sy=0,border=0
       labels[k]=id;queue[0]=k
       while(head<tail){
        const pos=queue[head++],a=pos%w,b=Math.floor(pos/w)
        sx+=a;sy+=b;if(a<2||a>=w-2||b<2||b>=h-2)border++
        for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++){
         if(a+dx<0||a+dx>=w||b+dy<0||b+dy>=h)continue
         const j=pos+dx+dy*w
         if(!labels[j]&&rgba[4*j+3]>=42){labels[j]=id;queue[tail++]=j}
        }
       }
       parts.push({n:tail,border,cx:sx/tail/w,cy:sy/tail/h})
       const score=tail/(1+5*((sx/tail/w-.5)**2+(sy/tail/h-.5)**2))
       if(score>best){largest=id;best=score}
      }
      if(!largest)throw Error('blank '+row+','+col)
      let l=w,t=h,r=-1,b=-1,count=0
      for(let k=0;k<w*h;k++){
       const n=labels[k],part=parts[n]
       if(!n||n!==largest&&(part.border||part.n<parts[largest].n*.002)){rgba[4*k+3]=0;continue}
       if(rgba[4*k+3]<122)continue
       const a=k%w,v=Math.floor(k/w)
       l=Math.min(l,a);t=Math.min(t,v);r=Math.max(r,a);b=Math.max(b,v);count++
      }
      const sprite=canvas(w,h);sprite.putImageData(src,0,0)
      const info={x:l,y:t,w:r-l+1,h:b-t+1,edge:parts[largest].border,pixels:count}
      poses.push({...info,source:sprite.canvas});report.push(info)
     }
     const median=poses.map(o=>Math.max(o.w,o.h)).sort((a,b)=>a-b)[1]
     for(const [col,a] of poses.entries()){
      const d=Math.max(a.w,a.h)
      const scale=Math.min(.91*cell/d,.855*cell/(.4*median+.6*d))
      const w=Math.round(scale*a.w),h=Math.round(scale*a.h)
      const px=col*cell+Math.round((cell-w)/2),py=row*cell+Math.round(.94*cell)-h
      target.drawImage(a.source,a.x,a.y,a.w,a.h,px,py,w,h)
     }
    }
    preview.drawImage(target.canvas,0,0,450,450)
    const rowsOut=closing?[0,1].map(row=>{
     const strip=canvas(3*cell,cell)
     strip.drawImage(target.canvas,0,-row*cell)
     return strip.canvas.toDataURL('image/webp',.96).split(',')[1]
    }):[]
    return {report,width:W,height:H,rowsOut,packed:target.canvas.toDataURL('image/webp',.96).split(',')[1],sample:preview.canvas.toDataURL('image/jpeg',.94).split(',')[1]}
   },{floor,walking,closing,source:'data:image/png;base64,'+fs.readFileSync(input+(closing?'closing':src+floor)+'.png').toString('base64')})
   const data=Buffer.from(r.packed,'base64')
   fs.writeFileSync(tmp+src+floor+'.jpg',Buffer.from(r.sample,'base64'))
   fs.writeFileSync(tmp+src+floor+'.json',JSON.stringify(r.report))
   assert.equal(data.toString('ascii',8,16),'WEBPVP8X')
   assert.ok(data[20]&16,'alpha missing')
   assert.equal(r.report.length,9)
   for(const [i,f] of r.report.entries())assert(f.pixels>6100&&f.pixels<210000&&Math.min(f.w,f.h)>64,'invalid frame '+i+' '+JSON.stringify(f))
   if(closing){
    // These two characters have replacement poses matching the final
    // brown coat and curled seahorse tail of their active battle drawings.
    for(const [i,f] of [6,51].entries()){
     const strip=Buffer.from(r.rowsOut[i],'base64')
     assert.ok(strip[20]&16,'alpha missing')
     fs.writeFileSync(output+'finale'+f+'.webp',strip)
    }
   }else fs.writeFileSync(output+kind+floor+'.webp',data)
   console.log(floor,r.width,r.height,data.byteLength,Math.max(...r.report.map(o=>o.edge)))
  }catch(e){console.error('REVIEW',floor,String(e).slice(0,190));process.exitCode=1}
 }
}finally{await b.close()}
