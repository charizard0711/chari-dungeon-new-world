import {readFileSync,existsSync,writeFileSync} from 'node:fs'
import {chromium} from 'playwright'
const b=await chromium.launch({channel:'chrome',headless:true,args:['--mute-audio']})
const base='design/arc50/',out='public/assets/online/arc50/'
try{
const p=await b.newPage()
const specs=JSON.parse(readFileSync('src/online/adventure/arcSpecs.json'))
for(let f=3;f<=50;f++){
 if(process.argv[2]&&f<Number(process.argv[2]))continue
 if(process.argv[3]&&f>Number(process.argv[3]))break
 const g=f-f%4+((f%4===3)?3:-1),mob=31+5*Math.floor((f-31)/5)
 const terrain=Math.max(0,f-4),prop=f>=31?f-31:f+16,fx=(f+41)%48
 const ab=i=>'ABC'[Math.floor(i/16)]
 const files={boss:(existsSync(base+'alpha'+g+'.png')?'alpha':'boss')+g,sky:'world'+Math.floor(terrain/16),sigil:'sigil'+ab(prop),fx:'fx'+ab(fx)}
 if(f>=7){files.side='side'+g;files.back='back'+g}
 if(f>=31){files.mob='mob'+mob;files.court='courts'+g}
 const data=Object.fromEntries(Object.entries(files).map(([k,v])=>[k,existsSync(base+v+'.png')?readFileSync(base+v+'.png').toString('base64'):null]))
 if(f>=7&&(!data.back||!data.side))throw Error("Missing facing "+f)
 const images=await p.evaluate(async({data,f,g,mob,terrain,prop,fx,colors})=>{
  const imgs={},res={}
  const canvas=(w,h=w)=>{const c=document.createElement('canvas');c.width=w;c.height=h;return c.getContext('2d',{willReadFrequently:true})}
  for(const [k,d] of Object.entries(data)){
   if(!d)continue
   const im=imgs[k]=new Image;im.src='data:image/png;base64,'+d;await im.decode()
  }
  function save(k,c){res[k]=c.canvas.toDataURL('image/webp',.94).split(',')[1]}
  function cell(c,k,i,x,y,n,cut=2){
   const im=imgs[k],a=im.width/4,b=im.height/(k==='mob'?5:4)
   let left=Math.round(i%4*a),right=Math.round((i%4+1)*a),top=Math.round(Math.floor(i/4)*b),bottom=Math.round((Math.floor(i/4)+1)*b)
   c.drawImage(im,left+cut,top+cut,right-left-2*cut,bottom-top-2*cut,x,y,n,n)
  }
  function sprite(c,k,i,x,y,n){
   const a=canvas(320);cell(a,k,i,0,0,320,0)
   const raster=a.getImageData(0,0,320,320),pixels=raster.data
   // Remove the pale matte remaining on translucent edges. Preserve opaque white armor.
   for(let j=0;j<pixels.length;j+=4){
    let a=pixels[j+3]
    if(a<8){pixels[j+3]=0;continue}
    if(a<243) {
     const l=(j/4)%320,t=Math.floor(j/1280)
     const edge=Math.min(l,t,319-l,319-t)
     pixels[j+3]=Math.round(a*Math.min(1,Math.max(0,(a-78)/151))**1.6*Math.min(1,edge/50))
    }
   }
   a.putImageData(raster,0,0)
   // Find clear gutters near the cell boundary. Trim neighboring stray pixels.
   const bounds=[0,0,319,319]
   for(let side=0;side<4;side++){
    let min=Infinity
    for(let j=0;j<21;j++){
     const v=side<2?j:319-j
     let count=0
     for(let l=0;l<320;l++)count+=pixels[(side%2?v*320+l:l*320+v)*4+3]>100?1:0
     if(count<min){min=count;bounds[side]=v}
    }
   }
   const [l,t,r,d]=bounds
   c.drawImage(a.canvas,l,t,r-l+1,d-t+1,x+n*(.03+.94*l/320),y+n*(.03+.94*t/320),n*.94*(r-l+1)/320,n*.94*(d-t+1)/320)
  }
  const boss=canvas(1232,imgs.back?924:imgs.side?616:308)
  for(let i=0;i<4;i++){
   sprite(boss,'boss',(f-g)*4+i,i*308,0,308)
   if(imgs.back)sprite(boss,'back',(f-g)*4+i,i*308,616,308)
   if(imgs.side)sprite(boss,'side',(f-g)*4+i,i*308,308,308)
  }
  save('boss',boss)
  if(imgs.mob)for(let j=0;j<2;j++){
   const c=canvas(352,176)
   for(let i=0;i<2;i++)sprite(c,'mob',(f-mob)*4+j*2+i,i*176,0,176)
   save(j?'guard':'scout',c)
  }
  const sky=canvas(312);cell(sky,'sky',terrain%16,0,0,312);save('sky',sky)
  const sigil=canvas(256);sprite(sigil,'sigil',prop%16,0,0,256);save('prop',sigil)
  const fire=canvas(308);cell(fire,'fx',fx%16,0,0,308,5);save('burst',fire)
  if(f<31)return res
  const tiles=canvas(768,960),arena=canvas(29*48,17*48)
  function tile(c,x,y,v,mask){
   c.save();c.translate(x,y)
   c.fillStyle='#1e1a26';c.fillRect(0,0,48,48)
   c.globalAlpha=.39;c.drawImage(sky.canvas,20+(v%6)*38,32+Math.floor(v/6)*51,48,48,0,0,48,48)
   const col=colors[+(v>11)]
   c.fillStyle=col;c.globalAlpha=.11+v%4*.018;c.fillRect(0,0,48,48)
   c.globalAlpha=.83;c.strokeStyle='#120f16';c.strokeRect(.5,.5,47,47)
   c.globalAlpha=.42;c.strokeStyle='#ffdeb2';c.strokeRect(1.5,1.5,45,45)
   if(v===10||v%5===f%5){c.save();c.translate(24,24);c.rotate(Math.PI/4);c.strokeStyle=col;c.strokeRect(-12,-12,24,24);c.restore()}
   for(let j=0;j<4;j++){
    if(mask&(1<<j)){c.globalAlpha=1;c.fillStyle='#120e19';c.fillRect(0,0,48,6);c.fillStyle=col;c.fillRect(0,1,48,2);c.fillStyle='#fee5b7';c.fillRect(21,0,6,4)}
    c.translate(48,0);c.rotate(Math.PI/2)
   }
   c.restore()
  }
  for(let i=0;i<320;i++)tile(tiles,i%16*48,Math.floor(i/16)*48,Math.floor(i/16),i%16)
  for(let y=0;y<17;y++)for(let x=0;x<29;x++)tile(arena,x*48,y*48,(x*7+y*3)%8+(x>14?12:0),(y===0?1:0)|(y===16?4:0)|(x===0?8:0)|(x===28?2:0))
  if(imgs.court){
   const im=imgs.court,w=im.width/2,h=im.height/2
   arena.globalAlpha=.8
   arena.drawImage(im,(f-g)%2*w+6,Math.floor((f-g)/2)*h+6,w-12,h-12,0,0,1392,816)
   arena.globalAlpha=1
   arena.fillStyle='#06091732';arena.fillRect(0,0,1392,816)
   arena.strokeStyle='#edcf953d'
   for(let y=0;y<17;y++)for(let x=0;x<29;x++)arena.strokeRect(x*48+.5,y*48+.5,47,47)
  }else{
  arena.translate(696,408)
  for(let i=0;i<3;i++){
   const r=235+i*19
   arena.strokeStyle=colors[i%2];arena.globalAlpha=.56;arena.lineWidth=2
   arena.beginPath();arena.arc(0,0,r,0,Math.PI*2);arena.stroke()
   const count=5+f%7
   for(let j=0;j<count;j++){
    arena.rotate(2*Math.PI/count)
    arena.beginPath();arena.moveTo(0,-r);arena.lineTo(Math.sin(4*Math.PI/count)*r,-Math.cos(4*Math.PI/count)*r);arena.stroke()
   }
  }
  arena.globalAlpha=.46;arena.drawImage(sigil.canvas,-147,-147,294,294)
  }
  save('arena',arena);save('tiles',tiles)
  const event=canvas(160)
  event.fillStyle='#151122';event.strokeStyle=colors[0];event.lineWidth=6;event.beginPath();event.arc(80,80,74,0,Math.PI*2);event.fill();event.stroke()
  event.globalCompositeOperation='lighter';event.drawImage(fire.canvas,10,10,140,140);save('event',event)
  return res
 },{data,f,g,mob,terrain,prop,fx,colors:specs[f-31]?.colors})
 for(const [k,d] of Object.entries(images))writeFileSync(out+k+f+'.webp',Buffer.from(d,'base64'))
}
}finally{await b.close()}
