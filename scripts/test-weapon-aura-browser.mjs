import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import {createServer} from 'vite';
import {writeFile} from 'node:fs/promises';

const server=await createServer({server:{host:'127.0.0.1',port:55587,hmr:false}});
const browser=await chromium.launch({channel:'chrome',headless:true,args:['--mute-audio']});
try{
 await server.listen();
 const origin=server.resolvedUrls.local[0],errors=[];
 const page=await browser.newPage();
 page.on('pageerror',e=>errors.push(e.message));
 await page.route('**/*',r=>r.request().url().includes('/aura-test.html?')?
   r.fulfill({contentType:'text/html',body:'<!doctype html><title>Aura test</title>'}):
   r.request().url().startsWith(origin)?r.continue():r.abort());
 await page.goto(origin+'aura-test.html?mute=1&noAudio=1');
 const report=await page.evaluate(async()=>{
   const {gear}=await import('/src/online/moonlit/gear.js');
   const {prepareOutfit}=await import('/src/online/moonlit/paint.ts');
   const {renderActor}=await import('/src/online/moonlit/renderer.js');
   const {portraitMist}=await import('/src/online/celestialAura.ts');
   const grid=document.createElement('canvas');grid.width=1120;grid.height=908;
   const g=grid.getContext('2d');g.fillStyle='#29242a';g.fillRect(0,0,1120,908);
   const scratch=document.createElement('canvas');scratch.width=scratch.height=400;
   const c=scratch.getContext('2d',{willReadFrequently:true});
   const look={armor:'weave_special_sss',race:'human',gender:'male',hair:'brown',gloves:'gloves_weave_special_sss',boots:'boots_weave_special_sss'};
   const mist=await portraitMist('violet');
   let count=0,poses=0;
   const basic=await prepareOutfit({...look,weapon:'w_iron_dagger'});
   if(basic.weaponAura)throw Error('unexpected aura on ordinary dagger');
   const weapons=gear.weapon.filter(w=>w.grade==='SSS');
   for(const star of [false,true])for(const w of weapons){
     const key=(star?'star_':'')+w.key,suit=await prepareOutfit({...look,weapon:key});
     if(!suit.weaponAura)throw Error('missing aura '+key);
     for(let j=0;j<120&&!suit.weaponAura.sheet;j++)await new Promise(r=>requestAnimationFrame(r));
     if(!suit.weaponAura.sheet?.src.endsWith('/'+key+'.webp'))throw Error('missing sheet '+key);
     const base={...suit,weaponAura:null};
     const draw=(s,ms)=>{
       c.clearRect(0,0,400,400);
       renderActor(c,200,304,144,s,'down','idle',0,ms,false);
       return c.getImageData(0,0,400,400).data;
     };
     const lit=draw(suit,210),next=draw(suit,570),plain=draw(base,210);
     if(!lit.some((x,i)=>Math.abs(x-next[i])>8)||!lit.some((x,i)=>Math.abs(x-plain[i])>8))throw Error('no animation '+key);
     for(const dir of ['down','up','left','right'])for(const [motion,t] of [['idle',0],['walk',.37],['attack',.5],['attack',.655],['skill',.53]]){
       const a=renderActor(c,200,250,115,suit,dir,motion,t,520,true);
       const b=renderActor(c,200,250,115,base,dir,motion,t,520,true);
       if(JSON.stringify(a)!==JSON.stringify(b))throw Error('pose changed '+key);
       poses++;
     }
     g.save();g.translate(count%7*160+80,Math.floor(count/7)*227+173);
     function layer(front){g.save();g.scale(102/57.6,102/57.6);mist(g,525,front);g.restore()}
     layer(false);renderActor(g,0,0,102,suit,'down','idle',0,525,false);layer(true);g.restore();
     count++;
   }
   return {count,poses,grid:grid.toDataURL().split(',')[1]};
 });
 assert.equal(report.count,28);
 assert.equal(report.poses,560);
 assert.deepEqual(errors,[]);
 if(process.argv.includes('--grid'))await writeFile('tmp/aura-equipped.png',Buffer.from(report.grid,'base64'));
 console.log('SSS animations:',report.count,'unchanged poses:',report.poses);
}finally{await browser.close();await server.close()}
