// The station, furniture, landing ornament and train are chosen for the world they
// serve. Landmarks themselves are individually illustrated, one per destination.
const styles = {
 forge:     [0,0,0,2,0,0,0x79231b,0xff9352],
 tempest:   [1,1,4,1,1,4,0x164f62,0x92faff],
 eclipse:   [2,2,2,7,4,2,0x452957,0xe9aaff],
 garden:    [3,3,5,3,3,3,0x983b4c,0xffb3d0],
 wind:      [1,1,1,1,2,1,0x156059,0x9fffc9],
 heaven:    [4,4,4,0,2,4,0x284980,0xffdfa2],
 ocean:     [5,5,7,6,6,5,0x0e6076,0x65fff7],
 forest:    [6,1,1,5,2,1,0x2e5d32,0xdcff91],
 pyramid:   [7,6,3,4,8,6,0x884724,0xffdc84],
 foundry:   [8,6,3,4,0,6,0x594132,0xffc671],
 pirate:    [9,5,6,6,6,9,0x1c484c,0x56f7be],
 rose:      [10,2,2,7,5,2,0x6a1737,0xff7391],
 mirror:    [11,7,4,0,1,7,0x435e98,0xbeffff],
 stars:     [12,8,8,8,4,8,0x22396e,0xffd27e],
 glacier:   [13,7,4,1,7,7,0x285e85,0x9defff],
 sun:       [14,0,0,2,0,0,0x982d18,0xffdb66],
 spore:     [15,1,1,5,4,1,0x573669,0xadffdf],
 void:      [16,2,2,7,4,2,0x381751,0xb69aff],
 genesis:   [17,8,8,8,8,4,0x4a4484,0xffda76],
 justice:   [4,4,9,0,2,4,0x1a4184,0x7cecff],
 tides:     [12,8,8,6,6,8,0x103059,0x83eeff],
} as const;
const worlds: (keyof typeof styles)[] = [
 // 3–10
 'forge','tempest','eclipse','garden','wind','heaven','ocean','forge',
 // 11–20
 'spore','pyramid','pirate','foundry','tempest','forest','rose','mirror','void','justice',
 // 21–30
 'garden','glacier','tempest','sun','heaven','void','sun','glacier','eclipse','genesis',
 // 31–40
 'ocean','stars','foundry','garden','stars','forest','eclipse','glacier','forest','heaven',
 // 41–50
 'pyramid','ocean','tempest','rose','sun','mirror','pirate','glacier','heaven','void',
 // 51–60
 'ocean','garden','eclipse','forest','foundry','pirate','garden','rose','garden','ocean',
 // 61–70
 'wind','foundry','rose','heaven','pyramid','spore','mirror','forest','pyramid','stars',
 // 71–80
 'ocean','genesis','forge','eclipse','garden','wind','pirate','forge','forest','void',
 // 81–90
 'glacier','sun','foundry','ocean','foundry','mirror','eclipse','tempest','forge','void',
 // 91–100 & Zero
 'garden','glacier','rose','heaven','rose','glacier','stars','genesis','void','genesis','tides',
];
export function stationTheme(floor:number) {
 const theme=worlds[floor-3];
 const [depot,style,set,statue,tree,train,velvet,light]=styles[theme];
 const row=['courtyardA','courtyardB','courtyardC'][Math.floor(set/3)];
 const furniture=(i:number)=>set===9?'justice'+(3+i):row+(set%3*3+i);
 const art={
  landmark:floor===20?'justice0':'relic'+floor, station:floor===20?'justice1':'depots'+(depot<9?'A':'B')+depot%9,
  bench:furniture(0), lamp:furniture(1), brazier:furniture(2),
  arch:floor===20?'justice8':'arches'+style, wall:floor===20?'justice7':'balcony'+style,
  statue:floor===20?'justice2':'sentinels'+statue, garden:'garden'+tree, seal:'seals'+style,
  crystal:floor===20?'justice6':'crystals'+style,
 };
 return {theme,art,train:train===4?'express':'train'+(train===9?8:train>4?train-1:train),velvet,light,style};
}
export const waystationKey=(name:string)=>'waystation-'+name;
