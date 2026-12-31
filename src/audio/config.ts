// ========================================================================
import type { MonsterElement, WeaponType } from '../types';
// 音源パス定数
// 本物のmp3/oggに差し替える場合は public/assets/audio/ に
// 下記ファイル名で置くだけでOK（自動で読み込まれ、仮BGMより優先される）。
// ファイルが無い場合は synth.ts が仮チップチューンを自動生成する。
// ========================================================================

export interface AudioDef {
  key: string;     // Phaser sound キー
  path: string;    // 音源ファイルパス（public/ 基準）
  volume: number;  // 基本音量 (0-1)
  loop?: boolean;
}

// ---- BGM ----
export const BGM_DEFS = {
  // タイトル・ログイン・キャラクター選択：「ZERO｜星の記憶」①
  title:    { key: 'bgm_title',    path: 'assets/audio/title-hoshi-no-kioku-v1.mp3', volume: 0.5, loop: true },
  // はじまりの町：「のんびり冒険日和」
  village_human: { key:'bgm_village_human', path:'assets/audio/village-human-watermill.mp3', volume:.48, loop:true },
  village_drake: { key:'bgm_village_drake', path:'assets/audio/village-drake.mp3', volume:.48, loop:true },
  village_lunar: { key:'bgm_village_lunar', path:'assets/audio/village-lunar.mp3', volume:.48, loop:true },
  village_prism: { key:'bgm_village_prism', path:'assets/audio/village-prism.mp3', volume:.48, loop:true },
  village_shade: { key:'bgm_village_shade', path:'assets/audio/village-shade.mp3', volume:.48, loop:true },
  town:     { key: 'bgm_town',     path: 'assets/audio/title-nonbiri-suno-v1.mp3',    volume: 0.5,  loop: true },
  // 通常探索：Whispers Beneath the Ruins（Suno候補①）
  floor01:  { key: 'bgm_floor01',  path: 'assets/audio/floor-whispers-suno-v1.mp3', volume: 0.5, loop: true },
  // 7x7中ボス部屋：入口封鎖から撃破まで「紅蓮ブースト」（184 BPM）
  midboss:  { key: 'bgm_midboss',  path: 'assets/audio/bgm_midboss_crimson_boost.mp3', volume: 0.16, loop: true },
  // フロアボス：Sovereign of the Forgotten Depths（Suno候補②）
  boss:     { key: 'bgm_boss',     path: 'assets/audio/boss-sovereign-suno-v2.mp3', volume: 0.46, loop: true },
  snowExplore: { key: 'bgm_snow_explore', path: 'assets/audio/floor02-snow-pines-suno-v1.mp3', volume: 0.45, loop: true },
  snowBoss: { key: 'bgm_snow_boss', path: 'assets/audio/floor02-behemoth-suno-v1.mp3', volume: 0.44, loop: true },
  magmaExplore: { key: 'bgm_magma_explore', path: 'assets/audio/floor03-ashlight-suno-v1.mp3', volume: 0.45, loop: true },
  magmaBoss: { key: 'bgm_magma_boss', path: 'assets/audio/floor03-ignion-suno-v1.mp3', volume: 0.44, loop: true },
  stormExplore: { key: 'bgm_storm_explore', path: 'assets/audio/floor04-skybridge-suno-v1.mp3', volume: 0.45, loop: true },
  stormBoss: { key: 'bgm_storm_boss', path: 'assets/audio/floor04-volgar-suno-v1.mp3', volume: 0.44, loop: true },
  darkExplore: { key: 'bgm_dark_explore', path: 'assets/audio/floor05-mausoleum-suno-v1.mp3', volume: 0.45, loop: true },
  darkBoss: { key: 'bgm_dark_boss', path: 'assets/audio/floor05-dark-lord-suno-v1.mp3', volume: 0.43, loop: true },
  sakuraExplore: { key: 'bgm_sakura_explore', path: 'assets/audio/floor06-sakura-suno-v1.mp3', volume: 0.45, loop: true },
  sakuraBoss: { key: 'bgm_sakura_boss', path: 'assets/audio/floor06-oboro-suno-v1.mp3', volume: 0.44, loop: true },
  windExplore: { key: 'bgm_wind_explore', path: 'assets/audio/floor07-wind-suno-v1.mp3', volume: 0.45, loop: true },
  windBoss: { key: 'bgm_wind_boss', path: 'assets/audio/floor07-verga-suno-v1.mp3', volume: 0.44, loop: true },
  lightExplore: { key: 'bgm_light_explore', path: 'assets/audio/floor08-light-suno-v1.mp3', volume: 0.45, loop: true },
  lightBoss: { key: 'bgm_light_boss', path: 'assets/audio/floor08-luxia-suno-v1.mp3', volume: 0.44, loop: true },
  // 9–20F: original paired loops, rendered offline by scripts/render-deep-music.py.
  waterExplore: { key: 'bgm_water_explore', path: 'assets/audio/floor09-water-v1.mp3', volume: 0.45, loop: true },
  waterBoss: { key: 'bgm_water_boss', path: 'assets/audio/floor09-nereus-v1.mp3', volume: 0.44, loop: true },
  twinExplore: { key: 'bgm_twin_explore', path: 'assets/audio/floor10-twin-v1.mp3', volume: 0.45, loop: true },
  twinBoss: { key: 'bgm_twin_boss', path: 'assets/audio/floor10-ignivel-v1.mp3', volume: 0.44, loop: true },
  sporeExplore: { key: 'bgm_spore_explore', path: 'assets/audio/floor11-spore-v1.mp3', volume: 0.45, loop: true },
  sporeBoss: { key: 'bgm_spore_boss', path: 'assets/audio/floor11-miseria-v1.mp3', volume: 0.44, loop: true },
  sandExplore: { key: 'bgm_sand_explore', path: 'assets/audio/floor12-sand-v1.mp3', volume: 0.45, loop: true },
  sandBoss: { key: 'bgm_sand_boss', path: 'assets/audio/floor12-kairos-v1.mp3', volume: 0.44, loop: true },
  wreckExplore: { key: 'bgm_wreck_explore', path: 'assets/audio/floor13-wreck-v1.mp3', volume: 0.45, loop: true },
  wreckBoss: { key: 'bgm_wreck_boss', path: 'assets/audio/floor13-morgan-v1.mp3', volume: 0.44, loop: true },
  gearExplore: { key: 'bgm_gear_explore', path: 'assets/audio/floor14-gear-v1.mp3', volume: 0.45, loop: true },
  gearBoss: { key: 'bgm_gear_boss', path: 'assets/audio/floor14-gerhardt-v1.mp3', volume: 0.44, loop: true },
  tempestExplore: { key: 'bgm_tempest_explore', path: 'assets/audio/floor15-tempest-v1.mp3', volume: 0.45, loop: true },
  tempestBoss: { key: 'bgm_tempest_boss', path: 'assets/audio/floor15-twins-v1.mp3', volume: 0.44, loop: true },
  rootExplore: { key: 'bgm_root_explore', path: 'assets/audio/floor16-root-v1.mp3', volume: 0.45, loop: true },
  rootBoss: { key: 'bgm_root_boss', path: 'assets/audio/floor16-elda-v1.mp3', volume: 0.44, loop: true },
  roseExplore: { key: 'bgm_rose_explore', path: 'assets/audio/floor17-rose-v1.mp3', volume: 0.45, loop: true },
  roseBoss: { key: 'bgm_rose_boss', path: 'assets/audio/floor17-valeris-v1.mp3', volume: 0.44, loop: true },
  mirrorExplore: { key: 'bgm_mirror_explore', path: 'assets/audio/floor18-mirror-v1.mp3', volume: 0.45, loop: true },
  mirrorBoss: { key: 'bgm_mirror_boss', path: 'assets/audio/floor18-rifrea-v1.mp3', volume: 0.44, loop: true },
  riftExplore: { key: 'bgm_rift_explore', path: 'assets/audio/floor19-rift-v1.mp3', volume: 0.45, loop: true },
  riftBoss: { key: 'bgm_rift_boss', path: 'assets/audio/floor19-void-v1.mp3', volume: 0.44, loop: true },
  scalesExplore: { key: 'bgm_scales_explore', path: 'assets/audio/floor20-scales-v1.mp3', volume: 0.45, loop: true },
  scalesBoss: { key: 'bgm_scales_boss', path: 'assets/audio/floor20-justia-v1.mp3', volume: 0.44, loop: true },
  steamExplore: { key: 'bgm_steam_explore', path: 'assets/audio/floor21-steam-v1.mp3', volume: 0.45, loop: true },
  steamBoss: { key: 'bgm_steam_boss', path: 'assets/audio/floor21-salamandra-v1.mp3', volume: 0.44, loop: true },
  auroraExplore: { key: 'bgm_aurora_explore', path: 'assets/audio/floor22-aurora-v1.mp3', volume: 0.45, loop: true },
  auroraBoss: { key: 'bgm_aurora_boss', path: 'assets/audio/floor22-skoll-v1.mp3', volume: 0.44, loop: true },
  torrentExplore: { key: 'bgm_torrent_explore', path: 'assets/audio/floor23-torrent-v1.mp3', volume: 0.45, loop: true },
  torrentBoss: { key: 'bgm_torrent_boss', path: 'assets/audio/floor23-raiju-v1.mp3', volume: 0.44, loop: true },
  cinderExplore: { key: 'bgm_cinder_explore', path: 'assets/audio/floor24-cinder-v1.mp3', volume: 0.45, loop: true },
  cinderBoss: { key: 'bgm_cinder_boss', path: 'assets/audio/floor24-garuda-v1.mp3', volume: 0.44, loop: true },
  chimeExplore: { key: 'bgm_chime_explore', path: 'assets/audio/floor25-chime-v1.mp3', volume: 0.45, loop: true },
  chimeBoss: { key: 'bgm_chime_boss', path: 'assets/audio/floor25-seraph-v1.mp3', volume: 0.44, loop: true },
  abyssExplore: { key: 'bgm_abyss_explore', path: 'assets/audio/floor26-abyss-v1.mp3', volume: 0.45, loop: true },
  abyssBoss: { key: 'bgm_abyss_boss', path: 'assets/audio/floor26-kraken-v1.mp3', volume: 0.44, loop: true },
  solarExplore: { key: 'bgm_solar_explore', path: 'assets/audio/floor27-solar-v1.mp3', volume: 0.45, loop: true },
  solarBoss: { key: 'bgm_solar_boss', path: 'assets/audio/floor27-sol-v1.mp3', volume: 0.44, loop: true },
  blizzardExplore: { key: 'bgm_blizzard_explore', path: 'assets/audio/floor28-blizzard-v1.mp3', volume: 0.45, loop: true },
  blizzardBoss: { key: 'bgm_blizzard_boss', path: 'assets/audio/floor28-hresvelgr-v1.mp3', volume: 0.44, loop: true },
  umbraExplore: { key: 'bgm_umbra_explore', path: 'assets/audio/floor29-umbra-v1.mp3', volume: 0.45, loop: true },
  umbraBoss: { key: 'bgm_umbra_boss', path: 'assets/audio/floor29-vlad-v1.mp3', volume: 0.44, loop: true },
  prismExplore: { key: 'bgm_prism_explore', path: 'assets/audio/floor30-prism-v1.mp3', volume: 0.45, loop: true },
  prismBoss: { key: 'bgm_prism_boss', path: 'assets/audio/floor30-iris-v1.mp3', volume: 0.44, loop: true },
  // Suno originals. Gains match integrated loudness across the nine pairs.
  grottoBoss: { key: 'bgm_zero_01_clash', path: 'assets/audio/zero-suno-v1/01-clash.mp3', volume: 0.450, loop: true },
  grottoExplore: { key: 'bgm_zero_01_descent', path: 'assets/audio/zero-suno-v1/01-descent.mp3', volume: 0.415, loop: true },
  orreryBoss: { key: 'bgm_zero_02_clash', path: 'assets/audio/zero-suno-v1/02-clash.mp3', volume: 0.471, loop: true },
  orreryExplore: { key: 'bgm_zero_02_descent', path: 'assets/audio/zero-suno-v1/02-descent.mp3', volume: 0.450, loop: true },
  phantomBoss: { key: 'bgm_zero_03_clash', path: 'assets/audio/zero-suno-v1/03-clash.mp3', volume: 0.420, loop: true },
  phantomExplore: { key: 'bgm_zero_03_descent', path: 'assets/audio/zero-suno-v1/03-descent.mp3', volume: 0.425, loop: true },
  calderaBoss: { key: 'bgm_zero_04_clash', path: 'assets/audio/zero-suno-v1/04-clash.mp3', volume: 0.415, loop: true },
  calderaExplore: { key: 'bgm_zero_04_descent', path: 'assets/audio/zero-suno-v1/04-descent.mp3', volume: 0.455, loop: true },
  sanctumBoss: { key: 'bgm_zero_05_clash', path: 'assets/audio/zero-suno-v1/05-clash.mp3', volume: 0.401, loop: true },
  sanctumExplore: { key: 'bgm_zero_05_descent', path: 'assets/audio/zero-suno-v1/05-descent.mp3', volume: 0.440, loop: true },
  lanternBoss: { key: 'bgm_zero_06_clash', path: 'assets/audio/zero-suno-v1/06-clash.mp3', volume: 0.445, loop: true },
  lanternExplore: { key: 'bgm_zero_06_descent', path: 'assets/audio/zero-suno-v1/06-descent.mp3', volume: 0.466, loop: true },
  tempestSkyBoss: { key: 'bgm_zero_07_clash', path: 'assets/audio/zero-suno-v1/07-clash.mp3', volume: 0.425, loop: true },
  tempestSkyExplore: { key: 'bgm_zero_07_descent', path: 'assets/audio/zero-suno-v1/07-descent.mp3', volume: 0.435, loop: true },
  midnightBoss: { key: 'bgm_zero_08_clash', path: 'assets/audio/zero-suno-v1/08-clash.mp3', volume: 0.415, loop: true },
  midnightExplore: { key: 'bgm_zero_08_descent', path: 'assets/audio/zero-suno-v1/08-descent.mp3', volume: 0.406, loop: true },
  tideOfTimeBoss: { key: 'bgm_zero_09_clash', path: 'assets/audio/zero-suno-v1/09-clash.mp3', volume: 0.430, loop: true },
  tideOfTimeExplore: { key: 'bgm_zero_09_descent', path: 'assets/audio/zero-suno-v1/09-descent.mp3', volume: 0.450, loop: true },
  halloweenMap: { key: 'bgm_halloween_map', path: 'assets/audio/halloween-v1/map_01.wav', volume: 0.46, loop: true },
  halloweenMidboss: { key: 'bgm_halloween_midboss', path: 'assets/audio/halloween-v1/mid_01.wav', volume: 0.40, loop: true },
  halloweenBoss: { key: 'bgm_halloween_boss', path: 'assets/audio/halloween-v1/boss_01.wav', volume: 0.42, loop: true },
  halloweenGolden: { key: 'bgm_halloween_golden', path: 'assets/audio/halloween-v1/gold_01.wav', volume: 0.42, loop: true },
  // クリア：短い勝利ジングル
  clear:    { key: 'bgm_clear',    path: 'assets/audio/bgm_clear.mp3',    volume: 0.6,  loop: false },
  // ゲームオーバー：短い敗北ジングル
  gameover: { key: 'bgm_gameover', path: 'assets/audio/bgm_gameover.mp3', volume: 0.6,  loop: false }
} satisfies Record<string, AudioDef>;

