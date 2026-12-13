import type {EquipmentGrade} from '../types';

const grades: readonly EquipmentGrade[]=['D','C','B','A','S','SS','SSS'];
const defence={
 armor:[1,2,3,4,5,6,7],
 shield:[2,4,6,8,10,13,16],
 accessory:[1,1,2,2,3,3,4],
} as const;
export const defensiveSlots=['armor','shield','boots','gloves','necklace'] as const;

export function equipmentDefence(category:string,grade?:EquipmentGrade){
 if(!grade)return 0;
 const index=grades.indexOf(grade);
 const values=category==='armor'||category==='shield'?defence[category]
  :category==='boots'||category==='gloves'||category==='necklace'?defence.accessory:undefined;
 return values?.[index]??0;
}

export function onlineEquipmentDescription(entry:{category:string;grade?:EquipmentGrade;description:string}){
 // The shared catalog includes legacy flat bonuses. ZERO calculates critical chance per equipped weapon.
 if(entry.category==='weapon')return entry.description.replace(/^[^\n：]+：会心率\+\d+%(?:\n|$)/gm,'').replace(/・会心率\+\d+%/g,'').trimEnd();
 const bonus=equipmentDefence(entry.category,entry.grade);
 if(!bonus)return entry.description;
 const defenceLine=`防御力 +${bonus}`;
 if(entry.category==='shield')return entry.description.replace(/^防御力 [^\n]*/,defenceLine);
 if(entry.category==='armor')return `${entry.description.split('\n',1)[0]}\n${defenceLine}`;
 return `${entry.description}\n${defenceLine}`;
}
