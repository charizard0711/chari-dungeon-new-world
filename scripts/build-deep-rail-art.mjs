// Bake the existing brass carriage and the two covered sidings into one small atlas per floor.
// No palette processing, texture reads or extra game objects are needed at runtime.
import { chromium } from 'playwright';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import assert from 'node:assert/strict';

const dir='public/assets/online/';
const output=dir+'deep-rail-v1/';
const image=path=>'data:image/'+path.split('.').pop()+';base64,'+readFileSync(dir+path).toString('base64');
const sources={car:image('railway-v2/tram-directions.png'),shed:image('railway-v5/depot.webp')};
const palettes=[
 // enamel, second enamel, lamp, secondary light
 ['b82d17','4e1010','ff9a26','ff4d1f'], // magma flame
 ['25276b','625224','ffed59','78beff'], // thundercloud
 ['401353','14122d','ff67dc','9b59ff'], // eclipse
 ['cc6683','631f36','ffe4ea','ff98ca'], // cherry blossom
 ['329881','143c5b','84fff5','ddfff3'], // wing
 ['ffe59d','aa7518','fffce6','ffe883'], // radiant star
 ['1678a5','102351','84fcff','479afa'], // wave
 ['be2e13','1c85b2','ff993a','76fcff'], // flame and snow
 ['0b6458','282962','75ffd7','d8a7ff'], // cap and spores
 ['b46b29','6f3421','6cffff','ffeb96'], // hourglass
 ['0b576a','123140','9effde','64eadb'], // anchor
 ['944524','4f2223','ffb437','73eaff'], // escapement
 ['097864','b47517','64ffcb','ffdf48'], // cyclone and lightning
 ['46762c','164825','cfff72','efff9c'], // sapling
 ['952340','3d1029','ff517a','ffa4cd'], // rose
 ['9ebfdd','4178b8','b9fff9','f4d7ff'], // facets
 ['652990','212054','f286ff','70eaff'], // fractured crystal
 ['c5b27c','532b70','ffe67b','df94ff'], // scales
 ['b23b1d','1c7398','ff8b38','57ecff'], // steam
 ['86b3ce','3a2560','91eafd','d38fff'], // aurora
 ['2573b6','856127','62ebff','ffe358'], // torrent
 ['248160','af331d','65ffad','ff7c34'], // cinder
 ['c6a057','829cbc','fff4ab','88e3ff'], // chime
 ['331a59','13596e','bb73f1','22ffd6'], // abyss
 ['a7271d','d99114','ff6e33','fff061'], // solar
 ['aac4d9','208474','a8eaff','40ffcc'], // blizzard
 ['80571b','3a1752','ffdb52','bf7dfe'], // umbra
 ['972659','3c2979','ffbd67','c59bff'], // prism
];