export type BgmName = keyof typeof BGM_DEFS;
export const FLOOR_BGM: Readonly<Record<number, {explore: BgmName; boss: BgmName}>> = {
  2: { explore: 'snowExplore', boss: 'snowBoss' },
  3: { explore: 'magmaExplore', boss: 'magmaBoss' },
  4: { explore: 'stormExplore', boss: 'stormBoss' },
  5: { explore: 'darkExplore', boss: 'darkBoss' },
  6: { explore: 'sakuraExplore', boss: 'sakuraBoss' },
  7: { explore: 'windExplore', boss: 'windBoss' },
  8: { explore: 'lightExplore', boss: 'lightBoss' },
  9: { explore: 'grottoExplore', boss: 'grottoBoss' },
  10: { explore: 'calderaExplore', boss: 'calderaBoss' },
  11: { explore: 'phantomExplore', boss: 'phantomBoss' },
  12: { explore: 'orreryExplore', boss: 'orreryBoss' },
  13: { explore: 'grottoExplore', boss: 'midnightBoss' },
  14: { explore: 'orreryExplore', boss: 'tempestSkyBoss' },
  15: { explore: 'tempestSkyExplore', boss: 'tempestSkyBoss' },
  16: { explore: 'phantomExplore', boss: 'lanternBoss' },
  17: { explore: 'phantomExplore', boss: 'midnightBoss' },
  18: { explore: 'grottoExplore', boss: 'sanctumBoss' },
  19: { explore: 'midnightExplore', boss: 'midnightBoss' },
  20: { explore: 'sanctumExplore', boss: 'sanctumBoss' },
  21: { explore: 'calderaExplore', boss: 'grottoBoss' },
  22: { explore: 'calderaExplore', boss: 'calderaBoss' },
  23: { explore: 'grottoExplore', boss: 'tempestSkyBoss' },
  24: { explore: 'tempestSkyExplore', boss: 'calderaBoss' },
  25: { explore: 'sanctumExplore', boss: 'sanctumBoss' },
  26: { explore: 'grottoExplore', boss: 'midnightBoss' },
  27: { explore: 'calderaExplore', boss: 'sanctumBoss' },
  28: { explore: 'calderaExplore', boss: 'tempestSkyBoss' },
  29: { explore: 'midnightExplore', boss: 'tempestSkyBoss' },
  30: { explore: 'sanctumExplore', boss: 'tempestSkyBoss' },
  31: { explore: 'grottoExplore', boss: 'grottoBoss' },
  32: { explore: 'orreryExplore', boss: 'sanctumBoss' },
  33: { explore: 'orreryExplore', boss: 'calderaBoss' },
  34: { explore: 'lanternExplore', boss: 'lanternBoss' },
  35: { explore: 'orreryExplore', boss: 'midnightBoss' },
  36: { explore: 'phantomExplore', boss: 'phantomBoss' },
  37: { explore: 'midnightExplore', boss: 'midnightBoss' },
  38: { explore: 'calderaExplore', boss: 'grottoBoss' },
  39: { explore: 'lanternExplore', boss: 'orreryBoss' },
  40: { explore: 'sanctumExplore', boss: 'midnightBoss' },
  41: { explore: 'orreryExplore', boss: 'orreryBoss' },
  42: { explore: 'grottoExplore', boss: 'sanctumBoss' },
  43: { explore: 'tempestSkyExplore', boss: 'tempestSkyBoss' },
  44: { explore: 'phantomExplore', boss: 'midnightBoss' },
  45: { explore: 'calderaExplore', boss: 'calderaBoss' },
  46: { explore: 'grottoExplore', boss: 'orreryBoss' },
  47: { explore: 'midnightExplore', boss: 'grottoBoss' },
  48: { explore: 'calderaExplore', boss: 'lanternBoss' },
  49: { explore: 'sanctumExplore', boss: 'phantomBoss' },
  50: { explore: 'midnightExplore', boss: 'sanctumBoss' },
  51: { explore: 'grottoExplore', boss: 'grottoBoss' },
  52: { explore: 'lanternExplore', boss: 'lanternBoss' },
  53: { explore: 'midnightExplore', boss: 'orreryBoss' },
  54: { explore: 'phantomExplore', boss: 'phantomBoss' },
  55: { explore: 'orreryExplore', boss: 'tempestSkyBoss' },
  56: { explore: 'grottoExplore', boss: 'midnightBoss' },
  57: { explore: 'lanternExplore', boss: 'sanctumBoss' },
  58: { explore: 'grottoExplore', boss: 'calderaBoss' },
  59: { explore: 'lanternExplore', boss: 'tempestSkyBoss' },
  60: { explore: 'grottoExplore', boss: 'grottoBoss' },
  61: { explore: 'phantomExplore', boss: 'sanctumBoss' },
  62: { explore: 'orreryExplore', boss: 'tempestSkyBoss' },
  63: { explore: 'phantomExplore', boss: 'midnightBoss' },
  64: { explore: 'sanctumExplore', boss: 'sanctumBoss' },
  65: { explore: 'orreryExplore', boss: 'calderaBoss' },
  66: { explore: 'lanternExplore', boss: 'phantomBoss' },
  67: { explore: 'grottoExplore', boss: 'calderaBoss' },
  68: { explore: 'lanternExplore', boss: 'lanternBoss' },
  69: { explore: 'orreryExplore', boss: 'midnightBoss' },
  70: { explore: 'orreryExplore', boss: 'sanctumBoss' },
  71: { explore: 'grottoExplore', boss: 'grottoBoss' },
  72: { explore: 'sanctumExplore', boss: 'sanctumBoss' },
  73: { explore: 'calderaExplore', boss: 'calderaBoss' },
  74: { explore: 'midnightExplore', boss: 'midnightBoss' },
  75: { explore: 'lanternExplore', boss: 'tempestSkyBoss' },
  76: { explore: 'sanctumExplore', boss: 'phantomBoss' },
  77: { explore: 'grottoExplore', boss: 'midnightBoss' },
  78: { explore: 'calderaExplore', boss: 'calderaBoss' },
  79: { explore: 'phantomExplore', boss: 'sanctumBoss' },
  80: { explore: 'midnightExplore', boss: 'tempestSkyBoss' },
  81: { explore: 'calderaExplore', boss: 'lanternBoss' },
  82: { explore: 'tempestSkyExplore', boss: 'calderaBoss' },
  83: { explore: 'orreryExplore', boss: 'orreryBoss' },
  84: { explore: 'grottoExplore', boss: 'phantomBoss' },
  85: { explore: 'orreryExplore', boss: 'sanctumBoss' },
  86: { explore: 'lanternExplore', boss: 'grottoBoss' },
  87: { explore: 'midnightExplore', boss: 'midnightBoss' },
  88: { explore: 'orreryExplore', boss: 'tempestSkyBoss' },
  89: { explore: 'calderaExplore', boss: 'tempestSkyBoss' },
  90: { explore: 'grottoExplore', boss: 'midnightBoss' },
  91: { explore: 'lanternExplore', boss: 'lanternBoss' },
  92: { explore: 'calderaExplore', boss: 'calderaBoss' },
  93: { explore: 'phantomExplore', boss: 'midnightBoss' },
  94: { explore: 'sanctumExplore', boss: 'sanctumBoss' },
  95: { explore: 'midnightExplore', boss: 'midnightBoss' },
  96: { explore: 'calderaExplore', boss: 'grottoBoss' },
  97: { explore: 'tempestSkyExplore', boss: 'tempestSkyBoss' },
  98: { explore: 'sanctumExplore', boss: 'midnightBoss' },
  99: { explore: 'midnightExplore', boss: 'midnightBoss' },
  100: { explore: 'sanctumExplore', boss: 'sanctumBoss' },
  101: { explore: 'tideOfTimeExplore', boss: 'tideOfTimeBoss' },
};
export const FLOOR_BGM_NAMES: readonly BgmName[] = [...new Set(Object.values(FLOOR_BGM).flatMap(({explore, boss}) => [explore, boss]))];
export const FILE_BGM_NAMES: readonly BgmName[] = [
  'title', 'town', 'village_human','village_drake','village_lunar','village_prism','village_shade','floor01', 'midboss', 'boss', ...FLOOR_BGM_NAMES,
  'halloweenMap', 'halloweenMidboss', 'halloweenBoss', 'halloweenGolden'
];

