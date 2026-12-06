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
      await page.goto(origin + '/dark-floor-check.html?mute=1&clean=1&mobile=' + Number(mobile));
      await page.waitForFunction(() => {
        const town = window.__game?.scene.keys.OnlineTownScene;
        return town?.preview && !town.busy && town.hud?.townUI && town.game.config.audio.noAudio;
      });
      await page.evaluate(() => {
        const town = window.__game.scene.keys.OnlineTownScene;
        town.packet.active.gold = 103_372_261;
        town.packet.active.spiritElement = 'dark';
        town.packet.active.equipment.weapon = Array(96).fill('w_iron_dagger');
        town.hud.townUI.open('inventory');
      });
      const modal = page.getByRole('dialog', { name: '所持品', exact: true });
      const detail = modal.getByLabel('選択したアイテムの詳細', { exact: true });
      const grid = modal.getByLabel('アイテム一覧', { exact: true });
      await grid.getByRole('button', { name: '所持金', exact: true }).click();
      const detailTrack = modal.getByRole('scrollbar', { name: '選択したアイテムの詳細のスクロール' });
      const listTrack = modal.getByRole('scrollbar', { name: 'アイテム一覧のスクロール' });
      await listTrack.waitFor({ state: 'visible' });
      assert.ok(await detail.evaluate(el => el.scrollHeight > el.clientHeight));
      await detailTrack.waitFor({ state: 'visible' });
      assert.equal(await detailTrack.count(), 1);
      await detailTrack.press('End');
      await page.waitForFunction(() => {
        const panel = document.querySelector('.town-window:not([hidden]) .town-item-detail');
        return panel.scrollTop > 0 && Math.abs(panel.scrollHeight - panel.clientHeight - panel.scrollTop) < 2;
      });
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
      assert.deepEqual(errors, []);
      console.log(`PASS ${mobile ? 'mobile' : 'desktop'}: one scroll control per inventory pane`);
    } finally {
      await context.close();
    }
  }
} finally {
  await browser.close();
}
