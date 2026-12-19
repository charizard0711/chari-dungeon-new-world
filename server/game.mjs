import {motionEncoder} from './delta.mjs';
import {createServer} from 'node:http';
import {WebSocketServer} from 'ws';
import {Pool} from 'pg';
import {pathToFileURL} from 'node:url';

// Only the game procedures are callable. Neither query text nor identity comes from RPC arguments.
const calls={
 online_lobby_characters:[],online_town_metadata:[],online_adventure_board:[],online_combat_pulse:[],
 online_world:['action','payload'],online_town_commerce:['action','payload'],online_inbox:['action','payload'],
 online_friend_icons:['action','icon'],online_side_events:['action','payload'],
 online_dungeon_walk:['payload'],online_town_walk:['payload','after_message','after_hit'],
 online_town_live:['after_message','after_hit'],online_delete_character:['target_id','confirm_name'],
 online_session_poll:['known','town_only'],online_session_attack:['direction','known'],
 online_room_metadata:['known'],online_room_metadata_retry:['known'],online_room_frame:['known'],
 online_sanctuary:['cid','choice'],zero_lobby:['mode','target'],zero_village:['action','payload']
};
const statement=new Map(Object.entries(calls).map(([name,fields])=>[name,
 'select public.'+name+'('+fields.map((_,i)=>'$'+(i+1)).join(',')+') as result']));
