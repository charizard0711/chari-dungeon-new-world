import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {registerHooks} from 'node:module';
import type Phaser from 'phaser';
import {prismElements,deepCombatTheme} from '../src/online/adventure/deepSpecial';
import type {AdventureSnapshot} from '../src/online/adventure/types';
import {summit as specs} from '../src/online/adventure/arcThemes';
import arcMaps from '../src/online/adventure/arcMaps.json';
import {
  drawElementalEnemy, drawElementalDefeat, drawElementalIntroduction, elementalEnemyArt, preloadElementalMotion,
} from '../src/online/adventure/elementalMotion';

// Stub the browser-only settings provider. Files and animation timings are checked without playback.
const hook=registerHooks({load:(url,context,next)=>url.endsWith('/actionAudio.ts')
  ? {format:'module',source:'export const actionSoundVolume=()=>0;',shortCircuit:true}
  : next(url,context)});
const {mobAttackProfile,preloadMobAttackAudio}=await import('../src/online/adventure/mobAttackAudio');
const {mountElementalCombat,elementalWarningColor}=await import('../src/online/adventure/elementalCombat');
hook.deregister();
assert.deepEqual(prismElements.map(e=>e.id),['fire','ice','thunder','wind','water','dark','light']);
assert.equal(new Set(prismElements.map(e=>e.color)).size,7);

