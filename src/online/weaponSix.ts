export interface SixSkill {
  key:string;
  fx:string;
  element:'fire'|'ice'|'blood'|'earth'|'holy'|'storm'|'wind'|'water'|'void'|'lightning';
  name?:string;
  description?:string;
  bonus:string;
  index:number;
}

// Atlas row and column order. The rolled acquisition order lives on each weapon.
export const families = [
  'longsword', 'greatsword', 'katana', 'dagger', 'lance',
  'bow', 'handgun', 'dual_sword', 'twin_daggers', 'hammer'
];

// Existing skills inherit their live name and description from skillCatalog.
const live = (key:string, fx:string, element:SixSkill['element'], bonus:string) => ({ key, fx, element, bonus });
const extra = (key:string, fx:string, element:SixSkill['element'], name:string, description:string, bonus:string) =>
  ({ key, fx, element, name, description, bonus });

const skills:Record<string,Omit<SixSkill,'index'>[]> = {
  longsword: [
    live('base', 'slash', 'water', '威力 130% → 137%'),
    live('second', 'slash', 'holy', '威力 140% → 147%'),
    extra('mirror_tide', 'spin', 'water', '水鏡斬',
      '水の輪で周囲8マスを斬る。威力150%。次の遠距離攻撃を反射。近接なら15%軽減。', '反射 100% → 120%・軽減 15% → 18%'),
    extra('flash_point', 'thrust', 'lightning', '雷光突き',
      '前方3マスを稲妻で貫く。威力175%。先頭の敵には45%の追撃。', '追撃 45% → 55%'),
    extra('dawn_blade', 'beam', 'holy', '暁の聖剣',
      '前方5マスを光の剣で薙ぐ。威力215%。光に触れた味方のHPを40回復。', 'HP回復量 40 → 45'),
    live('ultimate', 'spin', 'holy', '威力 320% → 336%')
  ],
  greatsword: [
    live('base', 'spin', 'wind', '1体ごとのHP回復量 10 → 11'),
    live('second', 'slash', 'blood', '威力 160% → 168%'),
    extra('mountain_split', 'quake', 'earth', '砕山',
      '前方4マスに地割れを起こす。威力185%。敵の防御を2ターン12%下げる。', '防御低下 12% → 14%'),
    extra('frost_heave', 'burst', 'ice', '霜柱',
      '前方3×3マスに氷柱を突き上げる。威力160%。敵を1ターン足止め。', '威力 160% → 168%'),
    extra('inferno_fall', 'meteor', 'fire', '獄炎墜',
      '正面に炎の大剣を振り下ろす。直撃は270%、その周囲8マスは145%。', '直撃 270% → 284%'),
    live('ultimate', 'vortex', 'void', '威力 320% → 336%')
  ],
  katana: [
    live('base', 'vortex', 'wind', '押し戻し成功時の短縮 5歩 → 6歩'),
    live('second', 'slash', 'void', '威力 145% → 152%'),
    extra('ibis_return', 'slash', 'blood', '朱鷺返し',
      '正面と左右の3マスを往復で斬る。初撃は90%、返しの刃は110%。', '返しの刃 110% → 120%'),
    extra('haze_double', 'shadow', 'void', '朧分身',
      '前方4マスを斬り抜ける。威力140%。分身が同じ軌道を75%で追撃。', '分身 75% → 85%'),
    extra('thunder_draw', 'beam', 'lightning', '雷神抜刀',
      '前方6マスを一閃。威力235%。HP満タンの敵には威力280%。', '満タン時 280% → 294%'),
    live('ultimate', 'slash', 'ice', '威力 320% → 336%')
  ],
  dagger: [
    live('base', 'vortex', 'void', '終了時の通常攻撃 2倍 → 2.1倍'),
    live('second', 'thrust', 'blood', '威力 155% → 163%'),
    extra('shadow_pin', 'thrust', 'void', '影縫い',
      '前方3マス以内の敵1体の影を縫う。威力180%。2ターン移動を封じる。', '威力 180% → 189%'),
    extra('crimson_oath', 'burst', 'blood', '血の契り',
      '周囲8マスに血の紋章を刻む。威力165%。与ダメージの12%を吸収。', '吸収率 12% → 14%'),
    extra('time_maelstrom', 'vortex', 'storm', '時空渦',
      '周囲2マスに時空の渦を開く。威力190%。敵を中心へ1マス引き寄せる。', '威力 190% → 200%'),
    live('ultimate', 'shadow', 'void', '威力 320% → 336%')
  ],
  lance: [
    live('base', 'thrust', 'holy', '攻撃低下 20% → 22%'),
    live('second', 'thrust', 'wind', '威力 150% → 158%'),
    extra('glacier_pike', 'thrust', 'ice', '氷柱槍',
      '前方5マスを氷の槍で貫く。威力170%。最も遠い敵を1ターン凍結。', '威力 170% → 179%'),
    extra('thunder_cross', 'burst', 'lightning', '天雷陣',
      '東西南北の各3マスに落雷。威力180%。隣接する敵には追加で50%。', '隣接時の追加威力 50% → 60%'),
    extra('lance_shower', 'rain', 'holy', '聖槍の雨',
      '前方3×5マスに光の槍を降らせる。威力65%の3連撃。', '1撃ごとの威力 65% → 68%'),
    live('ultimate', 'beam', 'holy', '威力 320% → 336%')
  ],
  bow: [
    live('base', 'thrust', 'wind', '威力 180% → 189%'),
    live('second', 'volley', 'wind', '威力 135% → 142%'),
    extra('frost_bloom', 'burst', 'ice', '霜花の矢',
      '前方7マス以内の敵に氷の花が咲く。直撃は185%、周囲8マスは105%。', '周囲の威力 105% → 112%'),
    extra('thunder_trio', 'volley', 'lightning', '雷鳴三連',
      '前方6マス以内の敵1体に雷矢を3連射。威力は順に60%、70%、90%。', '最後の矢 90% → 101%'),
    extra('fallen_star', 'meteor', 'void', '星堕とし',
      '前方7マス以内の最も遠い敵に星を落とす。直撃は255%、周囲8マスは130%。', '直撃 255% → 268%'),
    live('ultimate', 'phoenix', 'fire', '威力 320% → 336%')
  ],
  handgun: [
    live('base', 'volley', 'fire', '防御低下 10% → 12%'),
    live('second', 'thrust', 'earth', '威力 145% → 152%'),
    extra('ricochet', 'volley', 'wind', '跳弾',
      '前方5マス以内の敵に威力165%の弾を放つ。近くの別の敵2体まで95%で跳弾。', '跳弾 95% → 101%'),
    extra('incendiary', 'burst', 'fire', '焼夷弾',
      '前方5マス以内の着弾点と周囲8マスを爆破。威力150%。残った炎でやけどを与え、25%ずつ3回追撃。', '炎の追撃 25% → 29%'),
    extra('rail_cannon', 'beam', 'lightning', '電磁砲',
      '前方7マスを超高速の弾で貫く。威力220%。防御を25%無視。', '防御無視 25% → 28%'),
    live('ultimate', 'meteor', 'fire', '威力 320% → 336%')
  ],
  dual_sword: [
    live('base', 'slash', 'holy', '1撃ごとの威力 150% → 157%'),
    live('second', 'spin', 'blood', '威力 135% → 142%'),
    extra('tidal_return', 'spin', 'water', '潮返し',
      '周囲2マスに引き波を放つ。威力145%。隣接する敵を返し波で55%追撃。', '返し波 55% → 65%'),
    extra('flame_cross', 'slash', 'fire', '紅蓮十字',
      '東西南北の各3マスを炎の双剣で斬る。威力190%。正面の敵には追加で60%。', '正面の追加威力 60% → 72%'),
    extra('gale_dance', 'vortex', 'storm', '嵐舞',
      '周囲2マスを暴風で4回斬る。1撃50%。最後の一撃で1マス押し戻す。', '1撃ごとの威力 50% → 53%'),
    live('ultimate', 'spin', 'lightning', '威力 320% → 336%')
  ],
  twin_daggers: [
    live('base', 'slash', 'void', '1撃ごとの威力 150% → 157%'),
    live('second', 'spin', 'void', '威力 140% → 147%'),
    extra('ice_knives', 'volley', 'ice', '投刃',
      '正面と左右の3列に氷刃を放つ。射程4マス。中央列は190%、左右は125%。', '中央列 190% → 200%'),
    extra('phantom_fang', 'shadow', 'blood', '残影刺し',
      '前方4マス以内の敵1体を分身と挟み撃ち。威力105%の2連撃。', '1撃ごとの威力 105% → 110%'),
    extra('black_feathers', 'rain', 'void', '黒羽の雨',
      '前方3×4マスに黒い刃を降らせる。威力180%。HP半分以下の敵には威力245%。', 'HP半分以下 245% → 257%'),
    live('ultimate', 'shadow', 'blood', '威力 320% → 336%')
  ],
  hammer: [
    live('base', 'quake', 'earth', '与ダメージ +5%'),
    live('second', 'burst', 'earth', '威力 155% → 163%'),
    extra('bell_chime', 'burst', 'holy', '鐘鳴り',
      '周囲2マスに鐘の音を響かせる。敵に威力145%。範囲内の味方にHP45の障壁を付与。', '障壁の耐久値 45 → 50'),
    extra('thunder_maul', 'quake', 'lightning', '雷鎚',
      '前方3×2マスに雷鎚を振り下ろす。威力195%。正面の敵を1ターンスタン。', '威力 195% → 205%'),
    extra('tectonic_crash', 'meteor', 'earth', '地殻崩し',
      '前方3マス先に巨岩を落とす。中心は260%、周囲8マスは155%。', '中心の威力 260% → 273%'),
    live('ultimate', 'quake', 'fire', '威力 320% → 336%')
  ]
};

export const weaponSix:Record<string,SixSkill[]> = Object.fromEntries(
  families.map(type=>[type,skills[type].map((s,index)=>({...s,index}))])
);
export function sixSkill(type:string,key:string):SixSkill|undefined {
  return weaponSix[type]?.find(s=>s.key===key);
}

const hues={fire:16,ice:198,blood:347,earth:37,holy:45,storm:234,wind:151,water:187,void:277,lightning:215};
const rare={fire:202,ice:312,blood:172,earth:269,holy:187,storm:348,wind:47,water:267,void:42,lightning:49};
export function hue(row:SixSkill & {variant?:boolean}){return (row.variant?rare:hues)[row.element]}
export function shift(row:SixSkill){return rare[row.element]-hues[row.element]}
