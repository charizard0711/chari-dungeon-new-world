export type VillageInvite = {
 id:string;
 kind:'village'|'dungeon';
 target:string;
 name:string;
 ms:number;
};

// The inbox also carries a departure signal. It must never become a join prompt.
export function isVillageInvite(data:unknown):data is VillageInvite{
 if(!data||typeof data!=='object')return false;
 const value=data as Record<string,unknown>;
 return !value.departed&&(value.kind==='village'||value.kind==='dungeon')
  &&typeof value.id==='string'&&value.id.trim().length>0
  &&typeof value.target==='string'&&value.target.trim().length>0
  &&typeof value.name==='string'&&value.name.trim().length>0
  &&typeof value.ms==='number'&&Number.isFinite(value.ms)&&value.ms>0;
}
