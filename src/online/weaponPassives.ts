import type {WeaponType} from '../types';

export type WeaponPassive = {code: string; level: number};

const definitions = [
 ['研磨',4000,1,3,'通常攻撃ダメージ +%V%'],
 ['早業',1200,1,4,'攻撃速度 +%V%'],
 ['会心',900,3,8,'通常攻撃の会心率 +%V%（初撃のみ）'],
 ['先手',700,6,16,'敵ごとに自分の最初の一撃 +%V%'],
 ['追い討ち',600,4,10,'HP30%以下の敵へのダメージ +%V%'],
 ['万全',500,4,10,'自分のHP80%以上の間、ダメージ +%V%'],
 ['雑魚狩り',400,5,12,'通常MOBへのダメージ +%V%'],
 ['巨獣狩り',350,5,13,'中ボス・エリアボスへのダメージ +%V%'],
 ['踏み込み',300,7,18,'2マス歩いた後の次の一撃 +%V%'],
 ['構え',250,6,14,'2秒間移動しないと、移動するまでダメージ +%V%'],
 ['連撃',140,2,5,'同じ敵に当て続けると、1回ごとにダメージ +%V%。最大4回分'],
 ['勝ち鬨',120,7,17,'敵を倒すと8秒間、攻撃速度 +%V%'],
 ['吸命',100,1,4,'通常攻撃を5回当てるごとに最大HPの %V% を回復'],
 ['反撃',85,20,55,'被弾後の次の一撃 +%V%。6秒に1回'],
 ['抑え込み',70,6,14,'通常攻撃4回ごとに、対象からの被ダメージを4秒間 −%V%'],
 ['足止め',60,15,35,'通常攻撃4回ごとに、対象の移動速度を2秒間 −%V%。ボスには半分'],
 ['技の心得',50,12,28,'武器スキルのダメージ +%V%'],
 ['背水',40,14,32,'自分のHP35%以下の間、ダメージ +%V%'],
 ['波紋',32,40,90,'通常攻撃5回ごとに、対象の周囲2マスにも %V% の追加ダメージ'],
 ['戦技回収',25,8,18,'敵を倒すと武器スキルを %V歩ぶん充填。3秒に1回'],
 ['残響',18,35,80,'通常攻撃4回ごとに、少し遅れて同じ敵に %V% の追撃'],
 ['転戦',16,18,32,'敵を倒すと5秒間、移動速度 +%V%。次の一撃も +%W%'],
 ['双撃',14,35,65,'武器スキル命中の0.8秒後、同じ範囲へ %V% の追撃'],
 ['急所破り',12,50,110,'HP半分以下のボスへの通常攻撃 +%V%。8秒に1回'],
 ['不屈',10,10,28,'致死ダメージを耐え、最大HPの %V% まで回復。120秒に1回'],
 ['武装覚醒',8,40,75,'武器スキル命中後8秒間、通常攻撃に %V% の残像追撃。1秒に1回まで'],
] as const;

const tiers=[
 {end:4,rank:'基礎',symbol:'●',color:'#35ddf5'},
 {end:10,rank:'上質',symbol:'◆',color:'#49d66e'},
 {end:15,rank:'希少',symbol:'✦',color:'#6595ff'},
 {end:21,rank:'秘伝',symbol:'✷',color:'#bc73ff'},
 {end:24,rank:'伝説',symbol:'✹',color:'#ff9a33'},
 {end:26,rank:'神話',symbol:'✵',color:'#ff596e'},
] as const;

export const WEAPON_PASSIVES = definitions.map(([name,weight,min,max,effect],index)=>{
 const {rank,symbol,color}=tiers.find(tier=>index<tier.end)!;
 return {code:String.fromCharCode(65+index),name,weight,min,max,effect,rank,symbol,color};
});

export function weaponPassiveDetails(passive: WeaponPassive|undefined){
 const definition=WEAPON_PASSIVES.find(item=>item.code===passive?.code);
 if(!passive||!definition)return undefined;
 const level=Math.min(10,Math.max(1,passive.level));
 const scale=(a:number,b:number)=>Math.round(a+(b-a)*(level-1)/9);
 const value=scale(definition.min,definition.max);
 return {
  ...definition,level,value,
  description:definition.effect.replace('%V',String(value)).replace('%W',String(scale(25,50))),
 };
}

/** Display only. The server rolls once on the first damaging hit of a normal attack. */
export function weaponCriticalStats(type:WeaponType,passive?:WeaponPassive,key=''){
 const bonus=passive?.code==='C' ? weaponPassiveDetails(passive)?.value??0 : 0;
 return {chance:(type==='dagger'||type==='katana'?10:5)+bonus+(key==='w_wind_d'?1:key==='w_wind_c'?2:key==='w_forged_handgun_a'?3:key==='w_forged_twin_daggers_b'?2:key==='w_secret_tide'?4:/^w_(handgun_(fire|water|thunder|ice)|secret_solar)$/.test(key)?8:0),multiplier:type==='greatsword'?2:1.5};
}
