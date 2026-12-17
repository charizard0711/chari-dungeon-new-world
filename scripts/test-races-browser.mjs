import {chromium} from 'playwright';
import {createServer} from 'vite';
import {mkdir, writeFile} from 'node:fs/promises';

const server=await createServer({server:{host:'localhost',port:5568,hmr:false}});
let browser;
try{
 await server.listen();
 browser=await chromium.launch({channel:'chrome',args:['--mute-audio']});
 const page=await browser.newPage();
 await page.route('**/costume.html*',r=>r.fulfill({contentType:'text/html',body:'<body></body>'}));
 await page.goto(server.resolvedUrls.local[0]+'costume.html?mute=1');
 const result=await page.evaluate(async()=>{
  const {moonLook}=await import('/src/online/moonlit/look.ts');
  const {outfit,renderActor}=await import('/src/online/moonlit/renderer.js');
  const {gear}=await import('/src/online/moonlit/gear.js');
  const make=(width,height)=>{
   const c=document.createElement('canvas');c.width=width;c.height=height;
   return c.getContext('2d',{willReadFrequently:true});
  };
const {races}=await import('/src/online/races.ts');
  const draw=()=>{
   const ctx=make(1050,560);ctx.fillStyle='#102437';ctx.fillRect(0,0,1050,560);
   return ctx;
  };
  const sheets=[draw(),draw(),draw(),draw(),draw(),draw()];
  for(const [i,r] of races.entries()){
   for(const [j,gender] of ['male','female'].entries()){
    const base={gender,race:r.id,hair:r.hair};
    const normal=await outfit(moonLook(base));
    // Compare the creation mirror with a fresh game outfit after one walking step.
    const world=await outfit(moonLook({...base,armor:'',weapon:null,gloves:null,boots:null,shield:null}));
    for(const direction of ['down','right','up','left']){
     const mirror=make(320,384),game=make(320,384);
     renderActor(mirror,160,376,334,normal,direction,'idle',0,0,false);
     renderActor(game,160,376,334,world,direction,'walk',.32,0,false);
     game.clearRect(0,0,320,384);
     renderActor(game,160,376,334,world,direction,'idle',0,1000,false);
     const before=mirror.getImageData(0,0,320,384).data,after=game.getImageData(0,0,320,384).data;
     let changedPixels=0;
     for(let n=0;n<before.length;n+=4){
      if(Math.abs(before[n+3]-after[n+3])>4 || (before[n+3]>30 && [0,1,2].some(k=>Math.abs(before[n+k]-after[n+k])>8)))changedPixels++;
     }
     if(changedPixels>10)throw Error('Mirror mismatch '+r.id+gender+direction+' '+changedPixels);
     if(mirror.getImageData(0,0,320,1).data.some(v=>v))throw Error('Clipped head '+r.id+gender+direction);
    }
    const changed=await outfit(moonLook({...base,hair:'gold'}));
    const armor=await outfit(moonLook({...base,armor:'armor_leather',weapon:'w_iron_dagger'}));
    for(const [k,s] of [normal,changed,normal,changed,armor,normal].entries()){
     const x=i*210+105,y=270+j*280;
     renderActor(sheets[k],x,y,215,s,['down','down','right','up','down','right'][k],k===5?'walk':'idle',.32,0,false);
     if(sheets[k].getImageData(x-12,y-135,24,24).data.every((v,n)=>v===[16,36,55,255][n%4]))throw Error('No sprite: '+r.id+gender);
     if(k===0){
      sheets[k].fillStyle='#d7f4ff';sheets[k].font='bold 15px Meiryo';sheets[k].textAlign='center';sheets[k].fillText(r.name,x,j*280+21);
     }
    }
   }
  }
  return sheets.map(c=>c.canvas.toDataURL());
 });
 await mkdir('tmp',{recursive:true});
 for(const [i,img] of result.entries())await writeFile('tmp/race-'+i+'.png',Buffer.from(img.split(',')[1],'base64'));
 console.log('PASS all ten characters and motion frames');
}finally{await browser?.close();await server.close()}
