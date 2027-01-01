// node scripts/build-expedition-specialties.mjs — regenerate the game lookup and the SQL seed together.
import {readFileSync, writeFileSync, readdirSync} from 'node:fs'
import assert from 'node:assert/strict'
import {tsImport} from 'tsx/esm/api'
import {expeditionSpecialties} from './expedition-specialties.mjs'

const {ITEM_CATALOG}=await tsImport('../src/itemCatalog.ts',import.meta.url)
const {WEAPON_DEFS}=await tsImport('../src/data.ts',import.meta.url)
const dir='src/online/adventure/'
const get=name=>JSON.parse(readFileSync(dir+name,'utf8'))
const files=readdirSync(dir)
const plans=[get('floor1-maze.json'),...Array.from({length:29},(_,i)=>get(files.find(f=>f.startsWith('floor'+(i+2)+'-')&&f.endsWith('.json')))),...get('arcMaps.json')]
const catalog=new Map(ITEM_CATALOG.map(e=>[e.key,e]))
const weapons=new Map(WEAPON_DEFS.map(e=>[e.key,e]))
const familyOf=k=>k.startsWith('w_hammer_')?'hammer':weapons.get(k)?.weaponType??catalog.get(k)?.category
const entries=[]
function add(floor,enemyKey,role,items,thresholds,family=familyOf(items[0])){
 assert.equal(items.length,thresholds.length)
 const grades=items.map(k=>catalog.get(k)?.grade)
 for(const [i,k] of items.entries()){
  assert(grades[i]&&familyOf(k)===family,'Catalog mismatch '+floor+' '+enemyKey+' '+k+' '+family)
  assert(thresholds[i]>(thresholds[i-1]??0))
 }
 assert.equal(thresholds.at(-1),1)
 entries.push({floor,enemyKey,role,family,items,thresholds})
}

// Existing rewards are display-only. Floors 1–3 retain their original SQL and special cases.
const first=[
 {m_jelly:['gloves_leather','gloves_chain'],m_jelly_fragment:['gloves_weave_light_d','gloves_weave_light_c'],
  m_bat:['boots_weave_light_d','boots_weave_light_c'],m_bat_crystal:['w_hunter_bow','w_composite_bow','w_blackwood_bow'],
  m_moss:['armor_weave_heavy_d','armor_weave_heavy_c'],m_ghost:['n_ash','n_jade'],m_guard:['s_iron_round','s_mirror_silver'],
  m_wisp:['w_katana_iron','w_katana_mist','w_katana_fire'],m_mush:['w_iron_dagger','w_shadow_stiletto','w_sawtooth_dirk'],
  m_golem:['w_hammer_0','w_hammer_1','w_hammer_2']},
 {snow_wolf:['boots_weave_light_c','boots_weave_light_b'],snow_raven:['w_composite_bow','w_blackwood_bow'],
  snow_hare:['gloves_weave_light_c','gloves_weave_light_b'],snow_golem:['s_steel_bastion','s_frost_aegis'],snow_bear:['w_hammer_1','w_hammer_2']},
 {magma_bat:['n_wine','n_stag'],magma_salamander:['w_royal_spear','w_bone_lance'],magma_golem:['s_flame_aegis','s_watchman_guard'],
  magma_sentinel:['armor_weave_heavy_c','armor_weave_heavy_b'],magma_dragon:['w_executioner_blade','w_titan_cleaver']},
]
for(const [i,table] of first.entries())for(const [key,items] of Object.entries(table)){
 const role=plans[i].boss?.key===key?'boss':plans[i].enemies.some(e=>e.key===key&&e.elite)?'elite':'mob'
 add(i+1,key,role,items,items.length===3?[.60,.98,1]:[i===2 ? .85 : .90,1])
}

