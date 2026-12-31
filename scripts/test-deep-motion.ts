import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {registerHooks} from 'node:module';
import type Phaser from 'phaser';
import {elementalFloor} from '../src/online/adventure/elementalLayout';
import {deepCombatTheme} from '../src/online/adventure/deepSpecial';
import type {AdventureSnapshot} from '../src/online/adventure/types';
import {
  drawElementalEnemy, drawElementalDefeat, drawElementalIntroduction, elementalEnemyArt, preloadElementalMotion,
} from '../src/online/adventure/elementalMotion';

// The audio settings screen imports browser-only layout and CSS. No browser or audio is needed here.
const hook=registerHooks({load:(url,context,next)=>url.endsWith('/actionAudio.ts')
  ? {format:'module',source:'export const actionSoundVolume=()=>0;',shortCircuit:true}
  : next(url,context)});
const {mountElementalCombat,elementalWarningColor}=await import('../src/online/adventure/elementalCombat');
const {mobAttackProfile,preloadMobAttackAudio}=await import('../src/online/adventure/mobAttackAudio');
hook.deregister();

let total=0;
for(let floor=11;floor<=20;floor++){
  const plan=elementalFloor(floor),boss=plan.boss,theme=deepCombatTheme(floor)!;
  const textures=new Set<string>(),sounds=new Set<string>();
  const actors=new Set([boss.key,...plan.enemies.map(e=>e.key)]);
  assert.equal(actors.size,3);
  let live=0,drawn=0;
  function object(){
    live++;
    const fields:Record<string,unknown>={scene,texture:{key:''},destroy(){live--;}};
    const stub=new Proxy(fields,{get(target,key:string){
      return target[key]??((...values:unknown[])=>{
        for(const n of values)if(typeof n==='number')assert.ok(Number.isFinite(n),plan.prefix+' '+key);
        drawn++;
        return stub;
      });
    }});
    return stub;
  }
  const mock={
    player:{x:boss.x,y:boss.y+2},time:{now:500},
    add:{image:object,graphics:object},
    textures:{exists:(key:string)=>textures.has(key)},
    cache:{audio:{exists:(key:string)=>sounds.has(key)}},
    game:{config:{audio:{noAudio:false}}},
    load:{
      audio(key:string,path:string){
        assert.equal(readFileSync('public/'+path).toString('ascii',8,12),'WAVE');
        sounds.add(key);
      },
      spritesheet(key:string,path:string,config:{frameWidth:number;frameHeight:number}){
        assert.ok(!textures.has(key)&&/^assets\/online\/(deep-motion-v1|acting-v1)\//.test(path));
        const raw=readFileSync('public/'+path);
        total+=raw.byteLength;
        assert.equal(raw.toString('ascii',8,16),'WEBPVP8X');
        assert.ok(raw[20]&16,'alpha missing in '+path);
        assert.equal(raw.readUIntLE(24,3)+1,config.frameWidth*(config.frameWidth===224?9:4));
        assert.equal(raw.readUIntLE(27,3)+1,config.frameHeight*(config.frameWidth===224?6:4));
        textures.add(key);
      },
    },
  };
  const scene=mock as unknown as Parameters<typeof mountElementalCombat>[0];
  for(let i=0;i<2;i++){
    preloadElementalMotion(scene,floor);
    preloadMobAttackAudio(scene,floor);
  }
  assert.equal(textures.size,3,'only current floor assets');
  assert.ok(sounds.has('online-mob-attack-'+theme.cue));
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
    if(key===boss.key){
      for(const [i,age] of [0,1300,0,460].entries()){
        const show=i<2?drawElementalIntroduction:drawElementalDefeat;
        assert.ok(show(body,spec.size,key,age));
        assert.equal(image.frame.name,[48,50,51,52][i]);
        assert.equal(image.texture.key,spec.texture);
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
      }
      if(dir==='left'||dir==='right')assert.equal(Math.sign(image.x),dir==='left'?-1:1);
      image.x=33;unit.hitUntil=780;
      drawElementalEnemy(unit,key,640,640);
      assert.equal(image.x,33,'hit reaction lost');
    }
  }

  const combat=mountElementalCombat(scene,floor);
  const state={bossEncounter:{phase:'opening',at:500},enemies:[{...boss,hp:100}],telegraphs:[]} as unknown as AdventureSnapshot;
  const frame=(now:number)=>{mock.time.now=now;return combat.update(state,now,()=>true);};
  frame(500);frame(1800);
  state.bossEncounter!.phase='battle';
  const split=floor===15||floor===20;
  const tiles=Array.from({length:63},(_,i)=>({x:boss.x+i%9-4,y:boss.y+Math.floor(i/9)-1}));
  if(split){
    for(const enemy of plan.enemies){
      const warning={kind:'hit',source:enemy.id,tiles,originX:enemy.x,name:enemy.name,damage:1,remaining:1};
      const secondary=enemy.element==='thunder'||enemy.element==='dark';
      for(const dx of [-1,1])assert.equal(elementalWarningColor(floor,warning,{x:enemy.x+dx,y:enemy.y}),
        secondary?theme.secondary:theme.primary);
    }
  }
  let now=3500;
  for(const reversed of [false,true])for(const pattern of [0,1,2]){
    const warning={
      source:boss.id,pattern,kind:plan.prefix+'_'+['special','sweep','burst'][pattern],
      reversed,dir:'right' as const,name:boss.name,damage:1,remaining:1,
      tiles,originX:boss.x,originY:boss.y,targetX:boss.x,targetY:boss.y+2,resolvesAt:now+700,
    };
    for(const tile of tiles)assert.equal(elementalWarningColor(floor,warning,tile),
      split&&(tile.x>=boss.x)!==reversed?theme.secondary:theme.primary);
    state.elementRage=reversed;
    state.telegraphs=[warning];
    frame(now);frame(now+700);
    combat.area(warning);
    const before=drawn;
    frame(now+955);
    assert.ok(drawn-before>50,'no impact');
    assert.equal(combat.activeCast(),warning);
    frame(now+2100);
    assert.equal(combat.activeCast(),undefined);
    now+=2600;
  }
  state.bossEncounter={phase:'cleared',at:now};
  state.enemies[0].hp=0;
  assert.equal(frame(now),true);
  assert.equal(frame(now+530),true);
  assert.equal(frame(now+2510),false);
  combat.destroy();
  assert.equal(live,0,'unreleased combat objects');
}
console.log('PASS 11–20F, 480 motion frames, 40 boss poses, 60 cast cycles, '+Math.ceil(total/1024)+' KiB across ten floors');
