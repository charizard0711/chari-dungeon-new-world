import fs from 'node:fs/promises';
if(process.env.PGHOST!=='127.0.0.1'||!['55483','15483'].includes(process.env.PGPORT)||process.env.PGUSER!=='zero_owner')throw Error('local fixture only');import assert from 'node:assert/strict';import pg from 'pg';import {execFileSync} from 'node:child_process';const {Client}=pg;
const admin=new Client();await admin.connect();
await admin.query("do $$begin if not exists(select from pg_roles where rolname='zero_schema') then create role zero_schema nologin;end if;end$$");
const name='zero_permission_'+Date.now();await admin.query('create database '+name+' owner zero_schema');await admin.end();
process.env.PGDATABASE=name;process.env.PGOPTIONS='-c role=zero_schema';
await import('../server/bootstrap.mjs');if(process.exitCode)throw Error('bootstrap failed');
delete process.env.PGOPTIONS;
const root=new Client();await root.connect();
const functions=['online_town_blocked(int,int)','zero_shop_near(text,int,int,int)','zero_home_shape(zero_towns)','zero_home_sync(uuid)','zero_home_prepare()','online_house_allowed(uuid,text)','online_house_blocked(int,int,jsonb)','online_furniture_at(text,int,int)'];

const {app,db,create}=await import('../server/fixture.mjs');
try{
 const a=await create(81);for(const f of functions)await root.query('alter function '+f+' owner to zero_owner');
 await assert.rejects(a.join('solo'),/42501/,'reproduce the previous production migration-owner failure');
 await root.query(await fs.readFile('server/village-expansion.sql','utf8'));
 assert.equal((await a.join('solo')).active.location,'town');
 const owners=await root.query("select count(*)::int n from pg_proc where oid=any($1::regprocedure[]) and pg_get_userbyid(proowner)<>'zero_schema'",[functions]);assert.equal(owners.rows[0].n,0);
 console.log('PASS: production ownership reproduced denied village entry, then repaired with private helpers owned by zero_schema');
}finally{await app.close();await db.end();await root.end()}
process.env.PGOPTIONS='';
execFileSync(process.execPath,['server/village-expansion-test.mjs'],{stdio:'inherit',env:process.env});
