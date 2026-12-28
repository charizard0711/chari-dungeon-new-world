import {HAIR_COLORS} from '../../motionLab/wardrobe';

// Traced at 3:1 relative to each atlas face anchor (120,192).
// The notches follow individual bangs. Ears, horns and brows retain the
// source colours even when a very light and very dark dye are alternated.
const fringe={
 down:[
  ['M81 191 L100 163 116 169 117 192 Q138 181 155 134 L171 164 179 193 174 236 150 261 88 252Z',
   'M61 176 L78 180 106 160 120 141 118 183 Q145 163 154 129 L174 164 179 205 164 237 82 240 62 199Z'],
  ['M62 188 L96 177 111 158 118 183 138 145 157 146 169 168 173 218 164 257 79 257Z',
   'M51 182 L90 175 110 157 119 174 119 186 Q140 171 151 132 L163 132 181 181 174 216 150 249 78 247Z'],
  ['M68 201 L88 190 102 148 Q108 135 120 148 Q141 135 145 153 L156 188 177 203 163 234 145 261 89 250Z',
   'M64 200 Q85 191 95 154 Q102 128 120 137 Q140 127 150 151 L163 181 181 203 158 246 84 246Z'],
  ['M66 202 L105 169 112 155 119 179 128 149 149 136 166 179 168 219 144 246 85 234Z',
   'M60 192 L105 163 117 150 114 177 138 153 154 123 173 174 162 220 142 253 82 238Z'],
  ['M72 222 L87 191 97 192 100 162 Q108 152 121 163 Q134 152 144 159 L154 190 167 204 158 241 142 258 83 249Z',
   'M65 201 L93 175 111 163 106 181 Q132 166 140 130 L151 134 172 181 161 223 140 254 82 242Z']
 ],
 right:[
  ['M74 196 L90 189 105 217 126 221 122 199 148 183 177 193 197 156 211 176 230 250 130 287 86 232Z',
   'M59 186 L76 186 99 212 120 224 114 196 154 169 157 191 183 151 202 170 202 242 105 263 69 214Z'],
  ['M49 201 L92 209 108 248 117 228 132 211 152 198 169 173 192 176 210 220 185 301 76 282 85 245Z',
   'M44 204 L83 211 110 246 141 204 148 186 155 223 174 161 195 178 190 277 92 276 78 238Z'],
  ['M88 207 L103 207 126 240 118 224 145 212 177 163 193 170 203 208 215 265 107 263 90 235Z',
   'M67 221 L88 217 111 213 144 194 160 161 182 158 200 192 195 252 115 272 92 246Z'],
  ['M82 222 L132 211 162 190 190 161 206 164 212 215 188 275 100 258Z',
   'M78 200 L106 203 140 187 157 172 172 185 195 143 205 174 205 236 175 277 100 252Z'],
  ['M87 221 L122 213 149 194 153 171 181 169 189 211 199 271 112 270Z',
   'M79 228 L122 206 139 181 145 197 166 155 182 180 186 228 159 272 100 258Z']
 ]
};

// Additional silhouettes in native pixels, face at (122,76).
const locks={
 down:[
  'M0 0H190V100L140 90L140 76H110L107 103L98 115Q71 115 72 143L65 176L52 220H0Z',
  'M0 0H190V116L140 109L137 77H109L110 104L85 117L73 137L50 236H0Z',
  'M0 0H196V245L174 171L164 122L143 107L133 105L132 77H111L110 105L86 117L76 135L55 237H0Z',
  'M67 0H180V102L138 100L136 79H107L105 101H67Z',
  'M0 0H180V116L135 108L133 78H110L110 107L85 116L71 135L52 245H0Z'
 ],
 right:[
  'M0 0H190V99L118 94L105 108L83 119L63 215H0Z',
  'M0 0H189V112L120 101L101 118L78 129L61 224H0Z',
  'M0 0H190V104L121 98L110 119L88 137L70 230H0Z',
  'M64 0H188V106L120 100L111 111L66 108Z',
  'M0 0H190V103L115 99L99 114L69 135L46 235H0Z'
 ],
 up:[
  'M0 0H190V110L131 98L106 98L86 123L56 221H0Z',
  'M0 0H187V114L151 126L126 132L119 158L83 183L62 220H0Z',
  'M0 0H175V111L143 119L135 140L105 166L73 201L57 227H0Z',
  'M67 0H184V104L135 106L111 105L69 101Z',
  'M0 0H175V114L134 111L105 106L84 124L53 240H0Z'
 ]
};
const ears={
 down:['M65 0H106L112 46L101 56L78 39Z M139 0H180L164 37L142 55L132 46Z',
       'M63 0H106L111 40L98 49L70 26Z M138 0H185L162 33L144 49L131 40Z'],
 right:['M61 0H159L139 49L121 53L113 58L90 48Z','M52 0H160L139 47L117 50L106 55L84 42Z'],
 up:['M65 0H107L113 54L103 59L79 35Z M140 0H180L150 49L138 60L132 54Z',
     'M68 0H110L113 49L103 56L78 36Z M139 0H180L149 47L138 55L131 49Z']
};
const horns={
 down:'M42 0H199V52L156 56L141 62L132 52L153 37L173 24H72L91 37L111 53L102 63L88 55L51 56Z',
 right:'M44 0H185V32L150 56L139 45L146 37L122 33L106 36L123 47L110 61L88 48L55 48Z',
 up:'M51 0H191V50L151 68L138 53L144 42H100L106 54L91 68L52 54Z'
};
const elf= 'M61 65L101 77L101 89L61 72Z M145 75L175 66L145 88Z';
const elfSide='M65 59L111 78L108 88L66 66Z';

