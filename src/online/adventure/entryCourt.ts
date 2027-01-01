type Tile = { x:number; y:number };
export type EntryCourt = {
 x:number; y:number; w:number; h:number;
 spawn:Tile; crystal:Tile; exit:Tile;
 /** Facades are centred on the middle foot tile. A bench extends right by one tile. */
 left:Tile; right:Tile; lampL:Tile; lampR:Tile; bench:Tile; brazier:Tile;
};
const tile=(x:number,y:number)=>({x,y});

function court(floor:number): EntryCourt {
 if(floor===3)return {
  x:9,y:88,w:25,h:17,spawn:tile(21,97),crystal:tile(21,95),exit:tile(21,88),
  left:tile(14,95),right:tile(28,95),lampL:tile(18,94),lampR:tile(24,94),
  bench:tile(14,98),brazier:tile(26,96),
 };
 if(floor===4)return {
  x:44,y:77,w:21,h:6,spawn:tile(53,80),crystal:tile(52,81),exit:tile(57,77),
  left:tile(47,78),right:tile(61,78),lampL:tile(53,78),lampR:tile(59,78),
  bench:tile(46,81),brazier:tile(61,81),
 };
 if(floor===6)return {
  x:26,y:76,w:23,h:9,spawn:tile(37,80),crystal:tile(37,82),exit:tile(37,76),
  left:tile(30,78),right:tile(44,78),lampL:tile(34,77),lampR:tile(40,77),
  bench:tile(29,82),brazier:tile(44,82),
 };
 // Symmetric processional courts alternate with staggered quay, cloister and terrace plans.
 // Keep the neighbouring speed tile, the train gate line and the arrival lanes free.
 const formal=[8,10,17,18,20,30,32,40,41,50,64,70,72,78,88,94,98,100,101].includes(floor);
 const side=formal?0:floor%2?1:-1, rise=formal?0:floor%3-1;
 return {
  x:22,y:83,w:21,h:8,spawn:tile(31,88),crystal:tile(30,89),exit:tile(32,83),
  left:tile(25+Math.min(side,0),86+Math.min(0,rise)),right:tile(39+Math.max(side,0),86-Math.max(0,rise)),
  lampL:tile(29,85+Math.max(0,rise)),lampR:tile(35,85-Math.min(0,rise)),
  bench:tile(24+(side>0?1:0),89),brazier:tile(38+(side<0?1:0),89),
 };
}

const courts=Array.from({length:99},(_,i)=>court(i+3));
export function entryCourt(floor:number):EntryCourt|undefined { return courts[floor-3]; }

/** Also consumed by scripts/build-expeditions.mjs when exporting server collision masks. */
export function courtFootprint(c:EntryCourt):Tile[] {
 const facade=({x,y}:Tile)=>[tile(x-1,y),tile(x,y),tile(x+1,y)];
 return [...facade(c.left),...facade(c.right),c.lampL,c.lampR,c.bench,tile(c.bench.x+1,c.bench.y),c.brazier];
}
const footprint=courts.map(c=>new Set(courtFootprint(c).map(p=>p.y*256+p.x)));
export function entryCourtBlocked(floor:number,x:number,y:number) {
 return footprint[floor-3]?.has(y*256+x)??false;
}
