import {chromium} from 'playwright';
import {createServer} from 'vite';
import assert from 'node:assert/strict';
import {db,app,origin,issueToken,run} from './fixture.mjs';
process.env.VITE_SUPABASE_URL=origin;
process.env.VITE_SUPABASE_PUBLISHABLE_KEY='fixture';
process.env.VITE_ZERO_GAME_WS='ws://127.0.0.1:'+app.port+'/game';
const vite=await createServer({plugins:[{name:'fixture',configureServer(v){v.middlewares.use((req,res,next)=>{if(!req.url.startsWith('/?mute=1'))return next();res.setHeader('Content-Type','text/html');res.end('<body style="background:#071226"></body>')})}}],publicDir:false,optimizeDeps:{noDiscovery:true,include:["@supabase/supabase-js"]},configFile:false,envFile:false,server:{host:'127.0.0.1',port:5520,strictPort:true,watch:null,hmr:false}});
let browser;
try{
 await vite.listen();
 browser=await chromium.launch({channel:"chrome",args:['--mute-audio']});
 const page=await browser.newPage({viewport:{width:1366,height:768}});
 page.setDefaultTimeout(5000);
 await page.route('**/*',r=>r.request().url().startsWith(origin+'/')?r.continue():r.abort());
 await page.goto(origin+'/?mute=1&noAudio=1');
 await page.evaluate(async token=>{
  const {online}=await import('/src/online/api.ts');
  online.auth.getSession=async()=>({data:{session:{access_token:token}}});
  window.online=online;
  window.rpc=async(action,payload={})=>{
   const {data,error}=await online.rpc('online_world',{action,payload});
   if(error)throw Error(error.message);
   return data;
  };
  window.choose=(await import('/src/online/townChoice.ts')).chooseTown;
 },issueToken());
 let connections=0;
 page.on('websocket',ws=>{if(ws.url().endsWith('/game'))connections++});
 const cid=await page.evaluate(async name=>(await window.rpc('create_character',{name,gender:'female'})).characters[0].id,'QA'+run);
 await page.evaluate(()=>{window.chosen=window.choose()});
 await page.getByText('招待の町を作る').waitFor();
 await page.screenshot({path:'tmp/zero-vps/town.png'});
 await page.getByText('招待の町を作る').click();
 const players=await page.evaluate(async id=>(await window.rpc('join',{character_id:id,town:await window.chosen})).players.length,cid);
 assert.equal(players,1);
 await page.evaluate(async()=>{
  await window.online.auth.signOut({scope:'local'});
  await window.rpc('poll');
 });
 assert.equal(connections,2);
 console.log('PASS browser character create, town picker, invitation world join');
}finally{await browser?.close();await vite.close();await app.close();await db.end()}
