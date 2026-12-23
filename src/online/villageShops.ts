export const TOWN_SOUTH=34;
export const SHOP_LOTS=[{x:2,y:29},{x:7,y:29},{x:17,y:29},{x:22,y:29}] as const;
export const VILLAGE_SHOPS={smith:{id:'forge',label:'闇の鍛冶屋',art:'forge'},barber:{id:'barber',label:'南門の床屋',art:'barber'},lottery:{id:'lottery',label:'星くじ売り場',art:'lottery'},resident:{id:'resident',label:'村主の店',art:'housing_booth'}} as const;
export type VillageShop=keyof typeof VILLAGE_SHOPS;
export type VillageShopState={race?:string;shops?:Record<string,string>;levels?:Record<string,number>};
export function villageShopLayout(village?:VillageShopState){
 return SHOP_LOTS.flatMap((position,slot)=>{
  const key=village?.shops?.[slot] as VillageShop|undefined;
  return key&&key in VILLAGE_SHOPS?[{...position,...VILLAGE_SHOPS[key],key,slot}]:[];
 });
}
export const shopLotBlocked=(x:number,y:number)=>y>=27&&y<=29&&SHOP_LOTS.some(p=>Math.abs(p.x-x)<=1)||(y===28||y===32)&&(x===9||x===15);
