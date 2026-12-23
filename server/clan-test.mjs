import assert from 'node:assert/strict';
import {app,db,create,run} from './fixture.mjs';
try{
 const a=await create(1),b=await create(2);
 await a.join('solo');await b.join('solo');
 const {guild}=await a.world('guild_create',{name:'Clan'+run,flag:30});
 const call=(who,action,payload={})=>who.call('online_inbox',{action,payload});
 const pixels=Buffer.alloc(36864,123).toString('base64');
 const {crest}=await call(a,'crest_set',{guild:guild.id,pixels});
 assert.equal((await call(b,'crest_get',{crest})).pixels,pixels);
 assert.equal((await a.call('online_town_live',{after_message:0,after_hit:0})).players.find(p=>p.character_id===a.cid).guild_crest,crest);
 assert.equal((await a.call('online_town_metadata')).guild.crest,crest);
 await call(b,'crest_report',{crest});
 await assert.rejects(call(b,'admin_crest_remove',{crest}));
 await db.query('update online_profiles set super_account=true where user_id=$1',[b.uid]);
 assert((await call(b,'admin_crest_list')).some(c=>c.crest===crest&&c.reports===1));
 await call(b,'admin_crest_remove',{crest});
 assert.equal((await a.world('poll')).guild.crest,null);
 console.log('PASS real socket upload, metadata, town live, reporting, removal');
}finally{await app.close();await db.end()}
