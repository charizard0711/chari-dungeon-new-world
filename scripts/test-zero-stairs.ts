// Exercise both destinations and stale/closed dialogs without a browser or sound.
import assert from 'node:assert/strict';
import {floorName,floorBadge,elementalDestination,ZERO_FLOOR,ORIGIN_FLOOR} from '../src/online/adventure/floorLabels';
import {openZeroStairs,zeroDestinationPayload,type ZeroChoice} from '../src/online/adventure/zeroStairs';
import {translateTo,LANGUAGES} from '../src/localeCore';

assert.equal(floorName(ZERO_FLOOR),'零層');
assert.equal(floorName(ORIGIN_FLOOR),'第100層');
assert.equal(floorBadge(ZERO_FLOOR),'0F');
assert.equal(floorBadge(ORIGIN_FLOOR),'100F');
assert.equal(elementalDestination(99,100,'町'),'第100層へ');
assert.equal(elementalDestination(100,101,'町'),'零層へ');
assert.equal(elementalDestination(100,undefined,'町'),'町へ');
assert.equal(elementalDestination(101,undefined,'町'),'町へ');
assert.deepEqual(zeroDestinationPayload('zero'),{id:'origin_exit',nextFloor:101});
assert.deepEqual(zeroDestinationPayload('town'),{id:'origin_exit'});

class NodeStub extends EventTarget {
 children:NodeStub[]=[];
 returnValue='';
 textContent='';
 removed=false;
 onclick?:()=>void;
 setAttribute(){}
 append(...nodes:NodeStub[]){this.children.push(...nodes);}
 remove(){this.removed=true;}
 close(value=''){this.returnValue=value;this.dispatchEvent(new Event('close'));}
 showModal(){}
}
const body=new NodeStub();
Object.assign(globalThis,{document:{body,createElement:()=>new NodeStub()}});
for(const action of ['zero','town','cancel','escape','shutdown'] as const){
 const choices:(ZeroChoice|undefined)[]=[];
 const destroy=openZeroStairs(c=>choices.push(c));
 const dialog=body.children.at(-1)!;
 const [title,story,buttons,close]=dialog.children;
 const [advance,leave]=buttons.children;
 for(const el of [title,story,advance,leave]){
  for(const lang of LANGUAGES)if(lang!=='ja')assert.notEqual(translateTo(el.textContent,lang),el.textContent);
 }
 if(action==='zero')advance.onclick!();
 if(action==='town')leave.onclick!();
 if(action==='cancel')close.onclick!();
 if(action==='escape')dialog.close();
 if(action==='shutdown')destroy();
 dialog.close('zero');
 assert.equal(dialog.removed,true);
 assert.deepEqual(choices,action==='shutdown'?[]:[action==='zero'||action==='town'?action:undefined]);
}
console.log('PASS Floor Zero choice, town return, cancel, escape, shutdown and translated labels');
