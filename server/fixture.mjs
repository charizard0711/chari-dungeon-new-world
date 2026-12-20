import {motionDecoder} from '../src/online/motionStream.ts';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {once} from 'node:events';
import {WebSocket} from 'ws';
import {Client} from 'pg';
import {start} from './game.mjs';
if(process.env.PGHOST!=='127.0.0.1'||!['55483','15483'].includes(process.env.PGPORT)||process.env.PGUSER!=='zero_owner')throw Error('local fixture only');
export const db=new Client();await db.connect();
export const origin='http://127.0.0.1:5520', tokens=new Map();
export function issueToken(){const token=randomUUID();tokens.set(token,randomUUID());return token}
process.env.PGOPTIONS='-c role=zero_gateway';
export const app=await start({origin,port:0,authenticate:async t=>{if(!tokens.has(t))throw Error();return {id:tokens.get(t),expires:Date.now()/1000+600}}});
export const run=randomUUID().slice(0,5);
export const received=()=>usersBytes.reduce((n,s)=>n+s.bytesRead,0);
const usersBytes=[];
let id=0;
export async function create(i){
 const uid=randomUUID(),token=randomUUID();tokens.set(token,uid);
 const ws=new WebSocket('ws://127.0.0.1:'+app.port+'/game',{origin});
 await once(ws,'open');
 const decode=motionDecoder();ws.send(JSON.stringify({token,motion:1}));assert(JSON.parse((await once(ws,'message'))[0]).ready);
 // The net socket is test instrumentation only; count compressed wire bytes.
 usersBytes.push(ws._socket);
 const call=async(name,args={})=>{
  const seq=++id;
  ws.send(JSON.stringify({id:seq,name,args}));
  const reply=decode(JSON.parse((await once(ws,'message'))[0]));assert.equal(reply.id,seq);
  if(reply.error)throw Error(name+' '+(args.action||'')+' '+JSON.stringify(reply.error));
  return reply.data;
 };
 const world=(action,payload={})=>call('online_world',{action,payload});
 const s=await world('create_character',{name:'Z'+run+i,gender:i%2?'male':'female'});
 const cid=s.characters[0].id;
 const join=(mode,target,title,password)=>world('join',{character_id:cid,town:{mode,target,title,password}});
 return {uid,ws,call,world,join,cid};
}
