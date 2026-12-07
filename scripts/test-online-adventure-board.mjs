import assert from 'node:assert/strict';
import {makeHousingDb} from './housing-test-db.mjs';

const {db,login,rpc:invoke}=await makeHousingDb();
const rpc=async(...args)=>{try{return await invoke(...args);}catch(error){error.called=String(args[0])+":"+current;throw error;}};
const ids=['11111111-1111-4111-8111-111111111111','22222222-2222-4222-8222-222222222222','33333333-3333-4333-8333-333333333333'];
const chars=[];
let current;
const as=async i=>{current=i;await login(ids[i]);};
const atBoard=()=>db.query('update online_presence set x=4,y=10 where user_id=$1',[ids[current]]);
const atCrystal=()=>db.query(`update online_adventure_members as member
 set x=case when member.floor=2 then 35 else crystal.x end,
     y=case when member.floor=2 then 69 else crystal.y+1 end
 from (select (prop->>'x')::int x,(prop->>'y')::int y
       from online_adventure_config c cross join jsonb_array_elements(c.data->'props') prop
       where c.id='floor1' and prop->>'id'='entry_crystal') crystal
 where member.character_id=$1 and member.finished_at is null`,[chars[current]]);
const returnToBoard=async()=>{await atCrystal();await rpc('room_return');await atBoard();};
const board=async()=>(await db.query('select online_adventure_board() value')).rows[0].value;

