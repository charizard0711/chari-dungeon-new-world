import {chromium} from 'playwright';
import {createServer} from 'vite';
import {mkdir, writeFile} from 'node:fs/promises';

const server=await createServer({server:{host:'localhost',port:5568,hmr:false}});
let browser;
try{
 await server.listen();
 browser=await chromium.launch({channel:'chrome',args:['--mute-audio']});
 const page=await browser.newPage();
 await page.route('**/costume.html*',r=>r.fulfill({contentType:'text/html',body:'<body></body>'}));
 await page.goto(server.resolvedUrls.local[0]+'costume.html?mute=1');
 const result=await page.evaluate(async()=>{
  const {moonLook}=await import('/src/online/moonlit/look.ts');
  const {outfit,renderActor}=await import('/src/online/moonlit/renderer.js');
  const {gear}=await import('/src/online/moonlit/gear.js');
  const make=(width,height)=>{
   const c=document.createElement('canvas');c.width=width;c.height=height;
   return c.getContext('2d',{willReadFrequently:true});
  };
  const trial=make(180,150);
  const hero={gender:'female',hair:'gold'};
  function set(name,prefix=''){
   if(!name)return hero;
   const suffix=name==='pumpkin'?'pumpkin_witch':name;
   return {...hero,armor:prefix+'armor_'+name,boots:prefix+'boots_'+suffix,gloves:prefix+'gloves_'+suffix};
  }
  // The throat shadow must keep its skin tone even with saturated hair dyes.
  const neck=make(240,320);
  for(const hair of ['brown','gold','silver','black','blue','red']){
   neck.clearRect(0,0,240,320);
   renderActor(neck,120,318,300,await outfit(moonLook({...hero,hair})),'down','idle',0,0,false);
   const [r,g,b,a]=neck.getImageData(120,75,1,1).data;
   if(a<240||r<=g||g<=b)throw Error('Unexpected neck tint: '+hair);
  }
  // Compare the bare male jaw and collarbones against the undyed sprite.
  for(const dir of ['down','right','left','up']){
   let original;
   for(const hair of ['red','silver','blue','gold','brown','black']){
    neck.clearRect(0,0,240,320);
    renderActor(neck,120,318,300,await outfit(moonLook({gender:'male',hair})),dir,'idle',0,0,false);
    const skin=neck.getImageData(80,72,80,32).data;
    if(!original)original=skin;
    else if(!skin.every((v,i)=>v===original[i]))throw Error('Male collar tint: '+dir+' '+hair);
    if(dir==='down'&&hair==='silver'){
     const [r,g,b]=neck.getImageData(120,32,1,1).data;
     if(b<=r||g<=r)throw Error('Missing silver hair');
    }
   }
  }
  const preview=make(1120,724);
  preview.fillStyle='#0e1a2c';preview.fillRect(0,0,1120,724);
  const rows=['素体','軽装','重装','SSS'];
  const poses=[['down','idle',0],['right','walk',.3],['up','attack',.48],['down','sit',1],['down','fall',1]];
  const motion=make(1250,1000);
  motion.fillStyle='#152539';motion.fillRect(0,0,1250,1000);
  for(const [i,key] of ['','weave_light_b','plate','crimson'].entries()){
   const suit=await outfit(moonLook(set(key)));
   {
    const x=140+280*i;
    preview.fillStyle='#172941';preview.fillRect(x-131,18,262,688);
    preview.fillStyle='#ffda93';preview.font='bold 23px sans-serif';preview.textAlign='center';
    preview.fillText(rows[i],x,62);
    renderActor(preview,x,401,302,suit,'down','idle',0,0,false);
    for(const [k,d] of ['right','up'].entries())renderActor(preview,x-63+126*k,655,158,suit,d,'idle',0,0,false);
   }
   const armed=await outfit(moonLook({...set(key),weapon:i===1?'w_light_bow_a':i===2?'w_soldier_blade':'w_dark_greatsword_a',shield:i===2?'s_iron_round':null}));
   for(const [j,[dir,action,t]] of poses.entries()){
    renderActor(motion,125+j*250,223+i*250,130,armed,dir,action,t,0,false);
   }
  }
  let count=0;
  for(const armor of gear.armor)for(const prefix of ['','star_']){
   const look=moonLook(set(armor.key.slice(6),prefix));
   if(!look.boots||!look.gloves||look.armor.key!==armor.key)throw Error(armor.key);
   const suit=await outfit(look);
   for(const [dir,action,t] of poses){
    trial.clearRect(0,0,180,150);
    renderActor(trial,90,135,110,suit,dir,action,t,0,false);
    const rgba=trial.getImageData(0,0,180,150).data;
    let solid=0;
    for(let j=3;j<rgba.length;j+=4)if(rgba[j]>128)solid++;
    if(solid<420)throw Error([armor.key,prefix,action,solid].join(' '));
    count++;
   }
  }
  return {count,preview:preview.canvas.toDataURL(),motion:motion.canvas.toDataURL()};
 });
 await mkdir('tmp',{recursive:true});
 for(const name of ['preview','motion'])await writeFile('tmp/female-'+name+'.png',Buffer.from(result[name].split(',')[1],'base64'));
 console.log('PASS: female outfit rendering',result.count);
}finally{
 await browser?.close();
 await server.close();
}
