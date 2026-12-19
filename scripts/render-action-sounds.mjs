import fs from 'node:fs';
const rate=44100,root='public/assets/online/actions-v1/';
fs.mkdirSync(root,{recursive:true});
let seed=123;
const noise=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/2147483648-1);
function render(name,duration,score){
 const samples=new Float32Array(Math.ceil(duration*rate));
 function strike(at,freq,decay,amp,sweep=0){
  for(let i=Math.round(rate*at),k=0;i<samples.length;i++,k++){
   const t=k/rate;
   samples[i]+=amp*Math.min(1,t*1200)*Math.exp(-t/decay)*Math.sin(2*Math.PI*t*(freq+sweep*t));
  }
 }
 function rub(at,duration,amp,cut){
  let low=0,base=0;
  for(let i=0;i<duration*rate;i++){
   low+=(noise()-low)*cut;base+=(low-base)*.034;
   samples[Math.round(at*rate)+i]+=(low-base)*amp*Math.sin(Math.PI*i/(duration*rate))**2;
  }
 }
 score(strike,rub);
 const b=Buffer.alloc(44+samples.length*2);
 b.write('RIFF');b.writeUInt32LE(b.length-8,4);b.write('WAVEfmt ',8);
 [16,65537,rate,rate*2,1048578].forEach((x,i)=>b.writeUInt32LE(x,16+i*4));
 b.write('data',36);b.writeUInt32LE(b.length-44,40);
 samples.forEach((s,i)=>b.writeInt16LE(Math.round(29000*Math.tanh(s)*Math.min(1,(samples.length-i)/600)),44+i*2));
 fs.writeFileSync(root+name+'.wav',b);
}
render('weapon',.86,(s,r)=>{
 r(0,.095,1.35,.7);r(.06,.19,.63,.58);
 for(const t of [.012,.115]) [826,1337,2083,3270,4554].forEach((hz,i)=>s(t,hz*(t<.1?.86:1),t<.1?.022:.185-i*.023,.28/(1+i*.42),-35));
 s(.115,225,.033,.57);
});
render('shield',.61,(s,r)=>{r(0,.07,1.9,.35);s(.014,123,.068,.86,-140);[381,607,936,1683].forEach((hz,i)=>s(.02,hz,.12-i*.016,.32));r(.084,.065,1,.65);s(.1,1040,.052,.27)});
render('cloth',.55,(s,r)=>{r(0,.22,1.65,.15);r(.1,.3,1.1,.26);r(.28,.18,1.35,.11);s(.34,155,.025,.32);s(.346,1320,.02,.07)});
render('slot',.18,(s,r)=>{s(0,460,.018,.43,-1500);s(.044,850,.024,.34);r(.027,.03,.72,.42)});
render('blocked',.27,s=>{for(const [t,f] of [[0,346],[.085,231]]){s(t,f,.041,.4);s(t,f*2,.023,.16)}});
render('panel',.19,(s,r)=>{r(0,.115,.95,.23);s(.016,368,.032,.32,920);s(.045,742,.026,.17)});
render('coins',.47,(s,r)=>{for(const t of [0,.062,.116]){s(t,1512+2400*t,.065,.22);s(t,2430+1400*t,.054,.12);r(t,.036,.65,.55)}});
render('arrival',.43,s=>{s(0,659,.074,.18);s(.085,988,.09,.16);s(.085,1976,.045,.045)});
