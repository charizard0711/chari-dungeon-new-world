import { placementError, placedFurniture, furnitureByKey as designs, type Furnishing } from './housingCatalog';
import { furnitureBounds } from './houseDecor';
import type { WorldState } from './worldApi';
import './furnitureShop.css';

type Point = { x: number; y: number };
type Scene = { packet: WorldState; action(name: string, payload: Record<string, unknown>): Promise<void> };

const catalog = [...designs.values()];
const imageUrl = (key: string) => 'assets/online/housing-v3/' + key + '.webp';
const gold = (value: number) => value.toLocaleString('ja-JP') + ' G';
const node = <K extends keyof HTMLElementTagNameMap>(tag: K, cls: string, text = '') => {
  const element = document.createElement(tag);
  element.className = 'fs-' + cls;
  element.textContent = text;
  return element;
};
function image(key: string) {
  const img = node('img', 'image');
  img.alt = '';
  img.draggable = false;
  img.src = imageUrl(key);
  return img;
}
function button(cls: string, text: string, action: () => void) {
  const b = node('button', cls, text);
  b.type = 'button';
  b.onclick = action;
  return b;
}

// Use the same sprite bounds as the game, anchored at the bottom of the footprint.
function roomImage(d: typeof catalog[number]) {
  const img = image(d.key);
  const fit = () => {
    if (!img.naturalWidth || !img.naturalHeight) return;
    const bounds = furnitureBounds(d.key, { ...d, x: 0, y: 1 }, img.naturalWidth / img.naturalHeight);
    img.style.left = 100 * bounds.left / d.w + '%';
    img.style.top = 100 * (bounds.top - 1) / d.h + '%';
    img.style.width = 100 * bounds.width / d.w + '%';
    img.style.height = 100 * bounds.height / d.h + '%';
  };
  if (img.complete) fit();
  else img.onload = fit;
  return img;
}

