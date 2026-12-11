import { SIDE_EVENT_SHOP } from './sideEvents';
import './sideEventShop.css';

type ShopItem = typeof SIDE_EVENT_SHOP[number]['key'];

const element = <K extends keyof HTMLElementTagNameMap>(tag: K, text = '') => {
  const node = document.createElement(tag);
  if (text) node.textContent = text;
  return node;
};

export function openSideEventShop(
  getState: () => { gold: number; bought: readonly string[] },
  buy: (key: ShopItem) => Promise<string | undefined>,
  onClose: () => void,
) {
  const root = element('dialog');
  root.className = 'side-event-shop';
  root.setAttribute('role', 'dialog');
  root.setAttribute('aria-label', '迷宮の旅商人');
  const header = element('header');
  const close = element('button', '×');
  close.type = 'button';
  close.className = 'unified-modal-close';
  close.setAttribute('aria-label', '閉じる');
  close.onclick = () => root.close();
  header.append(element('h2', '迷宮の旅商人'), close);

  const content = element('div');
  content.className = 'side-event-stock';
  const balance = element('p');
  const list = element('ul');
  const notice = element('p');
  notice.setAttribute('role', 'status');
  content.append(balance, list, notice);
  root.append(header, content);
  let busy = false;
  const rows = SIDE_EVENT_SHOP.map(item => {
    const row = element('li');
    const art = element('img');
    art.src = 'assets/' + item.image;
    art.alt = '';
    const detail = element('div');
    detail.append(element('strong', item.name), element('p', item.description));
    const button = element('button');
    button.type = 'button';
    button.setAttribute('aria-label', item.name + 'を購入');
    button.onclick = async () => {
      if (busy) return;
      busy = true;
      refresh();
      try {
        const message = await buy(item.key);
        notice.textContent = message ?? '購入しました。';
      } catch (error) {
        notice.textContent = (error as Error).message;
      } finally {
        busy = false;
        refresh();
      }
    };
    row.append(art, detail, button);
    list.append(row);
    return { item, button };
  });

  function refresh() {
    const { gold, bought } = getState();
    balance.textContent = '所持金 ' + gold.toLocaleString('ja-JP') + ' G';
    for (const { item, button } of rows) {
      const sold = bought.includes(item.key);
      button.textContent = sold ? '購入済み' : item.price + ' G';
      button.disabled = busy || sold || gold < item.price;
    }
  }

  function destroy() {
    root.remove();
    onClose();
  }

  root.addEventListener('close', destroy, { once: true });
  document.body.append(root);
  refresh();
  root.showModal();
  return { destroy };
}
