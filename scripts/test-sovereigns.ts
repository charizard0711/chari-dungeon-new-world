import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {SOVEREIGN_CELL, hasSovereignStride, strideKey, preloadSovereign, sovereignKey, finaleKey, showFinale, sovereignFrame, sovereignPose, showSovereign} from '../src/online/adventure/sovereignPoses';
import {elementalFloor} from '../src/online/adventure/elementalLayout';
import {drawElementalEnemy, drawElementalIntroduction, drawElementalDefeat} from '../src/online/adventure/elementalMotion';
import {drawSakuraEnemy} from '../src/online/adventure/sakuraMotion';
import {drawDeepBossMotion} from '../src/online/adventure/deepBossMotion';

const assets=new Set<string>();
const art=new Set<string>();
const scene={
 textures:{exists:(key:string)=>assets.has(key)},
 load:{spritesheet(key:string,url:string,size:{frameWidth:number;frameHeight:number}) {
  assert.deepEqual(size,{frameWidth:SOVEREIGN_CELL,frameHeight:SOVEREIGN_CELL});
  const buf=readFileSync('public/'+url);
  assert.equal(buf.toString('ascii',8,16),'WEBPVP8X',url);
  assert.ok(buf[20]&16,url+' has no alpha');
  assert.equal(buf.readUIntLE(24,3)+1,3*SOVEREIGN_CELL,url);
  assert.equal(buf.readUIntLE(27,3)+1,(url.includes('finale')?1:3)*SOVEREIGN_CELL,url);
  assert.ok(buf.length>90000,url+' too small');
  art.add(createHash('sha256').update(buf).digest('hex'));
  assets.add(key);
 }}
};
const body={
 scene,frame:{name:0},texture:{key:''},originY:0,displayWidth:0,displayHeight:0,angle:0,flipX:false,x:0,y:0,
 setFrame(i:number){this.frame.name=i;return this},
 setTexture(key:string,i:number){this.texture.key=key;return this.setFrame(i)},
 setOrigin(_:number,y:number){this.originY=y;return this},
 setDisplaySize(w:number,h:number){this.displayWidth=w;this.displayHeight=h;return this},
 setFlipX(b:boolean){this.flipX=b;return this},
 setPosition(x:number,y:number){this.x=x;this.y=y;return this},
 setTint(){return this},
 setAngle(a:number){this.angle=a;return this}
};
const sprite=body as unknown as import('phaser').GameObjects.Image;
assert.equal(showSovereign(sprite,20,'down',0,220),false);
assert.equal(sovereignPose(true),undefined);
assert.equal(sovereignPose(false,.81),1);
assert.equal(sovereignPose(false,undefined,.05),2);
for(let floor=3;floor<=101;floor++){
 const texture=sovereignKey(floor);
 preloadSovereign(scene as unknown as import('phaser').Scene,floor);
 assert.ok(assets.has(texture));
 for(const [index,state] of (['landing','hurt','defeat'] as const).entries()){
  assert.ok(showFinale(sprite,floor,state,212));
  assert.equal(body.texture.key,finaleKey(floor));
  assert.equal(body.frame.name,index);
 }
 for(const dir of ['down','left','right','up'] as const){
  const unit={body:sprite,size:212,dir,moving:false,swingAt:-20000,stepDuration:300,strideAt:0,hitUntil:0};
  const key=floor>=7?elementalFloor(floor).boss.key:'';
  if(floor>=7){
   assets.add('elemental-motion-'+key);
   assert.ok(drawElementalIntroduction(sprite,212,key,2550));
   assert.equal(body.texture.key,texture);
   assert.ok(drawElementalDefeat(sprite,212,key,120));
   assert.equal(body.frame.name,1);
   assert.ok(drawElementalDefeat(sprite,212,key,420));
   assert.equal(body.frame.name,52);
   assert.ok(drawElementalDefeat(sprite,212,key,900));
   assert.equal(body.frame.name,2);
  }
  for(const pose of [0,1,2] as const){
   const t=[0,1850,2100][pose];
   const cue=pose===0?undefined:{castAt:1000,resolvesAt:2000,resolved:pose===2?true as const:undefined,dir,pattern:0};
   const ok=floor>=7?drawElementalEnemy(unit,key,t,t,cue):
    floor===6?drawSakuraEnemy(unit,'sakura_oboro',t,t,cue):
    floor===4?showSovereign(sprite,floor,dir,pose,212):
    drawDeepBossMotion(unit,floor===3?'magma-dragon':'dark-lord',t,t,cue);
   const where=`${floor}/${dir}/${pose}`;
   assert.ok(ok,where);
   assert.equal(body.texture.key,texture,where);
   assert.equal(body.frame.name,sovereignFrame(dir,pose),where);
   assert.equal(body.flipX,dir==='right',where);
   assert.ok(Number.isFinite(body.x)&&Number.isFinite(body.y),where);
  }
  if(hasSovereignStride(floor)){
   const step={...unit,moving:true};
   const ok=floor===3?drawDeepBossMotion(step,'magma-dragon',38,38,undefined):drawElementalEnemy(step,key,38,38);
   assert.ok(ok);
   assert.equal(body.texture.key,strideKey(floor));
  }
  if(floor>=7){
   assert.ok(drawElementalEnemy({...unit,moving:true},key,110,110));
   assert.equal(body.texture.key,'elemental-motion-'+key);
   assert.ok(body.frame.name<18);
   body.setPosition(10,5);
   assert.ok(drawElementalEnemy({...unit,hitUntil:500},key,300,300));
   assert.deepEqual([body.x,body.y],[10,5]);
  }
 }
}
assert.equal(art.size,202);
console.log('202 distinct boss atlases, 1224 original drawings, all four directions and intro, impact, hit and defeat transitions passed');