// 階層 → BGMトラックのマッピング
export function bgmForFloor(_floor: number): BgmName {
  return 'floor01';
}

// ---- 効果音（システム音）----
export const SE_DEFS = {
  click:   { key: 'se_click',   path: 'assets/online/se-v1/common/se_click-b2.wav',   volume: 0.5 },  // UIクリック
  step:    { key: 'se_step',    path: 'assets/audio/se_step.mp3',    volume: 0.35 }, // 足音
  attack:  { key: 'se_attack',  path: 'assets/online/se-v1/common/se_attack.wav',  volume: 0.6 },  // 素手の打撃
  weaponDagger:     { key: 'se_weapon_dagger',     path: 'assets/online/se-v1/common/se_weapon_dagger.wav',     volume: 0.48 },
  weaponLongsword:  { key: 'se_weapon_longsword',  path: 'assets/online/se-v1/common/se_weapon_longsword.wav',  volume: 0.52 },
  weaponLance:      { key: 'se_weapon_lance',      path: 'assets/online/se-v1/common/se_weapon_lance.wav',      volume: 0.54 },
  weaponBow:        { key: 'se_weapon_bow',        path: 'assets/online/se-v1/common/se_weapon_bow.wav',        volume: 0.52 },
  weaponHandgun:    { key: 'se_weapon_handgun',    path: 'assets/online/se-v1/common/se_weapon_handgun.wav',    volume: 0.54 },
  weaponGreatsword: { key: 'se_weapon_greatsword', path: 'assets/online/se-v1/common/se_weapon_greatsword.wav', volume: 0.56 },
  weaponDual:       { key: 'se_weapon_dual',       path: 'assets/online/se-v1/common/se_weapon_dual.wav',       volume: 0.50 },
  clockTick: { key: 'se_clock_tick', path: 'assets/online/se-v1/common/se_clock_tick.wav', volume: 0.48 },
  skillDagger: { key: 'se_skill_dagger', path: 'assets/online/se-v1/common/se_skill_dagger.wav', volume: 0.58 },
  skillLongsword: { key: 'se_skill_longsword', path: 'assets/online/se-v1/common/se_skill_longsword.wav', volume: 0.58 },
  skillLance: { key: 'se_skill_lance', path: 'assets/online/se-v1/common/se_skill_lance.wav', volume: 0.58 },
  skillBow: { key: 'se_skill_bow', path: 'assets/online/se-v1/common/se_skill_bow.wav', volume: 0.58 },
  skillHandgun: { key: 'se_skill_handgun', path: 'assets/online/se-v1/common/se_skill_handgun.wav', volume: 0.54 },
  skillGreatsword: { key: 'se_skill_greatsword', path: 'assets/online/se-v1/common/se_skill_greatsword.wav', volume: 0.58 },
  skillDual: { key: 'se_skill_dual', path: 'assets/online/se-v1/common/se_skill_dual.wav', volume: 0.58 },
  elementFire:    { key: 'se_element_fire',    path: 'assets/online/se-v1/common/se_element_fire.wav',    volume: 0.62 }, // 火属性攻撃
  elementWater:   { key: 'se_element_water',   path: 'assets/online/se-v1/common/se_element_water.wav',   volume: 0.58 }, // 水属性攻撃
  elementThunder: { key: 'se_element_thunder', path: 'assets/online/se-v1/common/se_element_thunder.wav', volume: 0.62 }, // 雷属性攻撃
  elementIce:     { key: 'se_element_ice',     path: 'assets/online/se-v1/common/se_element_ice.wav',     volume: 0.58 }, // 氷属性攻撃
  hit:     { key: 'se_hit',     path: 'assets/online/se-v1/common/se_hit.wav',     volume: 0.8 },  // 命中
  hurt:    { key: 'se_hurt',    path: 'assets/online/se-v1/common/se_hurt.wav', volume: 0.9 },  // 被ダメージ
  hurtHeavy: { key: 'se_hurt_heavy', path: 'assets/online/se-v1/common/se_hurt_heavy.wav', volume: 0.46 },
  kill:    { key: 'se_kill',    path: 'assets/online/se-v1/common/se_kill.wav',    volume: 0.6 },  // 敵撃破
  coin:    { key: 'se_coin',    path: 'assets/online/se-v1/common/se_coin.wav',    volume: 0.5 },  // コイン・宝石
  pickup:  { key: 'se_pickup',  path: 'assets/online/se-v1/common/se_pickup-p6-level.wav',  volume: 0.5 },  // アイテム取得
  chest:   { key: 'se_chest',   path: 'assets/online/se-v1/common/se_chest.wav',   volume: 0.6 },  // 宝箱
  stairs:  { key: 'se_stairs',  path: 'assets/audio/se_stairs.mp3',  volume: 0.6 },  // 階段
  levelup: { key: 'se_levelup', path: 'assets/online/se-v1/common/se_levelup.wav', volume: 0.65 }, // レベルアップ
  heal:    { key: 'se_heal',    path: 'assets/online/se-v1/common/se_heal.wav',    volume: 0.55 }, // 回復
  dynamite: { key: 'se_dynamite', path: 'assets/audio/se_dynamite.wav', volume: 0.68 },
  bomb:    { key: 'se_bomb',    path: 'assets/online/se-v1/common/se_bomb.wav',    volume: 0.7 },  // 爆発
  warp:    { key: 'se_warp',    path: 'assets/online/se-v1/common/se_warp.wav',    volume: 0.55 }, // ワープ
  weaponBreak: { key: 'se_weapon_break', path: 'assets/online/se-v1/common/se_weapon_break.wav', volume: 0.65 },
  shieldBreak: { key: 'se_shield_break', path: 'assets/online/se-v1/common/se_shield_break.wav', volume: 0.65 },
  break:   { key: 'se_break',   path: 'assets/online/se-v1/common/se_break.wav',   volume: 0.65 }, // 装備破損
  crystalTouch: { key: 'se_crystal_touch', path: 'assets/online/se-v1/common/se_crystal_touch.wav', volume: 0.62 },
  seal:    { key: 'se_seal',    path: 'assets/online/se-v1/common/se_seal.wav',    volume: 0.55 }, // 封印・魔法
  deny:    { key: 'se_deny',    path: 'assets/online/se-v1/common/se_deny.wav',    volume: 0.4 }   // 不可・ブロック
} satisfies Record<string, AudioDef>;

