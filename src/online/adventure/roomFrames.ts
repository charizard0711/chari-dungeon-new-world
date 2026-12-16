import type {CombatPulse} from './realtimePulse';

type Frame = CombatPulse & {
 tokens:Record<string,string>;
 chunks:Record<string,unknown>;
 enemyCount:number;
 frameSource:'shared'|'tick'|'committed';
};

/** One scene, one in-flight reader. Discard the whole baseline on a missing page. */
export class RoomFrames {
 legacy=false;
 private pages=new Map<string,unknown>();
 private signatures:Record<string,string>={};
 get known(){return this.signatures;}
 restore(raw:Frame):CombatPulse|undefined{
  if(!raw.tokens)return raw;
  const {tokens,chunks,enemyCount,frameSource,...pulse}=raw;
  const next=new Map<string,unknown>();
  const reset=()=>{this.pages.clear();this.signatures={};return undefined;};
  if(!Number.isSafeInteger(enemyCount)||enemyCount<0||!chunks)return reset();
  for(const [key,hash] of Object.entries(tokens)){
   if(Object.prototype.hasOwnProperty.call(chunks,key))next.set(key,chunks[key]);
   else if(this.signatures[key]===hash&&this.pages.has(key))next.set(key,this.pages.get(key));
   else return reset();
  }
  const enemies:CombatPulse['snapshot']['enemies']=[];
  for(let i=0;i<enemyCount;i+=8){
   const page=next.get('e'+i/8);
   if(!Array.isArray(page)||page.length!==Math.min(8,enemyCount-i))return reset();
   enemies.push(...page);
  }
  if(!next.has('map')||!next.has('history'))return reset();
  this.pages=next;
  this.signatures=tokens;
  // Animation code must never change a page that matches a server hash.
  return {...pulse,...structuredClone({
   exploration:next.get('map') as CombatPulse['exploration'],
   snapshot:{...pulse.snapshot,...next.get('history') as object,enemies}
  })};
 }
}
