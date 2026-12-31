// Rebuild the hidden floor's game assets. The preview mosaic stays outside public/.
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs'
import {fileURLToPath} from 'node:url'
import {chromium} from 'playwright'
const directory=fileURLToPath(new URL('.',import.meta.url))
const root=fileURLToPath(new URL('../../',import.meta.url))
const scratch=root+'tmp/zero/'
mkdirSync(scratch,{recursive:true})
const sources=['boss','poses','mob','sea','arena','relic','blast']
const data=Object.fromEntries(sources.map(k=>[k,readFileSync(directory+k+'.png').toString('base64')]))
const browser=await chromium.launch({channel:'chrome',headless:true,args:['--mute-audio']})
try {
 const page=await browser.newPage()
 const result=await page.evaluate(async input=>{
  function canvas(w,h=w){
   const c=document.createElement('canvas')
   c.width=w; c.height=h
   const g=c.getContext('2d',{willReadFrequently:true})
   g.imageSmoothingQuality='high'
   return g
  }
  const images={},files={},stats={}
  for(const [k,base64] of Object.entries(input)){
   const im=new Image()
   im.src='data:image/png;base64,'+base64
   await im.decode()
   images[k]=im
  }
  const preview=canvas(960,1390)
  preview.fillStyle='#152136';preview.fillRect(0,0,960,1390)
  function save(name,ctx,quality=.95){files[name]=ctx.canvas.toDataURL('image/webp',quality).split(',')[1]}

  function split(id,n,m){
   const im=images[id], W=im.width,H=im.height,g=canvas(W,H);g.drawImage(im,0,0)
   const rgba=g.getImageData(0,0,W,H).data
   // The second sheet has a low-opacity white matte around the metallic edges.
   if(id==='poses'){
    for(let j=3;j<rgba.length;j+=4){
     const lo=Math.min(rgba[j-1],rgba[j-2],rgba[j-3])
     const hi=Math.max(rgba[j-1],rgba[j-2],rgba[j-3])
     const weight=Math.min(1,Math.max(0,(hi-lo-14)/26,(190-lo)/40,(rgba[j]-222)/18))
     rgba[j]=Math.round(255*weight*Math.min(1,Math.max(0,(rgba[j]-90)/115)))
    }
    g.putImageData(new ImageData(rgba,W,H),0,0)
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
  // The game consumes 36 directional moves, 12 combat poses then the six entrance/defeat frames.
  function pack(key,sprites,columns,size,groupSize,dx,dy,previewSize){
   const ctx=canvas(size*columns,size*sprites.length/columns)
   const records=stats[key]=[]
   for(const [i,s] of sprites.entries()){
    const row=i-i%groupSize
    const lengths=sprites.slice(row,row+groupSize).map(r=>Math.max(r.h,r.w)).sort((a,b)=>a-b)
    // Normalize the walking poses at the cloak hem to avoid height drift.
    const walking=key==='boss'&&(i<18||(i>=36&&i<48&&i%4<2))
    const factor=size*Math.min(.92/Math.max(s.w,s.h),.86/(walking?s.h:lengths[Math.floor(lengths.length/2)]))
    const w=Math.round(s.w*factor),h=Math.round(s.h*factor)
    const ox=i%columns*size,oy=Math.floor(i/columns)*size
    const x=ox+Math.round((size-w)/2),y=oy+Math.round(size*.95)-h
    ctx.drawImage(s.im,s.x,s.y,s.w,s.h,x,y,w,h)
    const pixels=ctx.getImageData(ox,oy,size,size).data
    let visible=0
    for(let j=3;j<pixels.length;j+=4)if(pixels[j]>100)visible++
    if(visible<size*size*.025||visible>size*size*.88)throw Error(key+' invalid frame '+i+': '+visible)
    records.push([s.w,s.h,s.total,s.edge,w,h])
    const px=dx+i%columns*previewSize,py=dy+Math.floor(i/columns)*previewSize
    preview.drawImage(ctx.canvas,ox,oy,size,size,px,py,previewSize,previewSize)
    preview.fillStyle='#bfdbed';preview.font='10px sans-serif';preview.fillText(i,px+1,py+10)
   }
   save(key,ctx)
  }
  const boss=split('boss',6,6).concat(split('poses',6,3))
  const mobs=split('mob',4,8)
  pack('boss',boss,9,224,6,0,0,106)
  pack('scout',mobs.slice(0,16),4,128,4,0,638,84)
  pack('guard',mobs.slice(16),4,128,4,337,638,84)

  const {sea,arena:floor,relic,blast}=images
  const journey=canvas(sea.width,sea.height)
  journey.drawImage(sea,0,0);save('journey',journey,.93)
  const sky=canvas(768)
  // The game centers a square parallax backdrop behind the walkable map.
  const crop=Math.min(sea.width,sea.height)
  sky.drawImage(sea,(sea.width-crop)*.50,(sea.height-crop)*.5,crop,crop,0,0,768,768)
  sky.fillStyle='#02133266';sky.fillRect(0,0,768,768);save('sky',sky)
  const prop=canvas(256)
  const scale=248/Math.max(relic.width,relic.height)
  prop.drawImage(relic,(256-relic.width*scale)/2,(256-relic.height*scale)/2,relic.width*scale,relic.height*scale)
  save('prop',prop)
  const burst=canvas(308)
  burst.drawImage(blast,0,0,308,308)
  save('burst',burst)
  const event=canvas(160)
  event.fillStyle='#091d30';event.strokeStyle='#e5c585';event.lineWidth=4
  event.beginPath();event.arc(80,80,76,0,Math.PI*2);event.fill();event.stroke()
  event.clip();event.globalCompositeOperation='screen';event.drawImage(burst.canvas,7,7,146,146)
  save('event',event)
  preview.drawImage(prop.canvas,686,640,143,143)
  preview.drawImage(burst.canvas,819,640,140,140)
  preview.drawImage(event.canvas,692,798,93,93)
  preview.drawImage(sky.canvas,790,798,164,164)

  const stage=canvas(1392,816)
  stage.drawImage(floor,0,0,1392,816)
  stage.fillStyle='#00112838';stage.fillRect(0,0,1392,816)
  for(let y=0;y<17;y++)for(let x=0;x<29;x++){
   const wall=x===0||x===28||y===0||y===16
   if(wall){
    stage.fillStyle='#08162691';stage.fillRect(48*x,48*y,48,48)
   }
   stage.strokeStyle='#0511237f';stage.strokeRect(48*x+.5,48*y+.5,47,47)
   stage.strokeStyle='#f2dfb62b';stage.strokeRect(48*x+1.5,48*y+1.5,45,45)
  }
  stage.strokeStyle='#dac68e9c';stage.lineWidth=2;stage.strokeRect(47,47,1298,722)
  save('arena',stage)
  preview.drawImage(stage.canvas,3,980,676,396)

  // Twenty stone variations. Each row stores all N/E/S/W perimeter combinations.
  const tiles=canvas(768,960)
  function stone(v,mask){
   const c=tiles
   c.save();c.translate(mask*48,v*48)
   const east=v>=12
   const rim=east?'#d7c599':'#8ccfdb'
   const wash=c.createLinearGradient(0,0,40,48)
   wash.addColorStop(0,east?'#9fabb1':'#95b8b8')
   wash.addColorStop(1,east?'#577080':'#426a79')
   c.fillStyle=wash;c.fillRect(0,0,48,48)
   c.globalAlpha=.24+v%4*.025
   c.drawImage(stage.canvas,78+v*37%1040,93+v*113%601,69,69,0,0,48,48)
   c.globalAlpha=1
   c.strokeStyle='#0c2638';c.strokeRect(.5,.5,47,47)
   c.strokeStyle='#f3f3d35e';c.strokeRect(1.5,1.5,45,45)
   c.strokeStyle='#15324a69';c.beginPath();c.moveTo(45.5,2);c.lineTo(45.5,45.5);c.lineTo(2,45.5);c.stroke()
   if(v===2||v===10||v===16){
    c.save();c.translate(24,24);c.strokeStyle=rim;c.globalAlpha=.59
    c.beginPath();c.arc(0,0,10,0,Math.PI*2);c.stroke()
    for(let j=0;j<4;j++){
     c.beginPath();c.moveTo(-3,3);c.lineTo(0,16);c.lineTo(3,3);c.stroke()
     c.rotate(Math.PI/2)
    }
    c.restore()
   }
   for(let i=0;i<4;i++){
    if(mask&(1<<i)){
     c.fillStyle='#102b40';c.fillRect(0,0,48,7)
     c.fillStyle='#796645';c.fillRect(0,0,48,2)
     c.fillStyle=rim;c.fillRect(0,2,48,2)
     c.fillStyle='#ffebc8';c.beginPath();c.moveTo(20,3);c.lineTo(24,0);c.lineTo(28,3);c.lineTo(24,7);c.fill()
    }
    c.translate(48,0);c.rotate(Math.PI/2)
   }
   c.restore()
  }
  for(let i=0;i<320;i++)stone(Math.floor(i/16),i%16)
  save('tiles',tiles)
  preview.drawImage(sky.canvas,683,980,272,396)
  for(let y=0;y<7;y++)for(let x=0;x<5;x++){
   const edge=(y===0?1:0)|(x===4?2:0)|(y===6?4:0)|(x===0?8:0)
   preview.drawImage(tiles.canvas,48*edge,48*((x*3+y*5)%8+(x>2?12:0)),48,48,697+48*x,1008+48*y,48,48)
  }
  return {files,stats,preview:preview.canvas.toDataURL('image/jpeg',.94).split(',')[1]}
 },data)
 const expected={
  boss:[224*9,224*6],scout:[512,512],guard:[512,512],sky:[768,768],arena:[1392,816],
  tiles:[768,960],event:[160,160],burst:[308,308],prop:[256,256],
 }
 await page.evaluate(async ({files,expected})=>{
  for(const [key,encoded] of Object.entries(files)){
   const im=new Image()
   im.src='data:image/webp;base64,'+encoded
   await im.decode()
   if(key==='journey'){
    if(im.width<=im.height||im.width<1000)throw Error('Small journey image')
   }else if(im.width!==expected[key][0]||im.height!==expected[key][1])throw Error('Incorrect size '+key)
  }
 },{files:result.files,expected})
 for(const [key,encoded] of Object.entries(result.files)){
  const folder=['boss','guard','scout'].includes(key)?'acting-v1':'arc50'
  const bytes=Buffer.from(encoded,'base64')
  if(bytes.toString('ascii',8,12)!=='WEBP')throw Error('bad asset '+key)
  writeFileSync(root+'public/assets/online/'+folder+'/'+key+'101.webp',bytes)
  console.log(key,bytes.length)
 }
 writeFileSync(scratch+'contact.jpg',Buffer.from(result.preview,'base64'))
 writeFileSync(scratch+'frames.json',JSON.stringify(result.stats))
}finally{await browser.close()}