export type SeName = keyof typeof SE_DEFS;
// Only packaged sounds are requested; the remaining effects use their synth definitions.
export const FILE_SE_NAMES: readonly SeName[] = [
  'levelup', 'warp', 'seal',
  'click', 'elementFire', 'elementWater', 'elementThunder', 'elementIce', 'hit', 'kill', 'coin', 'pickup', 'chest', 'heal', 'bomb', 'break', 'crystalTouch', 'deny',
  'hurt', 'hurtHeavy', 'clockTick', 'weaponBreak', 'shieldBreak', 'dynamite', 'attack', 'weaponDagger', 'weaponLongsword', 'weaponLance', 'weaponBow',
  'weaponHandgun', 'weaponGreatsword', 'weaponDual', 'skillDagger', 'skillLongsword',
  'skillLance', 'skillBow', 'skillHandgun', 'skillGreatsword', 'skillDual'
];

export function elementAttackSe(element?: MonsterElement): SeName {
  if (!element) return 'attack';
  return ({
    fire: 'elementFire', water: 'elementWater', thunder: 'elementThunder', ice: 'elementIce', dark: 'warp', light:'elementThunder', wind:'weaponLongsword'
  } as const)[element];
}

export function weaponAttackSe(type?: WeaponType): SeName {
  if (!type) return 'attack';
  return ({
    dagger: 'weaponDagger',
    longsword: 'weaponLongsword',
    lance: 'weaponLance',
    bow: 'weaponBow',
    handgun: 'weaponHandgun',
    greatsword: 'weaponGreatsword', katana: 'weaponLongsword',
    dual_sword: 'weaponDual',
    twin_daggers: 'weaponDual'
  } as const)[type];
}
