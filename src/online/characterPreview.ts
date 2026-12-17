import type Phaser from 'phaser';
import type {OnlineCharacter} from './worldApi';
import {equippedLook} from './moonlit/look';
import {paintPortrait} from './moonlit/paint';

export function mountCharacterPreview(_scene:Phaser.Scene,character:OnlineCharacter) {
 const root = document.createElement('div');
 root.className='online-character-preview';
 root.setAttribute('role','img');
 root.setAttribute('aria-label',`${character.name}の装備中の見た目`);
 root.dataset.previewState='loading';
 const status = document.createElement('span');
 status.textContent='装備を読み込み中…';
 root.append(status);
 void (async()=>{
  const look=equippedLook(character);
  const portrait=await paintPortrait(look,(character.gear.forgeAtk??0)>=10);
  if(!root.isConnected)return;
  root.replaceChildren(portrait);
  root.dataset.previewState='ready';
  root.dataset.armor=look.armor??'';
  root.dataset.weapon=look.weapon??'';
  root.dataset.shield=look.shield??'';
 })().catch(()=>{
  if (!root.isConnected) return;
  status.textContent='見た目を読み込めませんでした';
  root.dataset.previewState='error';
 });
 return root;
}
