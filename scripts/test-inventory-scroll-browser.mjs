import assert from 'node:assert/strict';
import { chromium } from 'playwright';

const origin = 'http://localhost:' + (process.argv[2] ?? '5819');
const browser = await chromium.launch({ channel: 'chrome', headless: true, args: ['--mute-audio'] });

try {
  for (const mobile of [false, true]) {
    const viewport = mobile ? { width: 390, height: 844 } : { width: 1440, height: 900 };
    const context = await browser.newContext({ viewport, isMobile: mobile, hasTouch: mobile });
    try {
      const page = await context.newPage();
      const errors = [];
      page.on('pageerror', error => errors.push(error.message));
      await context.route('**/*', route => {
        const request = route.request();
        if (new URL(request.url()).origin === origin && ['GET', 'HEAD'].includes(request.method())) return route.continue();
        return route.abort();
      });
      await page.goto(origin + '/dark-floor-check.html?mute=1&noAudio=1&clean=1&mobile=' + Number(mobile));
      await page.waitForFunction(() => {
        const town = window.__game?.scene.keys.OnlineTownScene;
        return town?.preview && !town.busy && town.hud?.townUI && town.game.config.audio.noAudio;
      });
      await page.evaluate(() => {
        const town = window.__game.scene.keys.OnlineTownScene;
        town.packet.active.gold = 103_372_261;
        town.packet.active.spiritElement = 'dark';
        const active=town.packet.active;
        active.equipment.shield=['s_iron_round'];
        active.equipment.weapon = Array(144).fill('w_iron_dagger');
        active.equipment.weapon[2]='star_w_hw_emedral';
        active.instances = {...active.instances,weapon:active.equipment.weapon.map((key,index)=>({
          key,id:`inventory-check-${index}`,dur:0,max:0,passive:{code:index===0?'Z':index===1?'V':'A',level:1}
        }))};
        active.quickSlots = [{category:'item',key:'potion'}];
        town.hud.townUI.open('inventory');
      });
      const modal = page.getByRole('dialog', { name: '所持品', exact: true });
      const detail = modal.getByLabel('選択したアイテムの詳細', { exact: true });
      const grid = modal.getByLabel('アイテム一覧', { exact: true });
      await grid.getByRole('button', { name: '所持金', exact: true }).click();
      const detailTrack = modal.getByRole('scrollbar', { name: '選択したアイテムの詳細のスクロール' });
      const listTrack = modal.getByRole('scrollbar', { name: 'アイテム一覧のスクロール' });
      await listTrack.waitFor({ state: 'visible' });
      if(await detail.evaluate(el => el.scrollHeight > el.clientHeight)){
        await detailTrack.waitFor({ state: 'visible' });
        assert.equal(await detailTrack.count(), 1);
        await detailTrack.press('End');
        await page.waitForFunction(() => {
          const panel = document.querySelector('.town-window:not([hidden]) .town-item-detail');
          return panel.scrollTop > 0 && Math.abs(panel.scrollHeight - panel.clientHeight - panel.scrollTop) < 2;
        });
      }
      assert.ok(await detail.getByRole('button', { name: 'お金を落とす' }).evaluate(button => {
        const panel = button.closest('.town-item-detail');
        return button.getBoundingClientRect().bottom <= panel.getBoundingClientRect().bottom;
      }));
      for (const pane of [detail, grid]) {
        assert.equal(await pane.evaluate(el => getComputedStyle(el).scrollbarWidth), 'none',
          'custom-scroll panes must not also display a native scrollbar');
      }
      await listTrack.press('PageDown');
      await page.waitForFunction(() => document.querySelector('.town-window:not([hidden]) .town-icon-grid').scrollTop > 0);

      await modal.getByRole('button',{name:'武器',exact:true}).click();
      const legendary=grid.getByRole('button',{name:/伝説 · 転戦 Lv\.1/});
      await legendary.click();
      await detail.getByText('伝説 · 転戦 Lv.1',{exact:true}).waitFor();
      assert.equal(await detail.getByText('合成・分解',{exact:true}).count(),0);
      await grid.getByRole('button',{name:/エメドラル/}).first().click();
      await detail.locator('.gear-unique').waitFor({timeout:4000});
      assert.equal(await detail.locator('.gear-hp b').innerText(),'+50');
      assert.equal(await detail.evaluate(el=>el.scrollTop),0);
      const panel=detail.locator('..');
      const actions=panel.locator('.town-detail-actions');
      await detail.locator('.gear-stats').waitFor();
      assert.ok(await detail.evaluate(el=>el.scrollWidth<=el.clientWidth+1));
      const viewportBox=await detail.boundingBox(),footerBox=await actions.boundingBox();
      assert.ok(viewportBox.height>0&&viewportBox.y+viewportBox.height<=footerBox.y+1);
      await detail.evaluate(el=>el.scrollTop=el.scrollHeight);
      assert.ok(await detail.evaluate(el=>el.lastElementChild.getBoundingClientRect().bottom<=el.getBoundingClientRect().bottom+1));
      assert.deepEqual(await actions.boundingBox(),footerBox);
      await legendary.click();
      assert.equal(await detail.evaluate(el=>el.scrollTop),0);
      const mythic=grid.getByRole('button',{name:/神話 · 武装覚醒 Lv\.1/});
      assert.equal(await mythic.locator('.town-weapon-passive-badge').evaluate(el=>getComputedStyle(el).color),'rgb(255, 89, 110)');
      assert.equal(await grid.evaluate(el=>getComputedStyle(el).gridTemplateColumns.split(' ').length),mobile?4:13);
      const quick=modal.getByLabel('ショートカット登録',{exact:true});
      const slot=index=>quick.locator(`[data-quick-slot="${index}"]`);
      assert.equal(await quick.locator('[data-quick-slot]').count(),mobile?5:12);
      const dockPosition=await quick.boundingBox();
      assert.ok(dockPosition.y+dockPosition.height<=viewport.height+1);
      const lastSlot=await slot(mobile?4:15).boundingBox();
      assert.ok(lastSlot.x+lastSlot.width<dockPosition.x+dockPosition.width,'last slot fits within the dock');
      assert.equal(await slot(0).evaluate(el=>getComputedStyle(el).height),mobile?'42px':'52px');
      const drag=async(from,to)=>{
        const a=await from.boundingBox(),b=await to.boundingBox();
        if(mobile){
          const cdp=await context.newCDPSession(page);
          const at=(box)=>[{x:Math.round(box.x+box.width/2),y:Math.round(box.y+box.height/2)}];
          await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:at(a)});
          await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:at(b)});
          assert.ok(await to.evaluate(el=>el.classList.contains('drag-over')));
          await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
          await cdp.detach();
        }else{
          await page.mouse.move(a.x+a.width/2,a.y+a.height/2);
          await page.mouse.down();
          await page.mouse.move(b.x+b.width/2,b.y+b.height/2,{steps:6});
          assert.ok(await to.evaluate(el=>el.classList.contains('drag-over')));
          await page.mouse.up();
        }
      };
      await drag(mythic,slot(1));
      await page.waitForFunction(()=>window.__game.scene.keys.OnlineTownScene.packet.active.quickSlots[1]?.instanceId==='inventory-check-0');
      await drag(slot(1),slot(0));
      await page.waitForFunction(()=>{
        const refs=window.__game.scene.keys.OnlineTownScene.packet.active.quickSlots;
        return refs[0]?.instanceId==='inventory-check-0'&&refs[1]?.key==='potion';
      });
      await modal.getByRole('button',{name:'盾',exact:true}).click();
      await detail.getByText('防御力 +2',{exact:true}).waitFor();
      await modal.getByRole('button',{name:'閉じる',exact:true}).click();
      assert.ok(await page.locator('.town-equipment-ui > .town-quickbar [data-quick-slot="0"]').isVisible());
      assert.deepEqual(errors, []);
      console.log(`PASS ${mobile ? 'mobile' : 'desktop'}: inventory scroll panes, passive tiers, shortcut drag and swap`);
    } finally {
      await context.close();
    }
  }
} finally {
  await browser.close();
}
