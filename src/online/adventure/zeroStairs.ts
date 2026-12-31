import {ZERO_FLOOR} from './floorLabels';

export type ZeroChoice = 'zero' | 'town';

export function openZeroStairs(onClose: (choice?: ZeroChoice) => void) {
 const modal = document.createElement('dialog');
 modal.className = 'zero-stair-choice';
 modal.setAttribute('aria-labelledby', 'zero-stair-title');
 const heading = document.createElement('h2');
 heading.id = 'zero-stair-title';
 heading.textContent = '零層・時の還る海';
 const prompt = document.createElement('p');
 prompt.textContent = '階段の先から、逆さに響く鐘の音が聞こえる。';
 const actions = document.createElement('div');
 const button = (label: string, choice?: ZeroChoice) => {
  const b = document.createElement('button');
  b.type = 'button';
  b.textContent = label;
  b.onclick = () => modal.close(choice ?? '');
  return b;
 };
 const close = button('×');
 close.setAttribute('aria-label','閉じる');
 close.className = 'unified-modal-close';
 const enter = button('零層へ進む', 'zero');
 enter.autofocus = true;
 actions.append(enter, button('町へ戻る', 'town'));
 modal.append(heading, prompt, actions, close);
 function destroy() {
  modal.removeEventListener('close', finish);
  modal.remove();
 }
 function finish() {
  destroy();
  const result = modal.returnValue;
  onClose(result === 'zero' || result === 'town' ? result : undefined);
 }
 modal.addEventListener('close', finish);
 document.body.append(modal);
 modal.showModal();
 return destroy;
}

export function zeroDestinationPayload(choice: ZeroChoice) {
 return choice === 'zero' ? {id:'origin_exit', nextFloor:ZERO_FLOOR} : {id:'origin_exit'};
}
