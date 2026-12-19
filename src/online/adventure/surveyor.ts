import {playNpcVoice} from '../npcVoices';
import type Phaser from 'phaser';
import { PARTY_FOG_DEPTH } from './bossPresentation';

import {prepareOutfit} from '../moonlit/paint';
import {renderActor} from '../moonlit/renderer.js';

const scoutKey='dungeon-surveyor-facing';
const facing=['down','left','right','up'] as const;
async function dressSurveyor(scene:Phaser.Scene,sprite:Phaser.GameObjects.Image){
 const suit=await prepareOutfit({gender:'female',race:'human',hair:'silver',
  armor:'armor_leather',boots:'boots_leather',gloves:'gloves_leather'});
 if(!sprite.active)return;
 if(!scene.textures.exists(scoutKey)){
  const sheet=scene.textures.createCanvas(scoutKey,512,128);
  if(!sheet)return;
  const g=sheet.getContext();
  for(let i=0;i<facing.length;i++){
   renderActor(g,64+128*i,124,104,suit,facing[i],'idle',0,0,false);
   sheet.add(i,0,128*i,0,128,128);
  }
  sheet.refresh();
 }
 sprite.setTexture(scoutKey,0).setOrigin(.5,124/128).setDisplaySize(74,74);
}

export const SURVEYOR_ID = 'surveyor';
export const SURVEYOR_TEXTURE = 'dungeon_surveyor_v1';
export const SURVEYOR_FRAME_SIZE = 128;
export const SURVEYOR_LINE = 'さっきね、奥から熱い風が吹いたの。すぐあとに、雪の匂いがしてね……';

export function mountSurveyorSpeech(
  scene: Phaser.Scene,
  sprite: Phaser.GameObjects.Image,
  tile: { x: number; y: number },
) {
  void dressSurveyor(scene,sprite).catch(error=>console.warn('Surveyor outfit unavailable',error));
  const plate = scene.add.graphics();
  const text = scene.add.text(0, 0, SURVEYOR_LINE, {
    fontFamily: 'Meiryo, sans-serif',
    fontSize: '13px',
    color: '#f8edd7',
    lineSpacing: 5,
    wordWrap: { width: 580, useAdvancedWrap: true },
  }).setOrigin(.5).setName('dungeon-surveyor-line');
  const bubble = scene.add.container(0, 0, [plate, text])
    .setDepth(PARTY_FOG_DEPTH + .5).setName('dungeon-surveyor-speech').setVisible(false);
  let until = 0;
  let speaking = false;
  let previousWidth = 580;
  let previousShape = '';

  return {
    speak() { if(until>scene.time.now)return; until = scene.time.now + 6800; playNpcVoice(scene,SURVEYOR_ID); },
    update(visible: boolean, player: { x: number; y: number }) {
      sprite.setVisible(visible);
      if (!visible || Math.abs(tile.x - player.x) + Math.abs(tile.y - player.y) > 2) until = 0;
      const nextSpeaking = until > scene.time.now;
      if (speaking !== nextSpeaking) {
        speaking = nextSpeaking;

        bubble.setVisible(speaking);
      }
      if(sprite.texture.key===scoutKey){
        const dx=player.x-tile.x,dy=player.y-tile.y;
        const direction=!speaking?'down':Math.abs(dx)>Math.abs(dy)?(dx<0?'left':'right'):(dy<0?'up':'down');
        const frame=facing.indexOf(direction);
        if(Number(sprite.frame.name)!==frame)sprite.setFrame(frame);
      }
      if (!speaking) return;

      const view = scene.cameras.main.worldView;
      const wrap = Math.max(100, Math.min(580, Math.floor(view.width - 32)));
      if (wrap !== previousWidth) {
        text.setWordWrapWidth(wrap, true);
        previousWidth = wrap;
      }
      const halfWidth = Math.ceil(text.width / 2 + 10);
      const halfHeight = Math.ceil(text.height / 2 + 8);
      const above = sprite.y - sprite.displayHeight - 10;
      const below = above - 2 * halfHeight < view.top + 6;
      const y = below ? sprite.y + halfHeight + 12 : above - halfHeight;
      const left = view.left + halfWidth + 6;
      const right = view.right - halfWidth - 6;
      const x = Math.max(left, Math.min(sprite.x, right));
      bubble.setPosition(x, y);
      const tip = Math.round(Math.max(-halfWidth + 12, Math.min(sprite.x - x, halfWidth - 12)));
      const signature = [halfWidth, halfHeight, tip, below].join(':');
      if (signature === previousShape) return;
      previousShape = signature;

      const tail = below ? -halfHeight : halfHeight;
      plate.clear()
        .fillStyle(0x101b20, .98)
        .fillRoundedRect(-halfWidth, -halfHeight, halfWidth * 2, halfHeight * 2, 6)
        .lineStyle(1, 0xb29360, .94)
        .strokeRoundedRect(-halfWidth, -halfHeight, halfWidth * 2, halfHeight * 2, 6)
        .fillStyle(0x101b20)
        .fillTriangle(tip - 6, tail, tip + 6, tail, tip, tail + (below ? -7 : 7));
    },
    destroy() { bubble.destroy(); },
  };
}
