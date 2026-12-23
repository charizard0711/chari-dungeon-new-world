import {online} from './api';

export async function crestCall(action:string,payload:Record<string,unknown>={}){
 if(!online)throw Error('オンライン設定を確認してください。');
 const {data,error}=await online.rpc('online_inbox',{action,payload});
 if(error)throw Error(error.message);
 return data;
}
// Older servers do not expose crest_get. Only offer choices the server can save.
let supported=false,probe:Promise<boolean>|undefined;
export function crestSupport(){
 if(supported)return Promise.resolve(true);
 return probe??=crestCall('crest_get').then(r=>supported=!!r&&'pixels' in r)
  .catch(()=>false).finally(()=>{probe=undefined});
}
const cache=new Map<string,Promise<HTMLCanvasElement>>();
const side=96;
function canvas(){
 const c=document.createElement('canvas');c.width=c.height=side;return c;
}
export async function fitCrest(file:File){
 if(!['image/png','image/webp'].includes(file.type)||file.size>4194304)throw Error('PNG・WebP（4MBまで）');
 const bytes=new Uint8Array(await file.slice(0,12).arrayBuffer());
 if(!(bytes[0]===137&&bytes[1]===80&&bytes[2]===78&&bytes[3]===71)&&String.fromCharCode(...bytes.slice(8,12))!=='WEBP')throw Error('画像を確認してください。');
 const bitmap=await createImageBitmap(file);
 try{
  const c=canvas(),ctx=c.getContext('2d')!,scale=side/Math.max(bitmap.width,bitmap.height);
  const w=bitmap.width*scale,h=bitmap.height*scale;
  ctx.imageSmoothingQuality='high';ctx.drawImage(bitmap,(side-w)/2,(side-h)/2,w,h);
  const rgba=ctx.getImageData(0,0,side,side).data;
  if(!rgba.some((v,i)=>i%4===3&&v>0))throw Error('画像を確認してください。');
  return {url:c.toDataURL(),pixels:btoa(String.fromCharCode(...rgba))};
 }finally{bitmap.close()}
}
export function crestImage(crest:string){
 let promise=cache.get(crest);
 if(!promise){
  promise=crestCall('crest_get',{crest}).then(({pixels})=>{
   if(!pixels||pixels.length!==49152)throw Error('旗が変更されました。');
   const c=canvas(),ctx=c.getContext('2d')!,data=ctx.createImageData(side,side),raw=atob(pixels);
   for(let i=0;i<raw.length;i++)data.data[i]=raw.charCodeAt(i);
   ctx.putImageData(data,0,0);return c;
  }).catch(err=>{cache.delete(crest);throw err});
  if(cache.size>=96)cache.delete(cache.keys().next().value!);
  cache.set(crest,promise);
 }
 return promise;
}
export function showCrest(img:HTMLImageElement,id:string){
 void crestImage(id).then(c=>{img.src=c.toDataURL();img.style.objectFit='contain'}).catch(()=>{img.alt='旗が変更されました。'});
}
const loading=new Set<string>();
export function crestKey(textures:any,id:string,base:string){
 const key='clan_'+id;
 if(textures.exists(key))return key;
 if(!loading.has(id)){
  loading.add(id);
  void crestImage(id).then(c=>{
   if(!textures.exists(key))textures.addImage(key,c);
   loading.delete(id);
  }).catch(()=>setTimeout(()=>loading.delete(id),15000));
 }
 return base;
}
export function reportCrest(id:string){
 const b=document.createElement('button');b.type='button';b.textContent='旗を通報';
 b.onclick=async()=>{
  if(!window.confirm('この旗を運営に通報しますか？'))return;
  b.disabled=true;
  try{await crestCall('crest_report',{crest:id});b.textContent='通報しました。'}
  catch(e){b.textContent=(e as Error).message;b.disabled=false}
 };
 return b;
}
