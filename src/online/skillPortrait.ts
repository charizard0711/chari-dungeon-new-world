import {families,shift,sixSkill} from './weaponSix';

const cells:Record<string,number>={
 force:11,guard:12,grace:13,prism:14
};
const panelCells=['panel_heal','panel_attack_up','panel_defense_up'];
export function skillPortrait(key:string,family='',locked=false,secret=false,variant=false){
 const art=document.createElement('span');
 art.className='skill-portrait';
 art.setAttribute('aria-hidden','true');
 const panel=panelCells.indexOf(key);
 if(!secret&&panel>=0){
  art.classList.add('panel-portrait');
  art.style.backgroundPosition=(panel*50)+'% center';
  if(locked)art.classList.add('dimmed');
  return art;
 }
 const skill=!secret&&sixSkill(family,key);
 if(skill){
  const row=families.indexOf(family);
  art.classList.add(row<5?'weapon-six-a':'weapon-six-b');
  art.style.backgroundPosition=(20*skill.index)+'% '+(25*(row%5))+'%';
  if(locked)art.classList.add('dimmed');
  else if(variant){
   art.classList.add('skill-variant');
   art.style.setProperty('--skill-shift',shift(skill)+'deg');
  }
  return art;
 }
 const common=['heal','burst','line','nova','pierce','surge','great_heal'].indexOf(key);
 if(!secret&&common>=0){
  art.classList.add('common-portrait');
  if(key==='line')art.classList.add('sonic-rush');
  art.style.backgroundPosition=(common%3*50)+'% '+(Math.floor(common/3)*50)+'%';
  if(locked)art.classList.add('dimmed');
  return art;
 }
 const index=cells[key];
 if(secret||index==null||index<0){
  art.classList.add('sealed');
  art.textContent='?';
 }else{
  art.style.backgroundPosition=(index%6*20)+'% '+(Math.floor(index/6)*20)+'%';
  if(locked)art.classList.add('dimmed');
 }
 return art;
}
