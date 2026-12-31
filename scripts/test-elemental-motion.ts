import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import type Phaser from 'phaser';
import {
  drawElementalEnemy, drawElementalDefeat, drawElementalIntroduction, elementalEnemyArt, preloadElementalMotion,
} from '../src/online/adventure/elementalMotion';

const floors = ['floor7-wind','floor8-light','floor9-water','floor10-twin'];
const directions = ['down', 'left', 'right', 'up'] as const;
let actors = 0;
for (const [i, floor] of floors.entries()) {
  const plan = JSON.parse(readFileSync('src/online/adventure/' + floor + '.json','utf8'));
  const keys = new Set<string>([plan.boss.key, ...plan.enemies.map((e: {key:string}) => e.key)]);
  const loaded = new Set<string>();
  const scene = {
    textures:{exists: (name:string) => loaded.has(name)},
    load:{spritesheet(name:string, path:string, config:{frameWidth:number;frameHeight:number}) {
      const raw = readFileSync('public/' + path);
      assert.equal(raw.toString('ascii',8,16), 'WEBPVP8X', 'extended WebP with alpha');
      assert.ok(raw[20] & 16);
      assert.equal(raw.readUIntLE(24,3)+1, config.frameWidth*(config.frameWidth===224?9:4));
      assert.equal(raw.readUIntLE(27,3)+1, config.frameHeight*(config.frameWidth===224?6:4));
      assert.ok(!loaded.has(name));
      loaded.add(name);
    }},
  };
  preloadElementalMotion(scene as unknown as Phaser.Scene, 7+i);
  preloadElementalMotion(scene as unknown as Phaser.Scene, 7+i);
  assert.equal(loaded.size, keys.size);
  for (const key of keys) {
    const spec = elementalEnemyArt(key);
    assert.ok(spec && loaded.has(spec.texture));
    assert.equal(spec.floor, i+7);
    const input = {
      scene, texture:{key:''}, frame:{name:-1}, originY:0, x:0, y:0, displayWidth:0, displayHeight:0,
      flipX:false,setFlipX(v:boolean){this.flipX=v;},
      setTexture(name:string, n:number) {this.texture.key=name; this.frame.name=n;},
      setFrame(n:number){this.frame.name=n;}, setOrigin(_:number,y:number){this.originY=y;},
      setDisplaySize(w:number,h:number){this.displayWidth=w;this.displayHeight=h;},
      setPosition(x:number,y:number){this.x=x;this.y=y;},
    };
    const body = input as unknown as Phaser.GameObjects.Image;
    if (key===plan.boss.key) {
      assert.ok(drawElementalIntroduction(body,spec.size,key));
      assert.equal(input.frame.name,48);
      assert.ok(drawElementalDefeat(body,spec.size,key));
      assert.equal(input.frame.name,51);
      assert.ok(input.texture.key===spec.texture);
    }
    for (const [row,dir] of directions.entries()) {
      const unit: Parameters<typeof drawElementalEnemy>[0]={body, size:spec.size, dir, moving:true, strideAt:500, stepDuration:380, swingAt:-Infinity, hitUntil:0};
      const first=spec.boss?[0,6,6,12][row]:row*4;
      assert.ok(drawElementalEnemy(unit,key,500,0));
      assert.equal(input.frame.name,first);
      assert.equal(input.texture.key,spec.texture);
      assert.ok(drawElementalEnemy(unit,key,660,160));
      assert.equal(input.frame.name,first+(spec.boss?2:1));
      unit.moving=false;
      drawElementalEnemy(unit,key,700,200,{dir, castAt:0, resolvesAt:400});
      assert.equal(input.frame.name,first+(spec.boss?19:2));
      unit.swingAt=900;
      drawElementalEnemy(unit,key,900+spec.attackMs*.4,400);
      assert.equal(input.frame.name,spec.boss?[39,43,43,47][row]:first+3);
      if (dir==='left'||dir==='right') assert.equal(Math.sign(input.x),dir==='left'?-1:1);
      if (spec.boss) {
        drawElementalEnemy(unit,key,1800,1300,{dir,pattern:0,resolved:true,poseImpactAt:900,impactDuration:1600});
        assert.equal(input.frame.name,first+21,'remain in phase with sustained effects');
      }
      input.x=35;unit.hitUntil=1300;
      drawElementalEnemy(unit,key,1100,600);
      assert.equal(input.x,35,'preserve hit reaction');
    }
    actors++;
  }
}
assert.equal(actors,12);
console.log('PASS 7–10 motion: 4 isolated floor loads, 12 monsters, directional poses and boss ceremonies');
