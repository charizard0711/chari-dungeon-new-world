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
  const resistance = node('dd', '×0.8', 'spirit-resistance');
  const weakness = node('dd', '×1.2', 'spirit-weakness');
  effects.append(node('dt', `${egg.label}属性の被ダメージ`), resistance,
    node('dt', `${SPIRIT_EGGS[egg.weakness].label}属性の被ダメージ`), weakness);
  return effects;
}
