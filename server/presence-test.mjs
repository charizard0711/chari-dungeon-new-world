import assert from 'node:assert/strict';
import {db,app,create,run} from './fixture.mjs';
try {
 const a=await create(6),b=await create(7);
 await a.join('public');
 await a.call('zero_village',{action:'save',payload:{access:'public',capacity:4,offline:true,facilities:true,title:'水辺',intro:'',password:'鍵'}});
 const room=(await b.call('zero_lobby',{mode:'list'})).find(t=>t.host==='Z'+run+'6');
 const visit=()=>b.join('join',room.id);
 const other=await visit();
 const poll=()=>a.world('poll');
 assert((await poll()).players.some(p=>p.character_id===b.cid));
 await a.world('friend_request',{name:other.active.name});
 await b.world('friend_accept',{id:(await b.world('poll')).friends[0].id});
 await a.world('guild_create',{name:'G'+run,description:'QA',flag:1});
 await b.world('guild_request_join',{name:'G'+run});
 await a.world('guild_accept',{id:(await poll()).guildRequests[0].id});
 await b.world('leave');
 const online=async()=>{const s=await poll();return [s.friends[0]?.online,s.guild.members.find(p=>p.name===other.active.name)?.online]};
 assert.deepEqual(await online(),[false,false]);
 await visit();assert.deepEqual(await online(),[true,true]);
 const rid=(await a.world('room_board_create')).adventure.id;
 await a.world('room_board_recruit',{floor:1,goal:'explore',vacancies:3});
 await b.world('room_board_join',{room_id:rid});
 assert((await poll()).adventure.members.some(p=>p.inside&&p.name===other.active.name));
 console.log('PASS room, friend, guild and dungeon presence');
}finally{await app.close();await db.end()}