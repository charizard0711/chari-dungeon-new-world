import type Phaser from 'phaser';

// Phaser revokes loader blob URLs immediately after decoding. Remember the
// original path by image identity, including across scene restarts and renames.
const sources=new WeakMap<HTMLImageElement,string>();
export function trackIconSources(scene:Phaser.Scene){
 const files=new Map<string,string>();
 const loaded=(file:Phaser.Loader.File)=>{
  if(file.type==='image'&&file.src&&!file.src.startsWith('blob:'))files.set(file.key,file.src);
 };
 const complete=(key:string,type:string,image:unknown)=>{
  if(type!=='image')return;
  const src=files.get(key);
  if(src&&image instanceof HTMLImageElement)sources.set(image,src);
  files.delete(key);
 };
 scene.load.on('load',loaded).on('filecomplete',complete);
 scene.events.once('shutdown',()=>{
  scene.load.off('load',loaded).off('filecomplete',complete);
 });
}

type IconSource=string|Promise<string>;
// Keep cropped / composited artwork at its original resolution. Never wait
// for a synchronous GPU readback and PNG encode while laying out a grid.
export function createIconCache(scene:Phaser.Scene,maxSide=384){
 const cache=new Map<string,IconSource>();
 const owned=new Set<string>();
 const assignments=new WeakMap<HTMLImageElement,IconSource>();
 let closed=false;
 const manifest=new Map<string,string>();
 for(const entry of scene.registry.get('assetManifest')??[]){
  if(entry.kind==='image')manifest.set(entry.key,entry.path);
 }
 function get(key:string):IconSource{
  const cached=cache.get(key);
  if(cached)return cached;
  const path=manifest.get(key);
  if(!scene.textures.exists(key))return path??'';
  const f=scene.textures.getFrame(key);
  if(!f)return '';
  const src=f.source.image as CanvasImageSource;
  if(!f.cutX&&!f.cutY){
   if(path&&(src instanceof HTMLImageElement&&src.src.startsWith('data:')||
     f.cutWidth===f.source.width&&f.cutHeight===f.source.height))return path;
   if(src instanceof HTMLImageElement&&f.cutWidth===src.naturalWidth&&f.cutHeight===src.naturalHeight){
    const url=sources.get(src)??src.src;
    if(url&&!url.startsWith('blob:'))return url;
   }
  }
  const canvas=document.createElement('canvas');
  const scale=Math.min(1,maxSide/Math.max(f.cutWidth,f.cutHeight));
  canvas.width=Math.max(1,Math.round(f.cutWidth*scale));
  canvas.height=Math.max(1,Math.round(f.cutHeight*scale));
  canvas.getContext('2d',{willReadFrequently:true})!.drawImage(src,f.cutX,f.cutY,f.cutWidth,f.cutHeight,0,0,canvas.width,canvas.height);
  const pending:Promise<string>=new Promise(resolve=>canvas.toBlob(blob=>{
   if(closed||!blob){
    if(cache.get(key)===pending)cache.delete(key);
    resolve('');return;
   }
   const url=URL.createObjectURL(blob);
   owned.add(url);
   if(cache.get(key)===pending)cache.set(key,url);
   resolve(url);
  }));
  cache.set(key,pending);
  return pending;
 }
 function assign(img:HTMLImageElement,source:IconSource){
  assignments.set(img,source);
  img.decoding='async';
  if(typeof source==='string'){if(source)img.src=source;return;}
  void source.then(url=>{if(url&&!closed&&assignments.get(img)===source)img.src=url;});
 }
 function destroy(){
  closed=true;
  for(const url of owned)URL.revokeObjectURL(url);
  owned.clear();cache.clear();
 }
 return {get,assign,needsTexture:(key:string)=>!manifest.has(key),invalidate:(key:string)=>cache.delete(key),destroy};
}
