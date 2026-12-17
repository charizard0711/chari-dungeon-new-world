import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {makeHousingDb} from './housing-test-db.mjs';
const {db,login,rpc}=await makeHousingDb({before:'202612170004'});
try {
 await db.exec("insert into auth.users values('10000000-0000-4000-8000-000000000000')");
 await login('10000000-0000-4000-8000-000000000000');
 const id=(await rpc('create_character',{name:'EggTest',gender:'male'})).characters[0].id;
 await db.query("update online_characters set spirit_element='fire',inventory=inventory||'{\"spirit-egg-fire\":1}'::jsonb where id=$1",[id]);
 await db.exec(await readFile('supabase/migrations/202612170004_online_passive_eggs.sql','utf8'));
 const read=async()=> (await db.query("select spirit_element,inventory->'spirit-egg-fire' qty,online_spirit_damage(100,online_egg_affinity(inventory),'fire') resist,online_spirit_damage(100,online_egg_affinity(inventory),'water') weak from online_characters where id=$1",[id])).rows[0];
 assert.deepEqual(await read(),{spirit_element:null,qty:2,resist:80,weak:120});
 await db.query("update online_characters set inventory=inventory||'{\"spirit-egg-water\":1}'::jsonb where id=$1",[id]);
 assert.equal((await read()).weak,100);
 await db.query("update online_characters set inventory='{}' where id=$1",[id]);
 assert.deepEqual(await read(),{spirit_element:null,qty:null,resist:100,weak:100});
 console.log('PASS migration, duplicate, cancellation and removal');
} finally {await db.close()}
