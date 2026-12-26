// Local fixture only. No login or production dungeon state is used.
import {createServer} from 'vite';
import {chromium} from 'playwright';
import assert from 'node:assert/strict';

const server=await createServer({server:{host:'127.0.0.1',port:55456,hmr:false}});
let browser;
try {
 await server.listen();
 const origin=server.resolvedUrls.local[0];
 browser=await chromium.launch({channel:'chrome',args:['--mute-audio']});
 for(const mobile of [false,true]) {
  const p=await browser.newPage({viewport:mobile?{width:390,height:844}:{width:1440,height:880},locale:'ja-JP'});
  const errors=[];
  p.on('pageerror',e=>errors.push(e.message));
  await p.route('**/*',r=>r.request().url().startsWith(origin)?r.continue():r.abort());
  await p.goto(origin+'maze-check.html?mute=1&noAudio=1&clean=1&mobile='+Number(mobile));
  const wait=fn=>p.waitForFunction(fn,null,{timeout:24000});
  await wait(()=>window.__game?.scene.keys.OnlineTownScene?.adventureView&&!document.querySelector('.town-entry-loading'));
  await p.evaluate(()=>{
   window.t=window.__game.scene.keys.OnlineTownScene;
   if(!t.game.config.audio.noAudio)throw Error('unmuted');
   t.packet.superAccount=false;t.hud.setOverlay('settings');
  });
  const btn=name=>p.getByRole('button',{name,exact:true});
  assert.equal(await btn('専用操作').count(),0);
  await p.evaluate(()=>{t.hud.modernModals.close();t.packet.superAccount=true;t.hud.setOverlay('settings')});
  await btn('専用操作').click({timeout:4000});await btn('スキル一覧').click({timeout:4000});
  const cards=p.locator('.skill-index-list article');
  assert.equal(await cards.count(),74);
  assert.equal(await cards.locator('.sealed').count(),0);
  const skillLabels=await cards.locator('strong').allTextContents();
  const calls=skillLabels.filter(s=>/^[ァ-ヺー]+$/.test(s));
  assert.equal(calls.length,71);
  assert.equal(new Set(calls).size,71);
  assert.deepEqual(skillLabels.filter(s=>!calls.includes(s)),['回復パネル','攻撃アップパネル','防御アップパネル']);
  for(const text of ['鳳凰雨','フェニックスレイン']){
   await p.locator('.skill-index-tools input').fill(text);
   assert.deepEqual(await cards.locator('strong').allTextContents(),['フェニックスレイン']);
  }
  await p.locator('.skill-index-tools input').fill('');
  // Every weapon cell has its own position, on one of the two 6×5 sheets.
  const icons=await cards.locator('.weapon-six-a,.weapon-six-b').evaluateAll(async arts=>{
   const sources=new Set(),cells=new Set();
   for(const art of arts){
    const {backgroundImage,backgroundPosition}=getComputedStyle(art);
    sources.add(backgroundImage);
    cells.add(backgroundImage+backgroundPosition);
   }
   for(const source of sources){
    const image=new Image();
    image.src=source.match(/^url\("(.+)"\)$/)[1];
    await image.decode();
   }
   return [sources.size,cells.size];
  });
  assert.deepEqual(icons,[2,60]);
  await p.locator('.skill-index-tools input').fill('ハンマー');
  assert.equal(await cards.count(),6);
  await p.locator('.skill-index-tools input').fill('');
  await p.locator('.skill-index-tools select').nth(1).selectOption('bow');
  assert.equal(await cards.count(),6);
  assert.equal(await cards.getByText('Lv.1 確定').count(),1);
  assert.equal(await cards.getByText('抽選候補').count(),5);
  await p.locator('.skill-index-tools button').click();
  assert.equal(await cards.locator('.skill-variant').count(),6);
  assert.ok(await p.locator('.skill-index-tools').evaluate(el=>el.scrollWidth<=el.clientWidth));
  await p.locator('.skill-index-tools select').first().selectOption('共通スキル');
  assert.equal(await cards.count(),7);
  assert.equal(await cards.locator('.skill-variant').count(),0);
  await p.locator('.skill-index-tools select').first().selectOption('パネルスキル');
  assert.equal(await cards.locator('.panel-portrait').count(),3);
  await btn('専用操作へ戻る').click({timeout:3000});
  assert.equal(await btn('スキル一覧').count(),1);
  await btn('スキル一覧').click();
  await p.evaluate(async()=>{
   const {skillCatalog,masteryPanel,slotInfo}=await import('/src/online/mastery.ts');
   const {families,weaponSix}=await import('/src/online/weaponSix.ts');
   const {setLanguage}=await import('/src/i18n.ts');
   const {WEAPON_DEFS}=await import('/src/data.ts');
   const assert=(ok,msg)=>{if(!ok)throw Error(msg)};
   for(const lang of ['en','ko','zh-CN','ja']){
    setLanguage(lang);
    const projection=skillCatalog().filter(r=>r.type);
    assert(projection.length===60,lang+' count');
    const frost=projection.find(r=>r.key==='frost_bloom').name;
    assert(document.querySelector('.skill-index-list').textContent.includes(frost),lang+' missing '+frost);
    const untranslated=projection.filter(r=>lang!=='ja'&&/[ぁ-んァ-ヺ]/.test(r.description+r.name+r.bonus));
    assert(!untranslated.length,lang+' untranslated '+untranslated.map(r=>r.key));
   }
   for(const f of families){
    const def=f==='hammer'?{key:'w_hammer_2'}:WEAPON_DEFS.find(d=>d.weaponType===f&&!d.key.startsWith('w_hammer_'));
    assert(def,f+' definition');
    const entries=weaponSix[f];
    const order=entries.slice(1).reverse().map(s=>s.key);
    const w={key:'star_'+def.key,id:'six',master:{bar:['base',order[0],order[3]],wake:0,draws:[],variants:['base',...order]}};
    const c={location:'town',gear:{weapon:true,weapon_instance_id:w.id,learnedSkills:['heal']},instances:{weapon:[w]}};
    const calls=[];
    const bind=action=>calls.push(action);
    const ranks=c.gear.weaponSkills={};
    const group=masteryPanel(c,bind).querySelector('.zm-list');
    assert(group.children.length===6,f+' six');
    assert(group.querySelectorAll('.locked .sealed').length===5,f+' hidden');
    assert(group.querySelectorAll('.skill-variant').length===1,f+' variant');
    assert(slotInfo(w,0).family===f&&!slotInfo(w,0).locked,f+' base');
    c.gear.skillsOpen=true;
    for(const [tab,n] of [['weapon',6],['common',7]]){
     const panel=masteryPanel(c,bind,tab);
     assert(panel.querySelectorAll('.zm-list .zm-keys button:not(:disabled)').length===n*3,f+' open '+tab);
     assert(!panel.querySelector('.zm-list .locked'),f+' sealed '+tab);
    }
    assert(slotInfo(w,1,[],ranks,true).lv===1,f+' open base level');
    c.gear.skillsOpen=false;
    for(const [i,k] of order.entries()){
     w.master.bar[1]=k;
     assert(slotInfo(w,1,[k],ranks).locked,f+' leaked');
     ranks[f+'/'+k]=i+1;
     const slot=slotInfo(w,1,[],ranks);
     assert(slotInfo(w,1,[],ranks,true).lv===slot.lv,f+' retained rank');
     assert(slot.lv===i+1&&!slot.locked&&slot.desc.includes('✦')&&slot.variant,f+' rank '+i);
     const rows=masteryPanel(c,bind).querySelector('.zm-list').children;
     const row=rows[entries.findIndex(s=>s.key===k)];
     row.querySelectorAll('button')[2].click();
     const call=calls.at(-1);
     assert(call.six===true&&call.op==='bind'&&call.skill===k&&call.slot===2&&call.id===w.id,f+' bind '+i);
    }
    assert(masteryPanel(c,bind,'common').querySelectorAll('.zm-list>div').length===7,f+' books');
   }
   t.hud.modernModals.close();
   const c=t.packet.active;
   c.gear={...c.gear,weapon:true,weapon_key:'w_bow_fire',weapon_instance_id:'ui-six',learnedSkills:['heal'],weaponSkills:{'bow/frost_bloom':2,'bow/fallen_star':1}};
   c.instances={weapon:[{key:'w_bow_fire',id:'ui-six',plus:30,master:{bar:['base','frost_bloom','fallen_star'],wake:1,draws:['frost_bloom','frost_bloom','fallen_star'],variants:['base','fallen_star']}}]};
   t.hud.townUI.refresh();
  });
  await wait(()=>document.querySelectorAll('.master-bar .skill-variant').length===2);
  assert.equal(await p.locator('.master-bar .panel-portrait').count(),1);
  assert.deepEqual(await p.locator('.master-bar .town-skill-socket:not([hidden]) strong').allTextContents(),
   ['ピアシングアロー','フロストブルーム','スターフォール','回復']);
  await p.evaluate(async()=>{
   const {skillNames}=await import('/src/online/skillNames.ts');
   const {setLanguage}=await import('/src/i18n.ts');
   const {describeSkill}=await import('/src/online/mastery.ts');
   for(const lang of ['en','ko','zh-CN','ja']){
    setLanguage(lang);
    const q=document.querySelector('.master-bar [data-skill-socket=Q] strong');
    if(q.textContent!==describeSkill('bow','base')[0])throw Error('stale skill label '+lang);
   }
   const labels=[...document.querySelectorAll('.master-bar .town-skill-socket:not([hidden]) strong')].slice(0,3);
   for(const text of Object.values(skillNames)){
    for(const label of labels){
     const clone=label.cloneNode();
     clone.textContent=text;
     clone.classList.toggle('long-call',text.length>=9);
     label.replaceWith(clone);
     if(clone.scrollWidth>clone.clientWidth+1||clone.scrollHeight>clone.clientHeight+1)throw Error('clipped '+text+' '+[clone.scrollWidth,clone.clientWidth,clone.scrollHeight,clone.clientHeight]);
     clone.replaceWith(label);
    }
   }
  });
  await p.evaluate(()=>t.hud.townUI.open('skills'));
  await wait(()=>document.querySelector('.zm-list'));
  assert.equal(await p.locator('.zm-list .skill-bonus').count(),2);
  assert.equal(await p.locator('.zm-list .sealed').count(),3);
  assert.equal(await p.locator('[data-skill-tab]').count(),3);
  await p.screenshot({path:'tmp/books-ui-'+mobile+'.png'});
  await p.locator('[data-skill-tab=common]').click({timeout:3000});
  assert.equal(await p.locator('.zm-list .common-portrait').count(),7);
  await p.locator('[data-skill-tab=panel]').click({timeout:3000});
  assert.equal(await p.locator('[data-panel-choice]').count(),3);
  await p.locator('[data-skill-tab=weapon]').click({timeout:3000});
  await p.evaluate(()=>{const c=t.packet.active;c.instances.weapon[0].key='w_hammer_1';t.hud.townUI.refresh()});
  await wait(()=>document.querySelectorAll('.zm-list .sealed').length===5);
  await p.evaluate(()=>{const c=t.packet.active;c.inventory.book_nova=1;t.hud.townUI.close();t.hud.townUI.open('inventory')});
  const book=p.locator('.town-grid [data-item-key=book_nova], .town-inventory-body [data-item-key=book_nova]').first();
  await book.click({timeout:3500});
  assert.ok(await book.locator('img').evaluate(async img=>{await img.decode();return img.naturalWidth>0}));
  assert.equal(await p.locator('.town-detail-actions button').first().textContent(),'読む');
  await p.evaluate(()=>{t.hud.townUI.close();t.hud.townUI.open('skills')});
  await p.locator('[data-skill-tab=common]').click({timeout:3000});
  assert.equal(await p.locator('.zm-list button').filter({hasText:'読む'}).count(),1);
  await p.evaluate(()=>{t.hud.townUI.close();t.packet.active.gear.skillsOpen=true;t.packet.active.level=1;t.hud.townUI.open('skills')});
  await p.locator('[data-skill-tab=common]').click({timeout:3000});
  assert.equal(await p.locator('.zm-list .zm-keys').count(),7);
  assert.equal(await p.locator('.zm-list button').filter({hasText:'読む'}).count(),0);
  await p.locator('[data-skill-tab=weapon]').click({timeout:3000});
  assert.equal(await p.locator('.zm-list .zm-keys').count(),6);
  await p.locator('[data-skill-tab=panel]').click({timeout:3000});
  assert.equal(await p.locator('[data-panel-choice]:enabled').count(),3);
  await p.locator('[data-panel-choice=defense_up]').click({timeout:3000});
  assert.equal(await p.locator('[data-panel-choice=defense_up]').textContent(),'選択中');
  assert.deepEqual(errors,[]);
  await p.close();
  console.log('PASS',mobile?'mobile':'desktop','60 icons, SUPER filters, variants, 10 families, tabs, weapon swap, QER, locale switch');
 }
}finally{
 await browser?.close();
 await server.close();
}
