// Indexes in the authored 4x4 stone / lantern / finial / mosaic sheets.
const cinders=0, storm=1, shadow=2, lacquer=3, jade=4, honey=5, nacre=6, ice=7,
 bronze=8, sand=9, granite=10, garnet=11, lapis=12, moss=13, marble=14, opal=15;
type Finish=readonly [number,number,number,number];
// Base flagstone, secondary material, structural ornaments, local flora/ore.
// The entry and its road share a material. The second is used at the east
// wing of dual-aspect floors, and as a border around the other courtyards.
const finishes: readonly Finish[]=[
 // 3–10
 [cinders,bronze,cinders,cinders], [storm,lapis,storm,storm],
 [shadow,garnet,shadow,shadow], [lacquer,jade,lacquer,lacquer],
 [jade,granite,jade,jade], [honey,marble,honey,honey],
 [nacre,lapis,nacre,nacre], [cinders,ice,cinders,ice],
 // 11–20
 [moss,jade,moss,moss], [sand,honey,sand,sand],
 [lacquer,jade,nacre,shadow], [bronze,granite,bronze,bronze],
 [jade,storm,storm,jade], [moss,lacquer,moss,jade],
 [garnet,shadow,garnet,garnet], [nacre,ice,nacre,marble],
 [shadow,opal,opal,opal], [marble,lapis,marble,marble],
 // 21–30
 [bronze,nacre,bronze,nacre], [ice,lapis,ice,ice],
 [storm,nacre,storm,storm], [sand,cinders,cinders,sand],
 [marble,granite,honey,marble], [shadow,nacre,shadow,nacre],
 [honey,cinders,honey,cinders], [ice,storm,ice,jade],
 [shadow,bronze,shadow,storm], [lapis,opal,opal,opal],
 // 31–40
 [nacre,sand,nacre,nacre], [lapis,bronze,lapis,lapis],
 [bronze,jade,bronze,cinders], [lacquer,garnet,lacquer,lacquer],
 [lapis,granite,bronze,lapis], [moss,opal,moss,garnet],
 [cinders,garnet,garnet,shadow], [ice,nacre,ice,nacre],
 [jade,honey,jade,moss], [marble,opal,marble,honey],
 // 41–50
 [sand,lacquer,sand,cinders], [nacre,marble,nacre,marble],
 [storm,bronze,storm,bronze], [garnet,granite,garnet,moss],
 [cinders,sand,cinders,granite], [opal,ice,opal,opal],
 [lacquer,nacre,nacre,bronze], [ice,marble,ice,marble],
 [marble,garnet,marble,garnet], [shadow,lapis,lapis,shadow],
 // 51–60
 [jade,nacre,nacre,moss], [lacquer,opal,lacquer,garnet],
 [marble,jade,granite,granite], [honey,moss,honey,moss],
 [granite,bronze,bronze,cinders], [lacquer,storm,bronze,nacre],
 [jade,marble,marble,marble], [garnet,honey,honey,garnet],
 [granite,jade,lacquer,lacquer], [nacre,storm,nacre,ice],
 // 61–70
 [moss,honey,jade,honey], [bronze,lapis,bronze,jade],
 [garnet,lacquer,garnet,garnet], [marble,nacre,marble,nacre],
 [sand,granite,sand,granite], [shadow,bronze,opal,garnet],
 [ice,opal,ice,opal], [jade,moss,jade,jade],
 [granite,sand,sand,shadow], [lacquer,honey,bronze,lapis],
 // 71–80
 [nacre,opal,opal,nacre], [marble,honey,honey,marble],
 [cinders,granite,cinders,bronze], [granite,shadow,shadow,granite],
 [jade,lacquer,lacquer,lacquer], [honey,jade,jade,marble],
 [lacquer,granite,shadow,nacre], [garnet,bronze,cinders,garnet],
 [moss,sand,honey,moss], [shadow,opal,shadow,opal],
 // 81–90
 [lapis,ice,ice,garnet], [bronze,cinders,cinders,bronze],
 [marble,shadow,honey,lapis], [nacre,moss,nacre,garnet],
 [bronze,honey,bronze,storm], [nacre,granite,lacquer,ice],
 [granite,garnet,shadow,garnet], [storm,opal,storm,bronze],
 [cinders,lapis,cinders,lapis], [shadow,storm,shadow,nacre],
 // 91–100, Zero
 [lacquer,marble,lacquer,marble], [ice,shadow,ice,shadow],
 [moss,garnet,garnet,garnet], [honey,lapis,honey,jade],
 [garnet,cinders,garnet,cinders], [ice,jade,nacre,ice],
 [lapis,storm,storm,lapis], [honey,shadow,marble,shadow],
 [shadow,granite,shadow,lapis], [marble,lapis,honey,marble],
 [lapis,nacre,lapis,nacre],
];
const materialColors=[
 'af4626','3762a0','5a356e','964130','2b7e6d','b67d36','2b95a6','5588be',
 '986432','ae6f3c','686573','913346','3d498c','487452','b7864e','8d629c',
];

export function routeFinish(id:number){ return finishes[id-3]; }
export function routeWallColor(id:number){
 return '#'+materialColors[routeFinish(id)[0]];
}
const contrastingBorders=new Set([32,37,40,49,54,60,64,70,72,78,88,94,100]);
export function routeFloorMaterial(id:number,x:number,y:number,center:number,border:boolean){
 const [base,other]=routeFinish(id);
 // Eastern half for paths whose mechanics toggle between the two aspects.
 if(id===10||id===15||(id===20&&y<82)||(id>=21&&id<=30)) return x>center?other:base;
 if(id===83)return (x+y)%2===0?base:other;
 if(id===98&&y<82)return x>center?other:base;
 if(id===101)return Math.abs(x-center)<=1&&y<82?other:base;
 if(y<82&&border&&contrastingBorders.has(id))return other;
 return base;
}
