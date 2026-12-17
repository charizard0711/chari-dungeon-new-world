// Decode even late replies (the next frame can refer to them). Do not expose the baseline to Phaser.
export function motionDecoder(){
 let lastId:number|undefined,base:any;
 return (msg:any)=>{
  if(msg.base!==undefined){
   if(!base||msg.base!==lastId)throw Error('移動情報を再同期します。');
   for(const [path,value] of msg.edits){
    let parent=base;
    for(let i=0;i<path.length-1;i++){
     if(!Object.prototype.hasOwnProperty.call(parent,path[i]))throw Error('Invalid frame');
     parent=parent[path[i]];
    }
    const key=path.at(-1);
    if(value===undefined)delete parent[key];
    else Object.defineProperty(parent,key,{value,writable:true,configurable:true,enumerable:true});
   }
  }else if(msg.motion)base=msg.data;
  else return msg;
  lastId=msg.id;
  return {id:lastId,data:structuredClone(base)};
 };
}
