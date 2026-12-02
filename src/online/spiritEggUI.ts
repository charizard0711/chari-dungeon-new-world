import { SPIRIT_EGGS, type SpiritElement } from './spiritEggs';
import './spiritEggUI.css';

type Egg = (typeof SPIRIT_EGGS)[SpiritElement];

const node = <K extends keyof HTMLElementTagNameMap>(tag: K, text = '', className = '') => {
  const element = document.createElement(tag);
  element.textContent = text;
  element.className = className;
  return element;
};

export function spiritEggImage(egg: Egg) {
  const image = node('img');
  image.src = egg.asset;
  image.alt = '';
  image.draggable = false;
  return image;
}

export function spiritEggPicture(egg: Egg) {
  const frame = node('span', '', 'spirit-egg-picture spirit-egg-icon');
  frame.append(spiritEggImage(egg));
  return frame;
}

export function spiritDamageEffects(egg: Egg) {
  const effects = node('dl', '', 'spirit-damage-effects');
  const resistance = node('dd', '−90%', 'spirit-resistance');
  const weakness = node('dd', '×3', 'spirit-weakness');
  effects.append(node('dt', `${egg.label}属性の被ダメージ`), resistance,
    node('dt', `${SPIRIT_EGGS[egg.weakness].label}属性の被ダメージ`), weakness);
  return effects;
}

export function mountSpiritEggConfirmation(opened: () => void, closed: () => void) {
  const dialog = node('dialog', '', 'spirit-egg-dialog');
  dialog.setAttribute('aria-labelledby', 'zero-spirit-egg-title');
  dialog.setAttribute('aria-describedby', 'zero-spirit-egg-warning');
  const title = node('h2', '精霊の刻印');
  title.id = 'zero-spirit-egg-title';
  const body = node('div', '', 'spirit-confirm-body');
  const preview = node('section', '', 'spirit-confirm-preview');
  const warning = node('p', '', 'spirit-confirm-warning');
  warning.id = 'zero-spirit-egg-warning';
  const status = node('p', '', 'spirit-confirm-status');
  status.setAttribute('role', 'status');
  status.hidden = true;
  const actions = node('div', '', 'spirit-confirm-actions');
  const cancel = node('button', 'キャンセル'), confirm = node('button', '', 'spirit-confirm-submit');
  cancel.type = confirm.type = 'button';
  actions.append(cancel, confirm);
  body.append(preview, warning, status, actions);
  dialog.append(title, body);
  document.body.append(dialog);

  let pending = false, active = true;
  let commit: (() => Promise<string | undefined>) | undefined;
  cancel.onclick = () => dialog.close();
  dialog.addEventListener('cancel', event => { if (pending) event.preventDefault(); });
  dialog.addEventListener('keydown', event => event.stopPropagation());
  dialog.addEventListener('close', () => {
    commit = undefined;
    if (active) closed();
  });
  confirm.onclick = async () => {
    if (!commit || pending) return;
    pending = cancel.disabled = confirm.disabled = true;
    status.hidden = false;
    status.textContent = '刻印しています…';
    let message: string | undefined;
    try {
      message = await commit();
    } catch (error) {
      message = (error as Error).message;
    } finally {
      pending = cancel.disabled = confirm.disabled = false;
    }
    if (!active || !dialog.open) return;
    if (message) {
      status.textContent = message;
      cancel.focus();
    } else dialog.close();
  };

  return {
    get visible() { return dialog.open; },
    open(egg: Egg, element: SpiritElement, previous: Egg | undefined, apply: () => Promise<string | undefined>) {
      if (dialog.open) return;
      const stats = node('div');
      const change = previous ? `${previous.label}の刻印 → ${egg.label}の刻印` : `${egg.label}の刻印`;
      stats.append(node('h3', egg.name), node('p', change), spiritDamageEffects(egg));
      preview.replaceChildren(spiritEggPicture(egg), stats);
      dialog.dataset.element = element;
      warning.textContent = previous
        ? '卵を1個使い、今の刻印を上書きします。元の刻印に戻すには、その属性の卵が必要です。'
        : '卵を1個使い、キャラクターに刻印を残します。別の精霊の卵を使うと上書きできます。';
      status.hidden = true;
      status.textContent = '';
      confirm.textContent = previous ? '上書きして刻印する' : '卵を使って刻印する';
      commit = apply;
      opened();
      dialog.showModal();
      cancel.focus();
    },
    destroy() {
      active = false;
      if (dialog.open) dialog.close();
      dialog.remove();
    },
  };
}
