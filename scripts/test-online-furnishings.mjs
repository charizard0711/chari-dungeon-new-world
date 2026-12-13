// Run with node scripts/test-online-furnishings.mjs. Every request targets a fresh in-memory DB.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {makeHousingDb} from './housing-test-db.mjs';

const catalog=JSON.parse(readFileSync('src/online/furnishings.json','utf8'));
const {db,login,rpc}=await makeHousingDb();
const users=[1,2,3].map(i=>i+'1111111-1111-4111-8111-111111111111');
const chars=[];
const [owner,friend,other]=users;
const run=(q,...params)=>db.query(q,params);
const rows=async(...args)=>(await run(...args)).rows;
const near=async(uid,x,y)=>run('update online_presence set x=$2,y=$3 where user_id=$1',uid,x,y);
const position=(i,x,y)=>run("update online_house_visits set x=$2,y=$3 where character_id=$1",chars[i],x,y);
const buy=(key,extra={})=>rpc('house_furniture_buy',{key,...extra});
const place=(id,x,y)=>rpc('house_furniture_place',{id,x,y});
const store=id=>rpc('house_furniture_store',{id});
const enter=async(uid,id='north-1')=>{
 await login(uid);
 const [{data:h}]=await rows('select data from online_house_catalog where id=$1',id);
 await near(uid,h.doorX,h.doorY+1);
 return rpc('house_enter',{house_id:id});
};
const buyHouse=async(uid,id='north-1')=>{
 await login(uid);
 await near(uid,7,4);
 return rpc('house_buy',{house_id:id});
};
const step=async(uid,x,y)=>{
 await run("update online_presence set moved_at='epoch' where user_id=$1",uid);
 return rpc('move',{x,y});
};
try{
 const dbCatalog=await rows('select key,price,w,h from online_furnishing_catalog order by key');
 assert.equal(catalog.length,16);
 assert.deepEqual(dbCatalog,catalog.map(({key,price,w,h})=>({key,price,w,h})).sort((a,b)=>a.key.localeCompare(b.key)));
 for(const role of ['anon','authenticated']){
  for(const table of ['online_furnishings','online_furnishing_catalog']){
   const [{access}]=await rows("select has_table_privilege($1::name,$2::text,'SELECT,INSERT,UPDATE,DELETE') as access",role,table);
   assert.equal(access,false);
  }
  const privs=await rows(`select proname from pg_proc where proname in
   ('online_store_sold_house','online_furniture_at','online_furnished_floor','online_edit_furnishings','online_world_pre_gardens')
   and has_function_privilege($1::name,oid,'EXECUTE')`,role);
  assert.deepEqual(privs,[]);
 }

 for(const [i,uid] of users.entries()){
  await run('insert into auth.users values($1)',uid);
  await login(uid);
  const character=(await rpc('create_character',{name:'Room '+i,gender:'male'})).characters[0];
  chars.push(character.id);
  await rpc('join',{character_id:character.id});
  await run('update online_characters set gold=20000000 where id=$1',character.id);
 }
 await buyHouse(owner);
 await assert.rejects(()=>buy('tea'),/自分の家/);
 const first=(await enter(owner)).house;
 assert.deepEqual(first.furnishings,[]);
 assert.equal(first.width,10);
 assert.equal(first.height,9);
 await assert.rejects(()=>buy('tea'),/水晶/);
 await position(0,7,3);
 await rpc('house_settings',{allow_friends:true});
 await run("insert into online_friendships(requester,recipient,status) values($1,$2,'accepted'),($1,$3,'accepted')",owner,friend,other);
 await assert.rejects(()=>buy('unknown'),/購入する家具/);
 await run('update online_characters set gold=549 where id=$1',chars[0]);
 await assert.rejects(()=>buy('stool',{price:0}),/所持金/);
 assert.equal((await rpc('poll')).active.gold,549);
 await run('update online_characters set gold=20000000 where id=$1',chars[0]);
 let gold=20000000;
 const ids={};
 for(const {key,price} of catalog){
  const s=await buy(key,{price:0,x:2,y:2,character_id:chars[1]});
  gold-=price;
  assert.equal(s.active.gold,gold,key);
  const item=s.house.furnishings.at(-1);
  assert.deepEqual(item,{id:item.id,key,x:null,y:null});
  ids[key]=item.id;
 }
 const duplicate=(await buy('stool')).house.furnishings.at(-1);
 assert.notEqual(duplicate.id,ids.stool);
 assert.equal((await rpc('poll')).house.furnishings.length,17);

 // Every protected coordinate and the entire footprint are validated, including malformed RPCs.
 for(const [x,y] of [[1,1],[3,2],[7,2],[7,3],[5,6],[5,7],[9,1],[8,8],[6,5],[1,6]]){
  await assert.rejects(()=>place(ids.stool,x,y),/家具・入口/);
 }
 for(const x of [null,undefined,2.1,"3",0,123456789,{},false]){
  await assert.rejects(()=>place(ids.stool,x,3),/室内のマス/);
 }
 await assert.rejects(()=>place('unknown',5,1),/所持している/);
 await assert.rejects(()=>place(ids.fountain,8,5),/家具・入口/);
 await assert.rejects(()=>place(ids.fountain,7,3),/家具・入口/);
 await assert.rejects(()=>place(ids.couch,6,3),/家具・入口/);
 await position(0,6,3);
 await assert.rejects(()=>place(ids.tea,5,3),/人が/);
 const original=(await place(ids.fountain,7,5)).house.furnishings.find(f=>f.key==='fountain');
 assert.deepEqual(original,{key:'fountain',id:ids.fountain,x:7,y:5});
 await assert.rejects(()=>place(ids.stool,8,6),/重なって/);
 await place(ids.stool,4,5);
 await assert.rejects(()=>place(ids.stool,1,5),/通り道/);
 assert.equal((await rpc('poll')).house.furnishings.find(f=>f.id===ids.stool).x,4);
 await place(ids.stool,4,6);

 // With the entry and door occupied, joining must find another reachable free tile.
 const guest=(await enter(friend)).house;
 assert.equal(guest.mine,false);
 assert.deepEqual(guest.furnishings.map(f=>f.key).sort(),['fountain','stool']);
 await position(1,5,7);
 await position(0,5,6);
 const guest2=(await enter(other)).house;
 assert.equal(guest2.furnishings.length,2);
 assert.notDeepEqual([guest2.x,guest2.y],[4,6]);
 await rpc('house_exit');
 await login(friend);
 for(const attempt of [()=>buy('tea'),()=>place(ids.stool,2,5),()=>store(ids.stool)]){
  await assert.rejects(attempt,/自分の家/);
 }
 await position(1,8,7);
 await assert.rejects(()=>step(friend,8,6),/移動/);
 await login(owner);
 await assert.rejects(()=>place(ids.stool,8,7),/人が/);
 await place(ids.stool,3,5);
 await place(ids.fountain,7,6).then(()=>assert.fail('must not cover a guest'),e=>assert.match(e.message,/人が/));
 await store(ids.fountain);
 await login(friend);
 const after=(await rpc('poll')).house;
 assert.deepEqual(after.furnishings,[{id:ids.stool,key:'stool',x:3,y:5}]);
 assert.equal((await step(friend,8,6)).house.y,6);
 await login(owner);
 await rpc('house_exit');
 const saved=(await enter(owner)).house;
 assert.equal(saved.furnishings.length,17);
 assert.deepEqual(saved.furnishings.filter(f=>f.x!==null),after.furnishings);
 await rpc('house_exit');
 await near(owner,7,4);
 await rpc('house_sell',{house_id:'north-1'});
 await login(friend);
 assert.equal((await rpc('poll')).house,null);
 await buyHouse(friend);
 assert.deepEqual((await enter(friend)).house.furnishings,[]);
 await assert.rejects(()=>store(ids.stool),/所持している/);
 await buyHouse(owner,'north-9');
 const next=(await enter(owner,'north-9')).house;
 assert.equal(next.furnishings.length,17);
 assert.ok(next.furnishings.every(f=>f.x===null&&f.y===null));
 await place(ids.fountain,6,4);
 await position(0,next.width-3,3);
 await run("insert into online_furnishings(character_id,key) select $1,'stool' from generate_series(1,83)",chars[0]);
 const beforeCap=(await rpc('poll')).active.gold;
 await assert.rejects(()=>buy('stool'),/100個/);
 assert.equal((await rpc('poll')).active.gold,beforeCap);
 console.log('PASS 16 furniture SKUs, ownership, catalog prices, collision/paths, storage, three players, resale, permissions and cap.');
}finally{
 await db.close();
}
