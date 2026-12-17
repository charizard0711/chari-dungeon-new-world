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
    const changed=await outfit(moonLook({...base,hair:'gold'}));
    const armor=await outfit(moonLook({...base,armor:'armor_leather',weapon:'w_iron_dagger'}));
    for(const [k,s] of [normal,changed,normal,changed,armor,normal].entries()){
     const x=i*210+105,y=264+j*280;
     renderActor(sheets[k],x,y,236,s,['down','down','right','up','down','right'][k],k===5?'walk':'idle',.32,0,false);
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
