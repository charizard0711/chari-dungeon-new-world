import {pathLabel,summitFloor} from './deepThemes';

// The same switch state and ordered steps are checked in online_summit_step.
const routes: Record<string,number[]> = {
 sequence:[1,2,3], reverse:[3,2,1], timed:[1,2], alternate:[1,2], echo:[1,2,1],
 still:[1,2], surge:[1,2,3], pendulum:[2,1,3], eclipse:[1,2,3], prism:[1,2,3,4,5,6,7],
};
const tones=['炎','氷','雷','風','水','闇','光'];
export const prismColors=[0xff6432,0xa1ecff,0xffce2d,0x59ed94,0x529dff,0xcf79fa,0xfffae2];
export function summitHint(id:number,order:number,progress:number,alt:boolean,seconds:number) {
 const event=summitFloor(id).event,route=routes[event];
 const pos=event==='timed'&&!seconds?0:progress;
 const next=route[pos];
 const required=event==='alternate'?pos===0:event==='still'?false:event==='surge'?true:event==='eclipse'?pos===1:null;
 const suffix=required!=null?pathLabel(id,required):event==='timed'?(seconds?'残り'+seconds+'秒':'12秒以内'):
  event==='prism'?tones[order-1]+' ・ 次は'+tones[next-1]:route.join('→');
 const eligible=next===order&&(required==null||alt===required);
 return {eligible,active:route.indexOf(order)<pos&&next!==order,text:(eligible?'◆ ':'')+order+'  '+suffix};
}
