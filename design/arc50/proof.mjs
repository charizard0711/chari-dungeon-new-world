import {chromium} from 'playwright'
import {readFileSync} from 'node:fs'
const b=await chromium.launch({channel:'chrome',args:['--mute-audio']})
const p=await b.newPage({viewport:{width:1120,height:1100}})
await p.goto("http://127.0.0.1:55673/design/arc50/themes.txt?mute=1&noAudio=1");await p.evaluate(async()=>{
const c=document.createElement('canvas');document.body.innerHTML='';document.body.style='margin:0;background:#263040';document.body.append(c);c.width=1120;c.height=1100;const g=c.getContext('2d')
for(let i=3;i<=50;i++)for(let k of ['boss','burst']){
 const m=new Image;m.src='http://127.0.0.1:55673/assets/online/arc50/'+k+i+'.webp';await m.decode()
 const u=(i-3)%6*186,v=136*Math.floor((i-3)/6)
 g.fillStyle='white';g.fillText(i,u+2,v+11)
 if(k==='boss'){
 g.drawImage(m,0,0,308,308,u,v+12,110,110)
 if(i>30)g.drawImage(m,0,308,308,308,u+98,v+51,83,83)
 }else{g.globalCompositeOperation='lighter';g.drawImage(m,u+110,v,60,60);g.globalCompositeOperation='source-over'}
}
})
await p.screenshot({path:'design/arc50/roster.png'})
await b.close()
