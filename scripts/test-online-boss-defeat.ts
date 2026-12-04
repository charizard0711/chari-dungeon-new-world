import assert from 'node:assert/strict';
import {mountBossDefeat} from '../src/online/adventure/bossDefeat';
import {bossStairsVisible,BOSS_ASCENT_MS} from '../src/online/adventure/stage';
import type {AdventureSnapshot} from '../src/online/adventure/types';

function display(){
 return {
  visible:false,y:0,alpha:1,tint:false,
  setOrigin(){return this;},setDepth(){return this;},setName(){return this;},
  setVisible(value:boolean){this.visible=value;return this;},
  setPosition(_x:number,y:number){this.y=y;return this;},setDisplaySize(){return this;},
  setAlpha(value:number){this.alpha=value;return this;},
  clearTint(){this.tint=false;return this;},setTintFill(){this.tint=true;return this;},
  clear(){return this;},fillStyle(){return this;},fillEllipse(){return this;},
  lineStyle(){return this;},strokeEllipse(){return this;},fillCircle(){return this;},
  destroy(){this.visible=false;}
 };
}

for(const [id,winter] of [['vesper',false],['glacio',true]] as const){
 const pose=display(),glow=display(),enemy={id,x:35,y:16,hp:10};
 const snapshot={bossEncounter:{phase:'battle',at:40000},enemies:[enemy],stairs:false} as AdventureSnapshot;
 let cameraChanges=0,started=0;
 const seeBoss=()=>true;
 const scene={
  add:{image:()=>pose,graphics:()=>glow},
  packet:{adventure:{snapshot},active:{id:'player'}},
  time:{now:100},combatImpactUntil:620,
  cameras:{main:{midPoint:{x:5,y:10},centerOn(){cameraChanges++;}}},
  actors:new Map([['player',{anchor:{}}]]),
  cameraFollow:{stop(){cameraChanges++;},follow(){cameraChanges++;}}
 };
 const ending=mountBossDefeat(scene,id,winter,()=>{started++;});
 assert.equal(ending.update(true,40000,seeBoss),false);
 snapshot.stairs=true;
 snapshot.bossEncounter!.phase='cleared';
 assert.equal(ending.update(true,40001,seeBoss),false,'a clear flag with positive HP never plays a death scene');
 assert.equal(bossStairsVisible(snapshot,50000,id),false);
 enemy.hp=0;
 assert.equal(ending.update(true,40020,seeBoss),true);
 assert.equal(pose.visible,false,'a lethal reply waits for impact');
 scene.time.now=620;
 assert.equal(ending.update(true,40520,()=>false),true);
 assert.equal(pose.visible,false,'unseen anchors cannot reveal defeat sprites');
 assert.equal(ending.update(true,40520,seeBoss),true);
 assert.equal(pose.visible,true);
 const kneelingY=pose.y;
 scene.time.now=1420;
 ending.update(true,41320,seeBoss);
 assert.equal(pose.y,kneelingY,'the defeated boss holds its kneeling pose');
 assert.equal(pose.tint,false);
 scene.time.now=2000;
 ending.update(true,41900,seeBoss);
 assert(pose.y<kneelingY&&pose.tint);
 assert.equal(bossStairsVisible(snapshot,45000,id,true),false,'players see the stairs after their local ending');
 scene.time.now=620+BOSS_ASCENT_MS;
 assert.equal(ending.update(true,45000,seeBoss),false);
 assert.equal(pose.visible,false);
 assert.equal(cameraChanges,0,'the camera keeps following the player during defeat');
 assert.equal(bossStairsVisible(snapshot,45000,id),true);
 assert.equal(ending.update(true,45002,seeBoss),false,'polling does not replay the ending');
 assert.equal(started,1);
 ending.destroy();
}
console.log('PASS both bosses wait for HP 0 and visible impact, kneel and ascend with the player camera unchanged');
