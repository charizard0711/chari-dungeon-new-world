import type {OnlineCharacter,WorldState} from './worldApi';

const fields=['inventory','gear','equipment','instances','quickSlots','warehouse'] as const;
type PartialWorld=Omit<WorldState,'characters'> & {bagToken:string};

/** One immutable baseline per scene. Never trust a token without the matching character and payload. */
export class SessionBag {
 private cache?:{id:string;token:string;bag:Record<string,unknown>};
 fork(){const next=new SessionBag();next.cache=this.cache;return next;}
 get token(){return this.cache?.token??null;}
 restore(data:PartialWorld,current:WorldState):WorldState|undefined{
  const {bagToken,active,...rest}=data;
  if(!active||!bagToken)return;
  if(fields.every(key=>Object.prototype.hasOwnProperty.call(active,key))){
   const bag=Object.fromEntries(fields.map(key=>[key,active[key as keyof OnlineCharacter]]));
   this.cache={id:active.id,token:bagToken,bag:structuredClone(bag)};
  }
  const cached=this.cache;
  if(!cached||cached.id!==active.id||cached.token!==bagToken){
   this.cache=undefined;
   return;
  }
  const full={...active,...structuredClone(cached.bag)};
  return {...rest,active:full,characters:current.characters.map(c=>c.id===full.id?full:c)};
 }
}
