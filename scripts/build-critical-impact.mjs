// Offline, original critical hit artwork and foley. Run with node scripts/build-critical-impact.mjs.
import {mkdirSync,writeFileSync} from 'node:fs';
import {chromium} from 'playwright';

const path='public/assets/online/critical-v1/';
mkdirSync(path,{recursive:true});

// A short pitched crack with a falling body, then two bright crystal resonances.
// All synthesis is offline and deterministic. No sound device or decoded sample source is involved.
function crystal(){
  const rate=44100, frames=Math.ceil(rate*.56);
  const data=new Float32Array(frames);
  let state=241273;
  const rnd=()=>((state=Math.imul(1664525,state)+1013904223>>>0)/2147483648)-1;
  const sample=(s)=>Math.round(rate*s);
  const env=(t,attack,decay)=>(1-Math.exp(-t/attack))*Math.exp(-t/decay);
  function tone(start,hz,level,attack,decay,pitchDrop=0,phase=0){
    for(let i=sample(start);i<frames;i++){
      const t=(i-sample(start))/rate;
      data[i]+=level*env(t,attack,decay)*Math.sin(phase+2*Math.PI*(t*hz+pitchDrop*.018*(1-Math.exp(-t/.018))));
    }
  }
  function burst(start,level,lo,hi,attack,decay){
    let low=0,high=0;
    const a=1-Math.exp(-2*Math.PI*lo/rate),b=1-Math.exp(-2*Math.PI*hi/rate);
    for(let i=sample(start);i<frames;i++){
      const t=(i-sample(start))/rate,n=rnd();
      low+=a*(n-low);high+=b*(n-high);
      data[i]+=level*(high-low)*env(t,attack,decay);
    }
  }
  // Front edge and short secondary snap.
  tone(0,98,.84,.0014,.041,206);
  tone(.002,194,.25,.001,.036,125);
  burst(.0005,1.55,980,6600,.0004,.013);
  burst(.005,1.75,210,1850,.003,.033);
  burst(.034,.55,1800,8450,.0007,.013);
  // Detuned inharmonic partials and tiny reflections.
  for(const [start,hz,level] of [[.003,784,.32],[.035,1174.66,.27],[.067,1568,.10]]){
    for(const [ratio,mix,decay] of [[1,1,.105],[1.008,.36,.085],[1.995,.34,.073],[2.78,.15,.051],[4.126,.1,.039]]){
      const phase=rnd()*Math.PI;
      tone(start,hz*ratio,level*mix,.0019,decay,11,phase);
      tone(start+.051,hz*ratio,level*mix*.17,.005,decay*.85,-4,phase);
    }
  }
  let peak=0,last=0;
  data.forEach((v,i)=>{
    const damp=(frames-i)/(.045*rate);
    last+=.72*(v-last);
    data[i]=Math.tanh(last*1.2)*Math.min(1,damp*damp);
    peak=Math.max(peak,Math.abs(data[i]));
  });
  const wav=Buffer.alloc(44+2*frames);
  wav.write('RIFF',0);wav.writeUInt32LE(wav.length-8,4);wav.write('WAVEfmt ',8);
  wav.writeUInt32LE(16,16);wav.writeUInt16LE(1,20);wav.writeUInt16LE(1,22);
  wav.writeUInt32LE(rate,24);wav.writeUInt32LE(rate*2,28);
  wav.writeUInt16LE(2,32);wav.writeUInt16LE(16,34);
  wav.write('data',36);wav.writeUInt32LE(frames*2,40);
  data.forEach((v,i)=>wav.writeInt16LE(Math.round(25100*v/peak),44+i*2));
  writeFileSync(path+'crystal-break.wav',wav);
}
crystal();

