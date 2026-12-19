import {IS_MOBILE} from './layout';
import './movementPad.css';

type PadMode = 'auto' | 'show' | 'hide';
const storageKey = 'zero.movementPad.v1';
let mode:PadMode = 'auto';
try {
  const saved = localStorage.getItem(storageKey);
  if (saved === 'show' || saved === 'hide') mode = saved;
} catch { /* Private browsing may block storage. */ }

export function showMovementPad() {
  if (mode !== 'auto') return mode === 'show';
  // A touchscreen alone does not make a mouse-first laptop a tablet.
  const ua = navigator.userAgent;
  if (/Android|iPhone|iPad|iPod/.test(ua) ||
      (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)) return true;
  if (/Windows NT|Macintosh|X11/.test(ua)) return false;
  return matchMedia('(pointer: coarse)').matches;
}

export function movementPadSetting(apply?:()=>void) {
  const row = document.createElement('div');
  row.className = 'movement-pad-setting';
  const label = IS_MOBILE ? '移動スティック' : '仮想十字キー';
  row.setAttribute('role','group');
  row.setAttribute('aria-label',label);
  const title = document.createElement('span');
  title.textContent=label;
  row.append(title);
  const sync = () => {
    for (const b of row.querySelectorAll('button')) b.setAttribute('aria-pressed',String(b.value===mode));
  };
  for (const [value,text] of [['auto','自動'],['show','表示'],['hide','非表示']] as const) {
    const button = document.createElement('button');
    button.type='button';
    button.value=value;
    button.textContent=text;
    button.onclick=()=>{
      mode=value;
      try { localStorage.setItem(storageKey,mode); } catch { /* Retain session choice. */ }
      sync();
      apply?.();
    };
    row.append(button);
  }
  sync();
  return row;
}
