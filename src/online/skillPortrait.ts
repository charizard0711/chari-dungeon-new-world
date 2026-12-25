// Row-major cells in the 6×6 illustrated atlas. Base attacks and ultimates
// share the same family order, four rows apart.
const families=['hammer','greatsword','longsword','lance','dual_sword','twin_daggers','bow','handgun','katana','dagger'];
const cells:Record<string,number>={
 heal:10,force:11,guard:12,grace:13,prism:14,burst:15,line:16,nova:17,
 pierce:18,drain:19,surge:20,starfall:21,eclipse:22
};
const panelCells=['panel_heal','panel_attack_up','panel_defense_up'];
export function skillPortrait(key:string,family='',locked=false,secret=false){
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
 if(key==='second'){
  art.classList.add('second-skill');
  key='base';
 }
 const index=key==='base'||key==='ultimate'?families.indexOf(family)+(key==='ultimate'?24:0):cells[key];
 if(secret||index==null||index<0){
  art.classList.add('sealed');
  art.textContent='?';
 }else{
  art.style.backgroundPosition=(index%6*20)+'% '+(Math.floor(index/6)*20)+'%';
  if(locked)art.classList.add('dimmed');
 }
 return art;
}
