const series = [
 ['leather','旅人','D'],
 ['chain','鎖編み','C'],
 ['plate','騎士','B'],
 ['arcane','秘術','A'],
 ['dragon','竜鱗','S'],
 ['dawn','暁白','SS'],
 ['aqua','蒼白','SSS'],
 ['crimson','紅黒','SSS'],
 ['pumpkin','かぼちゃ騎士','A'],
 ['weave_heavy_d','鉄兵','D'],
 ['weave_light_d','斥候','D'],
 ['weave_wa_d','木綿','D'],
 ['weave_special_d','盗賊','D'],
 ['weave_heavy_c','近衛騎士','C'],
 ['weave_light_c','狩人','C'],
 ['weave_wa_c','浪人','C'],
 ['weave_special_c','傭兵','C'],
 ['weave_heavy_b','銀狼','B'],
 ['weave_light_b','疾風','B'],
 ['weave_wa_b','忍び','B'],
 ['weave_special_b','海賊','B'],
 ['weave_heavy_a','聖騎士','A'],
 ['weave_light_a','飛竜','A'],
 ['weave_wa_a','紅蓮の武者','A'],
 ['weave_special_a','暗殺者','A'],
 ['weave_heavy_s','黒竜','S'],
 ['weave_light_s','雷獣','S'],
 ['weave_wa_s','鬼神','S'],
 ['weave_special_s','吸血鬼','S'],
 ['weave_heavy_ss','天帝','SS'],
 ['weave_light_ss','不死鳥','SS'],
 ['weave_wa_ss','九尾','SS'],
 ['weave_special_ss','死神','SS'],
 ['weave_heavy_sss','神王','SSS'],
 ['weave_light_sss','竜皇','SSS'],
 ['weave_wa_sss','天照','SSS'],
 ['weave_special_sss','魔王','SSS'],
] as const;
const grades=['D','C','B','A','S','SS','SSS'];
const slots=['armor','boots','gloves'] as const;
export const armorSets=series.map(([armor,name,grade])=>{
 const pair=armor==='pumpkin'?'pumpkin_knight':armor;
 const rank=grades.indexOf(grade)+1;
 return {armor,boots:'boots_'+pair,gloves:'gloves_'+pair,name,grade,hp:rank*5,defence:rank};
});
export const wovenSets=armorSets.filter(x=>x.armor.startsWith('weave_'));
type Gear=Record<string,unknown>;
const clean=(v:unknown)=>String(v??'').replace(/^star_/,'').replace(/^armor_/,'').replace(/^pumpkin_(male|female)$/,'pumpkin');
export function setDetails(slot:string,key:string,gear:Gear){
 const part=slots.find(x=>x===slot);
 if(!part)return;
 const base=clean(key);
 const set=armorSets.find(x=>x[part]===base);
 if(!set)return;
 const missing=slots.filter(s=>!gear[s]||clean(gear[s+'_key'])!==set[s]);
 return {set,missing};
}
export function activeArmorSet(gear:Gear){
 const info=setDetails('armor',String(gear.armor_key),gear);
 return info&&!info.missing.length?info.set:undefined;
}
