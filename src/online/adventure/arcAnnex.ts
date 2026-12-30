import vaults from './arcAnnex.json';

// Keep the historical floor plans untouched for replay and migration tests.
export function withVault<T extends {rows:string[];props:unknown[];areas:unknown[]}>(plan:T,n:number):T{
 const {changes,chest,area}=vaults[n-4];
 const rows=plan.rows.slice();
 for(const {i,row} of changes)rows[i]=row;
 return {...plan,rows,props:[...plan.props,chest],areas:[...plan.areas,area]};
}