// Ordered C → SSS. Explicit keys keep the outcome stable even when the item catalog grows.
// Weapon lines with no non-exclusive SSS item are deliberately assigned to earlier floors.
const paths={
 katana:['w_katana_mist','w_katana_thunder','w_katana_sun','w_katana_dragon','w_katana_sky'],
 greatsword:['w_executioner_blade','w_titan_cleaver','w_holy_greatsword','w_grand_breaker','w_forged_greatsword_ss'],
 longsword:['w_knight_sword','w_rune_saber','w_paladin_edge','w_wind_s','w_wind_ss','w_wind_sss'],
 hammer:Array.from({length:6},(_,i)=>'w_hammer_'+(i+1)),
 lance:['w_royal_spear','w_bone_lance','w_drill_lance','w_dragon_lance','w_forged_lance_ss','w_astral_lance'],
 bow:['w_composite_bow','w_blackwood_bow','w_royal_bow','w_siege_arbalest','w_forged_bow_ss','w_light_bow_sss'],
 handgun:['w_forged_handgun_c','w_handgun_thunder','w_forged_handgun_a','w_light_handgun_s','w_forged_handgun_ss','w_astral_handgun'],
 dagger:['w_shadow_stiletto','w_sawtooth_dirk','w_moon_fang','w_assassin_requiem','w_forged_dagger_ss','w_astral_dagger'],
 dual_sword:['w_forged_dual_sword_c','w_forged_dual_sword_b','w_forged_dual_sword_a','w_dual_sword_ice','w_forged_dual_sword_ss','w_astral_dual_sword'],
 twin_daggers:['c','b','a','s','ss'].map(g=>'w_forged_twin_daggers_'+g).concat('w_astral_twin_daggers'),
 shield:['s_mirror_silver','s_watchman_guard','s_pearl_guard','s_prism_guard','s_wind_ss','s_light_sss'],
 necklace:['n_jade','n_stag','n_amethyst','n_moon','n_opal','n_celestial'],
}
const ranks=['C','B','A','S','SS','SSS']
// Keep cloth, boots and gloves in related sets, with matching pieces available from different enemies.
const sets={
 heavy:[4,12,14,25,33,37,53,62,65,73,88,92,100],
 light:[6,7,11,15,22,28,32,39,41,43,61,71,72,76,79,82,97],
 wa:[18,35,42,45,48,52,57,64,68,83,85,86,91,98],
 special:[17,19,50,55,63,70,74,77,90,95,99],
}
function pathFor(f,family){
 if(paths[family])return paths[family]
 const line=Object.keys(sets).find(k=>sets[k].includes(f))
 const keys=line?ranks.map(g=>'weave_'+line+'_'+g.toLowerCase()):['chain','plate','arcane','dragon','dawn',f%2?'crimson':'aqua']
 return keys.map(k=>family+'_'+k)
}
// Accent the location and the creature. Overrides never bypass the grade or family checks.
const variants={
 5:['s_dark_c','s_dark_b','s_dark_a','w_dark_longsword_b','w_dark_longsword_c','w_dark_greatsword_a','n_wine'],
 6:['w_katana_moon','w_light_katana_c','w_light_bow_a','n_wine','n_wolf'],
 8:['w_light_bow_a','w_light_bow_s','w_light_greatsword_a','w_light_longsword_b','w_light_longsword_c','w_light_longsword_s'],
 9:['s_frost_aegis','s_glacier_guard','n_sapphire','w_light_lance_b'],
 10:['w_dagger_fire','w_dual_sword_fire'],
 12:['s_chrono_guard','s_seraph_guard'],13:['w_dark_handgun_c','w_dark_handgun_s','n_emperor'],
 15:['w_light_lance_s'],16:['s_wind_s','s_wind_sss','w_light_bow_s'],
 17:['w_dark_dagger_s'],18:['s_prism_guard','w_light_dual_sword_s'],19:['w_dark_longsword_s','w_dark_handgun_s'],
 20:['s_requiem_guard','s_dark_sss','w_light_bow_s'],21:['w_dark_lance_s'],
 22:['w_dark_bow_s','w_dark_bow_sss'],23:['s_thunder_crown','s_wind_sss'],24:['w_wind_s'],
 25:['n_ruby','w_hammer_7'],
}
for(const [key,floors] of Object.entries({
 n_emperor:[26,34,36,47,66,69,77,81,90,93,99],n_fallen:[26,34,47,66,69,77,90,93,99],
 s_dark_sss:[32,46,58,69,80,87],s_wind_sss:[30,54,64,79,96],
 w_hammer_7:[35,43,55,65,73,75,89],w_hammer_8:[37,50,52,60,78,92],
 w_dark_bow_sss:[28,38,46,48,59,70,87],
}))for(const f of floors)(variants[f]??=[]).push(key)

function band(f,role){
 const boss=role==='boss'
 if(f<=6)return [0,[.55,boss ? .90 : role==='elite' ? .94 : .98,1]]
 if(f<=10)return [1,[.55,boss ? .90 : .98,1]]
 if(f<=15)return [2,[.55,boss ? .92 : .985,1]]
 if(f<=25)return [3,[.65,boss ? .99 : .999,1]]
 const cutoff=f<=50?0:f<=75?1:f<=99?2:3
 return [4,[(boss?[.97,.96,.95,.94]:[.995,.99,.985,.98])[cutoff],1]]
}
assert.equal(plans.length,101)
let previousBoss=first[2].magma_dragon
for(let f=4;f<=101;f++){
 const plan=plans[f-1],families=expeditionSpecialties[f]
 const keyed=new Map([...plan.enemies,plan.boss].map(e=>[e.key,e]))
 assert.deepEqual([...keyed.keys()].sort(),Object.keys(families).sort(),'Missing enemy on '+f)
 assert.equal(new Set(Object.values(families)).size,keyed.size,'Repeated family on '+f)
 for(const [key,mob] of keyed){
  const role=mob===plan.boss?'boss':mob.elite?'elite':'mob'
  const [start,thresholds]=band(f,role),family=families[key],line=pathFor(f,family)
  const items=thresholds.map((_,i)=>{
   const grade=ranks[start+i]
   const k=variants[f]?.find(k=>familyOf(k)===family&&catalog.get(k)?.grade===grade)??line[start+i]
   assert.equal(catalog.get(k)?.grade,grade,f+' '+key+' '+k)
   if(role==='boss')assert.equal(catalog.get(k).category,'weapon')
   assert(!weapons.get(k)?.exclusiveLoot)
   return k
  })
  if(role==='boss'){
   assert.notEqual(family,familyOf(previousBoss[0]),'Consecutive boss specialties on '+f)
   previousBoss=items
  }
  add(f,key,role,items,thresholds,family)
 }
}
const json=rows=>'[\n'+rows.map(r=>JSON.stringify(r)).join(',\n')+'\n]\n'
writeFileSync(dir+'expeditionDrops.json',json(entries))
const sql=readFileSync('scripts/expedition-specialties.sql.in','utf8')
writeFileSync('server/expedition-specialties.sql',sql.replace('__DROPS__',()=>json(entries.filter(e=>e.floor>=4))))
console.log(entries.length+' specialties across '+plans.length+' floors')
