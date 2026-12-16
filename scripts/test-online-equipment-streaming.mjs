import fs from 'node:fs/promises';import {tsImport} from 'tsx/esm/api';import assert from 'node:assert/strict';import {EventEmitter} from 'node:events';
const {configureLazyEquipmentArt,requestEquipmentArt}=await tsImport('../src/lazyEquipmentArt.ts',import.meta.url);
const textures=new EventEmitter(),map=new Map(),queued=[];textures.exists=k=>map.has(k);textures.get=k=>map.get(k);textures.remove=k=>map.delete(k);textures.renameTexture=(a,b)=>{map.set(b,map.get(a));map.delete(a);};
const placeholder={getSourceImage:()=>({tagName:'CANVAS'}),has:f=>String(f)==='3'},real={getSourceImage:()=>({tagName:'IMG',src:'/actual.png'}),has:f=>String(f)==='3'};map.set('held_s_guard',placeholder);
const image={active:true,texture:{key:'held_s_guard'},frame:{name:'3'},displayWidth:23,displayHeight:23,setTexture(k,f){this.texture={key:k};this.frame={name:f};return this;},setDisplaySize(w,h){this.displayWidth=w;this.displayHeight=h;return this;}};
const load=new EventEmitter();load.image=(...args)=>queued.push(['image',...args]);load.spritesheet=(...args)=>queued.push(['spritesheet',...args]);load.start=()=>{};
const scene={sys:{settings:{key:'OnlineTownScene'}},load,children:{list:[image]},events:new EventEmitter()};const manifest=[{key:'held_s_guard',kind:'spritesheet',path:'actual.png',config:{frameWidth:64,frameHeight:64}}];const game={textures,registry:{get:()=>manifest},scene:{getScenes:()=>[scene]}};configureLazyEquipmentArt(game);
requestEquipmentArt('held_s_guard');requestEquipmentArt('held_s_guard');assert.equal(queued.length,1);assert.equal(queued[0][0],'spritesheet');assert.equal(map.get('held_s_guard'),placeholder,'do not remove atlas during loading');map.set(queued[0][1],real);load.emit('filecomplete-spritesheet-'+queued[0][1]);assert.equal(map.get('held_s_guard'),real);assert.equal(image.frame.name,'3');assert.equal(image.displayWidth,23);requestEquipmentArt('held_s_guard');assert.equal(queued.length,1);
requestEquipmentArt('star_w_light_sword');assert.ok(queued.at(-1)[2].includes('online/equipment-v2/'));load.emit('loaderror',{key:queued.at(-1)[1]});const n=queued.length;requestEquipmentArt('star_w_light_sword');assert.equal(queued.length,n,'failed file retry is throttled');
requestEquipmentArt('star_w_light_bow_sss');assert.equal(queued.at(-1)[2],'assets/online/arcadia-v2/star_w_light_bow_sss.webp');
const orphan=queued.at(-1)[1];
scene.events.emit('shutdown');
requestEquipmentArt('star_w_light_bow_sss');
assert.notEqual(queued.at(-1)[1],orphan);
map.set(orphan,real);textures.emit('addtexture',orphan,real);await Promise.resolve();
assert(!map.has(orphan),'late completion after scene shutdown must be discarded');
for(const kind of ['pickup','drop']){const bytes=await fs.readFile(`public/assets/online/loot-${kind}-v1.wav`);assert.equal(bytes.toString('ascii',0,4),'RIFF');assert.ok(bytes.length>4000);}
console.log('PASS: active online-scene asset loading, atomic atlas swap, preserved facing/size, deduplicated loads, correct alternate-art folder, throttled failure and valid silent-tested loot WAVs.');
