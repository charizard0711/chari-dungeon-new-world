import {mkdir} from 'node:fs/promises';
import {chromium} from 'playwright';
import {createServer} from 'vite';
import {db,app,origin,issueToken,run} from './fixture.mjs';
process.env.VITE_SUPABASE_URL=origin;
process.env.VITE_SUPABASE_PUBLISHABLE_KEY='fixture';
process.env.VITE_ZERO_GAME_WS='ws://127.0.0.1:'+app.port+'/game';
const vite=await createServer({define:{__GAME_DEV_TOOLS__:'true'},configFile:false,envFile:false,server:{host:'127.0.0.1',port:5520,strictPort:true,watch:null,hmr:false}});
let b,p;
try{
 await mkdir('tmp/zero-vps',{recursive:true});
 await vite.listen();
 b=await chromium.launch({channel:"chrome",args:['--mute-audio']});
 p=await b.newPage({viewport:{width:1366,height:800}});
 p.on('pageerror',e=>console.log('ERROR',e.message.slice(0,100)));
 p.setDefaultTimeout(18000);
 await p.route('**/*',r=>r.request().url().startsWith(origin+'/')?r.continue():r.abort());
 await p.goto(origin+'/lobby-check.html?mute=1&noAudio=1');
 await p.waitForFunction(()=>window.__game?.scene.keys.TitleScene?.sys.isActive());
 await p.evaluate(async({token,run})=>{
  const {online}=await import('/src/online/api.ts');
  online.auth.getSession=async()=>({data:{session:{access_token:token,user:{id:'mock'}}}});
  const res=await online.rpc('online_world',{action:'create_character',payload:{name:'Aq'+run,gender:'female'}});
  const cid=res.data.characters[0].id;
  await online.rpc('online_sanctuary',{cid,choice:'skip'});
  const {installOnlineScenes}=await import('/src/online/townScene.ts'),{mountOnlineLobby}=await import('/src/online/ui.ts');
  const s=window.__game.scene.keys.TitleScene;
  installOnlineScenes(s,mountOnlineLobby);s.scene.start('OnlineLobbyScene');
 },{token:issueToken(),run});
 await p.locator('.character-enter').click();
 await p.locator('[data-town=solo]').waitFor();
 await p.waitForTimeout(700);await p.screenshot({path:'tmp/zero-vps/lobby-aq.png'});
 for(const mode of ['create','solo','create']){
 if(mode==='create'){
  await p.locator('[data-town=create]').click();
  await p.locator('.aq-create button').click();
 }else await p.locator('[data-town=solo]').click();
 await p.waitForFunction(()=>window.__game.scene.keys.OnlineUIScene?.modernModals);
 await p.waitForTimeout(1600);
 await p.screenshot({path:'tmp/zero-vps/'+mode+'-town.png'});
 await p.getByText(mode==='solo'?'水都アクアベル':'噴水広場リュミエール',{exact:false}).first().waitFor();
 await p.evaluate(()=>window.__game.scene.keys.OnlineTownScene.approachAdventureBoard());
 await p.locator('.adventure-board:visible').waitFor();
 console.log('crystal',await p.locator('.board-tabs').innerText());
 await p.locator('.adventure-board header button').first().click();
 await p.evaluate(()=>window.__game.scene.keys.OnlineUIScene.setOverlay('settings'));
 await p.getByRole('button',{name:'キャラクター選択に戻る'}).click();
 await p.locator('.character-enter').waitFor();
 await p.locator('.character-enter').click();
 }
 console.log('PASS lobby to town to crystal to roster');
} catch(e){console.log(e.message.slice(0,300),await p?.locator('body').innerText().then(x=>x.slice(0,190)));process.exitCode=1}finally{await b?.close();await vite.close();await app.close();await db.end()}
