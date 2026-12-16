import type Phaser from 'phaser';

/** Phaser 3.90 processes removals before additions. If an interactive object is
 * destroyed in the frame it was created, its removal misses the active list
 * and the dead object is then appended to every subsequent hit test.
 * Keep this private queue workaround isolated and recheck on Phaser upgrades.
 */
export function installInputCleanup(scene:Phaser.Scene){
 const input=scene.input as unknown as {
  pluginEvents?:Phaser.Events.EventEmitter;
  _pendingInsertion?:Phaser.GameObjects.GameObject[];
 };
 const events=input?.pluginEvents;
 if(!events)return;
 const prune=()=>{
  const queue=input._pendingInsertion;
  if(!Array.isArray(queue)||!queue.length)return;
  let kept=0;
  for(const object of queue){
   // Destroy clears scene. Hidden, disabled and inactive objects may become interactive again.
   if(object.scene)queue[kept++]=object;
  }
  queue.length=kept;
 };
 events.on('preupdate',prune);
 scene.events.once('shutdown',()=>events.off('preupdate',prune));
}