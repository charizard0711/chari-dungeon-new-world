import {gradeColorHex} from '../../data';
import {getLanguage, translate as tr} from '../../i18n';
import {CATALOG_TABS, ITEM_CATALOG, WEAPON_NAMES} from '../../itemCatalog';
import type {AdventureEnemy} from './types';
import drops from './expeditionDrops.json';

type Enemy=Pick<AdventureEnemy,'id'|'key'|'name'|'boss'|'retainer'|'escort'|'prismatic'>&{fragment?:boolean};
const byFloor=new Map<number,Map<string,typeof drops[number]>>();
for(const row of drops){
 if(!byFloor.has(row.floor))byFloor.set(row.floor,new Map());
 byFloor.get(row.floor)!.set(row.enemyKey,row);
}
const gear=new Map(ITEM_CATALOG.map(d=>[d.key,d]));
const families:Record<string,string>={...Object.fromEntries(CATALOG_TABS.map(t=>[t.key,t.label])),...WEAPON_NAMES,hammer:'ハンマー'};

// The first-floor server uses the same art key for both bats and split jellies.
export function dossierDrop(floor:number,enemy:Enemy){
 if(enemy.escort||enemy.retainer)return;
 let key=enemy.key;
 if(floor===1){
  if(key==='m_jelly'&&enemy.fragment)key='m_jelly_fragment';
  if(key==='m_bat'&&enemy.name!=='遺跡コウモリ'){
   if(enemy.name!=='結晶コウモリ')return;
   key='m_bat_crystal';
  }
  if(key==='m_golem'&&enemy.id!=='guardian')return;
 }
 const row=byFloor.get(floor)?.get(key);
 if(!row||(row.role==='boss')!==!!enemy.boss)return;
 if(enemy.boss&&enemy.id!==key)return;
 return row;
}

export function mountDossierDrops(panel:HTMLElement){
 const box=document.createElement('section');
 box.hidden=true;
 box.className='dossier-drops';
 panel.append(box);
 let previous:ReturnType<typeof dossierDrop>,language=getLanguage(),star=false;
 // Called on postupdate. Rebuild only on target, variant or language change.
 return (floor:number,enemy?:Enemy)=>{
  const row=enemy&&dossierDrop(floor,enemy);
  const prismatic=!!(row&&enemy?.boss&&enemy.prismatic);
  if(previous===row&&language===getLanguage()&&star===prismatic)return;
  previous=row;language=getLanguage();star=prismatic;
  box.replaceChildren();box.hidden=!row;
  if(!row)return;
  const heading=document.createElement('strong');
  heading.textContent=tr('特産装備')+'　'+tr(families[row.family]??'武器');
  const note=document.createElement('p');
  note.textContent=tr(row.role==='boss'?'ボス宝箱の武器枠 95%':'装備抽選時 95%');
  box.append(heading,note);
  for(const key of row.items){
   const item=gear.get(key);
   if(!item?.grade)continue;
   const line=document.createElement('div'),rank=document.createElement('strong');
   rank.textContent=item.grade;
   rank.style.color=gradeColorHex(item.grade);
   // Dawn / Dusk items already include a grade suffix in the catalog.
   line.append(rank,tr(item.name).replace(/ \[[A-Z]+\]$/,''));
   box.append(line);
  }
  if(prismatic){
   const hint=document.createElement('p');
   hint.className='dossier-prismatic';
   hint.textContent='★ '+tr('宝箱の装備はすべて色違い');
   box.append(hint);
  }
 };
}