const browser=await chromium.launch({channel:'chrome',headless:true,args:['--mute-audio']});
try{
  const page=await browser.newPage();
  await page.goto('about:blank?mute=1');
  const output=await page.evaluate(()=>{
    const canvas=document.createElement('canvas');
    canvas.width=800;canvas.height=724;
    const g=canvas.getContext('2d');
    const pi=Math.PI;
    const glow=(x,y,r,...colors)=>{
      const light=g.createRadialGradient(x,y,0,x,y,r);
      colors.forEach((v,i)=>light.addColorStop(i/(colors.length-1),v));
      g.fillStyle=light;
      g.fillRect(x-r,y-r,2*r,2*r);
    };
    function shard(inner,outer,width,fill){
      g.beginPath();
      g.moveTo(inner,0);g.lineTo(inner+(outer-inner)*.31,-width*.62);
      g.lineTo(outer,0);g.lineTo(inner+(outer-inner)*.44,width*.51);
      g.closePath();g.fillStyle=fill;g.fill();
    }
    function glint(x,y,r){
      g.save();g.translate(x,y);g.rotate(-.2);
      glow(0,0,r,'#fffdf0f0','#ffb4078a','#ff710000');
      for(let i=0;i<4;i++){shard(-.7,i%2?r:r*.64,r*.25,'#fffada');g.rotate(pi/2);}
      g.restore();
    }
    for(let frame=0;frame<20;frame++){
      g.save();g.translate(80+160*(frame%5),80+160*Math.floor(frame/5));
      g.beginPath();g.rect(-80,-80,160,160);g.clip();
      const t=frame/20;
      const pop=Math.min(1,.47+t*7)*Math.max(0,1-t*1.9);
      g.globalAlpha=(1-t)**1.6;
      glow(0,0,28+pop*50,'#fffbad','#ffb000ae','#ff5d004d','#ff7a0000');
      g.save();g.rotate(-.56);
      const ring=14+51*(1-(1-t)**4);
      if(t<.54){
        g.globalAlpha=Math.max(0,1-t*1.86);
        for(let j=0;j<3;j++){
          g.beginPath();g.ellipse(0,0,ring,ring*.78,.12,j*2.12+t,j*2.12+1.7-t*.58);
          g.strokeStyle='#e75917ba';g.lineWidth=6*(1-t*1.68);g.stroke();
          g.strokeStyle='#fff4a7';g.lineWidth=2.3*(1-t*1.68);g.stroke();
        }
      }
      for(let j=0;j<16;j++){
        const theta=j*pi/8;
        const reach=(j%8===0?100:j%4===0?74:j%2===0?56:35)*pop;
        if(reach<.5)continue;
        g.save();g.rotate(theta);
        const width=(j%4===0?19:9)*pop;
        g.globalAlpha=Math.max(0,1-t*1.95);
        shard(-4,reach,width*1.36,'#fb5800');
        shard(-2,reach*.97,width,'#ffcb21');
        shard(-1,reach*.82,width*.53,'#fffddb');
        g.restore();
      }
      g.restore();
      for(let j=0;j<24;j++){
        const u=(t-(j%4)*.02)*(.99+(j%7)*.13);
        if(u<0||u>=1)continue;
        const angle=j*2.39996;
        const radius=12+(39+(j*19)%24)*(1-(1-u)**2.55);
        g.save();g.translate(0,u*u*13-6*u);
        g.scale(1,.85);g.rotate(angle);
        g.globalAlpha=Math.min(1,(1-u)*1.85);
        const tip=radius+(1-u)*8;
        shard(radius-19*(1-u),tip,3.4*(1-u),'#f57209');
        shard(radius-12*(1-u),tip,1.98*(1-u),'#fff8b3');
        if(j%3===1){
          g.translate(radius,0);g.rotate(-angle);
          glint(0,0,(3+(j%7))*Math.sin(u*pi));
        }
        g.restore();
      }
      if(pop>0){
        g.globalAlpha=pop;
        glow(0,0,33,'#ffffff','#fffbcd','#ffc016ad','#ff8a0000');
        glint(0,0,pop*36);
      }
      g.restore();
    }
    function goldText(text,cx,cy,font,height,maxWidth,stroke){
      g.save();g.translate(cx,cy);
      g.font='900 '+font+'px "Arial Black", Arial, sans-serif';
      g.textAlign='center';g.textBaseline='alphabetic';g.lineJoin='round';
      const m=g.measureText(text);
      const full=m.actualBoundingBoxAscent+m.actualBoundingBoxDescent;
      g.scale(Math.min(1,maxWidth/m.width),height/full);
      g.transform(1,0,-.10,1,0,0);
      const y=(m.actualBoundingBoxAscent-m.actualBoundingBoxDescent)*.5;
      const fill=g.createLinearGradient(0,-full/2,0,full/2);
      for(const [a,c] of [[0,'#fffffc'],[.2,'#fffceb'],[.47,'#ffdd55'],[.51,'#ffbd14'],[.78,'#ff9804'],[1,'#fff38a']])fill.addColorStop(a,c);
      g.lineWidth=stroke;g.strokeStyle='#301006';g.strokeText(text,0,y+2);g.strokeText(text,0,y);
      g.lineWidth=stroke*.38;g.strokeStyle='#943200';g.strokeText(text,0,y+1);
      g.lineWidth=stroke*.19;g.strokeStyle='#ffe56b';g.strokeText(text,0,y-1);
      g.fillStyle=fill;g.fillText(text,0,y);
      g.restore();
    }
    for(let j=0;j<10;j++)goldText(String(j),32+64*j,681,65,54,43,12);
    goldText('CRITICAL',720,662,24,18,123,7);
    glint(649,662,8);glint(791,662,8);
    return canvas.toDataURL('image/webp',.99).split(',')[1];
  });
  writeFileSync(path+'flare.webp',Buffer.from(output,'base64'));
}finally{await browser.close();}
