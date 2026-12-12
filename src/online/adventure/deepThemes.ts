/** Display data for the second ten floors. Layouts and server state own all coordinates. */
export const DEEP_THEMES = [
  ['spore',   '燐光の胞子林', 0x7cfbea, '夜光茸', '菌糸の門', '番号順に夜光茸を踏む', '胞子の道', '茸の橋', '苔の道'],
  ['sand',    '砂時計の王墓', 0xffd382, '砂時計', '時砂の扉', '砂時計をすべて起動', '砂の記憶', '順流', '逆流'],
  ['wreck',   '幽帆の漂流墓地', 0x75f4be, '舵輪', '亡者の関門', 'すべての舵輪を回す', '船長の航跡', '左舷', '右舷'],
  ['gear',    '歯車の機関都市', 0xffb569, '蒸気弁', '機関中枢の門', 'すべての蒸気弁を開く', '補助動力', '正転', '逆転'],
  ['tempest', '風雷の天蓋', 0x74fadd, '風雷の印', '嵐の封印', '風の印、雷の印の順に踏む', '雷雲の道', '西風', '東風'],
  ['root',    '世界樹の樹冠', 0xc0ed83, '霊樹', '千年樹の根', 'すべての霊樹に水を送る', '新緑の泉', '蔓の橋', '根の橋'],
  ['rose',    '紅月の薔薇城', 0xff7890, '紅月の祭壇', '荊の封印', 'すべての祭壇を起動', '薔薇の儀式', '月影', '紅月'],
  ['mirror',  '水鏡の離宮', 0xadeeff, '水鏡', '鏡姫の門', 'すべての水鏡を合わせる', '双鏡', '実像', '鏡像'],
  ['rift',    '断界の浮遊遺跡', 0xcd98ff, '裂け目', '断界の扉', 'すべての裂け目を閉じる', '時空の破片', '過去', '未来'],
  ['scales',  '審判の天秤殿', 0xffd687, '審判の印', '最後の審判', '太陽と月の印を両方踏む', '光と闇の儀式', '陽光', '月影'],
] as const;
export const MAX_DUNGEON_FLOOR = 10 + DEEP_THEMES.length;
export const deepTheme = (id: number) => DEEP_THEMES[id - 11];
export const hasShrine = (id: number) => id === 15 || id === 20;
export function accent(id:number, right=false) {
  return right && id === 15 ? 0xffce53 : right && id === 20 ? 0xc288ff : deepTheme(id)[2];
}
export function pathLabel(id:number, alt:boolean) {
  return deepTheme(id)[alt ? 8 : 7];
}
