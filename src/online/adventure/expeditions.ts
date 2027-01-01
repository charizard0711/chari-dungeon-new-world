import changes from './expeditions.json';

type Plan = {
 rows:string[]; props:unknown[]; areas:{id:string}[]; enemies:object[]; decor:unknown[];
};

/** Apply after the historic vaults, so server migrations and old replays can
 * still address the same original cells, NPCs, chests and puzzle objects. */
export function withExpedition<T extends Plan>(base:T,n:number):T {
 const {rows,area,entry,chest,guard,decor}=changes[n-3];
 const areas=base.areas.map(a=>a.id==='entry'&&n!==4&&n!==5?{...a,...entry}:a);
 return {
  ...base,rows:Object.assign(base.rows.slice(),rows),areas:[...areas,area],
  props:[...base.props,chest],enemies:[...base.enemies,{...base.enemies[0],...guard}],
  decor:decor??base.decor,
 };
}
