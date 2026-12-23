import {createServer} from 'vite';
import {chromium} from 'playwright';
import assert from 'node:assert/strict';
const server=await createServer({server:{host:'127.0.0.1',port:0}});await server.listen();
const b=await chromium.launch({channel:'chrome',args:['--mute-audio','--host-resolver-rules=MAP localhost 127.0.0.1']});
try{
 const p=await b.newPage({viewport:{width:1440,height:900}});p.setDefaultTimeout(5000);
 const errors=[];p.on('pageerror',e=>errors.push(e.message));
 await p.goto('http://localhost:'+server.httpServer.address().port+'/hud-check.html?mute=1&noAudio=1&aqua',{waitUntil:'domcontentloaded'});
 await p.waitForFunction(()=>window.__game?.scene.keys.OnlineTownScene?.hud?.townUI&&!document.querySelector('.town-entry-loading'),null,{timeout:20000});

 const labels=await p.evaluate(()=>window.__game.scene.keys.OnlineTownScene.children.list.filter(v=>['商人ミラ','案内人リーフ','魔法のガチャ','練習樽'].includes(v.text)).map(v=>[v.text,v.style.resolution,v.style.fontStyle]));
 assert.equal(labels.length,4);assert(labels.every(([,res,style])=>res===3&&style==='bold'));
 await p.evaluate(()=>{
 window.t=window.__game.scene.keys.OnlineTownScene;if(!t.game.config.audio.noAudio)throw Error('audio');
 // Record commands and simulate replies without touching player data.
 window.calls=[];const c=t.packet.active;
 for(const [slot,key] of Object.entries({necklace:'n_fallen',boots:'boots_weave_special_sss',gloves:'gloves_weave_special_sss'})){
  c.gear[slot]=true;c.gear[slot+'_key']=key;c.equipment[slot]=[key];
 }
 c.inventory.warp=3;c.quickSlots=[{category:'item',key:'potion'}];
 t.action=async(a,v)=>{calls.push([a,v]);if(a==='set_quick_slot')c.quickSlots[v.index]=v.ref;if(a==='swap_quick_slots')[c.quickSlots[v.from],c.quickSlots[v.to]]=[c.quickSlots[v.to],c.quickSlots[v.from]];if(a==='equip'){c.gear[v.slot]=v.equipped;c.gear[v.slot+'_key']=v.key;c.gear[v.slot+'_instance_id']=v.instanceId}if(a==='use_item')c.inventory[v.kind]--};
 t.hud.townUI.refresh();
 });
 for(const [slot,word] of [['.town-necklace-slot:not(.town-boots-slot,.town-gloves-slot)','スキル威力'],['.town-boots-slot','移動速度'],['.town-gloves-slot','攻撃速度']]){
 await p.locator(slot).hover();
 // A pickup refreshes the shortcut bar while the cursor stays over the gear.
 await p.evaluate(()=>{const c=t.packet.active;c.inventory={...c.inventory,warp:c.inventory.warp+1};t.hud.townUI.refresh()});
 const tip=p.locator('#zero-shortcut-tooltip');await tip.waitFor({state:'visible'});const text=await tip.innerText();assert(text.includes(word)&&text.includes('防御力'));
 }
 await p.mouse.move(400,300);await p.evaluate(()=>t.hud.townUI.open('inventory'));
 const icon=k=>p.locator('.town-icon-grid [data-item-key="'+k+'"]');
 const calls=()=>p.evaluate(()=>calls);
 await icon('potion').click();assert.equal((await calls()).length,0);
 await icon('w_iron_dagger').dblclick();assert.equal((await calls())[0][1].equipped,true);
 await icon('w_iron_dagger').dblclick();assert.equal((await calls())[1][1].equipped,false);
 await icon('potion').dblclick();assert.equal((await calls())[2][0],'use_item');assert.equal(await p.evaluate(()=>t.packet.active.inventory.potion),26);
 await icon('warp').dblclick();await icon('gold').dblclick();assert.equal((await calls()).length,3);
 await icon('potion').dragTo(icon('w_iron_dagger'));assert.equal((await calls()).length,3);
 await p.evaluate(()=>{t.hud.townUI.close();calls.length=0});
 const slot=i=>p.locator('[data-quick-slot="'+i+'"]');
 await slot(0).dragTo(slot(1));assert.equal((await calls())[0][0],'swap_quick_slots');
 const box=await slot(1).boundingBox();
 const start=async()=>{await p.mouse.move(box.x+12,box.y+12);await p.mouse.down();await p.mouse.move(box.x,box.y-130,{steps:5})};
 await start();await p.keyboard.press('Escape');await p.mouse.up();assert.equal((await calls()).length,1);
 await start();await p.mouse.up();assert.deepEqual((await calls())[1],['set_quick_slot',{index:1,ref:null}]);
 assert.equal(await slot(1).getAttribute('data-occupied'),'false');assert.equal(await p.evaluate(()=>t.packet.active.inventory.potion),26);
 assert.deepEqual(errors,[]);console.log('PASS town signs, gear tooltips, inventory double click, swap, cancel and unbind');
}finally{await b.close();await server.close()}
