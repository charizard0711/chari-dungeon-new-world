// Rebuild the four garden palettes and the doorstep-to-gate walks, once, outside the game.
// The four columns match gardenMap's north/east/west/south ordering. No runtime pixel reads.
import {chromium} from 'playwright';
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
const sources={};
for(const key of ['oak','shrub','flowers','gate','cypress','tile-0','tile-1','tile-4','tile-5']){
 sources[key]='data:image/webp;base64,'+readFileSync('public/assets/online/town-garden-v2/'+key+'.webp').toString('base64');
}

async function paint(sources){
 const canvas=(w,h)=>Object.assign(document.createElement('canvas'),{width:w,height:h});
 const img={};
 for(const [key,url] of Object.entries(sources)){
  const source=new Image();source.src=url;await source.decode();img[key]=source;
 }
 const target=canvas(1152,768),out=target.getContext('2d');
 const palette=[
  ['#111d2f','#315072','#7291b2','#bacbd4','#d49a42','#fff4c8'], // north, star compass on slate
  ['#4b2415','#ac5426','#d9975b','#ffce7d','#fee9ad','#fffadb'], // east, tiled sun court
  ['#37212b','#624959','#ad8895','#d8c5a4','#ef9db3','#ffe9ed'], // west, stepping stones
  ['#153534','#387365','#78ae9d','#cae2bc','#dca650','#fff4bd'], // south, jade rosette
 ];
 const rgb=color=>color.slice(1).match(/../g).map(n=>Number.parseInt(n,16));
 const clamp=n=>Math.min(1,Math.max(0,n));
 const tau=Math.PI*2;
 let seed=472;
 function random(){seed=(seed*16807)%2147483647;return seed/2147483647;}
 function gradient(ctx,x,y,w,h,...colors){
  const a=ctx.createLinearGradient(x,y,x+w,y+h);
  colors.forEach((c,i)=>a.addColorStop(i/(colors.length-1),c));
  return a;
 }
 for(let d=0;d<4;d++){
  const [shade,edge,body,lite,gold,ivory]=palette[d];
  out.save();out.translate(d*288,0);
  // A wide landing and a slim central path. Real paving textures keep the light granular.
  const ctx=out;
  const box=(x,y,w,h,c)=>{ctx.fillStyle=c;ctx.fillRect(x,y,w,h);};
  const shape=(p,c)=>{ctx.fillStyle=c;ctx.fill(p);};
  const diamond=(x,y,r,c)=>{
   const p=new Path2D();p.moveTo(x,y-r);p.lineTo(x+r,y);p.lineTo(x,y+r);p.lineTo(x-r,y);p.closePath();shape(p,c);
  };
  const flower=(x,y,r,count)=>{
   ctx.save();ctx.translate(x,y);
   for(let i=0;i<count;i++){
    ctx.rotate(tau/count);
    shape(new Path2D('M0 0 Q-8 -7 0 -15 Q8 -7 0 0'),gradient(ctx,0,0,0,-15,gold,ivory));
   }
   diamond(0,0,r,shade);diamond(0,0,r*.64,ivory);
   ctx.restore();
  };
  const landing=new Path2D('M2 0H286V61L252 95H192V384H96V95H36L2 61Z');
  ctx.save();
  ctx.globalAlpha=.46;ctx.filter='blur(4px)';shape(landing,'#202012');ctx.restore();
  ctx.save();ctx.clip(landing);
  box(0,0,288,384,shade);
  if(d===2){
   ctx.drawImage(img['tile-4'],0,0,288,384);
   box(0,0,288,384,'#49393b83');
   for(let n=0;n<64;n++){
    const x=random()*288,y=random()*384;
    ctx.fillStyle=n%2?'#776655':'#3c593f';ctx.beginPath();ctx.ellipse(x,y,3,1.5,n,0,tau);ctx.fill();
   }
   for(let n=-1;n<6;n++){
    const x=144+(n%2?6:-5),y=116+n*50;
    const p=new Path2D();
    for(let j=0;j<10;j++){
     const a=j*tau/10,r=.87+random()*.17;
     p.lineTo(x+38*Math.cos(a)*r,y+24*Math.sin(a)*r);
    }
    p.closePath();
    ctx.save();ctx.translate(0,5);shape(p,'#362c2c');ctx.restore();
    ctx.lineWidth=3;ctx.strokeStyle='#c8b9ac';ctx.stroke(p);
    shape(p,gradient(ctx,x-11,y-24,21,48,'#bdac9f','#918886','#756969'));
   }
   for(let x=0;x<288;x+=96)box(x+1,2,94,54,gradient(ctx,x,0,0,60,'#ddcdc2','#a49391','#776560'));
  }else{
   const surface=d===1?'tile-0':d===3?'tile-5':'tile-1';
   ctx.drawImage(img[surface],0,0,288,384);
   ctx.globalCompositeOperation='multiply';
   box(0,0,288,384,d===1?'#ffbf94':d===3?'#99ccc1':'#89a8cb');
   ctx.globalCompositeOperation='source-over';
   box(0,0,288,384,edge+'2a');
   for(const x of [98,181]){
    box(x,87,9,297,shade);
    box(x+2,87,5,297,body);
    box(x+3,87,2,297,gold);
    for(let y=96;y<384;y+=32){
     diamond(x+4.5,y,5,shade);diamond(x+4.5,y,3,ivory);
    }
   }
   for(const row of [3,10])box(2,row,284,3,row===3?shade:gold);
   for(const x of [33,74,214,255])diamond(x,39,7,shade),diamond(x,39,5,gold),diamond(x,39,3,ivory);
   for(const y of [96,288]){
    box(106,y,76,1,ivory);box(106,y+1,76,2,shade);
   }
   const x=144,y=170;
   if(d===1||d===0){
    diamond(x,y,29,shade);diamond(x,y,26,gold);diamond(x,y,23,edge);
    if(d===1)flower(x,y,6,8);
    else{
     for(let i=0;i<8;i++){
      ctx.save();ctx.translate(x,y);ctx.rotate(i*tau/8);
      const length=i%2?12:21;
      shape(new Path2D('M0 -'+length+' L4 -4 L0 0 Z'),gold);
      shape(new Path2D('M0 -'+length+' L-4 -4 L0 0 Z'),ivory);ctx.restore();
     }
    }
   }else{
    for(const [r,c] of [[23,shade],[21,gold],[19,edge]]){
     ctx.fillStyle=c;ctx.beginPath();ctx.arc(x,y,r,0,tau);ctx.fill();
    }
    flower(x,y,5,6);
   }
  }
  ctx.strokeStyle=shade;ctx.lineWidth=8;ctx.stroke(landing);
  ctx.strokeStyle=lite;ctx.lineWidth=4;ctx.stroke(landing);
  ctx.globalAlpha=.24;ctx.globalCompositeOperation='multiply';ctx.drawImage(img['tile-1'],0,0,288,384);
  ctx.restore();
  if(d===2){
   for(let i=0;i<115;i++){
    const x=10+random()*268,y=15+random()*359;
    if(y>80&&Math.abs(x-144)<38&&i%3)continue;
    ctx.fillStyle=i%2?'#ffb6c7':'#ffecf1';ctx.beginPath();ctx.ellipse(x,y,3,1.7,i,0,tau);ctx.fill();
   }
  }
  // Keep the original painted branches, leaves, inflorescences and carved stone. Use
  // separate ramps for foliage and blossoms so the four plantings are distinguishable.
  const leaves=[
   ['#0d2422','#24544a','#79a890','#c0d7a8'],
   ['#493214','#895a21','#e09320','#ffdc77'],
   ['#4f182b','#c44163','#ff94ae','#fff0ea'],
   ['#092b2a','#147368','#65b790','#cdedac'],
  ][d].map(rgb);
  const blooms=[
   ['#233042','#5774a7','#d1dcff','#fffffa'],
   ['#751b12','#d74318','#ff8729','#fff799'],
   ['#591621','#d64065','#ff89ad','#ffdfec'],
   ['#3e1c5a','#8450b3','#ca8fed','#fff8ff'],
  ][d].map(rgb);
  function plant(key,x,y,w,h){
   const layer=canvas(w,h),g=layer.getContext('2d');
   g.imageSmoothingQuality='high';g.drawImage(img[key],0,0,w,h);
   const pixels=g.getImageData(0,0,w,h),p=pixels.data;
   for(let i=0;i<p.length;i+=4){
    if(p[i+3]<10)continue;
    const [r,v,b]=[p[i],p[i+1],p[i+2]];
    const t=i/4/w/h;
    const crown=key==='oak'||key==='cypress';
    const blossom=key!=='cypress'&&key!=='oak'&&(b-r>12&&b-v>7||v>145&&r>v&&v-b>45&&key==='shrub');
    const leaf=!blossom&&v>b+5&&(v>r-9||crown&&t<.62&&v>r*.77);
    if(!leaf&&!blossom)continue;
    const ramp=blossom?blooms:leaves;
    const position=clamp((.26*r+.55*v+.19*b)/221)*2.999;
    const lo=Math.floor(position),shift=position-lo;
    const level=blossom?.95:key==='oak'?.95:d===1?.25:d===2&&key==='cypress'?.1:.56;
    for(let c=0;c<3;c++)p[i+c]=p[i+c]*(1-level)+level*(ramp[lo][c]*(1-shift)+ramp[lo+1][c]*shift);
   }
   g.putImageData(pixels,0,0);out.drawImage(layer,x,y);
  }
  plant('oak',2,388,174,182);
  plant('shrub',182,388,104,88);
  plant('flowers',182,482,104,88);
  plant('gate',2,582,188,158);
  plant('cypress',196,578,90,188);
  out.restore();
 }
 return target.toDataURL('image/webp',.94).split(',')[1];
}

const browser=await chromium.launch({channel:'chrome',headless:true,args:['--mute-audio']});
try{
 const page=await browser.newPage();
 await page.goto('about:blank?mute=1');
 const data=Buffer.from(await page.evaluate(paint,sources),'base64');
 const dirname='public/assets/online/housing-v3/';
 mkdirSync(dirname,{recursive:true});
 writeFileSync(dirname+'garden.webp',data);
 console.log('Built 4 garden walks, gates and seasonal planting',data.length,'bytes');
}finally{await browser.close();}
