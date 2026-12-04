import './main';
import { installOnlineScenes } from './online/townScene';
import { DARK_FLOOR as floor, DARK_THRONE, darkBlocked } from './online/adventure/darkLayout';
import type { AdventureSnapshot } from './online/adventure/types';

if ((import.meta as ImportMeta & {env: {DEV: boolean}}).env.DEV && new URLSearchParams(location.search).get('mute') === '1') {
  const character = {
    id: 'qa', slot: 1, name: '冒険者', gender: 'male', level: 32, hp: 105, gold: 2000,
    inventory: { potion: 8, warp: 2 }, gear: { weapon: true, weapon_key: 'w_iron_dagger', armor: true, armor_key: 'leather' },
    equipment: { weapon: ['w_iron_dagger'], armor: ['leather'], shield: [] },
  };
  type PreviewPhase = 'waiting' | 'opening' | 'battle' | 'cleared';
  const packet: any = { serverTime: Date.now(), clockReceivedAt: performance.now(),
    active: character, characters: [character], players: [], messages: [], drops: [] };
  let town: any;
  let pending: ReturnType<typeof setTimeout> | undefined;
  const navigation = document.createElement('nav');
  navigation.setAttribute('aria-label', '黒蝕の王廟プレビュー');
  navigation.style.cssText = 'position:fixed;top:0;left:0;z-index:999999;display:flex;gap:4px;max-width:100vw;overflow:auto;padding:5px;background:#161124;color:#f3edff;white-space:nowrap';
  if (new URLSearchParams(location.search).has('clean')) navigation.style.display = 'none';
  document.body.append(navigation);

  function position(x: number, y: number, phase: PreviewPhase = 'waiting', open = false, seals = 0) {
    clearTimeout(pending);
    const now = Date.now();
    const cleared = phase === 'cleared';
    const enemies = floor.enemies.filter(enemy => !open || !enemy.elite).map(enemy => ({ ...enemy }));
    if (phase === 'battle' || cleared) enemies.push({ ...floor.boss, hp: cleared ? 0 : floor.boss.hp });
    const snapshot = {
      version: 1, enemies, keys: [], opened: [], discovered: ['depth5'], tick: 0, seq: 0, telegraphs: [], events: [],
      stairs: cleared, trapDisabled: false, messages: [], darkGateOpen: open, darkMidbossDown: open || seals > 0,
      darkSeals: Object.fromEntries(floor.seals.slice(0, seals).map(seal => [seal.id, now + 45000])),
      darkSealsSynchronized: open, effectPanels: floor.effectPanels, darkBraziers: {}, darkBossPhase: 1,
      bossEncounter: { phase, at: now },
    };
    Object.assign(packet, {
      serverTime: now, clockReceivedAt: performance.now(),
      players: [{ character_id: 'qa', name: character.name, gender: 'male', x, y, dir: 'up', armor: 'leather', weapon: 'w_iron_dagger' }],
      adventure: { id: 'dark-preview', name: '黒蝕の王廟', creator: true, status: cleared ? 'cleared' : 'active',
        inside: true, floor: 5, x, y, members: [], snapshot },
    });
    const previous = town?.adventureView;
    if (town?.sys?.isActive()) town.scene.restart({ state: packet, preview: true });
    return previous;
  }

  function readyAfterRestart(previous: unknown, callback: () => void) {
    pending = setTimeout(() => {
      if (town?.adventureView && town.adventureView !== previous) callback();
      else readyAfterRestart(previous, callback);
    }, 50);
  }

  function button(title: string, click: () => void) {
    const control = document.createElement('button');
    control.type = 'button';
    control.textContent = title;
    control.onclick = click;
    control.style.cssText = 'padding:6px 11px;color:#f6ecff;background:#2a2139;border:1px solid #a28ab8;border-radius:4px';
    navigation.append(control);
  }

  button('入口', () => position(floor.spawn.x, floor.spawn.y));
  button('深淵の渡り廊下', () => position(35, 46));
  button('黒廟の番人', () => position(22, 38));
  button('西の封灯', () => position(floor.seals[0].x - 1, floor.seals[0].y, 'waiting', false, 1));
  button('玉座の門', () => position(floor.gate.x + 1, floor.gate.y + 3));
  button('玉座で待機', () => position(DARK_THRONE.x, DARK_THRONE.y + 1, 'waiting', true));
  button('黒蝕王 ダークロード登場', () => {
    const previous = position(floor.boss.x + 1, floor.boss.y + 1, 'opening', true);
    readyAfterRestart(previous, () => {
      const snapshot = town.packet.adventure.snapshot as AdventureSnapshot;
      const now = Date.now();
      snapshot.bossEncounter = { phase: 'opening', at: now };
      town.adventureView.sync();
      pending = setTimeout(() => {
        snapshot.bossEncounter = { phase: 'battle', at: Date.now() };
        snapshot.enemies.push({ ...floor.boss, dir: 'down' });
        town.adventureView.sync();
      }, 2800);
    });
  });

  const attacks = ['闇刃の薙ぎ払い', '黒十字斬り', '影紋爆発', '黒蝕'];
  function cast(pattern: number) {
    const { boss, arena } = floor;
    const light = floor.braziers[2];
    const x = pattern === 3 ? light.x + 3 : boss.x, y = boss.y + 4;
    const previous = position(x, y, 'battle', true);
    readyAfterRestart(previous, () => {
      const snapshot = town.packet.adventure.snapshot as AdventureSnapshot;
      const safeTiles: { x: number; y: number }[] = [], tiles: { x: number; y: number }[] = [];
      for (let row = arena.y; row < arena.y + arena.h; row++) {
        for (let col = arena.x; col < arena.x + arena.w; col++) {
          if (darkBlocked(col, row, snapshot)) continue;
          if (Math.abs(col - light.x) + Math.abs(row - light.y) <= 2) safeTiles.push({ x: col, y: row });
          const dx = col - boss.x, dy = row - boss.y;
          const hit = pattern === 0 ? dy >= 1 && dy <= 5 && Math.abs(dx) <= dy - 1 :
            pattern === 1 ? (dx === 0 || dy === 0) && Math.abs(dx) + Math.abs(dy) <= 11 :
            Math.abs(col - x) + Math.abs(row - y) <= 2;
          if (pattern < 3 && hit) tiles.push({ x: col, y: row });
        }
      }
      const now = Date.now();
      const duration = [1150, 1240, 1300, 3100][pattern];
      if (pattern === 3) {
        snapshot.darkBraziers = { [light.id]: now + 18000 };
        snapshot.darkBossPhase = 2;
      }
      snapshot.telegraphs = [{
        id: 'dark-preview-' + now, source: boss.id, kind: pattern === 3 ? 'eclipse' : 'dark', pattern, dir: 'down',
        originX: boss.x, originY: boss.y, tiles, damage: 0, remaining: 2, name: attacks[pattern],
        castAt: now, resolvesAt: now + duration, ...(pattern === 3 ? { arenaWide: true, safeTiles, bossPhase: 2 } : {}),
      }];
      town.adventureView.sync();
      pending = setTimeout(() => {
        snapshot.telegraphs = [];
        town.adventureView.sync();
      }, duration + 60);
    });
  }
  attacks.forEach((name, index) => button(name, () => cast(index)));
  button('黒蝕王の一閃', () => {
    const previous = position(floor.boss.x, floor.boss.y + 4, 'battle', true);
    readyAfterRestart(previous, () => {
      const snapshot = town.packet.adventure.snapshot as AdventureSnapshot;
      const now = Date.now();
      const boss = snapshot.enemies.find(enemy => enemy.id === floor.boss.id)!;
      boss.hp = boss.max / 2;
      snapshot.darkKingSplit = { at: now, fighting: [character.id] };
      town.adventureView.sync();
    });
  });
  button('第二形態・消失と奇襲', () => {
    const previous = position(floor.boss.x, floor.boss.y + 2, 'battle', true);
    readyAfterRestart(previous, () => {
      const snapshot = town.packet.adventure.snapshot as AdventureSnapshot;
      const boss = snapshot.enemies.find(enemy => enemy.id === floor.boss.id)!;
      const at = Date.now();
      const veilMs = 1000;
      const next = { x: boss.x + 3, y: boss.y + 2 };
      const view = town.adventureView;
      boss.hp = boss.max / 2;
      snapshot.darkKingSplit = { at: at - 4000, fighting: [character.id] };
      view.sync();
      pending = setTimeout(() => {
        if (town.adventureView !== view) return;
        const vanishedAt = Date.now();
        snapshot.darkKingVeil = { at: vanishedAt, until: vanishedAt + veilMs, fromX: boss.x, fromY: boss.y };
        view.sync();
        pending = setTimeout(() => {
          if (town.adventureView !== view) return;
          const castAt = Date.now();
          snapshot.darkKingVeil!.revealedAt = castAt;
          snapshot.darkKingBlink = { at: castAt, fromX: boss.x, fromY: boss.y, toX: next.x, toY: next.y };
          Object.assign(boss, next, { dir: 'left' });
          snapshot.telegraphs = [{source: boss.id, kind: 'dark-rose-ambush', id: 'rose-ambush-preview',
            pattern: 2, dir: 'left', originX: boss.x, originY: boss.y, damage: 0, remaining: 2,
            name: '紅蝕の奇襲', castAt, resolvesAt: castAt + 1300, tiles:[{x:boss.x - 1,y:boss.y}]}];
          view.sync();
          pending = setTimeout(() => {
            if (town.adventureView !== view) return;
            snapshot.telegraphs = [];
            view.sync();
          }, 1350);
        }, veilMs);
      }, 650);
    });
  });
  button('討伐後', () => position(floor.boss.x, floor.boss.y + 2, 'cleared', true));

  position(floor.spawn.x, floor.spawn.y);
  const ready = setInterval(() => {
    const game = (window as any).__game, host = game?.scene?.keys?.TitleScene;
    if (!host?.sys?.isActive()) return;
    clearInterval(ready);
    installOnlineScenes(host, () => {});
    host.scene.start('OnlineTownScene', { state: packet, preview: true });
    town = game.scene.keys.OnlineTownScene;
  }, 80);
}
