import {createServer} from 'vite'
import {chromium} from 'playwright'
const s=await createServer({server:{host:'127.0.0.1',port:5412}})
await s.listen()
const b=await chromium.launch({channel:'chrome',args:['--mute-audio']})
try{
 const p=await b.newPage({viewport:{width:1400,height:1120}})
 await p.route('**/wear?mute=1',r=>r.fulfill({contentType:'text/html',body:'<style>body{margin:0}</style><canvas width="1400" height="1120"></canvas>'}))
 await p.goto(s.resolvedUrls.local[0]+'wear?mute=1')
 console.log(await p.evaluate(async()=>{
 const {gear,iconURL}=await import('/src/online/moonlit/gear.js')
 const {moonLook}=await import('/src/online/moonlit/look.ts')
 const {outfit,renderActor}=await import('/src/online/moonlit/renderer.js')
 const {fabric}=await import('/src/online/moonlit/brocade.js')
 const c=document.querySelector('canvas').getContext('2d')
 c.fillStyle='#203042';c.fillRect(0,0,1400,1120)
 const other=document.createElement('canvas').getContext('2d')
 let count=0,faces=0
 const ref=new Map()
 for(const [i,w] of gear.armor.filter(w=>w.key.startsWith('armor_weave')).entries()){
 for(const gender of ['male','female'])for(const star of [false,true]){
 const base={gender,weapon:'w_soldier_blade',hair:['black','gold','silver','blue','red','brown'][i%6],boots:(star?'star_':'')+w.key.replace('armor_','boots_'),gloves:(star?'star_':'')+w.key.replace('armor_','gloves_')}
 const suit=await outfit(moonLook({...base,armor:(star?'star_':'')+w.key}))
 const refkey=base.boots+gender+base.hair+(suit.hood?'aqua':'leather')
 if(!ref.has(refkey))ref.set(refkey,await outfit(moonLook({...base,armor:suit.hood?'aqua':'leather'})))
 const reference=ref.get(refkey)
 for(const dir of ['left','right','up','down'])for(const act of ['idle','attack','walk','skill','sit','fall','rise'])for(const t of [0,.45,.8]){
 const q=renderActor(other,100,120,100,suit,dir,act,t,240,true)
 if(!Number.isFinite(q.size+q.angle))throw Error(w.key)
 count++
 if(t===.45&&dir!=='left'){
 const pixels=v=>fabric(v,q.sheet,q.cel,q.rect,q.m).getContext('2d').getImageData(q.m[4]-q.rect[0]-15,q.m[5]-q.rect[1]-15,31,31).data
 const a=pixels(suit),b=pixels(reference)
 if(!a.every((n,i)=>n===b[i]))throw Error('face '+w.key+dir+act)
 faces++
 }
 }
 const x=(i%4)*350,y=Math.floor(i/4)*160
 if(gender==='male'){const img=new Image();img.src=await iconURL(w,star);await img.decode();c.drawImage(img,x,y+Number(star)*78,76,76)}
 if(!star||gender==='female')renderActor(c,x+(star?294:gender==='male'?125:209),y+150,132,suit,'down','idle',0,1500,false)
 }}
 return {count,faces}
 }))
 if(process.argv[2])await p.screenshot({path:process.argv[2]})
}finally{await b.close();await s.close()}