const payload=(name,args)=>calls[name].map(k=>{
 const v=args[k]??(k==='payload'?{}:k==='target'?'':null);
 return k==='payload'||(name==='online_room_frame'&&k==='known')?JSON.stringify(v):v;
});
async function verify(token){
 const r=await fetch(new URL('/auth/v1/user',process.env.SUPABASE_URL),{
  headers:{apikey:process.env.SUPABASE_PUBLISHABLE_KEY,Authorization:'Bearer '+token},
  signal:AbortSignal.timeout(6000),redirect:'error'});
 if(!r.ok)throw Error('auth');
 const user=await r.json();
 if(!user.id||user.is_anonymous||user.role!=='authenticated')throw Error('auth');
 return {id:user.id,email:user.email,expires:JSON.parse(Buffer.from(token.split('.')[1],'base64url')).exp};
}
export async function start({port=8787,origin,authenticate=verify}){
 if(!origin)throw Error('GAME_ORIGIN required');
 const db=new Pool({max:10,connectionTimeoutMillis:3000,statement_timeout:6500,idleTimeoutMillis:20000});
 db.on('error',e=>console.error('idle db error',e.code));
 await db.query("select 'public.zero_touch()'::regprocedure");
 const server=createServer((req,res)=>{
  res.writeHead(req.url==='/health'?200:404,{'Content-Type':'text/plain'});res.end(req.url==='/health'?'ZERO':'');
 });
 const sockets=new WebSocketServer({noServer:true,maxPayload:65536,perMessageDeflate:{serverNoContextTakeover:true,clientNoContextTakeover:true,threshold:640,zlibDeflateOptions:{level:2}}});
 server.on('upgrade',(req,socket,head)=>{
  if(req.headers.origin!==origin||req.url!=='/game'||sockets.clients.size>=240)return socket.destroy();
  sockets.handleUpgrade(req,socket,head,ws=>sockets.emit('connection',ws));
 });
 const lanes=new Map();
 function schedule(room,task){
  if(!room)return task();
  const p=(lanes.get(room)??Promise.resolve()).then(task,task);
  lanes.set(room,p);
  return p.finally(()=>{if(lanes.get(room)===p)lanes.delete(room)});
 }
 sockets.on('connection',ws=>{
  const encode=motionEncoder();
  let room,stream=false;
  const timeout=setTimeout(()=>ws.close(4001),10000);
  let user,authenticating=false,expires,alive=true,count=0,windowAt=0,backlog=0,queue=Promise.resolve();
  ws.on('error',()=>ws.terminate());
  ws.on('pong',()=>alive=true);
  ws.check=()=>{if(!alive||(user&&Date.now()>=expires))return ws.terminate();alive=false;ws.ping()};
  ws.on('close',()=>clearTimeout(timeout));
  const send=value=>{if(ws.readyState===1)ws.send(JSON.stringify(value),{compress:!!value.motion||!!value.edits||!!value.data?.tokens})};
  async function run({id,name,args={}}){
   if(ws.readyState!==1)return;
   if(!Number.isSafeInteger(id)||!statement.has(name)||!args||typeof args!=='object'||Date.now()>=expires)return ws.close(4003);
   if(name==='zero_lobby'&&!['list','current'].includes(args.mode))return send({id,error:{message:'入場画面から選択してください。'}});
   let c;
   try{
    c=await db.connect();
    await c.query('begin;set local role authenticated');
    await c.query("select set_config('request.jwt.claim.sub',$1,true),set_config('request.jwt.claims',$2,true)",[user.id,JSON.stringify({sub:user.id,email:user.email,role:'authenticated',is_anonymous:false})]);
    if(name==='online_world'){
     if(/^house_|^housing_/.test(args.action)&&!['house_enter','house_exit'].includes(args.action))throw Error('disabled');
     if(args.action==='house_enter'){
      const {rows:[{id:house_id}]}=await c.query('select zero_home_prepare() id');
      args.payload={house_id};
     }
     if(args.action==='join'){
      const {mode,target,title='',password=''}=args.payload?.town??{};
      if(!['solo','public','join'].includes(mode)||typeof title!=='string'||typeof password!=='string')throw Error('invalid town');
      delete args.payload.town;
      await c.query("select set_config('zero.town_label',$1,true),set_config('zero.town_secret',$2,true)",[title,password]);
      await c.query("select set_config('zero.character',$1,true)",[args.payload.character_id]);
      await c.query(statement.get('zero_lobby'),[mode,target??'']);
     }
     if(args.action==='leave')await c.query(statement.get('zero_lobby'),['leave','']);
     if(['room_board_resume','room_board_create','room_board_join'].includes(args.action)){
      const {rows:[{result:board}]}=await c.query(statement.get('online_adventure_board'));
      if(board.guest&&(args.action!=='room_board_join'||board.guest.id!==args.payload?.room_id))
       await c.query(statement.get('online_world'),['room_board_leave','{}']);
     }
    }
    await c.query('select zero_touch()');
    if(name==='online_town_commerce'||(name==='online_world'&&['buy','gacha','repair_equipment','forge_scroll','appearance_hair','hair_change','sell'].includes(args.action))){
     if(!(await c.query("select zero_service_allowed() allowed")).rows[0].allowed)throw Object.assign(Error('施設は利用できません。'),{code:'P0001'});
     if(name==='online_world'&&args.action!=='sell')await c.query("select set_config('zero.purchase',$1,true)",[args.action]);
    }
    if(name==='online_world'&&args.action==='boss_test_warp'){
     // Hidden tabs pause game polls but still answer WebSocket pings.
     // Only use identities established by the gateway, never RPC payloads.
     const connected=[...sockets.clients].filter(s=>s.readyState===1&&s.expiresAt>Date.now()).map(s=>s.accountId);
     await c.query("select set_config('zero.warp_connected',$1,true)",[JSON.stringify(connected)]);
    }
    const {rows}=await c.query(statement.get(name),payload(name,args));
    if(name==='online_world'&&args.action==='join'&&rows[0].result)
     rows[0].result.village=(await c.query(statement.get('zero_lobby'),['current',''])).rows[0].result;
    await c.query('commit');
    const data=rows[0].result;
    if(data?.adventure?.inside)room=data.adventure.id;
    if(data?.roomId)room=data.roomId;
    if(stream&&name==='online_dungeon_walk'&&data?.snapshot&&!data.deferred){
     const packet=encode(id,data);
     if(packet.data)packet.motion=true;
     send(packet);
    }else send({id,data});
   }catch(e){
    if(c)await c.query('rollback').catch(()=>{c.release(true);c=null});
    if(e.code!=='P0001')console.error('RPC failed',name,e.code);
    send({id,error:{code:e.code,message:e.code==='P0001'?e.message:'ゲームサーバーで処理できませんでした。'}});
   }finally{c?.release()}
  }
  ws.on('message',async(raw,binary)=>{
   if(binary||ws.bufferedAmount>2097152)return ws.close(4008);
   let msg;try{msg=JSON.parse(raw)}catch{return ws.close(4003)}
   if(!msg||typeof msg!=='object')return ws.close(4003);
   if(!user){
    if(authenticating||typeof msg.token!=='string'||msg.token.length>8192)return ws.close(4001);
    authenticating=true;stream=msg.motion===1;
    try{
     const profile=await authenticate(msg.token);
     expires=Number(profile.expires)*1000;
     if(!Number.isFinite(expires)||expires<=Date.now())throw Error('expired');
     await db.query('insert into auth.users(id) values($1) on conflict do nothing',[profile.id]);
     user=profile;ws.accountId=user.id;ws.expiresAt=expires;clearTimeout(timeout);send({ready:true});
    }catch{ws.close(4001)}
    return;
   }
   if(Date.now()-windowAt>1000){count=0;windowAt=Date.now()}
   if(++count>48||++backlog>12)return ws.close(4008);
   queue=queue.then(()=>schedule(['online_dungeon_walk','online_room_frame','online_session_attack','online_combat_pulse'].includes(msg.name)?room:null,()=>run(msg))).catch(()=>ws.terminate()).finally(()=>backlog--);
  });
 });
 const beat=setInterval(()=>{for(const ws of sockets.clients)ws.check()},20000);
 await new Promise((resolve,reject)=>server.once('error',reject).listen(port,'127.0.0.1',resolve));
 return {port:server.address().port,close:async()=>{
  clearInterval(beat);for(const ws of sockets.clients)ws.terminate();sockets.close();server.close();await db.end();
 }};
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 if(!process.env.SUPABASE_URL?.startsWith('https://')||!process.env.SUPABASE_PUBLISHABLE_KEY)throw Error('Supabase Auth configuration missing');
 const app=await start({origin:process.env.GAME_ORIGIN});
 process.once('SIGTERM',()=>app.close());
}
