import assert from 'node:assert/strict';
import { makeHousingDb } from './housing-test-db.mjs';

const {db, login, rpc} = await makeHousingDb();
const superUser = '11111111-1111-4111-8111-111111111111';
const regularUser = '22222222-2222-4222-8222-222222222222';
const claim = key => rpc('claim_item', {key, starred:false});
const elements = ['fire','ice','thunder','wind','water','dark','light'];

async function join(uid, name) {
 await db.query('insert into auth.users values($1)', [uid]);
 await login(uid);
 const id = (await rpc('create_character',{name,gender:'male'})).characters[0].id;
 await rpc('join',{character_id:id});
 return id;
}

try {
 const regular = await join(regularUser,'Regular Egg');
 await assert.rejects(claim('spirit-egg-fire'), /スーパー/);
 const admin = await join(superUser,'SUPER Egg');
 await db.query('update online_profiles set super_account=true where user_id=$1',[superUser]);
 await assert.rejects(claim('potion'), /スーパー/);
 await assert.rejects(claim('spirit-egg-earth'), /スーパー/);
 for (const element of elements) {
  const key = 'spirit-egg-'+element;
  const result = await claim(key);
  assert.equal(result.active.inventory[key],1,key);
  assert.equal(result.active.catalogUnlocked,false);
 }
 await db.query('update online_presence set x=4,y=10 where user_id=$1',[superUser]);
 await rpc('room_create',{name:'SUPER Egg Test'});
 assert.equal((await claim('spirit-egg-fire')).active.inventory['spirit-egg-fire'],2);
 assert.equal((await db.query('select count(*)::int count from online_spirit_reservations where element=$1 and character_id=$2',['fire',admin])).rows[0].count,1);
 await login(regularUser);
 assert.equal((await rpc('poll')).active.id,regular);
 assert.equal((await rpc('poll')).active.inventory['spirit-egg-fire'],undefined);
 console.log('PASS direct SUPER claims of all seven eggs without catalog unlock, plus ordinary account and item guards');
} finally { await db.close(); }