async function paint({car,shed,palettes}){
 const decode=async src=>{const i=new Image();i.src=src;await i.decode();return i;};
 const [tram,depot]=await Promise.all([decode(car),decode(shed)]);
 const make=(w,h)=>Object.assign(document.createElement('canvas'),{width:w,height:h});
 const source=make(tram.width,tram.height),raw=source.getContext('2d');
 raw.drawImage(tram,0,0);
 const {data}=raw.getImageData(0,0,source.width,source.height);
 const regions=Array.from({length:4},(_,index)=>{
  const w=source.width/2,h=source.height/2,x0=index%2*w,y0=index>1?h:0;
  let l=x0+w,r=x0,t=y0+h,b=y0;
  for(let y=y0;y<y0+h;y++)for(let x=x0;x<x0+w;x++)if(data[(y*source.width+x)*4+3]>180){
    l=Math.min(l,x);r=Math.max(r,x);t=Math.min(t,y);b=Math.max(b,y);
  }
  return [l,t,r-l+1,b-t+1];
 });
 // Atlas coordinates also used by deepRailArt.ts. Four pixels of transparent bleed.
 const frames=[[368,4,180,360],[4,4,360,180],[552,4,180,360],[4,188,360,180],[4,372,452,276]];
 const rgb=s=>s.match(/../g).map(c=>parseInt(c,16));
 const mix=(a,b,x)=>a+(b-a)*x;
 const bound=v=>Math.max(0,Math.min(1,v));
 const tau=Math.PI*2;
 const spectrum=['#ff4d39','#6cb8ff','#ffe754','#51f7a7','#26dcfb','#be62ff','#fff2b7'];
 const rays=spectrum.map(c=>rgb(c.slice(1)));
 const results=[];
 for(const [idx,colors] of palettes.entries()){
   const floor=3+idx;
   const [base,dark,light,edge]=colors.map(rgb);
   const [ink,shade,lamp,glint]=colors.map(s=>'#'+s);
   const dual=floor===10||floor===15||floor>=20;
   const canvas=make(736,652),out=canvas.getContext('2d');
   for(const [j,[sx,sy,w,h]] of frames.entries()){
    const layer=make(w,h),g=layer.getContext('2d',{willReadFrequently:true});
    const isDepot=j===4,vertical=j===0||j===2;
    g.imageSmoothingQuality='high';
    if(isDepot)g.drawImage(depot,0,0,w,h);
    else g.drawImage(tram,...regions[j],0,0,w,h);
    // Preserve the original brushwork, brass highlights, warm leather and exact transparent cutout.
    const image=g.getImageData(0,0,w,h),pixels=image.data;
    for(let y=0;y<h;y++)for(let x=0;x<w;x++){
      const i=4*(y*w+x);
      if(!pixels[i+3])continue;
      const r=pixels[i],v=pixels[i+1],b=pixels[i+2];
      const amount=dual?bound((x/w-.46)*12.5):bound(y/h*1.22-.12);
      const roofFill=isDepot&&y>=30&&y<136&&Math.abs(x-w/2)<(y<54?56:185+(y-54)*.41);
      const metal=isDepot?(roofFill?bound((Math.min(v-r,b-r)+13)/14):0):bound((b-r-2)/13)*bound((b-v)/6);
      const glass=isDepot?0:bound((v-r-28)*.024)*bound((b-r-20)*.03);
      const fabric=!isDepot&&y>h*.38?bound((r-v*1.7)/20)*bound((b-v+12)/24):0;
      const sunlitWindow=isDepot&&y>=168&&y<205?bound((v-85)*.024)*bound((r-b-105)/70):0;
      const tone=(r*.35+v*.45+b*.2)/61;
      for(let c=0;c<3;c++){
        let enamel=mix(base[c],dark[c],amount);
        if(floor===30){
          // Seven enamel bands run from front to rear, with the same gold edging as other floors.
          const pos=bound(vertical?y/h:x/w)*6,start=Math.min(5,Math.floor(pos));
          enamel=.58*mix(rays[start][c],rays[start+1][c],pos-start);
        }
        const torch=mix(light[c],edge[c],amount);
        const enamelValue=(.91*enamel+9)*Math.pow(tone,1.25)+Math.max(0,tone-1)*23;
        let a=mix(pixels[i+c],enamelValue,metal);
        a=mix(a,(33+enamel*.58)*(r/132),fabric*.58);
        a=mix(a,torch*(v/207)+Math.max(0,v-210),glass);
        a=mix(a,torch*(v/211)+Math.max(0,v-190),sunlitWindow);
        pixels[i+c]=a;
      }
    }
    g.putImageData(image,0,0);
    g.globalCompositeOperation='source-atop';
    g.lineJoin=g.lineCap='round';
    function band(y0,y1,colors){
     const fill=g.createLinearGradient(0,y0,0,y1);
     colors.forEach((color,i)=>fill.addColorStop(i/(colors.length-1),color));
     return fill;
    }
    function line(path,color,width){
      g.strokeStyle=color;g.lineWidth=width;g.stroke(new Path2D(path));
    }
    function fill(path,color){
      g.fillStyle=color;g.fill(new Path2D(path));
    }
    function disk(x,y,r,color){
      g.beginPath();g.arc(x,y,r,0,tau);g.fillStyle=color;g.fill();
    }
    function ring(x,y,r,color,stroke){
      g.beginPath();g.arc(x,y,r,0,tau);g.strokeStyle=color;g.lineWidth=stroke;g.stroke();
    }
    function halo(x,y,r,color,power){
      const aura=g.createRadialGradient(x,y,0,x,y,r);
      aura.addColorStop(0,color);aura.addColorStop(.4,color+'66');aura.addColorStop(1,color+'00');
      g.save();g.globalAlpha=power;disk(x,y,r,aura);g.restore();
    }
    function radial(count,draw){
      g.save();for(let i=0;i<count;i++){draw(i);g.rotate(tau/count);}g.restore();
    }
    function badge(x,y,r){
     g.save();g.translate(x,y);g.scale(r/24,r/24);
     const brass=band(-24,24,['#fff4bc','#f6d07f','#aa6d28','#733b16','#d59035','#7f4113','#e4ad55','#513518']);
     const enamel=band(-18,18,[ink,'#101327',shade]);
     const stone=band(-14,15,['#fffede',lamp,glint]);
     disk(0,2,24,'#291b16');
     disk(0,0,23,brass);ring(0,0,22,'#50311a',.65);disk(0,0,19,enamel);ring(0,0,17,brass,1.5);
     radial(8,()=>{
       disk(0,-20,1.65,'#593111');disk(0,-20.5,1.15,'#fff1b9');
       line('M2 -20.5L5 -20L7 -19','#ffe7a89b',.7);
     });
     halo(0,0,20,lamp,.23);
     switch(floor){
      case 3:
       fill('M-10 -5Q-8 2 -6 -1Q-2 -8 -5 -15Q4 -12 5 -3L9 -8Q19 11 1 14Q-16 12 -10 -5Z',stone);
       fill('M-4 11Q-7 6 0 -2Q0 3 5 5Q7 14 -4 11Z','#fff6ae');
       break;
      case 4:
       fill('M-8 -1Q-17 -2 -12 -8Q-10 -11 -7 -9Q-1 -19 6 -10Q16 -11 13 -3Q12 -1 9 -1Z',glint);
       fill('M0 -6L-7 6H-1L-5 15L9 0H2L5 -6Z',lamp);
       break;
      case 5:
       fill('M4 -14C-18 -10 -5 15 13 5C7 18 -11 16 -14 1Q-15 -14 4 -14Z',stone);
       fill('M6 -13L8 -7L13 -5L8 -3L6 3L4 -3L-1 -5L4 -7Z',lamp);
       break;
      case 6:
       radial(5,()=>fill('M0 -2C-3 -4 -8 -9 -2 -15L0 -12L2 -15Q10 -9 0 -2Z',stone));
       disk(0,0,3,'#ffe591');
       break;
      case 7:
       for(const side of [-1,1]){
        g.save();g.scale(side,1);
        fill('M2 0Q5 -1 15 -10Q14 -3 9 -1L14 -3Q12 3 7 4L11 3Q7 9 2 8Z',stone);
        g.restore();
       }
       fill('M0 -6L3 5L0 12L-3 5Z','#fffce1');
       break;
      case 8:
       radial(8,i=>fill(i%2?'M0 -6L-2 -8L0 -13L2 -8Z':'M0 -4L-3 -7L0 -16L3 -7Z',i%2?glint:lamp));
       disk(0,0,5,lamp);
       break;
      case 9:
       fill('M-14 4Q-10 4 -6 -4Q3 -17 12 -6Q1 -9 4 0Q6 5 14 3Q7 10 -1 6T-14 4',stone);
       line('M-10 8Q-6 7 -1 10T9 10',lamp,2.5);
       break;
      case 10:
       fill('M-2 13Q-16 9 -12 -5L-9 -1Q-3 -8 -7 -13Q-3 -12 -2 -9Z',lamp);
       line('M3 -13V13M3 -6L8 -10M3 6L8 10M3 0H14M8 0L11 -5M8 0L11 5',glint,2.2);
       break;
      case 11:
       fill('M-13 0Q-10 -12 0 -12T13 0Q0 5 -13 0',stone);
       fill('M-2 2Q-2 9 -6 12Q0 15 6 12Q2 9 2 2Z',lamp);
       for(const [u,v] of [[-6,-3],[2,-8],[7,-3]])disk(u,v,1.7,'#3d3967');
       break;
      case 12:
       line('M-9 -11L8 11M9 -11L-8 11M-11 -11H11M-11 11H11',brass,3);
       fill('M-6 -7H6L0 0L7 9H-7L0 0Z',lamp);
       break;
      case 13:
       ring(0,-8,4,stone,3);
       line('M0 -4V12M-6 -1H6M-12 3Q0 20 12 3M-12 3H-8M12 3H8',stone,3);
       break;
      case 14:
       radial(8,()=>line('M0 -10V-14',stone,4.4));
       ring(0,0,9,stone,5);disk(0,0,3,glint);
       break;
      case 15:
       radial(5,k=>fill('M0 -3Q-1 -13 10 -11Q4 -9 4 -3L0 0Z',k%2?glint:lamp));
       disk(0,0,3,'#fffddf');
       break;
      case 16:
       fill('M-2 5Q-15 4 -13 -8Q-3 -7 -2 5M1 0Q1 -13 13 -12Q14 -2 1 0',stone);
       line('M-7 -3L0 8V13M0 8Q0 0 8 -7',stone,2.4);
       break;
      case 17:
       radial(6,()=>fill('M-3 -5Q-10 -16 0 -14Q11 -12 2 -4Z',lamp));
       radial(4,()=>fill('M0 -8Q11 -9 5 2L0 0Z',glint));
       disk(0,0,3,'#ffd080');
       break;
      case 18:
       fill('M0 -15L12 0L0 15L-12 0Z',stone);
       fill('M0 -12L8 0L0 11L-8 0Z',shade);
       fill('M0 -9L6 0H0V9L-6 0H0Z','#eefffe');
       break;
      case 19:
       fill('M4 -16L-11 2H-1L-6 16L12 -4H3Z',stone);
       line('M-10 -9L-7 -6M10 8L7 6',glint,2.4);
       break;
      case 20:
       line('M0 -11V10M-11 -6H11M-5 10H5M-9 -6V1M9 -6V1',brass,2.3);
       fill('M-14 0H-4Q-9 11 -14 0',lamp);fill('M4 0H14Q9 11 4 0',glint);
       disk(0,-7,2.8,'#fff6b4');
       break;
      case 21:
       line('M-12 3C-9 13 8 13 12 3M-7 0Q-11 -4 -7 -9M0 -1Q-4 -5 0 -12M7 0Q3 -3 7 -9',stone,2.8);
       line('M-10 3H10',glint,2);
       break;
      case 22:
       fill('M6 -14C-14 -10 -2 15 12 4C8 18 -11 14 -14 1Q-15 -12 6 -14Z',glint);
       g.save();g.translate(5,-4);
       radial(6,()=>line('M0 0V-8M-2 -6L0 -4L2 -6',lamp,1.6));
       g.restore();
       break;
      case 23:
       line('M-13 6Q-6 -1 0 6T13 6M-8 11Q-4 8 1 11T8 11',lamp,2.4);
       fill('M-4 -12H7L1 -6H9L-5 5L-2 -3H-8Z',glint);
       break;
      case 24:
       fill('M0 9C-13 9 -2 -8 -4 -12Q7 -7 8 0Q10 7 0 9Z',glint);
       line('M-13 -3Q-7 6 8 1Q17 -3 9 -6M-11 4Q-5 11 10 9',lamp,2.4);
       break;
      case 25:
       fill('M-11 6C-5 3 -11 -9 0 -10Q9 -9 8 0L11 6Z',stone);
       line('M-8 2H8M0 -9V-13',brass,2.5);
       disk(0,9,3,glint);
       break;
      case 26:
       fill('M-15 -1Q0 -15 15 -1Q2 13 -15 -1Z',glint);
       disk(0,-1,6,'#241332');disk(-2,-3,2,'#fffdee');
       line('M-8 8Q-5 5 0 9T9 9',lamp,2.6);
       break;
      case 27:
       disk(0,0,7,glint);ring(0,0,8,lamp,1.3);
       radial(8,()=>fill('M-2 -9L0 -15L3 -9Z',stone));
       break;
      case 28:
       radial(6,k=>line('M0 0V-13M-5 -11L0 -7L5 -11',k%2?lamp:glint,2.5));
       disk(0,0,3,'#fffef7');
       break;
      case 29:
       fill('M-14 -8L-7 -2L-5 -11H-3L2 0L6 -10L8 -3L14 -8L10 6H-10Z',glint);
       line('M-8 10H8',brass,3);
       fill('M-2 -13L-6 -1H-1L-3 6L6 -4H2L6 -13Z',lamp);
       break;
      case 30:
       radial(7,k=>fill('M-3 -7L0 -16L4 -7L0 -5Z',spectrum[k]));
       fill('M-5 -4L0 -10L0 -6L6 -9L5 -3L8 -1L6 5H0L-5 10L-7 3Z','#ffefc7');
       fill('M-2 -3L4 -2L1 1Z','#292442');
       break;
     }
     // Cast edge, enamel reflection and a small glint on the upper-left lip.
     const sheen=band(-17,12,['#fffcdb48','#ffecbe04','#100b1800','#08061245']);
     disk(0,0,16,sheen);
     line('M-16 -13Q-12 -18 -7 -19','#fff6d8',1.2);
     halo(-13,-15,7,'#ffecc4',.46);
     g.restore();
    }
    // Repeated enamel filigree is aligned with the cabin roof ribs in every orientation.
    function trim(x,y,length,direction,color){
      g.save();g.translate(x,y);g.scale(direction*length/60,1);
      const motif=[
       'M0 1Q14 2 13 -6Q27 -3 21 2Q32 6 42 -6Q45 1 40 3Q49 6 60 0',
       'M0 0H16L24 -6L21 3L40 -5L36 5L49 0H60',
       'M0 0C13 -5 32 10 41 -4Q38 6 29 6M47 0L50 -5L53 0L50 5Z M53 0H60',
       'M0 0Q14 -4 23 2Q35 7 60 0M14 0Q19 8 26 5Q19 -1 14 0M29 2Q33 -7 42 -6Q40 1 29 2',
       'M0 0Q22 1 37 -6Q32 -1 26 1Q37 1 46 -4Q42 1 37 2Q50 3 59 0',
       'M0 0H20L26 -6L32 0L26 6L20 0M32 0H41L45 -4L49 0L45 4L41 0M49 0H60',
       'M0 0Q12 -7 20 0T40 0T60 0M10 4Q15 0 20 4T40 4',
       direction===1?'M0 0H60M13 -4L17 0L13 4M29 -6L35 0L29 6M45 -4L49 0L45 4':'M0 0C18 3 23 -11 31 -4Q23 0 32 1Q38 1 41 -6Q58 -6 60 0',
       'M0 0C12 -17 34 17 52 -2C39 5 44 -10 53 -6T58 0',
       'M0 0L12 -6L24 0L36 6L48 0L36 -6L24 0L12 6Z M48 0H60',
       'M0 0C20 0 21 -8 33 -6Q40 -4 35 0Q34 -5 30 -2Q25 5 57 1',
       'M0 0H10V-5H23V0H34V5H48V0H60',
       direction===1?'M0 0L18 -6L15 3L35 -5L31 5L58 -3':'M0 0Q17 -8 28 0T50 0Q57 -9 42 -6',
       'M0 0Q22 -3 29 0Q37 -11 44 -5Q37 -5 33 0Q46 5 58 0M12 0Q19 10 26 5Q20 0 12 0',
       'M0 4Q18 -3 29 0Q28 -14 19 -6Q28 -7 27 0Q46 6 57 -3M39 2L45 7L46 3',
       'M0 0L20 -5L40 0L20 5Z M9 0L20 -3L31 0L20 3Z M40 0H60',
       'M0 0L12 3L19 -5L27 4L39 -3L47 1L52 -6L60 0M27 4L23 8M47 1L51 6',
       direction===1?'M0 0H10Q38 15 59 -2Q35 7 22 -4L18 -1L16 -5Z':'M0 0H10Q38 -15 59 2Q35 -7 22 4L18 1L16 5Z',
       'M0 0H12Q22 8 29 0T46 0H60M12 -5Q22 3 29 -5T46 -5',
       'M0 0Q23 -10 34 -5Q28 -2 30 3Q41 -6 50 0H60M28 2L23 6',
       'M0 0Q6 -6 12 0T24 0L30 -7L27 2L39 -4L36 4Q42 -3 48 0T60 0',
       'M0 0H14Q21 0 27 -6Q29 0 22 2Q34 6 44 -5Q44 5 34 4Q46 6 60 0',
       'M0 0H15L21 -5L27 0L21 5L15 0M27 0H32L39 -8L46 0L39 8L32 0M46 0H60',
       'M0 0C20 0 22 -9 34 -4Q41 1 32 4Q26 5 28 0Q34 -3 30 2M39 2Q48 9 60 0',
       'M0 0H18L20 -5L24 2L31 -7L30 3L43 -6L39 2L50 0H60',
       'M0 0Q14 6 30 -5Q41 -9 43 -3Q44 0 38 0M27 3Q40 7 48 1H60',
       'M0 0H11L18 -6L15 0L24 2L30 -5L35 2L43 -6L42 2L50 0H60',
       'M0 0L12 -5L24 0L36 5L48 0L36 -5L24 0L12 5L0 0M48 0H60',
      ][idx];
      line(motif,'#181219aa',4.7);
      line(motif,band(-6,6,['#fff4ad','#e4ad52','#9a4d20']),2.7);
      line(motif,color,.87);
      for(const k of [0,59]){
        disk(k,0,3,'#643914');disk(k,-.5,2.4,'#fdd875');disk(k,-1,1.65,color);
      }
      g.restore();
    }
    if(isDepot){
      trim(180,107,130,-1,lamp);trim(272,107,130,1,glint);
      badge(226,105,36);
      for(const x of [103,220,338])halo(x,183,28,x>225?glint:lamp,.36);
    }else if(vertical){
      const roof=j===0?174:162,cab=j===0?291:283;
      badge(90,roof,30);
      for(const sign of [-1,1]){
       g.save();g.translate(90+sign*37,sign<0?164:104);g.rotate(Math.PI/2);
       trim(0,0,60,sign,sign<0?lamp:glint);
       g.restore();
      }
      badge(90,cab,22);halo(90,41,25,lamp,.39);
    }else{
      const root=j===1?176:184;
      trim(root-13,55,48,-1,lamp);trim(root+13,55,48,1,glint);
      badge(root,137,23);
      halo(j===1?180:175,27,21,lamp,.47);
      halo(j===1?348:12,119,21,j===1?glint:lamp,.42);
    }
    out.drawImage(layer,sx,sy);
   }
   results.push(canvas.toDataURL('image/webp',.95).split(',')[1]);
 }
 return results;
}
mkdirSync(output,{recursive:true});
const browser=await chromium.launch({channel:'chrome',headless:true,args:['--mute-audio']});
try{
 const p=await browser.newPage();
 await p.goto('about:blank?mute=1');
 const files=await p.evaluate(paint,{...sources,palettes});
 for(const [index,item] of files.entries()){
  if(process.argv.includes('--summit')&&index<18)continue;
  const data=Buffer.from(item,'base64');
  assert.equal(data.toString('ascii',8,12),'WEBP');
  writeFileSync(output+'floor-'+(index+3)+'.webp',data);
  console.log('Built',index+3,'floor rail atlas',data.length,'bytes');
 }
}finally{await browser.close()}
