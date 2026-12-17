import {makeHousingDb} from './housing-test-db.mjs';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
const migration='202612170005_online_race.sql';
const {db,login,rpc}=await makeHousingDb({before:migration});
try{
 const legacy='22222222-2222-4222-8222-222222222222';
 await db.query('insert into auth.users values ($1)',[legacy]);await login(legacy);
 const old=(await rpc('create_character',{name:'Legacy',gender:'female',hair_color:'blue'})).characters[0];
 await db.exec(await readFile('supabase/migrations/'+migration,'utf8'));
 const migrated=(await rpc('join',{character_id:old.id})).active;
 assert.equal(migrated.race,'human');
 assert.equal(migrated.hair_color,old.hair_color);
 for(const [i,race] of ['human','drake','lunar','prism','shade'].entries()){
  const uid='11111111-1111-4111-8111-11111111111'+i;
  await db.query('insert into auth.users values ($1)',[uid]);await login(uid);
  const state=await rpc('create_character',{name:'Hero'+i,gender:i%2?'male':'female',...(i?{race}:{})});
  const c=state.characters[0];
  assert.equal(c.race,race);
  const s=await rpc('join',{character_id:c.id});
  assert.equal(s.active.race,race);
  assert.equal(s.players.find(p=>p.character_id===c.id).race,race);
  const lobby=await db.query('select online_lobby_characters() as list');
  assert.equal(lobby.rows[0].list[0].race,race);
 }
 await assert.rejects(rpc('create_character',{name:'Invalid',gender:'male',race:'invalid'}),/race/);
 console.log('PASS character creation, lobby, town, invalid race');
}finally{await db.close()}
