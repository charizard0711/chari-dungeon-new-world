import {chromium} from 'playwright';
import {createServer} from 'vite';
import fs from 'node:fs/promises';

const dir='public/online/moonlit/aura-v2';
const browser=await chromium.launch({channel:'chrome',headless:true,args:['--mute-audio']});
const server=await createServer({server:{host:'127.0.0.1',port:55594,hmr:false}});
try{
 await fs.mkdir(dir,{recursive:true});
 await server.listen();
 const page=await browser.newPage();
 const origin=server.resolvedUrls.local[0];
 await page.route('**/*',r=>r.request().url()===origin+'atlas.html?mute=1&noAudio=1'?r.fulfill({contentType:'text/html',body:'<!doctype html><title>Atlas</title>'}):r.request().url().startsWith(origin)?r.continue():r.abort());
 await page.goto(origin+'atlas.html?mute=1&noAudio=1');
 const keys=await page.evaluate(async()=>{window.painter=await import('/scripts/equipment-aura-painter.js');return painter.keys});
 const write=async(name,data)=>{
   const bytes=Buffer.from(data,'base64');
   if(bytes.toString('ascii',8,12)!=='WEBP')throw Error('WebP encoder required');
   await fs.writeFile(dir+'/'+name+'.webp',bytes);console.log(name,bytes.length);
 };
 const violetOnly=process.argv.includes('--violet');
 for(const color of violetOnly?['violet']:['violet','crimson','jade','aqua','ember'])
   await write(color,await page.evaluate(c=>painter.armor(c),color));
 if(!violetOnly)for(const key of keys)for(const star of [false,true])
   await write((star?'star_':'')+key,await page.evaluate(([key,star])=>painter.weapon(key,star),[key,star]));
}finally{await browser.close();await server.close()}
