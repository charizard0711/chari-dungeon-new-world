import type Phaser from 'phaser';

/** Packet refreshes must not restart follow: Phaser recenters on every startFollow call. */
export function onlineCameraFollow(camera:Phaser.Cameras.Scene2D.Camera,dungeon:boolean,house=false,lead?:{x:number;y:number}){
 let player:Phaser.GameObjects.GameObject|undefined;
 let focalPoint:Phaser.GameObjects.GameObject|undefined;
 let following:Phaser.GameObjects.GameObject|undefined;
 let disposed=false;
 camera.once('cameradestroy',()=>{disposed=true;player=undefined;focalPoint=undefined;following=undefined;});
 function update(){
  if(disposed)return;
  const target=focalPoint??player;
  if(following===target)return;
  following=target;
  if(!target){camera.stopFollow();return;}
  // The actor anchor already interpolates tile movement; a second camera lag shifts it off centre.
  if(dungeon)camera.removeBounds();
  // Follow the rendered foot position through the handoff to a confirmed step.
  // Cinematic targets stay in world space and never inherit keyboard movement.
  const anchor=target as Phaser.GameObjects.GameObject & {x:number;y:number};
  const tracked=dungeon&&!focalPoint&&lead?{
   get x(){return anchor.x+lead.x},
   get y(){return anchor.y+lead.y}
  }:target;
  camera.startFollow(tracked,!dungeon,dungeon?1:.18,dungeon?1:.18);
  if(house)camera.setDeadzone(camera.width*.56,camera.height*.54);
  else camera.setDeadzone();
 }
 return {
  follow(target:Phaser.GameObjects.GameObject){player=target;update();},
  focus(target?:Phaser.GameObjects.GameObject){focalPoint=target;update();},
  stop(){if(!disposed)camera.stopFollow();player=undefined;focalPoint=undefined;following=undefined;}
 };
}
