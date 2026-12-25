// Row-major cells in the 6×6 illustrated atlas. Base attacks and ultimates
// share the same family order, four rows apart.
const families=['hammer','greatsword','longsword','lance','dual_sword','twin_daggers','bow','handgun','katana','dagger'];
const cells:Record<string,number>={
 heal:10,force:11,guard:12,grace:13,prism:14,burst:15,line:16,nova:17,
 pierce:18,drain:19,surge:20,starfall:21,eclipse:22,
 panel_defense_up:23,panel_heal:34,panel_attack_up:35
};
export function skillPortrait(key:string,family='',locked=false,secret=false){
 const art=document.createElement('span');
 art.className='skill-portrait';
 art.setAttribute('aria-hidden','true');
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