function mask(w,h,x,y,i,f,dir){
 const canvas=document.createElement('canvas');canvas.width=w;canvas.height=h;
 const c=canvas.getContext('2d',{willReadFrequently:true});
 c.translate(x-122,y-76);
 if(f)c.fill(new Path2D(locks[dir][i]));
 else if(i===4)c.fill(new Path2D('M0 0H188V111L135 102L132 77H109L109 105L74 119L34 160H0Z'));
 else c.fill(new Path2D('M66 0H181V93L134 101L107 101L66 102Z'));
 c.globalCompositeOperation='destination-out';
 if(i===2)c.fill(new Path2D(ears[dir][+f]));
 if(i===1&&dir==="up")c.fill(new Path2D(horns[dir]));
 if(i===4&&dir!=='up')c.fill(new Path2D(dir==='down'?elf:elfSide));
 if(dir!=='up'){
   c.translate(82,12);c.scale(1/3,1/3);
   c.fill(new Path2D(fringe[dir][i][+f]));
 }
 return c.getImageData(0,0,w,h).data;
}

export function dyeHair(ctx,w,h,x,y,i,f,dir,key){
 const rgb=HAIR_COLORS.find(color=>color.key===key)?.rgb;
 if(!rgb)return;
 h=Math.min(h,y+(f?174:90));
 const area=ctx.getImageData(0,0,w,h),d=area.data;
 const alpha=mask(w,h,x,y,i,f,dir);
 for(let j=0;j<d.length;j+=4){
   if(!alpha[j+3]||!d[j+3])continue;
   const dx=(j/4)%w-x,dy=Math.floor(j/4/w)-y;
   const r=d[j],g=d[j+1],b=d[j+2],light=(r+2*g+b)/4;
   // Protect the warm skin at wispy edges, and keep the crystal shards.
   if(i===3&&dy>4&&(Math.abs(dx)>39||dir==='down'&&dy>15&&Math.abs(dx)<19))continue;
   if(i===2&&dir==='down'&&dy>23&&r-b>25)continue;
   if(i===2&&dir==='right'&&dy< -21&&r-b>15)continue;
   if(i===4&&r>b&&dy>0)continue;
   if(dir!=='up'){
     const neck=dir==='right'?7:0;
     const span=dir==='right'?24:15;
     if(dy>19&&Math.abs(dx-neck)<span&&!(i===1&&r>g*1.8))continue;
     if(dy>0&&Math.abs(dx-neck)<span+5&&r-b>42&&i<3&&!(i===1&&r>g*1.8))continue;
     if(i===2&&dy>-20&&r-b>47)continue;
   }
   if(i===1&&dy< -10&&Math.abs(dx)>15&&r<g*1.58)continue;
   const [low,mid,high]=ranges[i];
   const t=Math.max(0,Math.min(1,(light-low)/(high-low)));
   const base=Math.min(1,t*(high-low)/(mid-low));
   const shine=Math.max(0,(light-mid)/(high-mid));
   const weight=alpha[j+3]/255;
   for(let k=0;k<3;k++){
     const tone=rgb[k]*(.16+.80*base)+shine*(255-rgb[k])*.43+shine*shine*44;
     d[j+k]+=(tone-d[j+k])*weight;
   }
 }
 ctx.putImageData(area,0,0);
}
const ranges=[[14,100,244],[14,95,230],[83,165,248],[47,165,248],[12,87,226]];
