import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {makeHousingDb} from './housing-test-db.mjs';
import {soloRoom,quietSolo,previewStep,routeDuration,enemyLead} from '../src/online/soloMotion.ts';
const {db,login,rpc}=await makeHousingDb();
const users=[randomUUID(),randomUUID()];
let room;
try{
 const observe=async expected=>{
  await login(users[0]);
  const state=await rpc('poll');
  const frame=(await db.query("select online_room_frame('{}') as v")).rows[0].v;
  state.roomRoster=frame.roomRoster;
  assert.equal(soloRoom(state),expected);
  state.adventure.snapshot.enemies=[];
  state.adventure.snapshot.telegraphs=[];
  assert.equal(quietSolo(state),expected);
  state.adventure.snapshot.telegraphs.push({});
  assert.equal(quietSolo(state),false);
  state.adventure.snapshot.telegraphs=[];
  state.adventure.snapshot.enemies.push({...state.adventure,hp:1});
  assert.equal(quietSolo(state),false);
  delete state.roomRoster;
  assert.equal(soloRoom(state),false);
 };
 for(const [i,user] of users.entries()){
  await db.query('insert into auth.users values($1)',[user]);await login(user);
  const id=(await rpc('create_character',{name:'Solo'+i,gender:'male'})).characters[0].id;
  await rpc('join',{character_id:id});
  await db.query("update online_presence set x=4,y=10 where user_id=$1",[user]);
  if(!i)room=(await rpc('room_create',{name:'SoloQA'})).adventure.id;
  else await rpc('room_join',{room_id:room});
  await observe(!i);
 }
 await login(users[1]);
 await rpc('room_board_leave');
 await observe(true);
 for(const delay of [20,80,120,200,400]){
  let lead=0;
  for(let t=0;t<delay;t+=10)lead=previewStep(lead,10,48,150,true);
  const total=delay+routeDuration(150,48-lead,48,0);
  assert.ok(lead<=48*.88&&total<delay+150);
  console.log({delay,previous:delay+150,now:Math.round(total)});
 }
 assert.equal(enemyLead(200,200),0);
 assert.ok(enemyLead(100,200)<=.14);
 console.log('PASS solo -> multiplayer -> solo, combat safety, movement handoff');
}finally{await db.close()}
