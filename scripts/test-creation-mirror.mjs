import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import {createServer} from 'vite';
import {mkdir} from 'node:fs/promises';
const server=await createServer({server:{hmr:false,host:'localhost',port:5591}});
let browser;
try{
 await server.listen();
 browser=await chromium.launch({channel:'chrome',args:['--mute-audio']});
 const page=await browser.newPage({viewport:{width:1440,height:900}});
 const errors=[];
 page.on('pageerror',e=>errors.push(e.message));
 page.setDefaultTimeout(10000);
 await page.goto(server.resolvedUrls.local[0]+'lobby-check.html?mute=1');
 const click=name=>page.getByRole('button',{name,exact:true}).click();
 await click('キャラクター作成');
 assert.ok(await page.evaluate(()=>window.__game.config.audio.noAudio));
 const form=page.locator('.creation-mirror');
 await form.locator('.mirror-load').waitFor({state:'hidden'});
 const portrait=()=>form.locator('canvas').evaluate(c=>c.toDataURL());
 for(const race of ['ドレイク','ルナ','プリズム','シェイド','ヒューマン']){
  const before=await portrait();
  await click(race);
  await page.waitForFunction(prev=>document.querySelector('.creation-mirror canvas').toDataURL()!==prev,before);
  assert.equal(await form.locator('.mirror-races [aria-pressed=true]').textContent(),race);
 }
 const male=await portrait();
 await click('女性');
 await click('ブロンド');
 await page.waitForFunction(previous=>document.querySelector('.creation-mirror canvas').toDataURL()!==previous,male);
 await mkdir('tmp',{recursive:true});
 await page.screenshot({path:'tmp/mirror.png'});
 const name=form.locator('input');
 await name.fill('アリア');
 for(const side of ['右向き','背面','左向き','正面']){
  const prev=await portrait();
  await click('右へ回す');
  await page.waitForFunction(previous=>document.querySelector('.creation-mirror canvas').toDataURL()!==previous,prev);
  assert.equal(await form.locator('.mirror-turn span').textContent(),side);
 }
 for(const b of await form.locator('.mirror-palette button').all())await b.click();
 await click('男性');await click('女性');await click('左へ回す');
 assert.equal(await name.inputValue(),'アリア');
 await name.fill('');
 await form.locator('button[type=submit]').click();
 await form.locator('[aria-invalid=true]').waitFor();
 await name.fill('アリア');
 await name.press('Enter');
 await page.getByText(/保存しません/).waitFor();
 await click('キャラクター選択へ戻る');
 await click('キャラクター作成');
 assert.equal(await name.inputValue(),'');
 assert.deepEqual(errors,[]);
 console.log('PASS gender, palette, turn, validation, preview submit, return');
}finally{await browser?.close();await server.close()}
