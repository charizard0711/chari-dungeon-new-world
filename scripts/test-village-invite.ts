import assert from 'node:assert/strict';
import {isVillageInvite} from '../src/online/villageInvite';

const invite={id:'invite',name:'テスト冒険者',kind:'dungeon',target:'room',ms:29999.5};
assert.ok(isVillageInvite(invite));
assert.ok(isVillageInvite({...invite,kind:'village',ms:1}));
for(const data of [null,undefined,{}, {departed:true},{...invite,departed:true},
 {...invite,kind:'other'}, {...invite,id:''}, {...invite,target:null}, {...invite,name:' '},
 ...[0,-1,undefined,null,NaN,Infinity,'100'].map(ms=>({...invite,ms}))]){
 assert.equal(isVillageInvite(data),false);
}
console.log('PASS village and dungeon invites, departure events, malformed and expired messages');
