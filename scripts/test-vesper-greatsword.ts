import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {combatPose,joints,openingPose,paintGreatsword,stabPose,SWORD_ART,type Pose} from '../src/online/adventure/vesperGreatsword';

for(const [name,w,h] of [['armor',1254,1254],['sword',724,2172]] as const){
 const png=readFileSync('public/'+SWORD_ART+name+'.png');
 assert.deepEqual([png.readUInt32BE(16),png.readUInt32BE(20)],[w,h]);
}
function check(p:Pose){
 const rig=joints(p);
 const [{hand:a},{hand:b}]=rig.arms;
 assert.ok(Math.abs(Math.hypot(a.x-b.x,a.y-b.y)-12.5)<.0001);
 for(const {x,y} of [rig.tip,rig.waist,a,b,...rig.arms.map(a=>a.elbow)]){
  assert.ok(Math.abs(x)<128&&y>-176&&y<40,JSON.stringify({p,x,y}));
 }
 return JSON.stringify(rig);
}
for(const dir of [0,1,2,3]){
 const attack=(age:number)=>combatPose(dir,undefined,age,0);
 assert.equal(attack(169).frame,9);
 assert.equal(attack(170).frame,10);
 assert.equal(attack(569).frame,34);
 assert.equal(attack(570).action,'idle');
 const attacks=new Set(Array.from({length:570},(_,i)=>check(attack(i))));
 const steps=new Set(Array.from({length:240},(_,i)=>check(combatPose(dir,i/240,-1,0))));
 assert.equal(attacks.size,35);
 assert.equal(steps.size,24);
}
for(let i=0;i<=14000;i+=8)check(openingPose(i));
for(let i=0;i<=2700;i+=8)check(stabPose(i));
assert.equal(openingPose(7720).frame,10);
assert.deepEqual(openingPose(9670),stabPose(1800));
assert.ok(joints(stabPose(1799)).tip.y<17);
assert.equal(joints(stabPose(1800)).tip.y,17);

const areas:number[][]=[];
let cleanup=()=>{},released=false,refreshes=0;
const context=new Proxy({},{get:(_,k)=>k==='createLinearGradient'?()=>({addColorStop(){}}):()=>{}});
const textures={
 exists:()=>true,get:()=>({getSourceImage:()=>({})}),
 createCanvas:()=>({context,setFilter(){},refresh(){refreshes++}}),remove(){released=true},
};
const body={
 scene:{textures},setTexture(){return this},setOrigin(){return this},setScale(){},
 input:{hitArea:{setTo(...args:number[]){areas.push(args)}}},
 once(name:string,callback:()=>void){assert.equal(name,'destroy');cleanup=callback}
} as any;
const idle=combatPose(0,undefined,-1,0);
assert.ok(paintGreatsword(body,idle));
paintGreatsword(body,idle);
assert.equal(refreshes,1);
paintGreatsword(body,openingPose(7720));
assert.equal(refreshes,2);
assert.deepEqual(areas,[[118,(176-151*.91)*2,276,302]]);
cleanup();
assert.ok(released);
assert.equal(paintGreatsword({scene:{textures:{exists:()=>false}}} as any,idle),false);
console.log('PASS Vesper assets, four directions, frame counts, impact timing, grip, hit area and texture lifecycle');
