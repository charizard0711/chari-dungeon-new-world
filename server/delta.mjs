// Ordered websocket stream. One independent baseline per connection, never shared across accounts.
function diff(before,next,path,edits){
 if(before===next)return;
 if(!before||!next||typeof before!=='object'||typeof next!=='object'||Array.isArray(before)!==Array.isArray(next)){
  edits.push([path,next]);return;
 }
 if(Array.isArray(next)){
  if(before.length!==next.length){edits.push([path,next]);return}
  for(let i=0;i<next.length;i++)diff(before[i],next[i],[...path,i],edits);
 }else{
  for(const k in before)if(!Object.hasOwn(next,k))edits.push([[...path,k]]);
  for(const k in next)if(before[k]!==next[k])diff(before[k],next[k],[...path,k],edits);
 }
}
export function motionEncoder(){
 let previous,lastId;
 return (id,data)=>{
  const edits=[];
  let msg={id,data};
  if(previous&&previous.roomId===data.roomId&&previous.floor===data.floor&&previous.characterId===data.characterId){
   diff(previous,data,[],edits);
   if(edits.length<150)msg={id,base:lastId,edits};
  }
  previous=data;lastId=id;
  return msg;
 };
}