const cueByElement:Record<string,string>={fire:'flame',ice:'frost',thunder:'thunder',wind:'brush',water:'gel',dark:'shade',light:'pulse'};
const files=new Set<string>();
let total=0,poses=0,frames=0,casts=0;
for(const {floor,boss,guard,scout,element,secondary,prefix,minions} of specs){
  const sounds=new Set<string>(),textures=new Set<string>();
  const actors=[scout,guard,boss];
  const plan=floor>30?arcMaps[floor-31]:JSON.parse(readFileSync('src/online/adventure/floor'+floor+'-'+prefix+'.json','utf8'));
  assert.equal(plan.boss.key,boss);
  assert.equal(plan.minions.length,minions);
  for(const enemy of [...plan.enemies,...plan.minions])assert.ok(actors.slice(0,2).includes(enemy.key));
  const config={audio:{noAudio:true}};
  const scene={
    game:{config},
    textures:{exists:(key:string)=>textures.has(key)},
    cache:{audio:{exists:(key:string)=>sounds.has(key)}},
    load:{
      audio(key:string,path:string){
        assert.equal(readFileSync('public/'+path).toString('ascii',8,12),'WAVE');
        sounds.add(key);
      },
      spritesheet(key:string,path:string,{frameWidth:w,frameHeight:h}:{frameWidth:number;frameHeight:number}){
        assert.ok(!textures.has(key)&&/^assets\/online\/(deep-motion-v1|acting-v1)\//.test(path));
        const raw=readFileSync('public/'+path.split('?')[0]);
        const fingerprint=createHash('sha256').update(raw).digest('hex');
        assert.ok(!files.has(fingerprint),'duplicate '+path);
        files.add(fingerprint);
        total+=raw.byteLength;
        assert.equal(raw.toString('ascii',8,16),'WEBPVP8X');
        assert.ok(raw[20]&16,'alpha missing '+path);
        assert.equal(raw.readUIntLE(24,3)+1,w*(w===224?9:4));
        assert.equal(raw.readUIntLE(27,3)+1,h*(w===224?6:4));
        textures.add(key);
      },
    },
  } as unknown as Phaser.Scene;
  preloadMobAttackAudio(scene,floor);
  assert.equal(sounds.size,0);
  config.audio.noAudio=false;
  for(let n=0;n<2;n++){
    preloadMobAttackAudio(scene,floor);
    preloadElementalMotion(scene,floor);
  }
  assert.equal(textures.size,3);
  for(const el of floor===30?Object.keys(cueByElement):[element,secondary]){
    assert.ok(sounds.has('online-mob-attack-'+cueByElement[el]),floor+'F '+el);
  }
  for(const key of actors){
    const spec=elementalEnemyArt(key)!;
    assert.equal(spec.floor,floor);
    assert.ok(textures.has(spec.texture));
    assert.ok(sounds.has('online-mob-attack-'+mobAttackProfile(key)[0]));
    const image={
      scene,texture:{key:''},frame:{name:-1},originY:0,x:0,y:0,displayWidth:0,displayHeight:0,
      flipX:false,setFlipX(v:boolean){this.flipX=v;},
      setTexture(name:string,n:number){this.texture.key=name;this.frame.name=n;},
      setFrame(n:number){this.frame.name=n;},setOrigin(_:number,y:number){this.originY=y;},
      setDisplaySize(w:number,h:number){this.displayWidth=w;this.displayHeight=h;},
      setPosition(x:number,y:number){this.x=x;this.y=y;},
    };
    const body=image as unknown as Phaser.GameObjects.Image;
    if(key===boss){
      for(const [i,age] of [0,1300,0,460].entries()){
        assert.ok((i<2?drawElementalIntroduction:drawElementalDefeat)(body,spec.size,key,age));
        assert.equal(image.frame.name,[48,50,51,52][i]);
        assert.equal(image.texture.key,spec.texture);
        poses++;
      }
    }
    for(const [row,dir] of (['down','left','right','up'] as const).entries()){
      const unit={body,size:spec.size,dir,moving:true,strideAt:0,stepDuration:400,swingAt:-Infinity,hitUntil:0};
      for(const [pose,t] of [0,210,300,500].entries()){
        unit.moving=pose<2;
        if(pose===3)unit.swingAt=t-spec.attackMs*.4;
        assert.ok(drawElementalEnemy(unit,key,t,t,pose===2?{dir,castAt:0,resolvesAt:480}:undefined));
        assert.equal(image.frame.name,spec.boss?[[0,3,19,39],[6,9,25,43],[6,9,25,43],[12,15,31,47]][row][pose]:row*4+pose);
        if(spec.boss)assert.equal(image.flipX,dir==='right');
        assert.equal(image.texture.key,spec.texture);
        assert.ok(Number.isFinite(image.x)&&Number.isFinite(image.y));
        frames++;
      }
      if(dir==='left'||dir==='right')assert.equal(Math.sign(image.x),dir==='left'?-1:1);
      if(spec.wingMs){
        const cycle=new Set<number>();
        for(const t of [2200,2200+spec.wingMs]){
          drawElementalEnemy(unit,key,t,t);
          cycle.add(image.frame.name);
        }
        assert.equal(cycle.size,2,'stalled idle '+key);
      }
    }
  }
  // Render real combat code against inert Phaser methods, including telegraph
  // color, strike cells, intro/defeat sequencing and scene teardown.
  let live=0,drawn=0;
  const touched=new Set<string>();
  function object(){
    live++;
    const fields:Record<string,unknown>={scene,texture:{key:''},destroy(){live--;}};
    const stub=new Proxy(fields,{get(target,key:string){
      return target[key]??((...values:unknown[])=>{
        for(const v of values)if(typeof v==='number')assert.ok(Number.isFinite(v),prefix+' '+key);
        if(key==='fillRect')touched.add(values[0]+','+values[1]);
        drawn++;
        return stub;
      });
    }});
    return stub;
  }
  const origin=plan.boss,time={now:500};
  const player={x:origin.x,y:origin.y+2};
  const combat=mountElementalCombat(Object.assign(scene,{player,time,add:{image:object,graphics:object}}) as unknown as Parameters<typeof mountElementalCombat>[0],floor);
  const state={bossEncounter:{phase:'opening',at:500},enemies:[{...origin}],telegraphs:[]} as unknown as AdventureSnapshot;
  const frame=(now:number)=>{time.now=now;return combat.update(state,now,()=>true);};
  frame(500);frame(1760);
  state.bossEncounter!.phase='battle';
  const theme=deepCombatTheme(floor)!;
  const tiles=Array.from({length:135},(_,i)=>({x:origin.x+i%15-7,y:origin.y+Math.floor(i/15)-2}));
  for(const enemy of [...plan.enemies,...plan.minions]){
    const warning={kind:'hit',source:enemy.id,tiles,originX:enemy.x,element:enemy.element,name:enemy.name,damage:1,remaining:1};
    for(const dx of [-1,1])assert.equal(elementalWarningColor(floor,warning,{x:enemy.x+dx,y:enemy.y}),
      enemy.element===secondary?theme.secondary:theme.primary);
  }
  let now=3500;
  const tones=floor===30?prismElements:[undefined];
  for(const reversed of [false,true])for(const pattern of [0,1,2])for(const tone of tones){
    const warning={
      source:origin.id,pattern,kind:prefix+'_'+['special','sweep','burst'][pattern],
      reversed,dir:reversed?'left' as const:'down' as const,name:origin.name,damage:1,remaining:1,
      tiles,originX:origin.x,originY:origin.y,targetX:player.x,targetY:player.y,resolvesAt:now+700,element:tone?.id,
    };
    for(const tile of tiles)assert.equal(elementalWarningColor(floor,warning,tile),
      tone?.color??((tile.x<origin.x)!==reversed?theme.primary:theme.secondary));
    state.elementRage=reversed;
    state.telegraphs=[warning];
    frame(now);frame(now+700);
    combat.area(warning);
    const before=drawn;
    touched.clear();
    frame(now+955);
    assert.ok(drawn-before>50,'no impact');
    for(const tile of tiles)assert.ok(touched.has((tile.x*48+2)+','+(tile.y*48+2)),'missing cell');
    assert.equal(combat.activeCast(),warning);
    frame(now+2100);
    assert.equal(combat.activeCast(),undefined);
    casts++;now+=2600;
  }
  state.bossEncounter={phase:'cleared',at:now};
  state.enemies[0].hp=0;
  assert.equal(frame(now),true);
  assert.equal(frame(now+530),true);
  assert.equal(frame(now+2510),false);
  combat.destroy();
  assert.equal(live,0,'unreleased combat objects');
}
assert.equal(casts,522);
assert.equal(files.size,243);
assert.equal(frames,3888);
assert.equal(poses,324);
console.log('PASS 21–100F & zero, '+frames+' directional motion frames, '+poses+' cinematic poses, '+casts+' cast cycles, paired cues and seven dragon sounds. '+Math.ceil(total/1024)+' KiB total.');
