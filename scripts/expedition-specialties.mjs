// Floor and enemy.key determine the family. Last entry on each row is the boss.
// Keep player-facing names out of the lookup. The Japanese names are an editing aid.
// necklace is the cloak slot. Hammer keys have their own family despite the greatsword rig.
export const expeditionSpecialties = {
  // Early weapons: the two SSS exclusives (katana and non-hammer greatsword) are not in the regular pool.
  4: {storm_wisp:'handgun', storm_hound:'boots', storm_golem:'hammer', storm_conductor:'armor', storm_roc:'katana'}, // 雷灯のウィスプ / 疾雷の猟犬 / 蓄電ゴーレム / 雷導装甲ライゼン / 雷冠鳥ヴォルガル
  5: {dark_wraith:'necklace', dark_hound:'twin_daggers', dark_knight:'longsword', dark_warden:'shield', dark_lord:'greatsword'}, // 黒霧のレイス / 冥府の猟犬 / 黒曜の衛兵 / 黒廟の番人 / 黒蝕王 ダークロード
  6: {sakura_fox:'boots', sakura_lantern:'necklace', sakura_samurai:'katana', sakura_oboro:'bow'}, // 花尾の狐 / 迷い花灯 / 桜影の侍 / 桜守の大鹿 オボロ
  7: {wind_fox:'gloves', wind_guard:'lance', wind_verga:'twin_daggers'}, // 羽狐 / 風見の衛兵 / 翠嵐狼 ヴェルガ
  8: {light_eye:'bow', light_knight:'greatsword', light_luxia:'longsword'}, // 天環の瞳 / 聖堂騎士 / 聖裁天使 ルクシア
  9: {water_crab:'shield', water_jelly:'necklace', water_nereus:'lance'}, // 珊瑚ヤドカリ / 月灯クラゲ / 潮喰いの海皇 ネレウス
  10: {twin_lizard:'dagger', twin_ram:'hammer', twin_ignivel:'dual_sword'}, // 熔岩トカゲ / 氷角の大羊 / 双極竜 イグニヴェル
  11: {spore_cap:'gloves', spore_moth:'boots', spore_miseria:'dagger'}, // 夜光茸 / 胞子蛾 / 胞子の女王 ミセリア
  12: {sand_scarab:'armor', sand_guard:'shield', sand_kairos:'hammer'}, // 黄金スカラベ / 砂岩の衛兵 / 時砂の巨神 カイロス
  13: {wreck_wisp:'necklace', wreck_sailor:'dagger', wreck_morgan:'handgun'}, // 船魂 / 幽霊水夫 / 幽霊船長 モルガン
  14: {gear_drone:'handgun', gear_soldier:'gloves', gear_gerhardt:'greatsword'}, // 偵察歯車 / 鉄鋼兵 / 機巧巨兵 ギアハルト
  15: {tempest_ram:'lance', tempest_fox:'boots', tempest_twins:'katana'}, // 雷角羊 / 風纏いの狐 / 風雷の双獣 ライガとフウガ

  // Use families with a regular SSS item from here onward.
  16: {root_bird:'necklace', root_golem:'shield', root_elda:'bow'}, // 翠羽鳥 / 古樹兵 / 千年樹の番人 エルダ
  17: {rose_bat:'dagger', rose_knight:'armor', rose_valeris:'twin_daggers'}, // 紅月蝙蝠 / 荊の騎士 / 紅月伯爵 ヴァレリス
  18: {mirror_jelly:'gloves', mirror_sentinel:'shield', mirror_rifrea:'dual_sword'}, // 玻璃クラゲ / 鏡衛士 / 鏡姫 リフレア
  19: {rift_spark:'handgun', rift_knight:'boots', rift_void:'longsword'}, // 虚空の火花 / 断界騎士 / 断界の騎士 ヴォイド
  20: {scales_guard:'shield', scales_eye:'bow', scales_justia:'handgun'}, // 月影の衛兵 / 日輪の瞳 / 双面の審判者 ユスティア
  21: {steam_newt:'dagger', steam_crab:'armor', steam_salamandra:'lance'}, // 火吹きイモリ / 湯煙ガニ / 蒸海竜 サラマンドラ
  22: {aurora_owl:'bow', aurora_bear:'gloves', aurora_skoll:'twin_daggers'}, // 夜氷フクロウ / 黒氷の大熊 / 極夜狼 スコル
  23: {torrent_eel:'handgun', torrent_kappa:'shield', torrent_raiju:'dagger'}, // 放電ウナギ / 激流河童 / 雷瀑獣 ライジュウ
  24: {cinder_hawk:'boots', cinder_lion:'gloves', cinder_garuda:'longsword'}, // 烈風鷹 / 焔の獅子 / 焔翼神 ガルーダ
  25: {chime_bell:'necklace', chime_armor:'armor', chime_seraph:'hammer'}, // 鈴の天使 / 銀氷聖騎士 / 銀鐘の大天使 セラフィア
  26: {abyss_angler:'lance', abyss_siren:'necklace', abyss_kraken:'dagger'}, // 深淵アンコウ / 深海の歌姫 / 夢喰い クラーケン
  27: {solar_scarab:'shield', solar_priest:'longsword', solar_sol:'lance'}, // 日輪甲虫 / 陽炎の神官 / 太陽獅子 ソルレオ
  28: {blizzard_hare:'gloves', blizzard_yak:'armor', blizzard_hresvelgr:'bow'}, // 雪跳び兎 / 氷角のヤク / 白嵐の巨鷲 フレース
  29: {umbra_imp:'boots', umbra_knight:'lance', umbra_vlad:'handgun'}, // 紫電の小悪魔 / 黒雷騎兵 / 黒雷帝 ヴァルド
  30: {prism_whelp:'armor', prism_sentinel:'shield', prism_iris:'dual_sword'}, // 虹鱗の幼竜 / 七彩の竜騎士 / 七煌竜 イリス

  // The same scout / guard suffix does not imply the same loot. Match the creature or its armament.
  31: {reef_scout:'longsword', reef_guard:'hammer', reef_lord:'handgun'}, // 剣珊瑚魚 / 錨の巨兵 / 灯台蟹 フレネル
  32: {atlas_scout:'shield', atlas_guard:'boots', atlas_lord:'bow'}, // 星甲虫 / 月の朱鷺 / 星図の司祭 セト
  33: {verdigris_scout:'armor', verdigris_guard:'gloves', verdigris_lord:'lance'}, // 真鍮虫 / 銅の鍛冶師 / 熔角牛 タロス
  34: {kitsune_scout:'necklace', kitsune_guard:'lance', kitsune_lord:'twin_daggers'}, // 化け提灯 / 狐面の槍兵 / 九尾の舞姫 朱音
  35: {orloj_scout:'gloves', orloj_guard:'hammer', orloj_lord:'dagger'}, // 銀の歯車蛾 / 振子兵 / 時梟 ホロロギウム
  36: {orchid_scout:'dagger', orchid_guard:'necklace', orchid_lord:'dual_sword'}, // 紅蘭蜂 / 花冠ラミア / 蘭鎌の女王 ネペンテス
  37: {ironclad_scout:'hammer', ironclad_guard:'boots', ironclad_lord:'longsword'}, // 鉄球虫 / 監獄犬 / 鉄鎖の刑吏 ガロウ
  38: {baleen_scout:'necklace', baleen_guard:'handgun', baleen_lord:'bow'}, // 雪蛍イカ / 氷海潜兵 / 星泳鯨 ネーヴェ
  39: {quetzal_scout:'twin_daggers', quetzal_guard:'armor', quetzal_lord:'lance'}, // 翡翠マムシ / 碧鱗の蜥蜴王 / 三首蛇 ククル
  40: {silence_scout:'necklace', silence_guard:'shield', silence_lord:'longsword'}, // 聖歌の亡霊 / 無貌の聖騎士 / 無音天使 レクイエム
  41: {clay_scout:'boots', clay_guard:'bow', clay_lord:'lance'}, // 翡翠馬 / 埴輪弩兵 / 兵馬将軍 煌牙
  42: {pearl_scout:'gloves', pearl_guard:'shield', pearl_lord:'bow'}, // 桜エイ / 貝殻の人魚 / 螺貝の巫女 マリス
  43: {drum_scout:'boots', drum_guard:'hammer', drum_lord:'twin_daggers'}, // 雷山猫 / 鼓鬼 / 雷鼓虎 轟天
  44: {weaver_scout:'gloves', weaver_guard:'dual_sword', weaver_lord:'dagger'}, // 紅糸蜘蛛 / 金鎌兵 / 時紡ぎの蜘蛛 アラクネア
  45: {corona_scout:'necklace', corona_guard:'armor', corona_lord:'longsword'}, // 焔雛 / 陽炎武者 / 蝕陽鳥 コロナ
  46: {geode_scout:'bow', geode_guard:'shield', geode_lord:'hammer'}, // 晶洞蝙蝠 / 紫晶斧兵 / 結晶巨像 ヘキサ
  47: {armada_scout:'necklace', armada_guard:'dagger', armada_lord:'handgun'}, // 海賊霊 / 呪骨水兵 / 幽艦提督 ディーゼル
  48: {hart_scout:'boots', hart_guard:'lance', hart_lord:'bow'}, // 月兎 / 枝角の近衛 / 月華の聖鹿 ルネ
  49: {fate_scout:'gloves', fate_guard:'handgun', fate_lord:'dual_sword'}, // 操り人形 / 紅糸の魔導師 / 赤糸の神 モイラ
  50: {umbriel_scout:'boots', umbriel_guard:'armor', umbriel_lord:'hammer'}, // 彗星竜の仔 / 黒曜竜騎士 / 星蝕竜皇 アンブラ

  // Upper depths
  51: {kelp_scout:'necklace', kelp_guard:'lance', kelp_lord:'longsword'}, // 藻の精 / 海松の槍兵 / 水晶海馬 リュシアン
  52: {lacquer_scout:'gloves', lacquer_guard:'hammer', lacquer_lord:'dagger'}, // 糸車鬼 / 面打師 / 傀儡師 カガリ
  53: {chalk_scout:'dagger', chalk_guard:'armor', chalk_lord:'lance'}, // 骨魚 / 化石兵 / 骨翼竜 カルク
  54: {nectar_scout:'lance', nectar_guard:'shield', nectar_lord:'bow'}, // 蜜蜂 / 花粉騎士 / 蜜蝋女王 メリッサ
  55: {foundry_scout:'boots', foundry_guard:'handgun', foundry_lord:'hammer'}, // 火花鼠 / 黒鉄車掌 / 重機王 グランツ
  56: {mistbell_scout:'necklace', mistbell_guard:'shield', mistbell_lord:'handgun'}, // 川海月 / 水門兵 / 霧鯨 ベイル
  57: {lotus_scout:'gloves', lotus_guard:'lance', lotus_lord:'dual_sword'}, // 蓮蛙 / 花槍僧 / 蓮弁仙 レンファ
  58: {emberglass_scout:'boots', emberglass_guard:'shield', emberglass_lord:'twin_daggers'}, // 玻璃鳥 / 赤鏡兵 / 鏡獣 ヴィトロ
  59: {slate_scout:'bow', slate_guard:'dual_sword', slate_lord:'dagger'}, // 雨燕 / 笠浪人 / 雨燕忍 シグレ
  60: {levi_scout:'armor', levi_guard:'lance', levi_lord:'hammer'}, // 泡竜 / 深海銛兵 / 深潮帝 レヴィア
  61: {pollen_scout:'boots', pollen_guard:'bow', pollen_lord:'longsword'}, // 種子鳥 / 草笛兵 / 綿毛獣 ポポロ
  62: {copper_scout:'gloves', copper_guard:'armor', copper_lord:'lance'}, // 振子虫 / 歯車侯 / 分針卿 カイム
  63: {briar_scout:'dagger', briar_guard:'gloves', briar_lord:'twin_daggers'}, // 棘兎 / 薔薇執事 / 食人花 ロゼッタ
  64: {marble_scout:'boots', marble_guard:'shield', marble_lord:'dual_sword'}, // 石雀 / 彫像兵 / 双頭像 ヤヌス
  65: {canyon_scout:'twin_daggers', canyon_guard:'armor', canyon_lord:'hammer'}, // 砂蜥蜴 / 岩盤兵 / 岩拳王 バルガ
  66: {silk_scout:'necklace', silk_guard:'dual_sword', silk_lord:'dagger'}, // 夜蛾 / 舞扇兵 / 幻蝶姫 リラ
  67: {brine_scout:'shield', brine_guard:'bow', brine_lord:'lance'}, // 塩貝 / 結晶猟師 / 塩晶蟹 サリス
  68: {reed_scout:'gloves', reed_guard:'bow', reed_lord:'handgun'}, // 蛍火虫 / 葦弓兵 / 蛍将 ホタル
  69: {tomb_scout:'necklace', tomb_guard:'shield', tomb_lord:'twin_daggers'}, // 壺蛇 / 墓守兵 / 封墓王 セネト
  70: {chronos_scout:'gloves', chronos_guard:'armor', chronos_lord:'bow'}, // 紙飛竜 / 禁書守 / 時読竜 クロニカ

  // Celestial gate to the devourer’s nest
  71: {opal_scout:'armor', opal_guard:'shield', opal_lord:'twin_daggers'}, // 虹鱗 / 泡鎧兵 / 虹鱗魚 オパール
  72: {zenith_scout:'boots', zenith_guard:'lance', zenith_lord:'longsword'}, // 翼猫 / 天門衛士 / 天路守 セレス
  73: {basalt_scout:'gloves', basalt_guard:'armor', basalt_lord:'hammer'}, // 岩蜥蜴 / 黒岩兵 / 溶岩亀 トルガ
  74: {cloister_scout:'necklace', cloister_guard:'gloves', cloister_lord:'dagger'}, // 経典霊 / 黒衣僧 / 沈黙僧 ノエル
  75: {bamboo_scout:'dagger', bamboo_guard:'twin_daggers', bamboo_lord:'hammer'}, // 竹鼬 / 雷忍 / 雷牙鬼 イブキ
  76: {quill_scout:'bow', quill_guard:'armor', quill_lord:'longsword'}, // 羽筆精 / 羽根騎士 / 白羽侯 フェザー
  77: {blackpearl_scout:'necklace', blackpearl_guard:'boots', blackpearl_lord:'lance'}, // 黒貝 / 深海潜士 / 真珠姫 ネリス
  78: {scarlet_scout:'hammer', scarlet_guard:'longsword', scarlet_lord:'dual_sword'}, // 火牛 / 剣闘士 / 闘牛王 アレス
  79: {auric_scout:'boots', auric_guard:'shield', auric_lord:'bow'}, // 金栗鼠 / 樹液兵 / 金枝鹿 アウル
  80: {devour_scout:'dagger', devour_guard:'shield', devour_lord:'twin_daggers'}, // 星蛆 / 甲殻衛兵 / 星喰虫 アバドン
  81: {frostvine_scout:'necklace', frostvine_guard:'armor', frostvine_lord:'dual_sword'}, // 霜葡萄 / 樽兵 / 氷蔓妃 ヴィーネ
  82: {forgewing_scout:'gloves', forgewing_guard:'handgun', forgewing_lord:'bow'}, // 煤雀 / 飛行兵 / 噴炎鷲 ジェット
  83: {dice_scout:'boots', dice_guard:'lance', dice_lord:'handgun'}, // 駒兎 / 盤上騎士 / 賽王 ダイス
  84: {anemone_scout:'gloves', anemone_guard:'shield', anemone_lord:'dagger'}, // 海花虫 / 珊瑚兵 / 海葵獣 アネモネ
  85: {spindle_scout:'boots', spindle_guard:'dual_sword', spindle_lord:'twin_daggers'}, // 糸玉猫 / 鋏兵 / 糸紡神 アリア
  86: {porcelain_scout:'necklace', porcelain_guard:'armor', porcelain_lord:'dual_sword'}, // 陶器狐 / 青磁兵 / 陶竜 セイラン
  87: {morrow_scout:'bow', morrow_guard:'shield', morrow_lord:'longsword'}, // 影鴉 / 墓標騎士 / 黄昏卿 エレボス
  88: {coil_scout:'gloves', coil_guard:'dual_sword', coil_lord:'handgun'}, // 磁鉄虫 / 極性兵 / 磁雷機 マグナ
  89: {meteor_scout:'dagger', meteor_guard:'boots', meteor_lord:'hammer'}, // 隕石蜥蜴 / 流星兵 / 隕鉄狼 メテオ
  90: {hollow_scout:'necklace', hollow_guard:'armor', hollow_lord:'dual_sword'}, // 空洞魚 / 脈動兵 / 虚心核 ヴォイド

  // Final descent including Zero (101)
  91: {origami_scout:'gloves', origami_guard:'longsword', origami_lord:'bow'}, // 紙兎 / 折紙侍 / 千羽鶴 オリハ
  92: {prison_scout:'boots', prison_guard:'hammer', prison_lord:'handgun'}, // 氷鍵鼠 / 鎖看守 / 氷鎖王 グレイ
  93: {orchard_scout:'necklace', orchard_guard:'twin_daggers', orchard_lord:'dagger'}, // 林檎虫 / 毒牙兵 / 毒蛇妃 エデン
  94: {harp_scout:'handgun', harp_guard:'bow', harp_lord:'lance'}, // 音叉鳥 / 弦楽兵 / 旋律神 リュラ
  95: {blood_scout:'dagger', blood_guard:'gloves', blood_lord:'longsword'}, // 血蝙蝠 / 首狩兵 / 断罪卿 ギロス
  96: {glacier_scout:'boots', glacier_guard:'shield', glacier_lord:'lance'}, // 飛沫魚 / 氷瀑兵 / 逆鱗竜 フロウ
  97: {comet_scout:'armor', comet_guard:'lance', comet_lord:'handgun'}, // 星羽鳥 / 星槍兵 / 星槍神 スピカ
  98: {eclipseend_scout:'boots', eclipseend_guard:'longsword', eclipseend_lord:'dual_sword'}, // 月猫 / 陽騎士 / 双冠獣 ジェミニ
  99: {nadir_scout:'necklace', nadir_guard:'armor', nadir_lord:'twin_daggers'}, // 環蛇 / 螺旋兵 / 終焉蛇 ウロボロス
  100: {origin_scout:'gloves', origin_guard:'shield', origin_lord:'longsword'}, // 原初の竜 / 創世の騎士 / 創世竜神 ゼロ
  101: {nullsea_scout:'necklace', nullsea_guard:'lance', nullsea_lord:'dagger'}, // 星泳ぎのエイ / 時環の槍騎士 / 零刻の番人 アイオン
}
