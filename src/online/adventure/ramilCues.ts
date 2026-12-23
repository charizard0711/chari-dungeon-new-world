import {attacks} from './ramilBlocking';
export const effects=['portal','phoenix','arrow','thrust','impact','seal','blessing','recall','stride'] as const;
type Effect=typeof effects[number];
export type Cue={fx:Effect;at:number;level:number;pan:number;rate:number};
// Seconds on the room clock. Keep the two weapons distinct and share a single impact on Ramil.
export function effectCues(count:number){
 const cues:Cue[]=[];
 function cue(fx:Effect,at:number,level:number,pan=0,rate=1){cues.push({fx,at,level,pan,rate})}
 cue('portal',19.07,.46,.18,.94);
 cue('portal',19.52,.36,.34,1.06);
 for(const c of attacks(count)){
  const pan=(c.target[0]-50.5)*.09;
  if(c.role==='scarlet'){cue('arrow',c.contact-.045,.38,.27);cue('phoenix',c.contact-.06,.82,.18);}
  else cue('thrust',c.contact-.17,.55,(c.x-50.5)*.09);
  if(c.index<0&&c.role==='scarlet')continue;
  cue('impact',c.hit,c.index<0?.94:.76,pan,c.index<0?.78:1+c.index*.035);
  if(c.index>=0)cue('seal',c.hit+.085,.46,pan,1+c.index*.045);
 }
 return cues.sort((a,b)=>a.at-b.at);
}
