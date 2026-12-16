import assert from 'node:assert/strict';
import {SessionBag} from '../src/online/sessionBag';

const initial={characters:[{id:'hero'},{id:'friend'}]} as any;
const packet=(bagToken:string,count?:number,id='hero')=>({
 bagToken,active:{id,hp:75,...(count===undefined?{}:{
  inventory:{potion:count},equipment:{},gear:{},instances:{},quickSlots:[],warehouse:{}
 })}
}) as any;
const session=new SessionBag();
assert.equal(session.restore(packet('v1'),initial),undefined);
const first=session.restore(packet('v1',3),initial)!;
first.active!.inventory.potion=9;
const pending=session.fork();
const second=session.restore(packet('v2',2),first)!;
assert.equal(second.active!.inventory.potion,2);
assert.equal(pending.restore(packet('v1'),first)!.active!.inventory.potion,3);
assert.equal(session.restore(packet('v2'),second)!.active!.inventory.potion,2);
assert.equal(second.characters[1].id,'friend');
assert.equal(session.restore(packet('v2',undefined,'other'),second),undefined);
assert.equal(session.token,null);
console.log('PASS versioned bag restoration, delayed polls, mutations and character isolation');