export function mountFurnitureShop(root: HTMLElement, scene: Scene, close: () => void, back: () => void) {
  if (!scene.packet.house?.mine) { back(); return; }
  const home = scene.packet.house;
  const { width, height, tier } = home;
  const items = (): Furnishing[] => scene.packet.house?.furnishings ?? [];
  const balance = () => scene.packet.active?.gold ?? 0;
  let owned = false, selected = catalog[0].key, busy = false;
  let target: Point | undefined, hover: Point | undefined;
  const chosen = () => owned ? items().find(f => f.id === selected) : undefined;
  const design = () => designs.get(owned ? chosen()?.key ?? '' : selected);

  const previousLabel = root.getAttribute('aria-label');
  const previousTab = root.getAttribute('tabindex');
  const previousKey = root.onkeydown;
  function leaveShop() {
    if (busy) return;
    root.onkeydown = previousKey;
    root.classList.remove('furniture-shop');
    if (previousLabel == null) root.removeAttribute('aria-label');
    else root.setAttribute('aria-label', previousLabel);
    if (previousTab == null) root.removeAttribute('tabindex');
    else root.setAttribute('tabindex', previousTab);
    back();
  }
  root.classList.add('furniture-shop');
  root.setAttribute('aria-label', '水晶の家具店');
  root.tabIndex = -1;
  const bar = node('div', 'bar');
  const title = node('h2', 'title', '水晶の家具店');
  const wallet = node('span', 'wallet');
  const exit = button('close', '×', close);
  exit.setAttribute('aria-label', '閉じる');
  bar.append(image('crystal'), title, wallet, button('back', '‹ 入室設定', leaveShop), exit);
  const main = node('div', 'main');
  const left = node('div', 'room');
  const caption = node('div', 'caption');
  const stats = node('span', 'stats');
  caption.append(node('strong', 'home', home.name), stats);
  const frame = node('div', 'frame');
  const map = node('div', 'map');
  map.tabIndex = 0;
  map.setAttribute('role', 'group');
  map.setAttribute('aria-label', '室内図。マスを選択、または矢印キーで移動して配置位置を選べます。');
  map.style.setProperty('--room-ratio', String(width / height));
  map.style.setProperty('--tile-w', 100 / width + '%');
  map.style.setProperty('--tile-h', 100 / height + '%');
  map.style.backgroundImage = 'url(' + imageUrl('interior-' + (tier >= 9 ? 9 : tier >= 5 ? 5 : 1)) + ')';
  const contents = node('div', 'contents');
  const ghost = node('div', 'ghost');
  const people = node('div', 'people');
  let previousPlayers: WorldState['players'] | undefined;
  map.append(contents, node('div', 'grid'), ghost, people);
  frame.append(map);
  const hint = node('div', 'hint');
  hint.setAttribute('aria-live', 'polite');
  left.append(caption, frame, hint);
  const right = node('div', 'right');
  const tabs = node('nav', 'tabs');
  const browse = button('tab', '家具を買う', () => switchTab(false));
  const inventory = button('tab', '', () => switchTab(true));
  tabs.append(browse, inventory);
  const list = node('div', 'list');
  const controls = node('div', 'controls');
  const notice = node('div', 'notice');
  notice.setAttribute('role', 'status');
  right.append(tabs, list, controls, notice);
  main.append(left, right);
  root.replaceChildren(bar, main);

  const place = button('primary', 'ここに置く', () => {
    if (!target || !chosen()) return;
    const error = check(target);
    if (error) { message(error, true); return; }
    void run('place', { id: selected, ...target });
  });

  function message(text: string, error = false) {
    notice.textContent = text;
    notice.classList.toggle('fs-error', error);
  }

  function position(el: HTMLElement, x: number, y: number, w = 1, h = 1) {
    el.style.left = 100 * x / width + '%';
    el.style.top = 100 * y / height + '%';
    el.style.width = 100 * w / width + '%';
    el.style.height = 100 * h / height + '%';
    el.style.zIndex = String(y + h);
  }

  function renderMap() {
    contents.replaceChildren();
    for (const f of placedFurniture(scene.packet.house ?? home)) {
      const object = node('div', 'object');
      if (owned && f.id === selected) object.classList.add('fs-moving');
      position(object, f.x, f.y, f.w, f.h);
      object.append(roomImage(f));
      contents.append(object);
    }
    const d = design();
    ghost.replaceChildren(...(d ? [roomImage(d)] : []));
    preview();
  }

  function showPlayers() {
    if (previousPlayers === scene.packet.players) return;
    previousPlayers = scene.packet.players;
    people.replaceChildren();
    for (const p of previousPlayers) {
      const person = node('div', 'person');
      if (p.character_id === scene.packet.active?.id) person.classList.add('fs-self');
      position(person, p.x, p.y);
      people.append(person);
    }
  }

  function check(point: Point) {
    const h = scene.packet.house;
    const d = design();
    if (!h?.mine || h.id !== home.id || !d) return '家具を選んでください。';
    // A temporary, unplaced instance lets shoppers check the footprint before buying.
    const layout = owned ? h : { ...h, furnishings: [...items(), { id: 'preview', key: d.key, x: null, y: null }] };
    return placementError(layout, owned ? selected : 'preview', point.x, point.y, scene.packet.players);
  }

  function preview() {
    showPlayers();
    const d = design(), point = hover ?? target;
    ghost.hidden = !d || !point;
    let error = '';
    if (d && point) {
      position(ghost, point.x, point.y, d.w, d.h);
      error = check(point);
      ghost.classList.toggle('fs-blocked', !!error);
    }
    const f = chosen();
    place.disabled = !target || !!error || (target.x === f?.x && target.y === f?.y);
    hint.classList.toggle('fs-error', !!error);
    hint.textContent = error || (point && d
      ? (point.x + ', ' + point.y + '　' + (owned ? 'この位置に置けます' : '購入後にここに置けます'))
      : owned && d ? '室内図で置きたいマスを選んでください'
      : 'マスを選んで試し置きできます。配置済みの家具を選ぶと移動できます。');
  }

  function choose(id: string) {
    selected = id;
    target = hover = undefined;
    message('');
    for (const tile of list.querySelectorAll('button')) tile.setAttribute('aria-pressed', String(tile.dataset.id === id));
    renderMap();
    renderControls();
  }

  function switchTab(toOwned: boolean, id?: string) {
    owned = toOwned;
    selected = id ?? (owned ? items().find(f => f.x == null)?.id ?? items()[0]?.id ?? '' : catalog[0].key);
    target = hover = undefined;
    message('');
    render();
  }

  function renderControls() {
    controls.replaceChildren();
    const d = design(), f = chosen();
    if (!d) {
      controls.append(button('primary', '商品を見る', () => switchTab(false)));
      return;
    }
    const description = node('div', 'selection');
    description.append(node('strong', 'item-name', d.name), node('span', 'size', d.w + ' × ' + d.h + ' マス'));
    const actions = node('div', 'actions');
    if (owned) {
      if (f?.x != null) actions.append(button('store', '収納する', () => void run('store', { id: selected })));
      place.textContent = f?.x != null ? 'ここへ移動' : 'ここに置く';
      actions.append(place);
    } else {
      const buy = button('primary', gold(d.price) + ' で購入', confirmPurchase);
      if (items().length >= 100 || balance() < d.price) {
        buy.disabled = true;
        buy.textContent = items().length >= 100 ? '所持上限です' : '所持金が足りません';
      }
      actions.append(buy);
    }
    controls.append(description, actions);
  }

  function render() {
    wallet.textContent = gold(balance());
    stats.textContent = (width - 2) + ' × ' + (height - 2) + ' マス';
    inventory.textContent = '所持家具 ' + items().length + ' / 100';
    browse.setAttribute('aria-pressed', String(!owned));
    inventory.setAttribute('aria-pressed', String(owned));
    const rows = owned ? items() : catalog.map(d => ({ id: d.key, key: d.key, x: null, y: null }));
    list.replaceChildren();
    for (const f of rows) {
      const d = designs.get(f.key);
      if (!d) continue;
      const tile = button('tile', '', () => choose(f.id));
      tile.dataset.id = f.id;
      tile.setAttribute('aria-pressed', String(selected === f.id));
      const price = owned ? (f.x == null ? '収納中' : '配置中 ' + f.x + ', ' + f.y) : gold(d.price);
      tile.append(image(d.key), node('span', 'name', d.name), node('span', 'price', price));
      tile.title = d.name + '　' + d.w + ' × ' + d.h + ' マス';
      list.append(tile);
    }
    if (!rows.length) list.append(node('p', 'empty', '購入した家具はここに並びます。'));
    list.scrollTop = 0;
    const active = list.querySelector<HTMLElement>('[aria-pressed="true"]');
    if (active && active.offsetTop + active.offsetHeight > list.clientHeight) {
      list.scrollTop = active.offsetTop - (list.clientHeight - active.offsetHeight) / 2;
    }
    renderMap();
    renderControls();
  }

  function confirmPurchase() {
    const d = design();
    if (!d || busy || owned || root.querySelector('.fs-confirm')) return;
    const layer = node('div', 'confirm');
    const box = node('div', 'dialog');
    box.setAttribute('role', 'alertdialog');
    box.setAttribute('aria-label', '家具の購入確認');
    const cancel = () => {
      layer.remove();
      main.inert = bar.inert = false;
      controls.querySelector('button')?.focus();
    };
    const no = button('cancel', '戻る', cancel);
    const yes = button('primary', '購入する', () => { cancel(); void run('buy', { key: d.key }); });
    box.append(image(d.key), node('h3', 'confirm-title', d.name),
      node('p', 'sum', gold(d.price) + ' で購入しますか？'),
      node('p', 'remaining', '購入後の所持金　' + gold(balance() - d.price)), no, yes);
    layer.append(box);
    main.inert = bar.inert = true;
    root.append(layer);
    no.focus();
  }

  async function run(operation: 'buy' | 'store' | 'place', payload: Record<string, unknown>) {
    if (busy || !scene.packet.house?.mine || scene.packet.house.id !== home.id) return;
    const wasOwned = new Set(items().map(f => f.id));
    busy = bar.inert = main.inert = true;
    root.setAttribute('aria-busy', 'true');
    root.focus();
    message('保存しています…');
    try {
      await scene.action('house_furniture_' + operation, payload);
      if (!root.isConnected) return;
      if (!scene.packet.house?.mine || scene.packet.house.id !== home.id) { close(); return; }
      if (operation === 'buy') {
        const fresh = items().find(f => f.key === payload.key && !wasOwned.has(f.id));
        if (!fresh) throw new Error('購入結果を確認できません。所持家具をご確認ください。');
        owned = true;
        selected = fresh.id;
      } else {
        target = undefined;
      }
      hover = undefined;
      render();
      message(operation === 'buy' ? '購入しました。室内図で置き場所を選べます。'
        : operation === 'store' ? '家具を収納しました。' : '家具を配置しました。');
    } catch (e) {
      if (!root.isConnected) return;
      preview();
      message(e instanceof Error ? e.message : '通信を確認してもう一度お試しください。', true);
    } finally {
      busy = bar.inert = main.inert = false;
      root.removeAttribute('aria-busy');
    }
  }

  function cell(e: MouseEvent) {
    const bounds = map.getBoundingClientRect();
    return {
      x: Math.floor((e.clientX - bounds.left) * width / bounds.width),
      y: Math.floor((e.clientY - bounds.top) * height / bounds.height),
    };
  }
  map.onpointermove = event => {
    if (event.pointerType === 'touch' || target || !design()) return;
    const point = cell(event);
    if (hover?.x === point.x && hover.y === point.y) return;
    hover = point;
    preview();
  };
  map.onpointerleave = () => { if (hover) { hover = undefined; preview(); } };
  map.onclick = event => {
    const point = cell(event);
    const f = placedFurniture(scene.packet.house ?? home).find(f =>
      point.x >= f.x && point.y >= f.y && point.x < f.x + f.w && point.y < f.y + f.h);
    if (f && (!owned || f.id !== selected)) { switchTab(true, f.id); return; }
    if (!design()) return;
    hover = undefined;
    target = point;
    message('');
    preview();
  };
  root.onkeydown = event => {
    if (event.key === 'Tab') {
      const focusable = [...root.querySelectorAll<HTMLElement>('button:enabled, .fs-map')]
        .filter(el => !el.closest('[inert]'));
      const first = focusable[0], last = focusable[focusable.length - 1];
      if (busy || (event.shiftKey ? event.target === first || event.target === root : event.target === last)) {
        event.preventDefault();
        (event.shiftKey ? last : first)?.focus();
      }
    } else if (event.key === 'Escape') {
      event.preventDefault();
      event.stopPropagation();
      if (busy) return;
      const cancel = root.querySelector<HTMLButtonElement>('.fs-cancel');
      if (cancel) cancel.click();
      else if (target) { hover = target = undefined; preview(); }
      else leaveShop();
    } else if (event.target === map && event.key.startsWith('Arrow')) {
      event.stopPropagation();
      event.preventDefault();
      const f = chosen(), point = target ?? hover ?? { x: f?.x ?? Math.floor(width / 2), y: f?.y ?? Math.floor(height / 2) };
      const dx = Number(event.key === 'ArrowRight') - Number(event.key === 'ArrowLeft');
      const dy = Number(event.key === 'ArrowDown') - Number(event.key === 'ArrowUp');
      hover = undefined;
      target = { x: Math.max(1, Math.min(width - 2, point.x + dx)), y: Math.max(1, Math.min(height - 2, point.y + dy)) };
      preview();
    }
  };
  render();
  root.focus();
}
