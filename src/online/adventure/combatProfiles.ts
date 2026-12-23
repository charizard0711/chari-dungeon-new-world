import type {WeaponType} from '../../types';
import {MONSTER_DEFS} from '../../data';
export const WEAPON_COOLDOWN_MS:Record<WeaponType,number>={dagger:625,twin_daggers:667,dual_sword:769,katana:833,longsword:1000,lance:1111,bow:1250,handgun:556,greatsword:1538};
/** A cadence value; initiative is no longer decided by a movement turn. */
export const WEAPON_ATTACK_SPEED=Object.fromEntries(Object.entries(WEAPON_COOLDOWN_MS).map(([key,ms])=>[key,Math.round(100000/ms)]))as Record<WeaponType,number>;
export const weaponAttackSpeed=(type?:WeaponType)=>type?WEAPON_ATTACK_SPEED[type]??100:100;
export function baseAttackMs(type?:WeaponType){
 return type?WEAPON_COOLDOWN_MS[type]??1000:1000;
}

// Snapshot the server interval once per swing. The final 20% is idle time.
export function attackTiming(type?:WeaponType,intervalMs?:number){
 const cooldown=intervalMs&&Number.isFinite(intervalMs)&&intervalMs>0?intervalMs:baseAttackMs(type);
 const duration=cooldown*.8,impact=cooldown*.3;
 const ranged=type==='bow'||type==='handgun';
 // A heavy cut spends more of its approach overhead. For ranged weapons
 // the release, not the arrival of the projectile, is the contact drawing.
 const preparation=impact*(type==='bow' ? .65 : type==='handgun' ? .4 : type==='greatsword' ? .74 :
  type==='dagger'||type==='twin_daggers' ? .48 : type==='lance' ? .55 : .62);
 // Extra time goes into anticipation. Keep the actual cut short.
 const windup=ranged?preparation:Math.max(preparation,impact-(type==='greatsword'?106:85));
 const flight=ranged?impact-windup:0;
 return {cooldown,duration,rate:duration/268,windup,flight,impact,contact:ranged?windup:impact};
}
export type AttackMotion=ReturnType<typeof attackTiming>;

// The painted rig makes contact at .51. Accelerate into the cut and spend
// the longer recovery on settling back into stance, even at low attack speed.
export function attackPhaseAt(motion:AttackMotion,elapsed:number){
 const {windup,contact,duration}=motion;
 const age=Math.max(0,Math.min(duration,elapsed));
 if(age<contact){
  if(contact===windup)return .51*age/contact;
  return age<windup ? .32*age/windup : .32+.19*(age-windup)/(contact-windup);
 }
 const progress=(age-contact)/(duration-contact);
 return .51+.49*progress*(1+RECOVERY_EASE*(1-progress));
}

const RECOVERY_EASE=.65;
// Invert the recovery curve for the second blade's contact drawing at .668.
const offhandProgress=((1+RECOVERY_EASE)-Math.sqrt((1+RECOVERY_EASE)**2-4*RECOVERY_EASE*(.668-.51)/.49))/(2*RECOVERY_EASE);
export function offhandDelay(motion:AttackMotion){
 return (motion.duration-motion.contact)*offhandProgress;
}

// Skills have separately authored effect, volley and audio clocks.
export function skillTiming(type?:WeaponType){
 const duration=type==='greatsword'?380:type==='bow'?340:type==='dagger'||type==='handgun'?220:268;
 const rate=duration/268,windup=58*rate;
 return {duration,rate,windup,impact:windup+(type==='handgun'?90:type==='bow'?180:type==='lance'?52:65)*rate};
}
export function movementStepMs(value?:number,speedBoost=false){
 const base=Math.max(110,Math.min(400,value??152));
 return speedBoost?Math.round(base/1.3):base;
}
export function enemyAttackSpeed(key:string){const m=MONSTER_DEFS.find(v=>v.key===key);return m?.behavior==='slow'?65:key==='m_bat'||key==='m_dark_ninja'?115:m?.ranged?85:90;}
