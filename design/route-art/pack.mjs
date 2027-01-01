// Build in project root with node design/route-art/pack.mjs. All art sources are the
// original transparent PNG sheets, except the solid stone material atlas and the environmental panoramas.
import {readFileSync, writeFileSync, mkdirSync} from 'node:fs'
import {chromium} from 'playwright'
const src='design/route-art/', out='public/assets/online/route-art-v1/'
const tmp='tmp/route-art/'
for (const path of [out,tmp]) mkdirSync(path,{recursive:true})
const browser=await chromium.launch({channel:'chrome',headless:true,args:['--mute-audio']})
const page=await browser.newPage()
try {
 const input=Object.fromEntries(['stone','mosaic','plinth',...Array.from({length:5},(_,i)=>'vista'+i),'fixture0','fixture1','fixture2',...Array.from({length:9},(_,i)=>'sheet'+i)].map(id=>[id,readFileSync(src+id+'.png').toString('base64')]))
 const output=await page.evaluate(async inputs=>{
  const files={}, sources={}
  function make(w,h=w){
   const c=document.createElement('canvas')
   c.width=w;c.height=h
   const ctx=c.getContext('2d',{willReadFrequently:true})
   ctx.imageSmoothingQuality='high'
   return ctx
  }
  function save(ctx,name,q=.94){files[name]=ctx.canvas.toDataURL('image/webp',q).split(',')[1]}
  for(const [id,data] of Object.entries(inputs)){
   const image=new Image()
   image.src='data:image/png;base64,'+data; await image.decode()
   const ctx=make(image.width,image.height)
   ctx.drawImage(image,0,0)
   sources[id]=ctx
  }
  function separate(id,n,m){
   const g=sources[id],{width:w,height:h}=g.canvas
   const pixels=g.getImageData(0,0,w,h).data
   const alpha=(x,y)=>pixels[(y*w+x)*4+3]
   // Locate clear gutters around each expected seam instead of cutting into overhangs.
   function seams(span,count,line){
    const step=span/count,edges=[0]
    for(let i=1;i<count;i++){
     let min=Infinity,best=0
     for(let t=Math.floor(step*(i-.28));t<=step*(i+.28);t++){
      const cost=line(t)+.035*((step*i-t)/step)**2
      if(cost<min){min=cost;best=t}
     }
     edges.push(best)
    }
    return [...edges,span]
   }
   const rows=seams(h,m,y=>{let value=0;for(let x=0;x<w;x++)value+=alpha(x,y)**2;return value/(w*65025)})
   const cells=[]
   for(let j=0;j<m;j++){
    const y=rows[j],bottom=rows[j+1]
    const cols=seams(w,n,x=>{let value=0;for(let t=y;t<bottom;t++)value+=alpha(x,t)**2;return value/((bottom-y)*65025)})
    for(let i=0;i<n;i++){
     const x=cols[i],right=cols[i+1]
     let l=right,r=0,t=bottom,b=0
     for(let v=y;v<bottom;v++)for(let u=x;u<right;u++){
      if(alpha(u,v)<70)continue
      l=Math.min(l,u);r=Math.max(r,u)
      t=Math.min(t,v);b=Math.max(b,v)
     }
     if(r-l<65||b-t<65)throw Error('empty cell '+id+' '+i+' '+j)
     const sx=Math.max(l-3,x),sy=Math.max(t-3,y)
     const sw=Math.min(right,r+4)-sx,sh=Math.min(bottom,b+4)-sy
     const cell=make(sw,sh)
     cell.drawImage(g.canvas,sx,sy,sw,sh,0,0,sw,sh)
     cells.push(cell.canvas)
    }
   }
   return cells
  }

  const vistas=make(1000,705)
  for(let i=0;i<20;i++){
   const sheet=sources['vista'+Math.floor(i/4)].canvas
   const w=sheet.width/2,h=sheet.height/2,pad=16
   const landscape=make(w-pad*2,h-pad*2)
   landscape.drawImage(sheet,-(i%2)*w-pad,-(Math.floor(i/2)%2)*h-pad)
   save(landscape,'vista'+(31+i),.88)
   vistas.drawImage(landscape.canvas,i%4*250,Math.floor(i/4)*141,250,141)
  }
  save(vistas,'/vistas')
  const bases=make(4*192,4*96)
  for(const [i,c] of separate('plinth',4,4).entries()){
   bases.drawImage(c,i%4*192+2,Math.floor(i/4)*96+2,188,92)
  }
  save(bases,'plinths')
  const contact=make(1300,1450)
  contact.fillStyle='#1b202d';contact.fillRect(0,0,1300,1450)
  for(let page=0;page<9;page++){
   for(const [i,c] of separate('sheet'+page,4,3).entries()){
    const n=page*12+i
    if(n>=99)break
    const v=make(c.width+4,c.height+4)
    v.drawImage(c,2,2)
    save(v,'landmark'+(n+3))
    const x=130*(n%10),y=145*Math.floor(n/10)
    const f=121/Math.max(c.width,c.height)
    contact.drawImage(c,x+65-f*c.width/2,y+121-f*c.height,c.width*f,c.height*f)
    contact.fillStyle='#faf4da';contact.fillText(n+3,x+56,y+139)
   }
  }
  save(contact,'/contact')
  const rows=['fixture0','fixture1','fixture2','mosaic'].map(id=>separate(id,4,4))
  for(let i=0;i<16;i++){
   const dst=make(352)
   for(let j=0;j<4;j++){
    const c=rows[j][i],f=168/Math.max(c.width,c.height)
    dst.drawImage(c,(j%2)*176+88-c.width*f/2,Math.floor(j/2)*176+(j===3?88-c.height*f/2:172-c.height*f),c.width*f,c.height*f)
   }
   save(dst,'fixtures'+i)
  }
  // Alternate mineral samples maintain a consistent cell width at combat zoom.
  const tiles=make(16*48,24*48)
  const source=sources.stone.canvas,unit=source.width/4
  const cut=make(48)
  const trim=['#e2844a','#80bfec','#b280dc','#ffc488','#85d5bd','#b78a42','#8eebd7','#b4edff','#e5a859','#fada89','#bbcee1','#ffd5a4','#d4b474','#d8c15f','#b38240','#c79fe9']
  const dark=['#281e23','#293842','#291e37','#52302b','#2f5150','#978564','#325767','#6094b0','#51413a','#936442','#484446','#5e2733','#202b49','#3a4a37','#bfab92','#574862']
  for(let k=0;k<16;k++){
   const x0=(k%4)*unit+10,y0=Math.floor(k/4)*unit+10
   const base=k===14||k===5
   for(let j=0;j<8;j++){
    const sx=x0+(j%3)*85+(k*7+j*17)%25,sy=y0+Math.floor(j/3)*85+(j*9+k*21)%33
    cut.drawImage(source,sx,sy,81,81,0,0,48,48)
    cut.fillStyle=dark[k]+(base?'55':'70')
    cut.fillRect(0,0,48,48)
    const g=cut.createLinearGradient(6,0,43,50)
    g.addColorStop(0,'#fff6d91d');g.addColorStop(.4,'#ffd89408');g.addColorStop(1,'#12142730')
    cut.fillStyle=g;cut.fillRect(0,0,48,48)
    cut.strokeStyle=base?'#38231c6b':'#18121dbb';cut.strokeRect(.5,.5,47,47)
    cut.fillStyle='#ffebc03b';cut.fillRect(1,1,46,1);cut.fillRect(1,2,1,45)
    cut.fillStyle='#16142255';cut.fillRect(1,46,46,1);cut.fillRect(46,1,1,45)
    if(k===14||k===5||k===3||k===8||k===12||k===11){
     cut.save()
     for(let t=0;t<4;t++){
      cut.fillStyle=trim[k]
      cut.beginPath();cut.moveTo(1,1);cut.lineTo(6,1);cut.lineTo(1,6);cut.fill()
      cut.fillStyle='#fffbd2a8';cut.fillRect(1,1,2,2)
      cut.translate(48,0);cut.rotate(Math.PI/2)
     }
     cut.restore()
    }
    tiles.drawImage(cut.canvas,k*48,j*48)
   }
   for(let mask=1;mask<16;mask++){
    tiles.save()
    tiles.translate(k*48,(8+mask)*48)
    for(let bit=0;bit<4;bit++){
     if(mask&(1<<bit)){
      tiles.fillStyle='#130c18de';tiles.fillRect(0,0,48,7)
      tiles.fillStyle=trim[k];tiles.fillRect(0,0,48,1);tiles.fillRect(0,4,48,2)
      tiles.fillStyle='#fff4c077';tiles.fillRect(0,4,48,1)
      tiles.fillStyle=trim[k];tiles.beginPath();tiles.moveTo(17,1);tiles.lineTo(24,9);tiles.lineTo(31,1);tiles.fill()
      tiles.fillStyle=dark[k];tiles.fillRect(22,2,4,3);tiles.fillStyle='#fefbcb';tiles.fillRect(23,2,2,2)
     }
     tiles.translate(48,0);tiles.rotate(Math.PI/2)
    }
    tiles.restore()
   }
  }
  save(tiles,'stones')
  return files
 },input)
 for(const [k,v] of Object.entries(output)){
  writeFileSync((k.startsWith('/')?tmp+k.slice(1):out+k)+'.webp', Buffer.from(v,'base64'))
 }
 console.log('Packed',Object.keys(output).length-2,'map assets')
}finally{await browser.close()}
