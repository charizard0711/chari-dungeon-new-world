import assert from 'node:assert/strict';
import {drawOriginalRig,ORIGINAL_GRIPS,rigPose} from '../src/motionLab/originalWeaponRig';
import {ROW,type Atlas,type Point} from '../src/motionLab/motion';

// The shield back draws into an offscreen canvas. This test records draw order only.
Object.assign(globalThis,{document:{createElement:()=>({getContext:()=>({
 drawImage(){},
 getImageData:(_x:number,_y:number,w:number,h:number)=>({data:new Uint8ClampedArray(w*h*4)}),
})})}});

const bodyImage={width:64,height:64},weapon={width:64,height:64},shield={width:32,height:32};
const body={image:bodyImage,scale:1,frames:Array.from({length:32},()=>({sx:0,sy:0,cw:64,ch:64,root:[32,60]}))};
const parts=Array.from({length:12},()=>({width:8,height:8}));
for(const type of Object.keys(ORIGINAL_GRIPS))for(const dir of ['down','up'] as const)for(let i=0;i<24;i++){
 const drawn:unknown[]=[];
 const g=new Proxy({globalAlpha:1,drawImage:(image:unknown)=>drawn.push(image)},{get:(obj,key)=>key in obj?(obj as any)[key]:()=>{}});
 drawOriginalRig(g as any,body as any,parts as any,weapon as any,type,false,dir,i/24,true,false,1,false,{verticalArt:false,shield:shield as any});
 assert.equal(drawn.filter(x=>x===bodyImage).length,1);
 assert.equal(dir==='down'?drawn[0]:drawn.at(-1),bodyImage,`${type} ${dir}: torso must be behind front gear and ahead of rear gear`);
 assert.equal(g.globalAlpha,1);
}
console.log('PASS: opaque front limbs and gear, rear torso occlusion across all weapon types and 24 attack phases.');

const hands=new Set(parts.slice(8));
const profileCases=[
 {type:'longsword',frontHands:1},
 {type:'longsword',frontHands:1,shield},
 {type:'katana',frontHands:1},
 {type:'dagger',frontHands:1},
 {type:'bow',frontHands:2},
 {type:'handgun',frontHands:2},
 {type:'dual_sword',frontHands:2},
 {type:'greatsword',frontHands:2},
 {type:'lance',frontHands:2},
];
for(const pose of profileCases)for(const dir of ['left','right'] as const)for(const action of ['idle','walk','attack'] as const)for(let phase=0;phase<8;phase++){
 const drawn:unknown[]=[];
 const g=new Proxy({drawImage:(image:unknown)=>drawn.push(image)},{get:(obj,key)=>key in obj?(obj as any)[key]:()=>{}});
 drawOriginalRig(g as any,body as any,parts as any,weapon as any,pose.type,false,dir,phase/8,action==='attack',action==='walk',1,false,{shield:pose.shield as any});
 const torso=drawn.indexOf(bodyImage);
 const isHand=(part:unknown)=>hands.has(part as (typeof parts)[number]);
 assert.equal(drawn.filter(isHand).length,2,`${pose.type} ${dir} ${action}: draw each hand once`);
 assert.equal(drawn.slice(torso+1).filter(isHand).length,pose.frontHands,`${pose.type} ${dir} ${action}: grip visibility`);
}
console.log('PASS: matching arm and hand layers for both side views, with visible weapon grips.');

for(const dir of ['left','right'] as const)for(const mode of ['idle','walk','attack'] as const)for(let phase=0;phase<8;phase++){
 const row=ROW[dir],t=phase/8,attack=mode==='attack',walk=mode==='walk';
 const frames=body.frames.map((frame,index)=>({...frame,profileShoulder:[-2+index/64,-26] as Point}));
 const attackFrames=body.frames.map((frame,index)=>({...frame,profileShoulder:[2+index/64,-25] as Point}));
 const atlas={...body,frames,attackFrames} as unknown as Atlas;
 const drawn:{image:unknown;point:Point}[]=[];
 let point:Point=[0,0];
 const g=new Proxy({
  translate:(x:number,y:number)=>{point=[x,y];},
  drawImage:(image:unknown)=>drawn.push({image,point}),
 },{get:(obj,key)=>key in obj?(obj as any)[key]:()=>{}});
 drawOriginalRig(g as any,atlas,parts as any,weapon as any,'longsword',false,dir,t,attack,walk,1,false);
 const nearUpperArm=drawn.filter(draw=>draw.image===parts[row]).at(-1);
 const frame=(attack?attackFrames:frames)[row*8+(attack||walk?phase:0)];
 assert.deepEqual(nearUpperArm?.point,frame.profileShoulder,`${dir} ${mode} ${phase}: shoulder from the painted frame`);
 const [x,y]=rigPose('longsword',t,attack,walk).hand;
 assert.deepEqual(drawn.find(draw=>draw.image===weapon)?.point,[dir==='left'?-x:x,y],`${dir} ${mode} ${phase}: original weapon grip`);
}
console.log('PASS: profile arm joins the selected torso frame and keeps the original weapon grip.');

const dawnArt=()=>({upper:{width:64,height:96},forearm:{width:64,height:96},fist:{width:64,height:96}});
const dawnParts=Object.assign([...parts],{profileArm:{left:dawnArt(),right:dawnArt()}});
for(const dir of ['left','right'] as const)for(const action of ['idle','walk','attack'] as const)for(let phase=0;phase<8;phase++){
 const row=ROW[dir],t=phase/8,attack=action==='attack',walk=action==='walk',art=dawnParts.profileArm[dir];
 const context=`Dawn ${dir} ${action} phase ${phase}`;
 const drawn:{image:unknown;point:Point}[]=[];
 let point:Point=[0,0];
 const g=new Proxy({
  translate:(x:number,y:number)=>{point=[x,y];},
  drawImage:(image:unknown)=>drawn.push({image,point}),
 },{get:(obj,key)=>key in obj?(obj as any)[key]:()=>{}});
 drawOriginalRig(g as any,body as any,dawnParts as any,weapon as any,'longsword',false,dir,t,attack,walk,1,false);
 const torso=drawn.findIndex(draw=>draw.image===bodyImage);
 const expectedGrip=rigPose('longsword',t,attack,walk).hand;
 if(dir==='left')expectedGrip[0]*=-1;
 const foreground=drawn.slice(torso+1);
 assert.deepEqual(foreground.map(draw=>draw.image),[weapon,art.upper,art.forearm,art.fist],`${context}: the forearm and fist cover the guard exactly once`);
 assert.deepEqual(foreground[0].point,expectedGrip,`${context}: weapon grip`);
 assert.deepEqual(foreground[3].point,expectedGrip,`${context}: gripping fist stays on the handle`);
 assert.deepEqual(drawn.slice(0,torso).map(draw=>draw.image),[parts[row],parts[4+row],parts[8+row]],`${context}: only the far arm uses the original layers`);
}
console.log('PASS: Dawn profile sleeves and fist layer over the sword guard without moving the grip.');
