// A single engraved key, with a distinct stone and enamel for each seal.
const stones=[
 ['#efdfff','#a66aff','#4b21ac','#1f0d4d'],['#cdfaff','#22c9ff','#1551b5','#071342'],
 ['#ffe1ca','#ff455e','#af0929','#430524'],['#d4ffde','#34ebac','#00816d','#062f38'],
 ['#fffacd','#ffbe34','#cc6210','#5d2009'],['#ffdefd','#f653df','#9b187f','#370a4b'],
];
const cache=new Map<string,string>();
export function backKeyArt(key:string){
 if(key==='ramil_pin')return 'assets/online/nox/ramil-pin.svg';
 const match=/^back_key_([1-9]\d?)$/.exec(key);
 if(!match)return;
 if(cache.has(key))return cache.get(key)!;
 const n=Number(match[1]),[light,mid,deep,dark]=stones[(n-1)%stones.length];
 const svg=`<svg xmlns="http://www.w3.org/2000/svg" width="180" height="180" viewBox="0 0 180 180">
 <defs>
  <linearGradient id="g" x2="0.25" y2="1"><stop stop-color="#fff5bd"/><stop offset=".18" stop-color="#bd681e"/><stop offset=".37" stop-color="#ffe493"/><stop offset=".47" stop-color="#fffbdc"/><stop offset=".58" stop-color="#cf8329"/><stop offset=".79" stop-color="#7f3217"/><stop offset="1" stop-color="#fec752"/></linearGradient>
  <radialGradient id="a"><stop stop-color="${mid}"/><stop offset="1" stop-color="${mid}" stop-opacity="0"/></radialGradient>
  <linearGradient id="c" x2=".3" y2="1"><stop stop-color="${light}"/><stop offset=".35" stop-color="${mid}"/><stop offset=".8" stop-color="${deep}"/><stop offset="1" stop-color="${dark}"/></linearGradient>
  <path id="f" d="M0 -14 2 -2 11 0 2 2 0 14 -2 2 -11 0 -2 -2Z" fill="#fffdd3"/>
  <path id="wing" d="M101 89Q80 78 83 44Q92 58 117 55L106 62L117 69Q96 76 101 89Z" fill="url(#g)" stroke="#482228" stroke-width="2.4"/>
 </defs>
 <circle cx="119" cy="57" r="65" fill="url(#a)" opacity=".7"/>
 <g transform="rotate(-45 90 90)" stroke-linejoin="round">
  <path d="M9 90 19 79H110V101H60V112H51V123H39V110H32V120H17L20 101Z" fill="url(#g)" stroke="#240f18" stroke-width="5"/>
  <path d="M15 90 24 83H108V96H23Z" fill="url(#c)" stroke="#ffde8d" stroke-width="2"/>
  <path d="M19 88H92M24 103V115M45 103V117" stroke="#ffefd4" stroke-width="2.4"/>
  <use href="#wing"/><use href="#wing" transform="translate(0 180) scale(1 -1)"/>
  <path d="M99 90 118 56 132 34 146 56 161 60 175 90 161 120 146 124 132 146 118 124Z" fill="url(#g)" stroke="#341420" stroke-width="4"/>
  <path d="M132 43 140 58 132 73 124 58ZM132 137 140 122 132 107 124 122Z" fill="url(#c)" stroke="#fff4bd" stroke-width="2"/>
  <path d="M72 76H82V104H72L68 90ZM87 71H98L103 90 98 109H87L83 90Z" fill="url(#g)" stroke="#3a1322" stroke-width="3"/>
  <path d="M76 81V98M92 79V101" stroke="#fff4c2" stroke-width="3"/>
 </g>
 <g transform="translate(120 60)">
 <path d="M0 -49 17 -37 37 -37 37 -17 49 0 37 17 37 37 17 37 0 49 -17 37 -37 37 -37 17 -49 0 -37 -17 -37 -37 -17 -37Z" fill="url(#g)" stroke="#301522" stroke-width="3"/>
 <path d="M0 -39 27 -27 39 0 27 27 0 39 -27 27 -39 0 -27 -27Z" fill="url(#c)" stroke="#31142b" stroke-width="4"/>
 <path d="M-38 0 -21 -19 0 -38 -26 -26ZM0 -38 20 -18 38 0 27 -26Z" fill="${light}"/>
 <path d="M-38 0 -22 13 0 38 -26 26ZM0 38 15 19 38 0 27 26Z" fill="${mid}"/>
 <path d="M0 -29 23 -17 28 7 15 24 0 30 -19 21 -29 0 -21 -19Z" fill="${dark}" stroke="${light}" stroke-width="1.6"/>
 <text text-anchor="middle" y="${n<10?18:14}" font-size="${n<10?52:37}" font-family="Georgia,serif" font-weight="bold" fill="#fff4cb">${n}</text>
 </g>
 <use href="#f" x="94" y="31"/><use href="#f" x="155" y="76"/><use href="#f" transform="translate(45 104) scale(.7)"/>
 </svg>`;
 const url='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(svg);
 cache.set(key,url);return url;
}