try{
 for(const [i,uid] of ids.entries()){
  await db.query('insert into auth.users values($1)',[uid]);
  await as(i);
  chars.push((await rpc('create_character',{name:`BoardQA${i}`,gender:'male'})).characters[0].id);
  await rpc('join',{character_id:chars[i]});
  await db.query('update online_presence set x=4,y=10 where user_id=$1',[uid]);
 }
 await as(0);
 const host=(await rpc('room_board_create',{name:'氷鐘堂の冒険',password:'frost'})).adventure;
 assert.equal(host.inside,true);
 await returnToBoard();
 await as(1);
 assert.equal((await board()).listings.length,0,'a saved adventure starts private');
 await assert.rejects(rpc('room_join',{room_id:host.id,password:'frost'}),/募集は終了/);
 const own=(await rpc('room_board_create')).adventure;
 assert.equal(own.inside,true,'creating without a form enters the dungeon');
 assert.equal(own.floor,1);
 assert.equal(own.name,'BoardQA1の冒険');
 const privateSave=(await board()).own;
 assert.equal(privateSave.locked,false);
 assert.equal(privateSave.goal,null);
 await returnToBoard();
 await db.query(`update online_adventure_rooms set snapshot=snapshot||'{"discovered":["entry","depth2"]}'::jsonb,
  status='cleared' where id=$1`,[host.id]);
 await as(0);
 await rpc('room_board_recruit',{goal:'boss',floor:2,vacancies:1});
 assert.equal((await board()).own.recruiting,true);
 await as(1);
 assert.deepEqual((await board()).listings,[{id:host.id,name:host.name,goal:'boss',floor:2,remaining:1,locked:true}]);
 await assert.rejects(rpc('room_board_join',{room_id:host.id,password:'wrong'}),/合言葉/);
 assert.equal((await board()).own.parked,false,'a failed join does not park the saved adventure');
 const invited=await rpc('room_board_join',{room_id:host.id,password:'frost'});
 assert.equal(invited.adventure.floor,2);
 assert.equal(invited.adventure.id,host.id);
 assert.equal(invited.adventure.inside,true);
 assert.equal((await board()).own.parked,true);
 assert.equal((await board()).guest.id,host.id);
 await assert.rejects(rpc('room_board_recruit',{name:'無効な変更',password:'',goal:'boss',floor:2,vacancies:1}),/部屋主/);
 await as(2);
 assert.equal((await board()).listings.length,0,'the last slot disappears when taken');
 await assert.rejects(rpc('room_board_join',{room_id:host.id,password:'frost'}),/募集は終了/);
 await as(0);
 await rpc('leave');
 await as(1);
 assert.equal((await rpc('poll')).adventure.id,host.id,'a guest stays in the room when the host disconnects');
 // A verified guest reward belongs to the character and survives leaving.
 await db.query('update online_characters set gold=gold+20 where id=$1',[chars[1]]);
 await atCrystal();
 const left=await rpc('room_board_leave');
 await atBoard();
 assert.equal(left.adventure.id,own.id);
 assert.equal(left.adventure.inside,false);
 assert.equal(left.active.gold,invited.active.gold+20);
 assert.equal((await board()).guest,null);
 assert.equal((await board()).own.parked,false);
 assert.equal((await board()).listings.length,0,'new guests pause while the host is away');
 assert.equal((await rpc('room_board_resume',{floor:1})).adventure.id,own.id);
 await returnToBoard();
 await as(0);
 await rpc('join',{character_id:chars[0]});
 await atBoard();
 assert.equal((await board()).own.recruiting,true);
 await as(1);
 assert.equal((await rpc('room_board_join',{room_id:host.id,password:'frost'})).adventure.id,host.id,'a former guest can rejoin');
 await atCrystal();
 await rpc('room_board_leave');
 await atBoard();
 await as(0);
 await rpc('room_board_recruit');
 await as(1);
 await assert.rejects(rpc('room_board_join',{room_id:host.id,password:'frost'}),/募集は終了/);
 await as(0);
 const invite={goal:'explore',floor:2,vacancies:1};
 await rpc('room_board_recruit',{...invite,name:'  氷の迷路へ  ',password:'north wind'});
 const published=(await board()).own;
 assert.equal(published.name,host.name,'publication leaves the saved room name intact');
 assert.equal(published.recruitName,'氷の迷路へ');
 assert.equal(published.maxFloor,2,'publication preserves discovered floors');
 await assert.rejects(rpc('room_board_recruit',{...invite,name:'あ'.repeat(31),password:''}),/募集名/);
 await assert.rejects(rpc('room_board_recruit',{...invite,name:'変更不可',password:'a'.repeat(65)}),/合言葉/);
 await as(1);
 assert.deepEqual((await board()).listings,[{id:host.id,name:'氷の迷路へ',goal:'explore',floor:2,remaining:1,locked:true}]);
 await assert.rejects(rpc('room_board_join',{room_id:host.id,password:'frost'}),/合言葉/);
 assert.equal((await rpc('room_board_join',{room_id:host.id,password:'north wind'})).adventure.id,host.id);
 assert.equal((await board()).guest.name,'氷の迷路へ');
 await as(0);
 await rpc('room_board_recruit');
 assert.equal((await board()).own.recruitName,null);
 await as(1);
 assert.equal((await board()).guest.id,host.id,'stopping recruitment keeps current guests');
 await atCrystal();
 await rpc('room_board_leave');
 await atBoard();
 await as(0);
 await rpc('room_board_recruit',{...invite,name:'',password:''});
 await as(1);
 assert.deepEqual((await board()).listings,[{id:host.id,name:'BoardQA0の冒険',goal:'explore',floor:2,remaining:1,locked:false}]);
 assert.equal((await rpc('room_board_join',{room_id:host.id})).adventure.id,host.id);
 await atCrystal();
 await rpc('room_board_leave');
 await atBoard();
 await as(0);
 await rpc('room_abandon');
 assert.equal((await board()).own,null,'the host can close the saved adventure after the guests leave');
 await as(1);
 assert.equal((await board()).own.id,own.id,'closing a hosted adventure preserves the guest save');
 console.log('PASS one-click private saves, optional names and passwords, legacy passwords, password and slot guards, floor-2 join, host disconnect, returning and rejoining');
}catch(error){
 console.error(error.called,error.message,(error.where??'').split('\n').slice(0,6).join('\n'),error.stack?.split('\n').find(l=>l.includes('test-online-adventure-board')));
 process.exitCode=1;
}finally{await db.close();}
