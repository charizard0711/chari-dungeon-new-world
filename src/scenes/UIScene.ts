import {showMovementPad} from '../movementPad';
import { blockedShieldTexture } from '../online/blockedShield';
import { rubyTexture } from '../online/rubySlots';
import {UNIFIED_CLOSE_TEXTURE} from '../unifiedModalFrame';
import {requestEquipmentArt} from '../lazyEquipmentArt';
import { localQaEnabled } from '../buildFlags';
import { addLanguageControl } from '../i18n';
import { playRitual } from '../gachaPresentation';
import { createGuideModal } from '../guideModal';
import { weaponAccessoryKey, weaponAccessoryLabel } from '../equipmentAccessories';
import { isTwoHanded } from '../equipmentRules';
import { equipmentIconTexture, equipmentIconFlipX, STAR_EQUIPMENT_BACKGROUND } from '../artRefresh';
import { armorTraitDescription, starWeaponKey } from '../equipmentTraits';
import { openModalMotion, resetModalMotion } from '../modalMotion';
import { addPaintedModalFrame } from '../paintedModal';
import { weaponChargeSteps, weaponWearReduction, shieldEnhancementHeal } from '../enhancement';
import Phaser from 'phaser';
import { HALLOWEEN_FLOORS } from '../halloweenContent';
import { DIFFICULTY_RULES, difficultyFromCode, difficultyEnemy } from '../difficulty';
import { questMenuAlpha } from '../secretQuests';
import { createDamageJournal } from '../damageJournalUI';
import { buildQuestJournal, QuestCelebrations } from '../secretQuestUI';
import { catalogGlow } from '../online/moonlit/catalogGlow';
import { LegendaryAura } from '../legendaryAura';
import { CATALOG_TABS, ITEM_CATALOG, catalogPage, type CatalogCategory, type CatalogEntry } from '../itemCatalog';
import { spiritEggElement } from '../online/spiritEggs';
import { hasWaterTerrain, WATER_TITLES } from '../waterTerrain';
import { hasFinalDepthTerrain, FINAL_DEPTH_TITLES, FINAL_DEPTH_COLORS } from '../finalDepthTerrain';
import { hasThunderTerrain, THUNDER_TITLES } from '../thunderTerrain';
import { EquipmentRenderer } from '../equipmentRenderer';
import { GameScene } from './GameScene';
import { weaponSkill, joystickDirection } from '../weaponSkills';
import { skillIconKey } from '../skillArt';
import type { GachaResult, GachaPool } from './GameScene';
import { GAME_W, GAME_H } from '../layout';
import { IS_MOBILE, MAP_X, MAP_Y, MAP_W, MAP_H } from '../layout';
import { durabilityRisk } from '../combat';
import { DurabilityWarnings } from '../durabilityWarnings';
import { weaponFullName } from '../player';
import { getTheme, MAGIC_DESC, MONSTER_DEFS, ITEM_DEFS, gradeColor, isRareItem, ELEMENT_INFO, monsterElement } from '../data';
import type { Armor, MagicCode, ItemKind, Item, Dir, Weapon, Shield, Element, EquipmentGrade, MonsterDef } from '../types';
import { shieldFullName } from '../player';
import { Audio } from '../audio/manager';
import { EQUIPMENT_LIMIT, SHOP_PRICES, type ShopItemKind } from '../balance';
import { armorFullName, armorTextureKey, isPlayerArmor, PLAYER_ARMOR_DEFS, playerFrameIndex, playerSheetKey } from '../playerAppearance';

const COLORS: Record<string, string> = {
  sys: '#d7e3e2', dmg: '#ff7b82', item: '#6fdda8', gold: '#ffd47d', special: '#c9b2ff'
};

type OwnedEquipment = { kind: 'weapon'; item: Weapon } | { kind: 'shield'; item: Shield } | { kind: 'armor'; item: Armor };

const GACHA_PALETTES = {
  weapon: { fill: 0x5b271e, hover: 0x7a3525, dim: 0x271b1a, accent: 0xff8459, text: '#ffe2d4' },
  armor: { fill: 0x174c56, hover: 0x1d6872, dim: 0x142b34, accent: 0x54d7e8, text: '#c8f7ff' }
};

export class UIScene extends Phaser.Scene {
  private halloweenArrival?: Phaser.GameObjects.Container;
  secretRewardOpen = false;
  private glowIcon?:Phaser.GameObjects.Image;
  private glowKey?:string;
  private releaseGlow?:()=>void;
  private slotAuras: { aura: LegendaryAura; icon: Phaser.GameObjects.Image; key: string }[] = [];
  gs!: GameScene;
  logLines: { msg: string; type: string }[] = [];

  topText!: Phaser.GameObjects.Text;
  goldText?: Phaser.GameObjects.Text;
  private lastGold?: number;
  private gachaSavings?: Phaser.GameObjects.Graphics;
  private gachaSavingsText?: Phaser.GameObjects.Text;
  private gachaCardGlow?: Phaser.GameObjects.Graphics;
  statusText!: Phaser.GameObjects.Text;
  hpBar!: Phaser.GameObjects.Graphics;
  equipSlots: { blocked?: Phaser.GameObjects.Image; ruby?: Phaser.GameObjects.Image; kind: 'weapon' | 'armor' | 'shield'; tag: string; bg: Phaser.GameObjects.Graphics; icon: Phaser.GameObjects.Image; name: Phaser.GameObjects.Text; sub: Phaser.GameObjects.Text; rect: [number, number, number, number] }[] = [];
  paperDoll?: Phaser.GameObjects.Image;
  paperDollEquipment?: EquipmentRenderer;
  codexText?: Phaser.GameObjects.Text; // モンスター図鑑サイドパネル（PCのみ）
  logTexts: Phaser.GameObjects.Text[] = []; // 固定8行（行ごとに色分け）
  itemContainer!: Phaser.GameObjects.Container;
  private itemSlotKinds: ItemKind[] = [];
  private dynamiteHoverZone?: Phaser.GameObjects.Zone;
  private durabilityWarnings?: DurabilityWarnings;
  overlay!: Phaser.GameObjects.Container;
  overlayMode: 'none' | 'equip' | 'inv' | 'codex' | 'settings' | 'shop' | 'gacha' | 'pick' | 'itemcatalog' | 'equipmentcatalog' | 'repair' | 'quests' | 'details' = 'none';
  repairKind: 'weapon' | 'shield' = 'weapon';
  repairPageIndex = 0;
  repairPageCount = 1;
  pickSlot = 0; // 'pick'モードで開いている装備スロット（0武器/1服/2盾）
  pickPageIndex = 0;
  pickPageCount = 1;
  gachaAnimating = false; // ガチャ演出中は再描画をブロック
  gachaPool: GachaPool = 'weapon';
  fountainBadge?: Phaser.GameObjects.Container;
  codeDigits = '';
  codeMessage = '';
  catalogCategory: CatalogCategory = 'all';
  catalogPageIndex = 0;
  catalogPageCount = 1;
  catalogDetail: CatalogEntry | null = null;
  catalogVariant: 'normal' | 'star' | null = null;
  catalogClaimMessage = '';
  enemyInfoText!: Phaser.GameObjects.Text;
  private enemyInfoTimer?: Phaser.Time.TimerEvent;
  private enemyInfoHovered = false;
  skillButton?: Phaser.GameObjects.Container;
  private skillBackground?: Phaser.GameObjects.Graphics;
  private skillGlyph?: Phaser.GameObjects.Image;
  private skillLabel?: Phaser.GameObjects.Text;
  private skillCounter?: Phaser.GameObjects.Text;
  private skillVisualKey = '';
  joystick?: Phaser.GameObjects.Container;
  private releaseJoystick?: () => void;
  private skillHovered = false;
  private skillTooltip?: Phaser.GameObjects.Text;
  // レイアウト依存の座標（PC / スマホ縦で切り替え）
  L!: {
    hpBar: { x: number; y: number; w: number };
    items: { x: number; y: number; cols: number };
    ov: { x: number; y: number; w: number; h: number };
  };
  equipIconSize = 60;
  equipScrollIndex = 0;
  equipScrollMax = 0;
  inventoryTab: 'all' | 'equip' | 'items' = 'all';
  inventoryScrollIndex = 0;
  inventoryScrollMax = 0;
  codexScrollRow = 0;
  codexScrollMax = 0;
  private monsterDetail?: MonsterDef;
  private damageJournal?: Phaser.GameObjects.Container;
  private questMenuArt: (Phaser.GameObjects.Graphics | Phaser.GameObjects.Image | Phaser.GameObjects.Text)[] = [];
  secretDirection: 'left' | 'right' | null = null;
  secretAlternatingPresses = 0;

  constructor() {
    super('UIScene');
  }

  private padParts: (Phaser.GameObjects.Graphics | Phaser.GameObjects.Zone | Phaser.GameObjects.Text)[] = [];
  private resetArrows: (()=>void)[] = [];

  applyMovementPad() {
    const enabled = showMovementPad();
    if (!enabled) {
      this.releaseJoystick?.();
      this.gs.touchDir = null;
      this.resetArrows.forEach(reset=>reset());
    }
    for (const part of this.padParts) {
      part.setVisible(enabled);
      if (part.input) part.input.enabled = enabled;
    }
    if (this.joystick) {
      this.joystick.setVisible(enabled);
      if (this.joystick.input) this.joystick.input.enabled = enabled;
    }
  }

  create() {
    this.padParts = [];
    this.resetArrows = [];
    this.gachaAnimating = false;
    this.lastGold = undefined;
    this.itemSlotKinds = [];
    this.dynamiteHoverZone = undefined;
    this.secretRewardOpen = false;
    this.questMenuArt = [];
    this.monsterDetail = undefined;
    this.damageJournal = undefined;
    this.slotAuras = [];
    this.overlayMode = 'none';
    this.gachaAnimating = false;
    this.gachaPool = 'weapon';
    this.fountainBadge = undefined;
    this.paperDoll = undefined;
    this.paperDollEquipment = undefined;
    this.gs = this.scene.get(this.sys.settings.key === 'OnlineUIScene' ? 'OnlineTownScene' : 'GameScene') as GameScene;
    // UIScene起動前に発行されたログ（フロア到達など）を復元
    this.logLines = [...(this.gs.logHistory ?? [])];

    if (IS_MOBILE) {
      // スマホ縦持ち：縦型レイアウト
      this.L = {
        hpBar: { x: 20, y: 94, w: 350 },
        items: { x: 14, y: 604, cols: 6 },
        ov: { x: 8, y: 48, w: 374, h: 746 }
      };
      this.equipIconSize = 34;
      this.buildMobileLayout();
    } else {
      // PC：従来レイアウト
      this.L = {
        hpBar: { x: 938, y: 128, w: 320 },
        items: { x: 730, y: 596, cols: 8 },
        ov: { x: 250, y: 100, w: 780, h: 560 }
      };
      this.equipIconSize = 58;
      this.buildFrames();
      this.buildTopBar();
      this.buildLeftMenu();
      this.buildStatusPanel();
      this.buildBottom();
      // Visibility is shared with the mobile joystick and can change during play.
      this.buildTouchControls(284, 444, 64, 28);
    }

    this.applyMovementPad();
    this.buildTooltip();
    this.buildFountainBadge();
    this.durabilityWarnings = new DurabilityWarnings(this, { x: MAP_X, y: MAP_Y, width: MAP_W }, IS_MOBILE);
    this.overlay = this.add.container(0, 0).setDepth(100).setVisible(false);
    this.enemyInfoText = this.add.text(IS_MOBILE ? MAP_X + 8 : GAME_W - 360, IS_MOBILE ? MAP_Y + 8 : 300, '', {
      fontFamily: '"Yu Gothic UI"', fontSize: '14px', color: '#dfe7f0',
      backgroundColor: '#0a1420ee', padding: { x: 8, y: 6 }, lineSpacing: 4,
      wordWrap: { width: IS_MOBILE ? 250 : 330 }
    }).setDepth(90).setVisible(false);
    this.buildSkillButton();

    // イベント購読（GameSceneのイベントemitterに登録）
    const gsEvents = this.gs.events;
    const onRefresh = () => this.refresh();
    const onLog = (d: any) => this.addLog(d.msg, d.type);
    const onFloor = () => { this.refresh(); this.showHalloweenArrival(); };
    const onEnemy = (info: any) => this.showEnemyInfo(info);
    const onEnemyHoverEnd = () => { if (this.enemyInfoHovered) this.hideEnemyInfo(); };
    gsEvents.on('refresh', onRefresh);
    const celebrations = new QuestCelebrations(this, MAP_X + MAP_W / 2, MAP_Y + 77, MAP_W);
    gsEvents.on('quest-notice', celebrations.push);
    for (const slot of this.equipSlots) {
      if (slot.kind !== 'weapon' && slot.kind !== 'shield') continue;
      const aura = new LegendaryAura(this, slot.icon, slot.kind === 'weapon' ? 'sword' : 'shield');
      this.slotAuras.push({ aura, icon: slot.icon, key: slot.kind === 'weapon' ? 'w_hero_sword' : 's_arcadia_guard' });
    }
    gsEvents.on('log', onLog);
    gsEvents.on('floor', onFloor);
    gsEvents.on('enemyinfo', onEnemy);
    gsEvents.on('enemyhoverend', onEnemyHoverEnd);

    const onWheel = (_pointer: Phaser.Input.Pointer, _objects: Phaser.GameObjects.GameObject[], _dx: number, dy: number) => {
      if (this.overlayMode === 'equip' && dy !== 0) this.scrollEquipment(dy > 0 ? 1 : -1);
      if (this.overlayMode === 'inv' && dy !== 0) this.scrollInventory(dy > 0 ? 1 : -1);
      if (this.overlayMode === 'codex' && dy !== 0) this.scrollCodex(dy > 0 ? 1 : -1);
      if (['itemcatalog', 'equipmentcatalog'].includes(this.overlayMode) && dy !== 0) this.turnCatalogPage(dy > 0 ? 1 : -1);
      if (this.overlayMode === 'repair' && dy !== 0) this.turnRepairPage(dy > 0 ? 1 : -1);
      if (this.overlayMode === 'pick' && dy !== 0) this.turnPickPage(dy > 0 ? 1 : -1);
    };
    const onSecretKey = (event: KeyboardEvent) => this.handleEquipmentSecret(event);
    this.input.on('wheel', onWheel);
    this.input.keyboard?.on('keydown', onSecretKey);

    // シーン停止時にリスナーを解除（再起動時の多重登録・破棄済み参照アクセス防止）
    this.events.once('shutdown', () => {
      this.durabilityWarnings?.destroy();
      this.durabilityWarnings = undefined;
      this.dynamiteHoverZone = undefined;
      this.gs.showDynamiteRangePreview(false);
      gsEvents.off('refresh', onRefresh);
      gsEvents.off('quest-notice', celebrations.push);
      gsEvents.off('log', onLog);
      gsEvents.off('floor', onFloor);
      gsEvents.off('enemyinfo', onEnemy);
      gsEvents.off('enemyhoverend', onEnemyHoverEnd);
      this.hideEnemyInfo();
      this.input.off('wheel', onWheel);
      this.input.keyboard?.off('keydown', onSecretKey);
    });

    this.refresh();
    this.showHalloweenArrival();
    if (![...new URLSearchParams(location.search).keys()].some(key => key.startsWith('qa-'))) {
      this.time.delayedCall(500, () => {
        try { if (localStorage.getItem('chari-dungeon.controls-guide.v2')) return; } catch { /* guide still works without storage */ }
        this.showControlsGuide();
      });
    }

    // ローカル表示確認用。例: ?mobile=1&qa-game&qa-overlay=settings
    if (localQaEnabled()) {
      const qaOverlay = new URLSearchParams(location.search).get('qa-overlay');
      const allowed = ['equip', 'inv', 'codex', 'equipmentcatalog', 'details', 'settings', 'shop', 'gacha'] as const;
      if (qaOverlay && allowed.includes(qaOverlay as typeof allowed[number])) {
        this.time.delayedCall(100, () => this.setOverlay(qaOverlay as typeof allowed[number]));
      }
      if (qaOverlay === 'gacha' && new URLSearchParams(location.search).has('qa-gacha-auto')) {
        this.time.delayedCall(320, () => {
          const category = new URLSearchParams(location.search).get('qa-gacha-category');
          this.gachaPool = category === 'shield' || category === 'armor' ? 'armor' : 'weapon';
          const result = this.gs.gachaPull(this.gachaPool);
          if (result) this.playGachaAnimation(result);
        });
      }
    }
  }

  private showHalloweenArrival() {
    this.halloweenArrival?.destroy(true);
    this.halloweenArrival = undefined;
    if (!this.gs.eventMode) return;
    const width = MAP_W - 24, height = IS_MOBILE ? 110 : 150;
    const cx = MAP_X + MAP_W / 2, cy = MAP_Y + height / 2 + 12;
    const art = this.add.image(cx,cy,`hw_backdrop_${this.gs.floor}`).setDisplaySize(width,height);
    const shade = this.add.rectangle(cx,cy,width,height,0x140b1f,.55).setStrokeStyle(1,0xdda663);
    const title = this.add.text(cx,cy-9,`${this.gs.floor}F · ${HALLOWEEN_FLOORS[this.gs.floor-1]}`,{fontFamily:'"Yu Mincho",serif',fontSize:IS_MOBILE?'22px':'30px',color:'#ffe1a1'}).setOrigin(.5);
    const hint = this.add.text(cx,cy+27,'番人を倒して、次の層へ',{fontFamily:'"Yu Gothic UI"',fontSize:'12px',color:'#e7d4eb'}).setOrigin(.5);
    const card = this.add.container(0,0,[art,shade,title,hint]).setDepth(85);
    this.halloweenArrival = card;
    // A brief, non-blocking postcard uses each floor's bespoke environment painting.
    this.tweens.add({targets:card,alpha:0,delay:1500,duration:500,onComplete:()=>{card.destroy(true);if(this.halloweenArrival===card)this.halloweenArrival=undefined;}});
  }

  get theme() { return this.gs.eventMode ? { ...DIFFICULTY_RULES.hard, name:'ハロウィン' } : DIFFICULTY_RULES[this.gs.difficulty]; }

  // ============ フレーム ============
  panel(x: number, y: number, w: number, h: number, title?: string) {
    const g = this.add.graphics();
    g.fillStyle(0x0b0a10, 1).fillRoundedRect(x, y, w, h, 8);
    if (this.textures.exists(this.theme.panel)) {
      this.add.image(x + w / 2, y + h / 2, this.theme.panel).setDisplaySize(w, h);
    }
    if (!IS_MOBILE && (title === '冒険ログ' || (w > 1000 && h < 50))) {
      this.add.image(x + w / 2, y + h / 2, 'ui_obsidian_castle').setDisplaySize(w - 12, h - 10).setAlpha(.24).setTint(this.gs.difficulty === 'normal' ? 0xffffff : this.theme.color);
    }
    g.lineStyle(1, this.theme.color, .85).strokeRoundedRect(x + 1, y + 1, w - 2, h - 2, 8);
    if (title) {
      this.add.text(x + 12, y + 6, title, {
        fontFamily: '"Yu Gothic UI"', fontSize: '13px', color: this.theme.text, fontStyle: 'bold', letterSpacing: 1
      }).setShadow(0, 1, '#000000', 3);
    }
    return g;
  }

  buildFrames() {
    // 注意: UISceneはGameSceneの上に重なるため、全画面の背景を描くと
    // マップが完全に隠れてしまう。マップ部分(176,48,740,520)は透過のまま、
    // 枠線だけを描く。
    const g = this.add.graphics();
    g.lineStyle(1, this.theme.color, .8);
    g.strokeRoundedRect(174, 46, 744, 524, 14);
    g.lineStyle(1, this.theme.color, .45);
    g.lineBetween(190, 46, 400, 46);
    g.lineBetween(692, 570, 902, 570);
  }

  buildTopBar() {
    this.panel(8, 4, GAME_W - 16, 36);
    this.add.text(20, 8, `ちゃりだんじょん  /  ${this.theme.name}`, {
      fontFamily: '"Yu Gothic UI"', fontSize: '16px', color: this.theme.text, fontStyle: 'bold', letterSpacing: 1
    });
    this.topText = this.add.text(GAME_W - 170, 11, '', {
      fontFamily: '"Yu Gothic UI"', fontSize: '14px', color: this.theme.text, fontStyle: 'bold'
    }).setOrigin(1, 0);
    this.add.image(GAME_W - 144, 22, 'coin').setDisplaySize(26, 26);
    this.add.rectangle(GAME_W - 86, 22, 148, 32, 0x10231c).setStrokeStyle(1, 0xd6ab57);
    this.add.image(GAME_W - 144, 22, 'coin').setDisplaySize(25, 25);
    this.goldText = this.add.text(GAME_W - 26, 9, '', {
      fontFamily: '"Yu Gothic UI"', fontSize: '22px', color: '#ffe0a0', fontStyle: 'bold'
    }).setOrigin(1, 0);
  }

  // ============ 左メニュー ============
  buildLeftMenu() {
    this.panel(8, 48, 160, 512, 'メニュー');
    const labels: { t: string; icon: string; f: () => void }[] = [
      { t: '探索', icon: 'ui_nav_explore', f: () => this.setOverlay('none') },
      { t: '持ち物・装備', icon: 'ui_nav_inventory', f: () => this.openInventory() },
      { t: 'ショップ', icon: 'ui_nav_shop', f: () => this.setOverlay('shop') },
      { t: '冒険図鑑', icon: 'ui_nav_codex', f: () => this.setOverlay('codex') },
      { t: '秘密クエスト', icon: 'ui_nav_quests', f: () => this.setOverlay('quests') },
      { t: '詳細ログ', icon: 'ui_nav_damage_log', f: () => this.setOverlay('details') },
      { t: '設定', icon: 'ui_nav_settings', f: () => this.showSettings() }
    ];
    this.buildGachaCard();
    let y = 184;
    for (const it of labels) {
      this.menuButton(16, y, 144, 40, it.icon, it.t, it.f);
      y += 43;
    }
    // ヒント
    this.add.text(16, y + 6, '矢印・クリック：移動\n長押し：加速', {
      fontFamily: '"Yu Gothic UI"', fontSize: '11px', color: '#789093', lineSpacing: 5
    });
  }

  private buildGachaCard() {
    const x = 16, y = 76, w = 144, h = 98;
    this.gachaCardGlow = this.add.graphics();
    this.tweens.add({ targets: this.gachaCardGlow, alpha: .8, duration: 1600, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    this.add.image(x + 35, y + 31, 'gacha_ritual_v2', 0).setDisplaySize(62, 62);
    this.add.text(x + 68, y + 16, 'ガチャ', { fontFamily: '"Yu Mincho", Meiryo', fontSize: '20px', color: '#ffe2a0', fontStyle: 'bold' });
    this.gachaSavings = this.add.graphics();
    this.gachaSavingsText = this.add.text(x + w / 2, y + 72, '', { fontFamily: 'Meiryo', fontSize: '10px', color: '#ffe3a9', align: 'center', lineSpacing: 3 }).setOrigin(.5, 0);
    this.add.zone(x, y, w, h).setOrigin(0).setName('menu-ui_nav_gacha').setInteractive({ useHandCursor: true }).on('pointerdown', () => { Audio.playSe('click'); this.setOverlay('gacha'); });
  }

  menuButton(x: number, y: number, w: number, h: number, iconKey: string, label: string, onClick: () => void) {
    const g = this.add.graphics();
    const draw = (c: number, line = this.theme.color) => { g.clear(); g.fillStyle(c, .96); g.fillRoundedRect(x, y, w, h, 8); g.lineStyle(1, line, .9); g.strokeRoundedRect(x, y, w, h, 8); };
    draw(0x141017);
    const icon = this.add.image(x + 24, y + h / 2, iconKey).setDisplaySize(34, 34);
    const t = this.add.text(x + 46, y + h / 2, label, {
      fontFamily: '"Yu Gothic UI"', fontSize: label.length > 7 ? '12px' : '14px', color: '#dfe7f0', fontStyle: 'bold'
    }).setOrigin(0, 0.5);
    const zone = this.add.zone(x, y, w, h).setOrigin(0).setInteractive({ useHandCursor: true });
    zone.on('pointerover', () => draw(this.gs.difficulty === 'hard' ? 0x12314b : 0x35202a, this.theme.color));
    zone.on('pointerout', () => draw(0x141017));
    zone.on('pointerdown', () => { Audio.playSe('click'); onClick(); });
    zone.setName(iconKey === 'ui_nav_damage_log' ? 'menu-details' : iconKey === 'ui_nav_codex' ? 'menu-codex' : iconKey === 'ui_nav_quests' ? 'menu-quests' : `menu-${iconKey}`);
    if (iconKey === 'ui_nav_quests') this.questMenuArt.push(g, icon, t);
    void icon; void t;
  }

  // ============ 右ステータス ============
  // 各要素は固定Y座標に配置（テキストとバーの重なり防止）
  hpLabel!: Phaser.GameObjects.Text;
  atkLabel!: Phaser.GameObjects.Text;
  durabilityLabel?: Phaser.GameObjects.Text;

  buildStatusPanel() {
    const x = 924, w = 348;
    // ---- ステータス ----
    this.panel(x, 48, w, 176, 'ステータス');
    const style = { fontFamily: '"Yu Gothic UI"', fontSize: '15px', color: '#dfe7f0' };
    this.statusText = this.add.text(x + 14, 74, '', style);
    this.hpLabel = this.add.text(x + 14, 102, '', style);
    this.hpBar = this.add.graphics();
    this.atkLabel = this.add.text(x + 14, 166, '', style);
    this.durabilityLabel = this.add.text(x + 14, 195, '', { ...style, fontSize: '12px' });

    // ---- 装備（キャラクター見た目＋武器・服・盾）----
    this.panel(x, 232, w, 234, '装備');
    const dollFrame = this.add.graphics();
    dollFrame.fillStyle(0x0b0a10, 0.98).fillRoundedRect(x + 112, 260, 124, 180, 12);
    dollFrame.lineStyle(1.5, this.theme.color, 0.9).strokeRoundedRect(x + 112, 260, 124, 180, 12);
    dollFrame.lineStyle(1, this.theme.color, 0.45).strokeRoundedRect(x + 118, 266, 112, 168, 9);
    this.paperDoll = this.add.image(x + 174, 343, playerSheetKey(this.gs.playerGender, this.gs.playerArmor ?? 'leather'), playerFrameIndex('down', 'idle'))
      .setDisplaySize(116, 116).setDepth(10);
    this.paperDollEquipment = new EquipmentRenderer(this);
    this.add.text(x + 174, 416, '装備中の見た目', {
      fontFamily: '"Yu Gothic UI"', fontSize: '10px', color: '#a9c9c7'
    }).setOrigin(0.5);

    const slots = [
      { kind: 'weapon' as const, tag: '武器', sx: x + 14, sy: 274 },
      { kind: 'armor' as const, tag: '服', sx: x + w - 100, sy: 274 },
      { kind: 'shield' as const, tag: '盾', sx: x + w - 100, sy: 370 }
    ];
    this.equipSlots = [];
    for (let i = 0; i < slots.length; i++) {
      const { kind, tag, sx, sy } = slots[i];
      const sw = 86, sh = 82;
      const bg = this.add.graphics();
      const icon = this.add.image(sx + sw / 2, sy + 34, 'coin').setDisplaySize(58, 58);
      const name = this.add.text(sx + sw / 2, sy + sh - 15, tag, {
        fontFamily: '"Yu Gothic UI"', fontSize: '11px', color: '#dfe7f0', fontStyle: 'bold'
      }).setOrigin(0.5);
      const sub = this.add.text(0, 0, '').setVisible(false);
      this.equipSlots.push({ kind, tag, bg, icon, name, sub, rect: [sx, sy, sw, sh] });
      const slotIndex = i;
      const zone = this.add.zone(sx, sy, sw, sh).setOrigin(0).setInteractive({ useHandCursor: true });
      zone.on('pointerover', () => this.showEquipmentTooltip(kind, sx + sw / 2, sy + 4));
      zone.on('pointerout', () => this.hideTooltip());
      zone.on('pointerdown', () => {
        if (slotIndex === 2 && weaponAccessoryKey(this.gs.player.weapon)) return;
        Audio.playSe('click');
        this.hideTooltip();
        this.pickSlot = slotIndex;
        this.setOverlay('pick');
      });
    }
    this.add.text(x + 20, 378, 'カーソルで詳細\nクリックで装備変更', {
      fontFamily: '"Yu Gothic UI"', fontSize: '10px', color: '#6f9496', lineSpacing: 5
    });

    // ---- モンスター図鑑 ----
    this.panel(x, 474, w, 86, 'モンスター図鑑');
    this.codexText = this.add.text(x + 14, 502, '', {
      fontFamily: '"Yu Gothic UI"', fontSize: '12px', color: '#dfe7f0', lineSpacing: 3, wordWrap: { width: w - 28 }
    });
  }

  // ============ 下部 ============
  buildBottom() {
    // ログ（最新8行のみ表示。パネルからはみ出さない固定行）
    this.panel(8, 568, 700, 184, '冒険ログ');
    this.logTexts = [];
    for (let i = 0; i < 8; i++) {
      this.logTexts.push(this.add.text(20, 594 + i * 18.5, '', {
        fontFamily: '"Yu Gothic UI"', fontSize: '13px', color: '#dfe7f0'
      }));
    }
    // アイテム欄
    this.panel(716, 568, GAME_W - 724, 184, 'クイックアイテム（クリックで使用）');
    this.itemContainer = this.add.container(0, 0);
  }

  // ============ スマホ縦型レイアウト ============
  buildMobileLayout() {
    // ---- 上部バー（タイトル＋フロア情報）----
    this.panel(8, 8, 374, 38);
    this.add.text(16, 14, 'ちゃりだんじょん', {
      fontFamily: '"Yu Gothic UI"', fontSize: '14px', color: this.theme.text, fontStyle: 'bold', letterSpacing: 1
    });
    this.topText = this.add.text(374, 15, '', {
      fontFamily: '"Yu Gothic UI"', fontSize: '11px', color: this.theme.text, fontStyle: 'bold'
    }).setOrigin(1, 0);

    // ---- ステータス ----
    this.panel(8, 52, 374, 58);
    const style = { fontFamily: '"Yu Gothic UI"', fontSize: '12px', color: '#dfe7f0' };
    this.statusText = this.add.text(20, 58, '', style);
    this.hpLabel = this.add.text(20, 77, '', style);
    this.hpBar = this.add.graphics();
    this.atkLabel = this.add.text(370, 77, '', { ...style, fontSize: '10px' }).setOrigin(1, 0);
    this.goldText = this.add.text(370, 56, '', { ...style, fontSize: '14px', color: '#ffe0a0', fontStyle: 'bold' }).setOrigin(1, 0);

    // ---- マップ枠 ----
    const fg = this.add.graphics();
    fg.lineStyle(2, this.theme.color, 1).strokeRoundedRect(MAP_X - 2, MAP_Y - 2, MAP_W + 4, MAP_H + 4, 6);

    // ---- 装備（スマホは武器・服・盾の3枠を横並び）----
    this.panel(8, 498, 374, 82, '装備');
    const slots = [
      { kind: 'weapon' as const, tag: '武器' },
      { kind: 'armor' as const, tag: '服' },
      { kind: 'shield' as const, tag: '盾' }
    ];
    this.equipSlots = [];
    for (let i = 0; i < slots.length; i++) {
      const { kind, tag } = slots[i];
      const sx = 14 + i * 122, sy = 520, sw = 116, sh = 52;
      const bg = this.add.graphics();
      const icon = this.add.image(sx + 24, sy + sh / 2, 'coin').setDisplaySize(34, 34);
      const name = this.add.text(sx + 47, sy + 7, tag, {
        fontFamily: '"Yu Gothic UI"', fontSize: '10px', color: '#dfe7f0', fontStyle: 'bold',
        wordWrap: { width: sw - 50 }
      });
      const sub = this.add.text(sx + 47, sy + 26, 'タップで詳細', {
        fontFamily: '"Yu Gothic UI"', fontSize: '7px', color: '#76989b',
        wordWrap: { width: sw - 50 }
      });
      this.equipSlots.push({ kind, tag, bg, icon, name, sub, rect: [sx, sy, sw, sh] });
      const slotIndex = i;
      const zone = this.add.zone(sx, sy, sw, sh).setOrigin(0).setInteractive({ useHandCursor: true });
      zone.on('pointerdown', () => { if (slotIndex === 2 && isTwoHanded(this.gs.player.weapon)) return; Audio.playSe('click'); this.pickSlot = slotIndex; this.setOverlay('pick'); });
    }

    // ---- もちもの ----
    this.panel(8, 586, 374, 66, 'クイックアイテム（タップで使用）');
    this.itemContainer = this.add.container(0, 0);

    // ---- 冒険ログ（最新1行）----
    this.panel(8, 766, 374, 30);
    this.add.text(16, 773, '冒険ログ', {
      fontFamily: '"Yu Gothic UI"', fontSize: '9px', color: this.theme.text, fontStyle: 'bold', letterSpacing: 1
    });
    this.logTexts = [];
    this.logTexts.push(this.add.text(76, 771, '', {
      fontFamily: '"Yu Gothic UI"', fontSize: '11px', color: '#dfe7f0',
      wordWrap: { width: 294 }
    }));

    // ---- 操作エリア：四方向キー ----
    this.panel(8, 658, 374, 106);
    const moveTitle = this.add.text(16, 664, '移動', {
      fontFamily: '"Yu Gothic UI"', fontSize: '9px', color: this.theme.text, fontStyle: 'bold', letterSpacing: 1
    });
    this.buildJoystick(76, 716);
    const moveHint = this.add.text(137, 692, 'スティックで移動\n長押しで加速', {
      fontFamily: '"Yu Gothic UI"', fontSize: '11px', color: '#91a8b4', lineSpacing: 6
    });

    this.padParts.push(moveTitle, moveHint);
    // ---- 下部ナビ（メニュー）----
    this.buildMobileNav();
  }

  buildMobileNav() {
    const items: { icon: string; label: string; f: () => void }[] = [
      { icon: 'ui_nav_inventory', label: '所持品', f: () => this.openInventory() },
      { icon: 'ui_nav_shop', label: '店', f: () => this.setOverlay('shop') },
      { icon: 'ui_nav_gacha', label: 'ガチャ', f: () => this.setOverlay('gacha') },
      { icon: 'ui_nav_codex', label: '図鑑', f: () => this.setOverlay('codex') },
      { icon: 'ui_nav_quests', label: '秘密', f: () => this.setOverlay('quests') },
      { icon: 'ui_nav_damage_log', label: '詳細ログ', f: () => this.setOverlay('details') },
      { icon: 'ui_nav_settings', label: '設定', f: () => this.showSettings() }
    ];
    this.panel(8, 800, 374, 36);
    items.forEach((it, i) => {
      const step = 366 / items.length;
      const x = 12 + i * step, y = 803, w = step - 4, h = 30;
      const g = this.add.graphics();
      const draw = (c: number) => { g.clear(); g.fillStyle(c, 1).fillRoundedRect(x, y, w, h, 6); };
      draw(it.icon === 'ui_nav_gacha' ? 0x284431 : 0x25121e);
      if (it.icon === 'ui_nav_gacha') g.lineStyle(1, 0xe1ba68).strokeRoundedRect(x, y, w, h, 6);
      const icon = this.add.image(x + w / 2, y + 10, it.icon === 'ui_nav_gacha' ? 'gacha_ritual_v2' : it.icon, it.icon === 'ui_nav_gacha' ? 0 : undefined).setDisplaySize(21, 21);
      const label = this.add.text(x + w / 2, y + 25, it.label, {
        fontFamily: '"Yu Gothic UI"', fontSize: '8px', color: '#dfe7f0'
      }).setOrigin(.5);
      const zone = this.add.zone(x, y, w, h).setOrigin(0).setInteractive({ useHandCursor: true });
      zone.setName(it.icon === 'ui_nav_damage_log' ? 'menu-details' : it.icon === 'ui_nav_codex' ? 'menu-codex' : it.icon === 'ui_nav_quests' ? 'menu-quests' : `menu-${it.icon}`);
      if (it.icon === 'ui_nav_quests') this.questMenuArt.push(g, icon, label);
      zone.on('pointerdown', () => { draw(0x264a48); Audio.playSe('click'); it.f(); });
      zone.on('pointerup', () => draw(0x25121e));
      zone.on('pointerout', () => draw(0x25121e));
    });
  }

  // ---- タッチ操作：十字ボタン（スマホ=操作エリア、タッチPC=マップ左下に重ねる）----
  private buildJoystick(cx: number, cy: number) {
    const radius = 43, travel = 26;
    this.input.addPointer(1); // One finger holds movement while another taps the skill.
    const container = this.add.container(cx, cy).setDepth(60);
    this.joystick = container;
    const base = this.add.graphics();
    base.fillStyle(0x0c343a, .18).fillCircle(0, 0, radius);
    base.lineStyle(2, 0x55dff3, .45).strokeCircle(0, 0, radius);
    base.lineStyle(1, 0x55dff3, .15).strokeCircle(0, 0, travel);
    const thumb = this.add.circle(0, 0, 17, 0x55dff3, .5).setStrokeStyle(1.5, 0xa8ffff, .65);
    container.add([base, thumb]).setSize(radius * 2, radius * 2)
      .setInteractive(new Phaser.Geom.Circle(radius, radius, radius), Phaser.Geom.Circle.Contains);
    let activePointer: number | null = null;
    const move = (pointer: Phaser.Input.Pointer) => {
      if (activePointer !== pointer.id) return;
      if (this.overlayMode !== 'none' || this.gs.gameEnded) { release(); return; }
      const dx = pointer.x - cx, dy = pointer.y - cy;
      const distance = Math.hypot(dx, dy), factor = distance > travel ? travel / distance : 1;
      thumb.setPosition(dx * factor, dy * factor);
      this.gs.touchDir = joystickDirection(dx, dy);
      if (!this.gs.touchDir) { this.gs.heldDir = null; this.gs.setBoostTier(0); }
    };
    const release = () => {
      activePointer = null;
      thumb.setPosition(0, 0);
      this.gs.touchDir = null;
      this.gs.heldDir = null;
      this.gs.holdStartedAt = 0;
      this.gs.setBoostTier(0);
    };
    this.releaseJoystick = release;
    container.on('pointerdown', (pointer: Phaser.Input.Pointer, _x: number, _y: number, event: Phaser.Types.Input.EventData) => {
      if (activePointer !== null || this.overlayMode !== 'none' || this.gs.gameEnded) return;
      activePointer = pointer.id; move(pointer); event.stopPropagation();
    });
    const up = (pointer: Phaser.Input.Pointer) => { if (activePointer === pointer.id) release(); };
    this.input.on('pointermove', move);
    this.input.on('pointerup', up);
    this.input.on('pointerupoutside', up);
    this.input.on('gameout', release);
    this.game.events.on(Phaser.Core.Events.BLUR, release);
    this.gs.events.on('moveinputcleared', release);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.input.off('pointermove', move); this.input.off('pointerup', up);
      this.input.off('pointerupoutside', up); this.input.off('gameout', release);
      this.game.events.off(Phaser.Core.Events.BLUR, release);
      this.gs.events.off('moveinputcleared', release);
      release(); this.releaseJoystick = undefined;
    });
  }

  private buildSkillButton() {
    const x = IS_MOBILE ? 326 : MAP_X + MAP_W - 64;
    const y = IS_MOBILE ? 716 : MAP_Y + MAP_H - 62;
    const radius = IS_MOBILE ? 38 : 48;
    this.skillVisualKey = '';
    this.skillHovered = false;
    const button = this.add.container(x, y).setDepth(65);
    this.skillButton = button;
    this.skillBackground = this.add.graphics();
    this.skillGlyph = this.add.image(0, -7, 'skill_dagger').setDisplaySize(IS_MOBILE ? 44 : 56, IS_MOBILE ? 44 : 56);
    this.skillLabel = this.add.text(0, IS_MOBILE ? 22 : 27, '', {
      fontFamily: '"Yu Gothic UI"', fontSize: IS_MOBILE ? '9px' : '11px', fontStyle: 'bold', color: '#ddffff',
      stroke: '#071115', strokeThickness: 3, align: 'center'
    }).setOrigin(.5);
    this.skillCounter = this.add.text(0, -6, '', { fontFamily: 'Meiryo', fontSize: IS_MOBILE ? '11px' : '13px', color: '#ffffff', stroke: '#071115', strokeThickness: 3 }).setOrigin(.5);
    button.add([this.skillBackground, this.skillGlyph, this.skillLabel, this.skillCounter]);
    if (!IS_MOBILE) button.add(this.add.text(radius - 10, 9, 'Q', { fontSize: '13px', color: '#bde4e9', backgroundColor: '#071115aa', padding: {x:3,y:2} }).setOrigin(.5));
    button.setSize(radius * 2, radius * 2).setInteractive({ hitArea: new Phaser.Geom.Circle(radius, radius, radius), hitAreaCallback: Phaser.Geom.Circle.Contains, useHandCursor: true });
    this.skillTooltip = this.add.text(Math.max(8, x - 260), y - radius - 120, '', {
      fontFamily: 'Meiryo', fontSize: '13px', color: '#f5e7bd', backgroundColor: '#101824f2',
      padding: { x: 12, y: 10 }, wordWrap: { width: 270 }, lineSpacing: 5
    }).setDepth(100).setVisible(false);
    button.on('pointerover', () => { this.skillHovered = true; this.gs.showSkillRangePreview(true); });
    let holdTimer: Phaser.Time.TimerEvent | undefined;
    let held = false;
    let pressed = false;
    button.on('pointerout', () => { pressed = false; holdTimer?.remove(); this.skillHovered = false; this.gs.showSkillRangePreview(false); });
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => { this.skillHovered = false; this.gs.showSkillRangePreview(false); });
    button.on('pointerdown', (_pointer: Phaser.Input.Pointer, _x: number, _y: number, event: Phaser.Types.Input.EventData) => {
      event.stopPropagation();
      if (IS_MOBILE) {
        pressed = true; held = false; this.skillHovered = false;
        holdTimer = this.time.delayedCall(350, () => { held = true; this.skillHovered = true; });
        this.releaseJoystick?.();
        return;
      }
      this.skillHovered = false; this.gs.showSkillRangePreview(false);
      this.releaseJoystick?.();
      void this.gs.useWeaponSkill();
    });
    button.on('pointerup', () => {
      if (!IS_MOBILE || !pressed) return;
      pressed = false; holdTimer?.remove();
      this.skillHovered = false; this.gs.showSkillRangePreview(false);
      if (!held) void this.gs.useWeaponSkill();
    });
    this.refreshSkillButton();
    this.refreshSlotAuras();
  }

  private refreshSlotAuras() {
    for (const entry of this.slotAuras) {
      const key = entry.icon.texture.key.replace(/^icon_/, '');
      entry.aura.kind = key.startsWith('sheath_') ? 'scabbard' : entry.key === 'w_hero_sword' ? 'sword' : 'shield';
      entry.aura.alternate = key.startsWith('sheath_star_');
      entry.aura.emerald = ['w_hw_emedral', 's_hw_emerald'].includes(key);
      entry.aura.enabled = ['sheath_w_katana_divine', 'sheath_star_w_katana_divine'].includes(key) || key === 'w_katana_divine' || key === 'star_w_katana_divine' || !entry.icon.texture.key.startsWith('star_') && (key === entry.key || entry.aura.emerald);
      if(entry.key==='w_hero_sword'){
        if(this.glowIcon!==entry.icon||this.glowKey!==key){
          if(this.glowIcon?.scene)this.releaseGlow?.();
          this.glowIcon=entry.icon;
          this.glowKey=key;
          this.releaseGlow=catalogGlow(this,entry.icon,key.replace(/^star_/,''),key.startsWith('star_'));
        }
        if(this.releaseGlow)entry.aura.enabled=false;
      }
      entry.aura.artRotation = entry.icon.texture.key.startsWith('icon_') ? Math.PI / 4 : 0;
    }
  }

  isSkillPointer(x: number, y: number) {
    if (!this.skillButton?.visible || this.overlayMode !== 'none') return false;
    return Math.hypot(x - this.skillButton.x, y - this.skillButton.y) <= (IS_MOBILE ? 38 : 48);
  }

  protected refreshSkillButton() {
    if (!this.skillButton) return;
    const type = this.gs.player?.weapon?.weaponType;
    const skill = weaponSkill(type);
    const visible = !!skill && !this.gs.gameEnded && this.overlayMode === 'none';
    this.skillButton.setVisible(visible);
    if (!skill || !type) return;
    const remaining = this.gs.skillStepsRemaining;
    const key = `${type}:${remaining}:${visible}:${this.gs.timeStopTurns}:${this.gs.lanceSkillTurns}`;
    if (key === this.skillVisualKey) return;
    this.skillVisualKey = key;
    const radius = IS_MOBILE ? 38 : 48;
    this.skillBackground!.clear();
    this.skillBackground!.lineStyle(2, skill.color, .25).strokeCircle(0, 0, radius);
    if (remaining < this.gs.skillChargeRequired) {
      this.skillBackground!.lineStyle(3, skill.color, .6).beginPath()
        .arc(0, 0, radius, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * (1 - Math.min(1, remaining / this.gs.skillChargeRequired))).strokePath();
    }
    this.skillGlyph!.setTexture(skillIconKey(type)).setDisplaySize(IS_MOBILE ? 44 : 56, IS_MOBILE ? 44 : 56).setAlpha(remaining > 0 ? .72 : 1);
    this.skillLabel!.setText(skill.name).setColor(`#${skill.color.toString(16).padStart(6, '0')}`);
    this.skillCounter!.setText(this.gs.timeStopTurns > 0 ? `時停止 ${this.gs.timeStopTurns}`
      : type === 'lance' && this.gs.lanceSkillTurns > 0 ? `四方 ${this.gs.lanceSkillTurns}` : '');
  }

  update() {
    const pulse = questMenuAlpha(this.gs.secretQuests, this.time.now);
    for (const art of this.questMenuArt) art.setAlpha(pulse);
    this.refreshSkillButton();
    this.durabilityWarnings?.update(this.gs.player, this.time.now, this.overlayMode === 'none' && !this.gs.gameEnded);
    this.refreshSlotAuras();
    const pointer = this.input.activePointer;
    const dynamiteHovered = !!this.dynamiteHoverZone?.active && this.input.isOver && !pointer.wasTouch
      && this.dynamiteHoverZone.getBounds().contains(pointer.x, pointer.y);
    const skillPreview = !dynamiteHovered && this.skillHovered && !!this.skillButton?.visible;
    this.gs.showSkillRangePreview(skillPreview);
    const hoveredSkill = weaponSkill(this.gs.player?.weapon?.weaponType);
    this.skillTooltip?.setVisible(skillPreview && !!hoveredSkill);
    if (skillPreview && hoveredSkill) {
      const status = this.gs.timeStopTurns > 0 ? `時間停止：残り${this.gs.timeStopTurns}ターン`
        : this.gs.skillStepsRemaining > 0 ? `再使用まであと${this.gs.skillStepsRemaining}${(this.gs as any).villageUI?"秒":"歩"}` : '使用可能';
      this.skillTooltip?.setText(`${hoveredSkill.name}\n${hoveredSkill.description}\n${status}`);
    }
    this.gs.showDynamiteRangePreview(dynamiteHovered);
    if (this.overlayMode !== 'none' || this.gs.gameEnded) this.releaseJoystick?.();
  }

  // 押しっぱなしで歩き続ける（GameScene.touchDir 経由でキーボード長押しと同じ扱い）
  buildTouchControls(cx: number, cy: number, gap: number, R: number) {
    const mkButton = (dx: number, dy: number, angleDeg: number, onDown: () => void, onUp?: () => void) => {
      const bx = cx + dx, by = cy + dy;
      const g = this.add.graphics().setDepth(60);
      const draw = (active: boolean) => {
        g.clear();
        g.fillStyle(active ? this.theme.color : 0x0e1420, active ? 0.9 : 0.5).fillCircle(bx, by, R);
        g.lineStyle(2, 0x3fe0d0, 0.75).strokeCircle(bx, by, R);
        // 進行方向を指す三角矢印
        const a = Phaser.Math.DegToRad(angleDeg);
        const pt = (r: number, da: number): [number, number] =>
          [bx + Math.cos(a + da) * r, by + Math.sin(a + da) * r];
        const [x1, y1] = pt(14, 0);
        const [x2, y2] = pt(12, 2.5);
        const [x3, y3] = pt(12, -2.5);
        g.fillStyle(0xdfe7f0, 0.95).fillTriangle(x1, y1, x2, y2, x3, y3);
      };
      draw(false);
      const hitRadius = R + 4;
      const zone = this.add.zone(bx - hitRadius, by - hitRadius, hitRadius * 2, hitRadius * 2)
        .setOrigin(0).setInteractive().setDepth(61);
      this.padParts.push(g, zone);
      this.resetArrows.push(()=>draw(false));
      zone.setName('movement-pad-arrow');
      zone.on('pointerdown', (_p:Phaser.Input.Pointer,_x:number,_y:number,event:Phaser.Types.Input.EventData) => {
        if (this.overlayMode !== 'none' || this.gs.gameEnded) return;
        event.stopPropagation();
        draw(true); onDown();
      });
      const release = () => { draw(false); onUp?.(); };
      zone.on('pointerup', release);
      zone.on('pointerupoutside', release);
      zone.on('pointerout', release);
    };
    const hold = (d: Dir) => () => { this.gs.touchDir = d; };
    const release = () => { this.gs.touchDir = null; };
    mkButton(0, -gap, -90, hold('up'), release);
    mkButton(0, gap, 90, hold('down'), release);
    mkButton(-gap, 0, 180, hold('left'), release);
    mkButton(gap, 0, 0, hold('right'), release);
  }

  elementColor(element?: Element): number | undefined {
    return element ? ELEMENT_INFO[element].color : undefined;
  }

  weaponEffectText(weapon: Weapon, compact = false): string {
    const effects: string[] = [];
    if (isTwoHanded(weapon)) effects.push('両手持ち・盾装備不可');
    if (weapon.starred) effects.push('装備中の最大HP +50');
    if (weapon.element) {
      effects.push(compact
        ? `${ELEMENT_INFO[weapon.element].name}属性`
        : `${ELEMENT_INFO[weapon.element].name}属性（弱点1.5倍・同属性0.75倍）`);
    }
    if (weapon.plus >= 5) effects.push(`強化効果: スキル${weaponChargeSteps(weapon.plus)}歩・${weapon.plus >= 15 ? '耐久消耗1固定' : `耐久消耗-${weaponWearReduction(weapon.plus)}（最低1）`}`);
    if (weapon.passive) effects.push(compact ? weapon.passive.name : `${weapon.passive.name}: ${weapon.passive.description}`);
    if (!compact) {
      for (const magic of weapon.magics) effects.push(`${magic.label}: ${MAGIC_DESC[magic.code]}`);
    }
    return effects.length ? effects.join(' / ') : 'なし';
  }

  shieldEffectText(shield: Shield, compact = false): string {
    const effects: string[] = [];
    if (shield.element) {
      effects.push(compact
        ? `${ELEMENT_INFO[shield.element].name}属性防御`
        : `${ELEMENT_INFO[shield.element].name}属性防御（同属性0.75倍・弱点1.5倍）`);
    }
    if (shield.plus >= 5) effects.push(`強化効果: 3回被攻撃ごと最大HP${shieldEnhancementHeal(shield.plus)}回復（受けたダメージの35%まで）`);
    if (shield.passive) effects.push(compact ? shield.passive.name : `${shield.passive.name}: ${shield.passive.description}`);
    return effects.length ? effects.join(' / ') : 'なし';
  }

  showEquipmentTooltip(kind: 'weapon' | 'armor' | 'shield', anchorX: number, anchorY: number) {
    const p = this.gs.player;
    if (kind === 'weapon') {
      const weapon = p.weapon;
      if (!weapon) return this.showTooltip('素手', '武器を装備していない', anchorX, anchorY);
      const risk = durabilityRisk(weapon.dur, weapon.durMax);
      return this.showTooltip(
        weaponFullName(weapon),
        `攻撃力 ${p.atkMin}–${p.atkMax}${p.onlineEquipmentRules?'':`\n耐久 ${weapon.dur} / ${weapon.durMax}（${risk.label}）`}\n効果 ${this.weaponEffectText(weapon)}`,
        anchorX, anchorY
      );
    }
    if (kind === 'armor') {
      const armor = p.armor;
      if (!armor) return this.showTooltip('服', '服を装備していない', anchorX, anchorY);
      return this.showTooltip(
        armorFullName(armor),
        `防御力 +${armor.defBonus + armor.plus}\n見た目 ${PLAYER_ARMOR_DEFS[armor.key as keyof typeof PLAYER_ARMOR_DEFS]?.name ?? armor.name}\n${armorTraitDescription(armor)}`,
        anchorX, anchorY
      );
    }
    if (!p.onlineEquipmentRules && weaponAccessoryKey(p.weapon)) return this.showTooltip(`${p.weapon!.name}の${weaponAccessoryLabel(p.weapon)}`, '武器に付属する装備です。武器を変更すると盾を選べます。', anchorX, anchorY);
    if (isTwoHanded(p.weapon)) {
      return this.showTooltip('盾を装備できない', 'この武器は両手を使うため、盾を持てない', anchorX, anchorY);
    }
    const shield = p.shield;
    if (!shield) return this.showTooltip('盾', '盾を装備していない', anchorX, anchorY);
    const risk = durabilityRisk(shield.dur, shield.durMax);
    return this.showTooltip(
      shieldFullName(shield),
      `防御力 +${shield.defBonus + shield.plus}${p.onlineEquipmentRules?'':`\n耐久 ${shield.dur} / ${shield.durMax}（${risk.label}）`}\n効果 ${this.shieldEffectText(shield)}`,
      anchorX, anchorY
    );
  }

  private showOwnedEquipmentTooltip(entry: OwnedEquipment, anchorX: number, anchorY: number) {
    const p = this.gs.player;
    // Reuse Player's stat getters on a separate preview; never equip the hovered item.
    const preview = Object.create(p) as typeof p;
    const lines = [`グレード ${entry.item.grade} ／ ${p[entry.kind] === entry.item ? '装備中' : '未装備'}`];
    let title: string;
    if (entry.kind === 'weapon') {
      const weapon = entry.item;
      preview.weapon = weapon;
      title = weaponFullName(weapon);
      lines.push(`装備時の攻撃力 ${preview.atkMin}–${preview.atkMax}（現在 ${p.atkMin}–${p.atkMax}）`,
        `耐久 ${weapon.dur} / ${weapon.durMax}（${durabilityRisk(weapon.dur, weapon.durMax).label}）`,
        `効果 ${this.weaponEffectText(weapon)}`);
    } else if (entry.kind === 'shield') {
      const shield = entry.item;
      preview.shield = shield;
      title = shieldFullName(shield);
      lines.push(`防御力 +${shield.defBonus + (shield.plus ?? 0)}`,
        isTwoHanded(p.weapon) ? '両手武器の装備中は盾を装備できません'
          : `装備時の防御力 ${preview.def}（現在 ${p.def}）`,
        `耐久 ${shield.dur} / ${shield.durMax}（${durabilityRisk(shield.dur, shield.durMax).label}）`,
        `効果 ${this.shieldEffectText(shield)}`);
    } else {
      const armor = entry.item;
      preview.armor = armor;
      title = armorFullName(armor);
      lines.push(`防御力 +${armor.defBonus + (armor.plus ?? 0)}`,
        armorTraitDescription(armor),
        `装備時の防御力 ${preview.def}（現在 ${p.def}）`, '耐久なし',
        `見た目 ${PLAYER_ARMOR_DEFS[armor.key as keyof typeof PLAYER_ARMOR_DEFS]?.name ?? armor.name}`);
    }
    this.showTooltip(title, lines.join('\n'), anchorX, anchorY);
  }

  private bindEquipmentTooltip(row: Phaser.GameObjects.Container, icon: Phaser.GameObjects.GameObject, entry: OwnedEquipment) {
    const zone = row.getByName('row-hit') as Phaser.GameObjects.Zone;
    if (IS_MOBILE && zone) {
      const p = this.gs.player;
      const text = row.list.find(child => child instanceof Phaser.GameObjects.Text) as Phaser.GameObjects.Text;
      const graphic = row.list.find(child => child instanceof Phaser.GameObjects.Graphics) as Phaser.GameObjects.Graphics;
      const x = zone.x, y = zone.y, width = zone.width;
      const signed = (value: number) => value > 0 ? `+${value}` : String(value);
      let title: string, stats: string, difference: string;
      if (entry.kind === 'weapon') {
        const item = entry.item, current = p.weapon;
        title = weaponFullName(item);
        stats = `攻 ${item.atkMin + item.plus * 2}〜${item.atkMax + item.plus * 4}　耐 ${item.dur}/${item.durMax}`;
        difference = `装備との差：攻 ${signed(item.atkMin + item.plus * 2 - (current ? current.atkMin + current.plus * 2 : 0))}〜${signed(item.atkMax + item.plus * 4 - (current ? current.atkMax + current.plus * 4 : 0))}`;
      } else if (entry.kind === 'shield') {
        const item = entry.item;
        title = shieldFullName(item); stats = `防 ${item.defBonus + item.plus}　耐 ${item.dur}/${item.durMax}`;
        difference = `装備との差：防 ${signed(item.defBonus + item.plus - (p.shield ? p.shield.defBonus + p.shield.plus : 0))}`;
      } else {
        const item = entry.item;
        title = armorFullName(item); stats = `防 ${item.defBonus + item.plus}　${armorTraitDescription(item)}`;
        difference = `装備との差：防 ${signed(item.defBonus + item.plus - (p.armor ? p.armor.defBonus + p.armor.plus : 0))}`;
      }
      text.setText(title).setFontSize(11).setOrigin(0).setPosition(x + 8, y + 5).setWordWrapWidth(width - 16);
      row.add(this.add.text(x + 8, y + 34, stats, { fontFamily: '"Yu Gothic UI"', fontSize: '10px', color: '#e2e9de', wordWrap: { width: width - 16 } }));
      row.add(this.add.text(x + 8, y + 54, difference, { fontFamily: '"Yu Gothic UI"', fontSize: '10px', color: '#a8d5c2' }));
      const paint = (hover: boolean) => { graphic.clear().fillStyle(hover ? 0x23483e : 0x102c2b, 1).fillRoundedRect(x, y, width, 72, 5).lineStyle(1, 0x88734a).strokeRoundedRect(x, y, width, 72, 5); };
      paint(false); zone.setSize(width, 72);
      zone.removeAllListeners('pointerover'); zone.removeAllListeners('pointerout');
      zone.on('pointerover', () => paint(true)).on('pointerout', () => paint(false));
    }
    const art = icon as Phaser.GameObjects.Image;
    art.setInteractive({ useHandCursor: true });
    const show = (pointer: Phaser.Input.Pointer) => {
      if (!pointer.wasTouch) this.showOwnedEquipmentTooltip(entry, pointer.x, pointer.y);
    };
    for (const target of [zone, art]) {
      target.on('pointerover', show);
      target.on('pointerout', () => this.hideTooltip());
      target.on('pointerdown', () => this.hideTooltip());
    }
  }

  // ============ リフレッシュ ============
  buildFountainBadge() {
    const x = MAP_X + 10, y = MAP_Y + 10;
    const bg = this.add.graphics();
    bg.fillStyle(0x071e24, .95).fillRoundedRect(0, 0, 122, 30, 7);
    bg.lineStyle(1, 0x62f7e8, .85).strokeRoundedRect(0, 0, 122, 30, 7);
    bg.fillStyle(0x62f7e8, 1).fillTriangle(8, 16, 15, 5, 22, 16).fillCircle(15, 17, 7);
    bg.fillStyle(0xe4ffff, .9).fillCircle(12, 16, 2);
    const label = this.add.text(29, 7, '攻・防 ×1.1', {
      fontFamily: '"Yu Gothic UI"', fontSize: '12px', color: '#b9fff5', fontStyle: 'bold'
    });
    label.setName('fountain-rate');
    const zone = this.add.zone(0, 0, 122, 30).setOrigin(0).setInteractive({ useHandCursor: true });
    const show = () => this.showTooltip(this.gs.eventMode ? '収穫の祝福' : this.gs.player.fountainBlessingPower === 1.5 ? '金の泉の加護' : this.gs.player.fountainBlessingPower === 1.2 ? '銀の泉の加護' : '噴水の加護',
      `${this.gs.floor}階のボス討伐まで、攻撃力・防御力が${this.gs.player.fountainBlessingRate}倍。\n重ねて使っても倍率は増えません。`, x, y + 34);
    zone.on('pointerover', show);
    zone.on('pointerout', () => this.hideTooltip());
    zone.on('pointerdown', (_p: unknown, _x: number, _y: number, event: Phaser.Types.Input.EventData) => {
      event.stopPropagation();
      if (this.tooltip.visible) this.hideTooltip(); else show();
    });
    this.fountainBadge = this.add.container(x, y, [bg, label, zone]).setDepth(40).setVisible(false);
  }

  refresh() {
    this.refreshSkillButton();
    this.refreshSlotAuras();
    const p = this.gs.player;
    this.fountainBadge?.setVisible(p.fountainBlessingFloor !== null && !(this.gs as any).packet);
    (this.fountainBadge?.getByName('fountain-rate') as Phaser.GameObjects.Text | undefined)?.setText(`攻・防 ×${p.fountainBlessingRate}`);
    const th = this.gs.dungeon?.glacialArena
      ? { ...getTheme(this.gs.floor), name: '氷晶の広間', accent: 0x8adfff }
      : this.gs.dungeon?.volcanoArena
        ? { ...getTheme(this.gs.floor), name: '熔獄竜の火口', accent: 0xff783d }
      : hasFinalDepthTerrain(this.gs.floor)
        ? { ...getTheme(this.gs.floor), name: FINAL_DEPTH_TITLES[this.gs.floor - 26], accent: FINAL_DEPTH_COLORS[this.gs.floor - 26] }
      : hasThunderTerrain(this.gs.floor)
        ? { ...getTheme(this.gs.floor), name: THUNDER_TITLES[this.gs.floor - 21], accent: 0xa7d7ff }
      : hasWaterTerrain(this.gs.floor)
        ? { ...getTheme(this.gs.floor), name: WATER_TITLES[this.gs.floor - 6], accent: 0x75c7c4 }
      : getTheme(this.gs.floor);

    const boost = this.gs.holdBoostTier === 2 ? '  最大加速' : this.gs.holdBoostTier === 1 ? '  加速' : '';
    const transformation = this.gs.transformation
      ? `  変身:${this.gs.transformation.name} 残り${this.gs.transformation.turns}`
      : '';
    const floorLabel = this.gs.inBossRoom ? `${this.gs.floor}.5階` : `${this.gs.floor}階`;
    const gate = this.gs.inBossRoom
      ? this.gs.bossRewardClaimed ? '出口解放' : 'ボス封印'
      : this.gs.floorHasGate(this.gs.floor) && !this.gs.dungeon?.bossRoom
        ? 'ボス階段'
        : !this.gs.floorBossDefeated
          ? 'ボス封印'
          : this.gs.floorHasGate(this.gs.floor) ? 'ボス階段' : '階段解放';
    this.topText.setText(this.gs.eventMode ? `🎃 ${this.gs.floor} / 5層 · ${HALLOWEEN_FLOORS[this.gs.floor - 1]} · ${gate}` : IS_MOBILE
      ? `${this.theme.name}  ${floorLabel}  ${gate}${boost}`
      : `${floorLabel} / 30階  ${th.name}   ${gate}   ${this.gs.turn}ターン${boost}`);

    this.statusText.setText(IS_MOBILE
      ? `${p.name} レベル${p.level}  経験値 ${p.exp}/${p.expNext}  ${this.gs.turn}ターン${transformation}`
      : `${p.name}  レベル${p.level}   （経験値 ${p.exp}/${p.expNext}）${transformation}`);
    this.goldText?.setText(`${p.gold}G`);
    if (this.lastGold !== undefined && p.gold > this.lastGold && this.goldText) {
      const gain = this.add.text(this.goldText.x, this.goldText.y + 25, `＋${p.gold - this.lastGold}G`, { fontFamily: 'Meiryo', fontSize: IS_MOBILE ? '14px' : '19px', color: '#ffda72', fontStyle: 'bold' }).setOrigin(1, 0).setDepth(350).setName('gold-gain');
      this.tweens.add({ targets: gain, y: gain.y - 16, alpha: 0, duration: 1200, onComplete: () => gain.destroy() });
    }
    if (this.lastGold !== undefined && this.lastGold < 500 && p.gold >= 500 && this.overlayMode === 'none') {
      const notice = this.add.text(MAP_X + MAP_W / 2, MAP_Y + 24, 'ガチャが引けるようになりました！', { fontFamily: 'Meiryo', fontSize: IS_MOBILE ? '12px' : '15px', color: '#ffe3a0', backgroundColor: '#123022', padding: { x: 12, y: 8 } }).setOrigin(.5).setDepth(180);
      this.tweens.add({ targets: notice, alpha: 0, delay: 1500, duration: 500, onComplete: () => notice.destroy() });
    }
    this.lastGold = p.gold;
    if (this.gachaSavings && this.gachaSavingsText && this.gachaCardGlow) {
      const ready = p.gold >= 500;
      this.gachaCardGlow.clear().fillStyle(0x10271e).fillRoundedRect(16, 76, 144, 98, 8).lineStyle(ready ? 2 : 1, ready ? 0xffd579 : 0xb18a49).strokeRoundedRect(16, 76, 144, 98, 8);
      this.gachaSavings.clear().fillStyle(0x030e0d).fillRoundedRect(26, 139, 124, 7, 3).fillStyle(ready ? 0xffd36c : 0xbba15e).fillRoundedRect(26, 139, 124 * Math.min(1, p.gold / 500), 7, 3);
      this.gachaSavingsText.setText(ready ? `所持 ${p.gold}G\n回せます` : `所持 ${p.gold}G　あと${500 - p.gold}G`);
    }
    this.hpLabel.setText(`体力  ${p.hp} / ${p.hpMax}`);
    this.atkLabel.setText(IS_MOBILE
      ? `攻 ${p.atkMin}-${p.atkMax}  防 ${p.def}`
      : `攻撃力 ${p.atkMin}-${p.atkMax}   防御力 ${p.def}`);
    this.durabilityLabel?.setText(`耐久　武器 ${p.weapon ? `${p.weapon.dur}/${p.weapon.durMax}` : 'なし'}　盾 ${p.shield ? `${p.shield.dur}/${p.shield.durMax}` : 'なし'}`);
    // HPバー（ラベルの下の固定位置。座標はレイアウト設定から）
    const { x: bx, y: by, w: bw } = this.L.hpBar;
    this.hpBar.clear();
    this.hpBar.fillStyle(0x2a1518).fillRect(bx, by, bw, 14);
    this.hpBar.fillStyle(0xff5a5a).fillRect(bx, by, bw * Math.max(0, p.hp / p.hpMax), 14);

    const w = p.weapon, a = p.armor, s = p.shield;
    const empty = { tex: null, sub: 'なし', plus: 0 };
    const slotInfo: Record<'weapon' | 'armor' | 'shield', { tex: string | null; sub: string; plus: number; grade?: EquipmentGrade; element?: Element }> = {
      weapon: w ? { tex: w.starred ? starWeaponKey(w.key) : w.key, sub: `攻${w.atkMin}-${w.atkMax}`, plus: w.plus, grade: w.grade, element: w.element } : empty,
      armor: a ? { tex: (a.starred?'star_':'')+armorTextureKey(a.key), sub: `防+${a.defBonus + a.plus}`, plus: a.plus, grade: a.grade } : empty,
      shield: isTwoHanded(w)
        ? { tex: weaponAccessoryKey(w) ?? (w.starred ? starWeaponKey(w.key) : w.key), sub: weaponAccessoryKey(w) ? weaponAccessoryLabel(w) : w.dual ? '二刀流' : '両手持ち', plus: w.plus, grade: w.grade, element: w.element }
        : s ? { tex: (s.starred?'star_':'')+s.key, sub: `防+${s.defBonus + s.plus}`, plus: s.plus, grade: s.grade, element: s.element } : empty
    };
    this.equipSlots.forEach((slot) => {
      const info = slotInfo[slot.kind];
      const [sx, sy, sw, sh] = slot.rect;
      const has = info.tex !== null;
      const rim = this.elementColor(info.element) ?? (info.grade ? gradeColor(info.grade) : this.theme.color);
      slot.bg.clear();
      if (slot.kind === 'shield' && p.onlineEquipmentRules && isTwoHanded(w)) {
        const key = blockedShieldTexture(this, sw, sh, !!w.dual);
        if (!slot.blocked) {
          slot.blocked = this.add.image(sx + sw/2, sy + sh/2, key).setDisplaySize(sw, sh);
          this.children.moveBelow(slot.blocked, slot.bg);
        }
        slot.blocked.setTexture(key).setVisible(true);
        slot.ruby?.setVisible(false);
        slot.icon.setVisible(false);
        slot.name.setText('');
        slot.sub.setText('');
        return;
      }
      slot.blocked?.setVisible(false);
      const special = !!(info.tex?.startsWith('star_') || slot.kind === 'shield' && w?.starred && weaponAccessoryKey(w));
      if (special && p.onlineEquipmentRules && !slot.ruby) {
        slot.ruby = this.add.image(sx + sw/2, sy + sh/2, rubyTexture(this, sw, sh)).setDisplaySize(sw, sh);
        this.children.moveBelow(slot.ruby, slot.bg);
      }
      slot.ruby?.setVisible(special);
      if (!special || !slot.ruby) slot.bg.fillStyle(special ? STAR_EQUIPMENT_BACKGROUND : p.onlineEquipmentRules ? 0x302825 : 0x0a1c20, has ? .96 : 0.5).fillRoundedRect(sx, sy, sw, sh, 8);
      const thickness = special ? 1.5 : info.grade === 'SSS' ? 3.5 : info.grade === 'S' ? 3 : info.grade === 'A' ? 2.5 : 1.5;
      slot.bg.lineStyle(thickness, special ? 0xff946d : rim, has ? 1 : 0.5).strokeRoundedRect(sx, sy, sw, sh, 8);
      if (has) {
        slot.icon.setTexture(requestEquipmentArt(equipmentIconTexture(info.tex!,this))).setFlipX(equipmentIconFlipX(info.tex!)).setDisplaySize(this.equipIconSize, this.equipIconSize).setVisible(true).setAlpha(1);
        slot.icon.clearTint().setRotation(0);
        if (info.tex?.startsWith('sheath_')) slot.icon.setDisplaySize(this.equipIconSize, this.equipIconSize * .2).setRotation(-Math.PI / 4);
      } else {
        slot.icon.setVisible(false);
      }
      slot.name.setText(slot.kind === 'shield' && weaponAccessoryKey(w) ? weaponAccessoryLabel(w) : slot.tag).setColor(has ? '#e6eef7' : '#6b7c8c');
      slot.sub.setText(IS_MOBILE ? info.sub : '');
    });
    if (this.paperDoll && this.gs.playerArmor) {
      this.paperDoll.setTexture(playerSheetKey(this.gs.playerGender, this.gs.playerArmor), playerFrameIndex('down', 'idle'));
      const dollSize = p.weapon?.key === 'w_hero_sword' ? 82 : 116;
      this.paperDoll.setDisplaySize(dollSize, dollSize);
      this.paperDoll.setData('hairColor',(this.gs as any).packet?.active?.hair_color??'brown');
      this.paperDollEquipment?.update(this.paperDoll,p.weapon,p.shield,'down','idle',this.gs.playerGender);
    }

    // 図鑑（サイドパネルはPCのみ。詳細は図鑑オーバーレイで）
    if (this.codexText) {
      const found = MONSTER_DEFS.filter((m) => this.gs.discovered.has(m.key));
      const recent = found.slice(-3).map((m) => m.name).join('、');
      this.codexText.setText(
        `発見数: ${found.length} / ${MONSTER_DEFS.length}` +
        (found.length ? `\n最近: ${recent}\n（「👾モンスター」で一覧）` : '\n（まだ発見していない）')
      );
    }

    this.rebuildItems();
    this.renderLog();
    if (this.overlayMode !== 'none') this.rebuildOverlay();
  }

  // Keep each discovered kind in its slot for this adventure, even at zero.
  // Removing a consumed array entry must not put another item under the cursor.
  stackInventory(inv: Item[]): { kind: ItemKind; item: Item; count: number; firstIndex: number }[] {
    const groups = new Map<ItemKind, { kind: ItemKind; item: Item; count: number; firstIndex: number }>();
    inv.forEach((it, i) => {
      if (!this.itemSlotKinds.includes(it.kind)) this.itemSlotKinds.push(it.kind);
      const g = groups.get(it.kind);
      if (g) g.count++;
      else groups.set(it.kind, { kind: it.kind, item: it, count: 1, firstIndex: i });
    });
    return this.itemSlotKinds.map(kind => groups.get(kind) ?? {
      kind, item: { kind, ...ITEM_DEFS[kind] }, count: 0, firstIndex: -1
    });
  }

  useInventoryKind(kind: ItemKind) {
    // Resolve at click time: old callbacks must never consume a shifted index.
    const index = this.gs.player.inventory.findIndex(item => item.kind === kind);
    if (index >= 0) this.gs.useItem(index);
  }

  rebuildItems() {
    this.dynamiteHoverZone = undefined;
    this.itemContainer.removeAll(true);
    const p = this.gs.player;
    const { x: startX, y: startY, cols } = this.L.items;
    const cell = 62;
    const groups = this.stackInventory(p.inventory);
    groups.forEach((grp, i) => {
      const cx = startX + (i % cols) * cell;
      const cy = startY + Math.floor(i / cols) * 74;
      const rare = isRareItem(grp.kind);
      const available = grp.count > 0;
      const frameCol = rare ? 0xff4040 : this.theme.color;      // レアは赤枠
      const frameHover = rare ? 0xff8080 : 0x3fe0d0;
      const bg = this.add.graphics();
      const drawBg = (fill: number, line: number, lw = 1.5) => { bg.clear(); bg.fillStyle(fill, 1).fillRoundedRect(cx, cy, 54, 54, 6); bg.lineStyle(lw, line).strokeRoundedRect(cx, cy, 54, 54, 6); };
      drawBg(available ? 0x25121e : 0x141a22, available ? frameCol : 0x303946, rare ? 2.5 : 1.5);
      // 枠だけ＋アイコン（名前は省略／カーソルでツールチップ表示）
      const icon = this.add.image(cx + 27, cy + 27, grp.item.textureKey).setDisplaySize(48, 48).setAlpha(available ? 1 : 0.3);
      this.itemContainer.add([bg, icon]);
      // ×N（2個以上のとき）
      if (grp.count !== 1) {
        const cnt = this.add.text(cx + 50, cy + 50, `×${grp.count}`, {
          fontFamily: '"Yu Gothic UI"', fontSize: '13px', color: '#ffffff', fontStyle: 'bold',
          backgroundColor: '#000000aa', padding: { x: 2, y: 0 }
        }).setOrigin(1, 1);
        this.itemContainer.add(cnt);
      }
      const zone = this.add.zone(cx, cy, 54, 54).setOrigin(0).setInteractive({ useHandCursor: true });
      if (grp.kind === 'dynamite' && available) this.dynamiteHoverZone = zone;
      const cntSuffix = available ? grp.count > 1 ? ` ×${grp.count}` : '' : '（所持なし）';
      zone.on('pointerover', () => { if (available) drawBg(0x264a48, frameHover, rare ? 2.5 : 1.5); this.showTooltip((rare ? '★' : '') + grp.item.name + cntSuffix, grp.item.desc, cx + 27, cy); });
      zone.on('pointerout', () => { drawBg(available ? 0x25121e : 0x141a22, available ? frameCol : 0x303946, rare ? 2.5 : 1.5); this.hideTooltip(); });
      if (available) zone.on('pointerdown', () => { this.hideTooltip(); this.useInventoryKind(grp.kind); });
      this.itemContainer.add(zone);
    });
    if (groups.length === 0) {
      this.itemContainer.add(this.add.text(startX, startY + 10, 'アイテムを持っていない', {
        fontFamily: '"Yu Gothic UI"', fontSize: '14px', color: '#8a97ab'
      }));
    }
  }

  addLog(msg: string, type = 'sys') {
    this.logLines.push({ msg, type });
    // 古いログは捨てて常に最新8行だけ保持（パネルはみ出し防止）
    if (this.logLines.length > 8) this.logLines.shift();
    this.renderLog();
  }

  renderLog() {
    const n = this.logTexts.length;
    const lines = this.logLines.slice(-n);
    for (let i = 0; i < n; i++) {
      const t = this.logTexts[i];
      if (!t) continue;
      const l = lines[i];
      if (l) {
        t.setData('localeMaxWidth', IS_MOBILE ? 300 : GAME_W - 40);
        t.setText(l.msg);
        t.setColor(COLORS[l.type] ?? COLORS.sys);
        // 最新行だけ少し強調
        t.setAlpha(i === lines.length - 1 ? 1 : 0.75);
      } else {
        t.setText('');
      }
    }
  }

  // ---- アイテムのツールチップ（カーソルで名前+説明）----
  tooltipBg!: Phaser.GameObjects.Graphics;
  tooltipTitle!: Phaser.GameObjects.Text;
  tooltipDesc!: Phaser.GameObjects.Text;
  tooltip!: Phaser.GameObjects.Container;
  tooltipSource?: string;

  buildTooltip() {
    this.tooltipBg = this.add.graphics();
    this.tooltipTitle = this.add.text(0, 0, '', { fontFamily: '"Yu Gothic UI"', fontSize: '14px', color: this.theme.text, fontStyle: 'bold' });
    this.tooltipDesc = this.add.text(0, 0, '', { fontFamily: '"Yu Gothic UI"', fontSize: '12px', color: '#dfe7f0', wordWrap: { width: 220 } });
    this.tooltip = this.add.container(0, 0, [this.tooltipBg, this.tooltipTitle, this.tooltipDesc]).setDepth(200).setVisible(false);
  }

  showTooltip(title: string, desc: string, anchorX: number, anchorY: number, source = 'ui') {
    this.tooltipSource = source;
    this.tooltip.getByName('rare-drop-description')?.destroy();
    const pinkLine = desc.split('\n').find(line=>line.startsWith('特殊アイテムのドロップ率'));
    if (pinkLine) desc = desc.split('\n').filter(line=>line!==pinkLine).join('\n');
    this.tooltipTitle.setWordWrapWidth(IS_MOBILE ? 220 : 280).setText(title).setPosition(10, 8);
    this.tooltipDesc.setWordWrapWidth(source === 'fountain' && !IS_MOBILE ? 280 : 220,
      source === 'fountain' || desc === ITEM_DEFS.mystery_bread.desc)
      .setText(desc).setPosition(10, 8 + this.tooltipTitle.height + 6);
    const pink = pinkLine ? this.add.text(10,this.tooltipDesc.y+this.tooltipDesc.height+4,pinkLine,{fontFamily:'"Yu Gothic UI"',fontSize:'12px',color:'#ff83d9',wordWrap:{width:220}}).setName('rare-drop-description') : undefined;
    if (pink) this.tooltip.add(pink);
    const w = Math.max(this.tooltipTitle.width, this.tooltipDesc.width, pink?.width ?? 0) + 20;
    const h = pink ? pink.y+pink.height+8 : this.tooltipDesc.y + this.tooltipDesc.height + 8;
    this.tooltipBg.clear();
    this.tooltipBg.fillStyle(0x0a1420, 0.97).fillRoundedRect(0, 0, w, h, 6);
    this.tooltipBg.lineStyle(1.5, 0x3fe0d0).strokeRoundedRect(0, 0, w, h, 6);
    // アイテム欄の上に出す（画面内に収める）
    let tx = anchorX - w / 2;
    tx = Math.max(8, Math.min(GAME_W - w - 8, tx));
    const preferredY = anchorY - h - 8;
    const ty = Math.max(8, Math.min(GAME_H - h - 8, preferredY >= 8 ? preferredY : anchorY + 24));
    this.tooltip.setPosition(tx, ty).setVisible(true);
  }

  hideTooltip() {
    this.tooltipSource = undefined;
    this.tooltip.setVisible(false);
  }

  showEnemyInfo(info: any) {
    this.enemyInfoTimer?.remove();
    this.enemyInfoTimer = undefined;
    this.enemyInfoHovered = !!info.hover;
    if (info.concealed) {
      this.enemyInfoText.setText('何かいるようだ…').setVisible(true);
      return;
    }
    const lines = [
      `【${info.name}】`,
      ...(info.description ? [info.description] : []),
      `属性: ${info.element}`,
      `体力: ${info.hp}/${info.hpMax}`,
      `攻撃: ${info.atk}  防御: ${info.def}`,
      `行動: ${info.behavior}`
    ];
    this.enemyInfoText.setText(lines.join('\n')).setVisible(true);
    if (!this.enemyInfoHovered) {
      this.enemyInfoTimer = this.time.delayedCall(3000, () => this.hideEnemyInfo());
    }
  }

  private hideEnemyInfo() {
    this.enemyInfoTimer?.remove();
    this.enemyInfoTimer = undefined;
    this.enemyInfoHovered = false;
    if (this.enemyInfoText?.active) this.enemyInfoText.setVisible(false);
  }

  // ============ オーバーレイ ============
  openInventory(tab: 'all' | 'equip' | 'items' = 'all') {
    this.inventoryTab = tab;
    this.inventoryScrollIndex = 0;
    this.setOverlay('inv');
  }

  setInventoryTab(tab: 'all' | 'equip' | 'items') {
    if (this.inventoryTab === tab) return;
    Audio.playSe('click');
    this.inventoryTab = tab;
    this.inventoryScrollIndex = 0;
    this.rebuildOverlay();
  }

  setOverlay(mode: 'none' | 'equip' | 'inv' | 'codex' | 'settings' | 'shop' | 'gacha' | 'pick' | 'itemcatalog' | 'equipmentcatalog' | 'repair' | 'quests' | 'details') {
    if (this.gs.reviving) return;
    if (this.gachaAnimating) return; // 演出中は切替禁止
    if (this.gs.pendingEquipment && mode !== 'equip') mode = 'equip';
    if (mode === 'equip' && this.overlayMode !== 'equip') this.equipScrollIndex = 0;
    if (mode === 'codex' && this.overlayMode !== 'codex') { this.codexScrollRow = 0; this.monsterDetail = undefined; }
    if (mode === 'repair' && this.overlayMode !== 'repair') this.repairPageIndex = 0;
    if (mode === 'pick') this.pickPageIndex = 0;
    if (mode === 'equipmentcatalog' && this.overlayMode !== mode) {
      this.catalogCategory = 'all';
      this.catalogPageIndex = 0;
      this.catalogDetail = null;
      this.catalogClaimMessage = '';
    }
    if (mode !== 'equip') {
      this.secretDirection = null;
      this.secretAlternatingPresses = 0;
    }
    if (mode !== 'details') { this.damageJournal?.destroy(true); this.damageJournal = undefined; }
    const opening = mode !== 'none' && mode !== this.overlayMode;
    this.overlayMode = mode;
    this.releaseJoystick?.();
    this.refreshSkillButton();
    this.refreshSlotAuras();
    this.gs.clearMoveInput();
    this.hideTooltip();
    this.hideEnemyInfo();
    if (mode === 'none') { resetModalMotion(this, this.overlay); this.overlay.setVisible(false); return; }
    this.overlay.setVisible(true);
    this.rebuildOverlay();
    if (opening && mode !== 'details') openModalMotion(this, this.overlay, GAME_W / 2, GAME_H / 2);
  }

  showForcedEquipmentSale() {
    if (this.gachaAnimating) return;
    this.overlayMode = 'equip';
    this.overlay.setVisible(true);
    this.rebuildOverlay();
    openModalMotion(this, this.overlay, GAME_W / 2, GAME_H / 2);
  }

  handleEquipmentSecret(event: KeyboardEvent) {
    if (this.overlayMode === 'details') {
      if (event.key === 'Escape') { event.preventDefault(); this.setOverlay('none'); }
      return;
    }
    if (this.overlayMode === 'codex') {
      if (event.key === 'Escape') {
        event.preventDefault();
        if (this.monsterDetail) { this.monsterDetail = undefined; this.rebuildOverlay(); }
        else this.setOverlay('none');
      } else if (['ArrowLeft', 'ArrowUp', 'PageUp', 'ArrowRight', 'ArrowDown', 'PageDown'].includes(event.key)) {
        event.preventDefault();
        if (!event.repeat) this.scrollCodex(['ArrowLeft', 'ArrowUp', 'PageUp'].includes(event.key) ? -1 : 1);
      }
      return;
    }
    if (this.overlayMode === 'pick') {
      if (['ArrowLeft', 'ArrowUp', 'PageUp', 'ArrowRight', 'ArrowDown', 'PageDown'].includes(event.key)) {
        event.preventDefault();
        if (!event.repeat) this.turnPickPage(['ArrowLeft', 'ArrowUp', 'PageUp'].includes(event.key) ? -1 : 1);
      } else if (event.key === 'Escape') {
        event.preventDefault();
        this.setOverlay('none');
      }
      return;
    }
    if (this.overlayMode === 'repair') {
      if (['ArrowLeft', 'ArrowUp', 'PageUp', 'ArrowRight', 'ArrowDown', 'PageDown'].includes(event.key)) {
        event.preventDefault();
        if (!event.repeat) this.turnRepairPage(['ArrowLeft', 'ArrowUp', 'PageUp'].includes(event.key) ? -1 : 1);
      } else if (event.key === 'Escape') {
        event.preventDefault();
        this.setOverlay('inv');
      }
      return;
    }
    if (this.handleCodeAndCatalogKey(event)) return;
    const equipmentListVisible = this.overlayMode === 'equip'
      || this.overlayMode === 'inv' && this.inventoryTab === 'equip';
    if (!equipmentListVisible || event.repeat || this.gs.secretDualUnlocked) return;
    const direction = event.code === 'ArrowLeft' ? 'left' : event.code === 'ArrowRight' ? 'right' : null;
    if (!direction) return;
    event.preventDefault();
    if (this.secretDirection && this.secretDirection !== direction) this.secretAlternatingPresses++;
    else this.secretAlternatingPresses = 1;
    this.secretDirection = direction;
    if (this.secretAlternatingPresses >= 10) {
      this.secretAlternatingPresses = 0;
      this.secretDirection = null;
      if (this.gs.unlockDualWieldSecret()) this.rebuildOverlay();
    }
  }

  scrollEquipment(delta: number) {
    if (this.overlayMode !== 'equip' || this.equipScrollMax <= 0) return;
    const next = Phaser.Math.Clamp(this.equipScrollIndex + delta, 0, this.equipScrollMax);
    if (next === this.equipScrollIndex) return;
    this.equipScrollIndex = next;
    this.rebuildOverlay();
  }

  scrollInventory(delta: number) {
    if (this.overlayMode !== 'inv' || this.inventoryScrollMax <= 0) return;
    const next = Phaser.Math.Clamp(this.inventoryScrollIndex + delta, 0, this.inventoryScrollMax);
    if (next === this.inventoryScrollIndex) return;
    this.inventoryScrollIndex = next;
    this.rebuildOverlay();
  }

  scrollCodex(delta: number) {
    if (this.overlayMode !== 'codex' || this.codexScrollMax <= 0 || this.monsterDetail) return;
    const next = Phaser.Math.Clamp(this.codexScrollRow + delta, 0, this.codexScrollMax);
    if (next === this.codexScrollRow) return;
    this.codexScrollRow = next;
    this.rebuildOverlay();
  }

  rebuildOverlay() {
    if (this.gachaAnimating) return; // 演出中に消さない
    if (this.overlayMode === 'details') {
      if (!this.damageJournal?.active) {
        this.overlay.removeAll(true);
        this.damageJournal = createDamageJournal(this, this.gs.damageHistory, this.gs.adventureHistory, this.gs.difficulty, () => this.setOverlay('none'));
      }
      return;
    }
    this.hideTooltip();
    this.overlay.removeAll(true);
    const { x, y, w, h } = this.sys.settings.key==='OnlineUIScene'&&!IS_MOBILE ? {x:180,y:40,w:920,h:680} : this.overlayMode === 'quests' && !IS_MOBILE ? { x: 230, y: 40, w: 820, h: 680 }
      : ['itemcatalog', 'equipmentcatalog', 'codex'].includes(this.overlayMode) && !IS_MOBILE
      ? { x: 180, y: 40, w: 920, h: 680 }
      : ['settings', 'shop', 'repair'].includes(this.overlayMode) && !IS_MOBILE
        ? { x: 250, y: 50, w: 780, h: 660 } : this.L.ov;
    const illustrated = ['codex', 'equipmentcatalog'].includes(this.overlayMode);
    const dimmer = this.add.rectangle(GAME_W / 2, GAME_H / 2, GAME_W, GAME_H, 0x020307, .72).setInteractive();
    dimmer.on('pointerdown', (pointer: Phaser.Input.Pointer, _x: number, _y: number, event: Phaser.Types.Input.EventData) => {
      event.stopPropagation();
      if (pointer.x >= x && pointer.x <= x + w && pointer.y >= y && pointer.y <= y + h) return;
      if (this.gs.pendingEquipment || this.gachaAnimating) return;
      Audio.playSe('click');
      this.setOverlay('none');
    });
    this.overlay.add(dimmer);
    this.overlay.add(addPaintedModalFrame(this,x+w/2,y+h/2,w,h));
    const header = ({settings:'ui_settings_header'} as Record<string,string>)[this.overlayMode];
    if (header) {
      const art = this.add.image(x + 58, y + 25, header).setName('painted-modal-header');
      art.setScale(Math.min(92 / art.width, 32 / art.height));
      this.overlay.add(art);
    }

    const pickTitles = ['武器を変更', '服を変更', '盾を変更'];
    const title =
      this.overlayMode === 'equip' ? (this.gs.pendingEquipment ? '装備上限：売却が必要' : '装備・売却') :
      this.overlayMode === 'inv' ? '所持品・装備' :
      this.overlayMode === 'quests' ? '秘密クエスト' :
      this.overlayMode === 'settings' ? '設定' :
      this.overlayMode === 'itemcatalog' ? '全アイテム一覧' :
      ['equipmentcatalog', 'codex'].includes(this.overlayMode) ? '冒険図鑑' :
      this.overlayMode === 'shop' ? 'フロアショップ' :
      this.overlayMode === 'repair' ? '修復する装備を選ぶ' :
      this.overlayMode === 'gacha' ? 'ダンジョンガチャ' :
      this.overlayMode === 'pick' ? pickTitles[this.pickSlot] :
      'モンスター図鑑';
    this.overlay.add(this.add.text(x + w / 2, y + 22, title, {
      fontFamily: '"Yu Gothic UI"', fontSize: illustrated ? IS_MOBILE ? '20px' : '24px' : IS_MOBILE ? '15px' : '18px',
      color: this.theme.text, fontStyle: 'bold', align: 'center', wordWrap: { width: w - 120 }
    }).setOrigin(.5, 0));
    // 閉じるボタン
    const cb = this.gs.pendingEquipment
      ? this.add.text(x + w - 44, y + 12, '🔒', { fontSize: '24px' })
      : this.add.image(x + w - 28, y + 27, this.sys.settings.key==='OnlineUIScene'?UNIFIED_CLOSE_TEXTURE:'ui_close_button').setDisplaySize(IS_MOBILE ? 40 : 34, IS_MOBILE ? 40 : 34).setName('painted-modal-close');
    if (!this.gs.pendingEquipment) {
      cb.setInteractive({ useHandCursor: true });
      cb.on('pointerdown', () => { Audio.playSe('click'); this.setOverlay('none'); });
    }
    this.overlay.add(cb);

    if (this.overlayMode === 'equip') this.buildEquipOverlay(x, y, w, h);
    else if (this.overlayMode === 'quests') buildQuestJournal(this, x, y, w, h);
    else if (this.overlayMode === 'inv') this.buildUnifiedInventoryOverlay(x, y, w, h);
    else if (this.overlayMode === 'settings') this.buildSettingsOverlay(x, y, w, h);
    else if (illustrated) {
      const gap = 8, tabW = (w - 48 - gap) / 2;
      for (const [i, mode] of (['codex', 'equipmentcatalog'] as const).entries()) {
        this.overlay.add(this.rowButton(x + 24 + i * (tabW + gap), y + 51, tabW, i === 0 ? 'モンスター' : '装備', this.overlayMode === mode,
          () => this.setOverlay(mode)).setName(`codex-tab-${i === 0 ? 'monsters' : 'equipment'}`));
      }
      if (this.overlayMode === 'codex') this.buildCodexOverlay(x + 8, y + 50, w - 16, h - 58);
      else this.buildItemCatalogOverlay(x + 8, y + 50, w - 16, h - 58);
    }
    else if (this.overlayMode === 'itemcatalog') this.buildItemCatalogOverlay(x, y, w, h);
    else if (this.overlayMode === 'shop') this.buildShopOverlay(x, y, w);
    else if (this.overlayMode === 'repair') this.buildRepairOverlay(x, y, w, h);
    else if (this.overlayMode === 'gacha') this.buildGachaOverlay(x, y, w, h);
    else if (this.overlayMode === 'pick') this.buildPickOverlay(x, y, w, h);
    else this.buildCodexOverlay(x, y, w, h);
  }

  // ---- 装備スロットから開く「装備変更」ポップアップ ----
  turnPickPage(delta: number) {
    if (this.overlayMode !== 'pick') return;
    const next = Phaser.Math.Clamp(this.pickPageIndex + delta, 0, this.pickPageCount - 1);
    if (next === this.pickPageIndex) return;
    this.pickPageIndex = next;
    this.rebuildOverlay();
  }

  buildPickOverlay(x: number, y: number, w: number, h: number) {
    const p = this.gs.player;
    const owned = this.pickSlot === 0 ? p.weapons : this.pickSlot === 1 ? p.armors : p.shields;
    const shieldBlocked = this.pickSlot === 2 && isTwoHanded(p.weapon);
    const removeHeight = this.pickSlot === 1 ? 0 : 38;
    const noticeHeight = (shieldBlocked ? 48 : 0) + removeHeight;
    const rowsPerPage = Math.max(1, Math.floor((h - 52 - noticeHeight - 58) / (IS_MOBILE ? 80 : 38)));
    this.pickPageCount = Math.max(1, Math.ceil(owned.length / rowsPerPage));
    this.pickPageIndex = Phaser.Math.Clamp(this.pickPageIndex, 0, this.pickPageCount - 1);
    const start = this.pickPageIndex * rowsPerPage;
    const footerY = y + h - 42;
    this.overlay.add(this.rowButton(x + 20, footerY, 80, '‹ 前へ', false,
      () => this.turnPickPage(-1), this.pickPageIndex > 0));
    this.overlay.add(this.add.text(x + w / 2, footerY + 14,
      `${this.pickPageIndex + 1} / ${this.pickPageCount}　全${owned.length}個`, {
        fontFamily: '"Yu Gothic UI"', fontSize: '13px', color: '#dfe7f0'
      }).setOrigin(0.5));
    this.overlay.add(this.rowButton(x + w - 100, footerY, 80, '次へ ›', false,
      () => this.turnPickPage(1), this.pickPageIndex < this.pickPageCount - 1));
    let cy = y + 52;
    if (this.pickSlot !== 1) {
      const kind = this.pickSlot === 0 ? 'weapon' : 'shield';
      const equipped = !!p[kind];
      const remove = this.rowButton(x + 20, cy, w - 40,
        kind === 'weapon' ? '武器を外す（素手）' : '盾を外す', false,
        () => this.gs.unequipEquipment(kind), equipped);
      remove.setName(`unequip-${kind}`); this.overlay.add(remove); cy += removeHeight;
    }
    const empty = (msg: string) => {
      this.overlay.add(this.add.text(x + 20, cy, msg, { fontFamily: '"Yu Gothic UI"', fontSize: '14px', color: '#8a97ab' }));
    };

    if (this.pickSlot === 0) {
      // 武器
      if (p.weapons.length === 0) { empty('（武器を持っていない）'); return; }
      p.weapons.slice(start, start + rowsPerPage).forEach((wp, pageIndex) => {
        const i = start + pageIndex;
        const equipped = wp === p.weapon;
        const risk = durabilityRisk(wp.dur, wp.durMax);
        const elementColor = this.elementColor(wp.element);
        const frameCol = elementColor ?? gradeColor(wp.grade);
        const icon = this.framedIcon(x + 34, cy + 16, wp.starred ? starWeaponKey(wp.key) : wp.key, frameCol, 36);
        const row = this.rowButton(x + 58, cy, w - 74, `${equipped ? '▶ ' : '　'}${weaponFullName(wp)}  攻${wp.atkMin}-${wp.atkMax}  耐久${wp.dur}/${wp.durMax}(${risk.label})  効果:${this.weaponEffectText(wp, true)}`, equipped, () => this.gs.equipWeapon(i));
        this.bindEquipmentTooltip(row, icon[1], { kind: 'weapon', item: wp });
        this.overlay.add([...icon, row]);
        cy += IS_MOBILE ? 80 : 38;
      });
    } else if (this.pickSlot === 1) {
      // 服・鎧
      if (p.armors.length === 0) { empty('（服を持っていない）'); return; }
      p.armors.slice(start, start + rowsPerPage).forEach((armor, pageIndex) => {
        const i = start + pageIndex;
        const equipped = armor === p.armor;
        const texKey = isPlayerArmor(armor.key) ? armorTextureKey(armor.key) : 'armor_leather';
        const icon = this.framedIcon(x + 34, cy + 16, texKey, gradeColor(armor.grade), 36);
        const row = this.rowButton(x + 58, cy, w - 74,
          `${equipped ? '▶ ' : '　'}${armorFullName(armor)}  防御+${armor.defBonus + armor.plus}`,
          equipped, () => this.gs.equipArmor(i));
        this.bindEquipmentTooltip(row, icon[1], { kind: 'armor', item: armor });
        this.overlay.add([...icon, row]);
        cy += IS_MOBILE ? 80 : 38;
      });
    } else {
      // 盾
      if (shieldBlocked) {
        this.overlay.add(this.add.text(x + 20, cy, '⚠ 両手武器の装備中は盾を持てない（武器を持ち替えれば装備できる）', {
          fontFamily: '"Yu Gothic UI"', fontSize: '13px', color: this.theme.text, wordWrap: { width: w - 40 }
        }));
        cy += noticeHeight;
      }
      if (p.shields.length === 0) { empty('（盾を持っていない）'); return; }
      p.shields.slice(start, start + rowsPerPage).forEach((sh, pageIndex) => {
        const i = start + pageIndex;
        const equipped = sh === p.shield;
        const risk = durabilityRisk(sh.dur, sh.durMax);
        const elementColor = this.elementColor(sh.element);
        const frameCol = elementColor ?? gradeColor(sh.grade);
        const icon = this.framedIcon(x + 34, cy + 16, sh.key, frameCol, 36);
        const totalDef = sh.defBonus + (sh.plus ?? 0);
        const row = this.rowButton(x + 58, cy, w - 74, `${equipped ? '▶ ' : '　'}${shieldFullName(sh)}  防御+${totalDef}  耐久${sh.dur}/${sh.durMax}(${risk.label})  効果:${this.shieldEffectText(sh, true)}`, equipped, () => this.gs.equipShield(i));
        this.bindEquipmentTooltip(row, icon[1], { kind: 'shield', item: sh });
        this.overlay.add([...icon, row]);
        cy += IS_MOBILE ? 80 : 38;
      });
    }
  }

  // 四角い枠つきアイコン（枠色を指定できる）
  framedIcon(cx: number, cy: number, texKey: string, frameColor: number, box = 36, tintColor?: number): Phaser.GameObjects.GameObject[] {
    const g = this.add.graphics();
    const hs = box / 2;
    g.fillStyle(texKey.startsWith('star_') ? STAR_EQUIPMENT_BACKGROUND : 0x10161f, 1).fillRoundedRect(cx - hs, cy - hs, box, box, 6);
    g.lineStyle(2.5, frameColor).strokeRoundedRect(cx - hs, cy - hs, box, box, 6);
    const icon = this.add.image(cx, cy, equipmentIconTexture(texKey)).setFlipX(equipmentIconFlipX(texKey)).setDisplaySize(box - 2, box - 2);
    if (tintColor !== undefined) icon.setTintFill(tintColor);
    if (texKey === 'w_katana_divine' || texKey === 'star_w_katana_divine') {
      this.overlay.add([g, icon]);
      new LegendaryAura(this, icon, 'sword');
    }
    return [g, icon];
  }

  buildEquipOverlay(x: number, y: number, w: number, h: number) {
    const p = this.gs.player;
    const pending = this.gs.pendingEquipment;
    let listY = y + 72;

    this.overlay.add(this.add.text(x + 16, y + 45, `武器 ${p.weapons.length}/${EQUIPMENT_LIMIT}　服 ${p.armors.length}/${EQUIPMENT_LIMIT}　盾 ${p.shields.length}/${EQUIPMENT_LIMIT}`, {
      fontFamily: '"Yu Gothic UI"', fontSize: IS_MOBILE ? '11px' : '13px', color: '#b8d8d6'
    }));

    if (pending) {
      const pendingName = pending.kind === 'weapon' ? weaponFullName(pending.item)
        : pending.kind === 'shield' ? shieldFullName(pending.item) : armorFullName(pending.item);
      const pendingKind = pending.kind === 'weapon' ? '武器' : pending.kind === 'shield' ? '盾' : '服';
      this.overlay.add(this.add.text(x + 16, y + 67, `${pendingKind}を1つ売ると「${pendingName}」を受け取ります。閉じることはできません。`, {
        fontFamily: '"Yu Gothic UI"', fontSize: IS_MOBILE ? '10px' : '12px', color: '#ffb36b',
        wordWrap: { width: w - 32 }
      }));
      listY = y + 103;
    }

    const entries: ({ kind: 'weapon'; item: Weapon; index: number } | { kind: 'armor'; item: Armor; index: number } | { kind: 'shield'; item: Shield; index: number })[] = [
      ...p.weapons.map((item, index) => ({ kind: 'weapon' as const, item, index })),
      ...p.armors.map((item, index) => ({ kind: 'armor' as const, item, index })),
      ...p.shields.map((item, index) => ({ kind: 'shield' as const, item, index }))
    ];
    const visibleCount = Math.min(8, Math.max(4, Math.floor((h - (pending ? 150 : 118)) / (IS_MOBILE ? 80 : 38))));
    this.equipScrollMax = Math.max(0, entries.length - visibleCount);
    this.equipScrollIndex = Phaser.Math.Clamp(this.equipScrollIndex, 0, this.equipScrollMax);

    if (!entries.length) {
      this.overlay.add(this.add.text(x + 20, listY, '（所持装備なし）', { fontFamily: '"Yu Gothic UI"', fontSize: '13px', color: '#8a97ab' }));
    }

    entries.slice(this.equipScrollIndex, this.equipScrollIndex + visibleCount).forEach((entry, visibleIndex) => {
      const cy = listY + visibleIndex * (IS_MOBILE ? 80 : 38);
      const sellW = IS_MOBILE ? 86 : 98;
      if (entry.kind === 'weapon') {
        const wp = entry.item;
        const equipped = wp === p.weapon;
        const risk = durabilityRisk(wp.dur, wp.durMax);
        const elementColor = this.elementColor(wp.element);
        const icon = this.framedIcon(x + 34, cy + 14, wp.starred ? starWeaponKey(wp.key) : wp.key, elementColor ?? gradeColor(wp.grade), 34);
        const row = this.rowButton(x + 56, cy, w - 78 - sellW, `⚔ ${equipped ? '▶ ' : ''}${weaponFullName(wp)}  耐久${wp.dur}/${wp.durMax}(${risk.label})  効果:${this.weaponEffectText(wp, true)}`, equipped, () => this.gs.equipWeapon(entry.index));
        this.bindEquipmentTooltip(row, icon[1], { kind: 'weapon', item: wp });
        const sell = this.rowButton(x + w - sellW - 10, cy, sellW,
          (this.gs as any).dropWeapon ? '落とす' : equipped ? '装備中' : `${IS_MOBILE ? '売' : '売却'} ${this.gs.weaponSellPrice(wp)}G`, false,
          () => (this.gs as any).dropWeapon ? (this.gs as any).dropWeapon(entry.index) : this.gs.sellWeapon(entry.index), !!(this.gs as any).dropWeapon || !equipped);
        this.overlay.add([...icon, row, sell]);
      } else if (entry.kind === 'armor') {
        const armor = entry.item;
        const equipped = armor === p.armor;
        const texKey = isPlayerArmor(armor.key) ? armorTextureKey(armor.key) : 'armor_leather';
        const icon = this.framedIcon(x + 34, cy + 14, texKey, gradeColor(armor.grade), 34);
        const row = this.rowButton(x + 56, cy, w - 78 - sellW,
          `服 ${equipped ? '▶ ' : ''}${armorFullName(armor)}  防御+${armor.defBonus + armor.plus}`,
          equipped, () => this.gs.equipArmor(entry.index));
        this.bindEquipmentTooltip(row, icon[1], { kind: 'armor', item: armor });
        const sell = this.rowButton(x + w - sellW - 10, cy, sellW,
          (this.gs as any).dropArmor ? '落とす' : equipped ? '装備中' : `${IS_MOBILE ? '売' : '売却'} ${this.gs.armorSellPrice(armor)}G`, false,
          () => (this.gs as any).dropArmor ? (this.gs as any).dropArmor(entry.index) : this.gs.sellArmor(entry.index), !!(this.gs as any).dropArmor || !equipped);
        this.overlay.add([...icon, row, sell]);
      } else {
        const sh = entry.item;
        const equipped = sh === p.shield;
        const risk = durabilityRisk(sh.dur, sh.durMax);
        const totalDef = sh.defBonus + (sh.plus ?? 0);
        const elementColor = this.elementColor(sh.element);
        const icon = this.framedIcon(x + 34, cy + 14, sh.key, elementColor ?? gradeColor(sh.grade), 34);
        const row = this.rowButton(x + 56, cy, w - 78 - sellW, `🛡 ${equipped ? '▶ ' : ''}${shieldFullName(sh)}  防御+${totalDef}  耐久${sh.dur}/${sh.durMax}(${risk.label})  効果:${this.shieldEffectText(sh, true)}`, equipped, () => this.gs.equipShield(entry.index));
        this.bindEquipmentTooltip(row, icon[1], { kind: 'shield', item: sh });
        const sell = this.rowButton(x + w - sellW - 10, cy, sellW,
          (this.gs as any).dropShield ? '落とす' : equipped ? '装備中' : `${IS_MOBILE ? '売' : '売却'} ${this.gs.shieldSellPrice(sh)}G`, false,
          () => (this.gs as any).dropShield ? (this.gs as any).dropShield(entry.index) : this.gs.sellShield(entry.index), !!(this.gs as any).dropShield || !equipped);
        this.overlay.add([...icon, row, sell]);
      }
    });

    if (this.equipScrollMax > 0) {
      const navY = y + h - 38;
      const up = this.rowButton(x + w / 2 - 92, navY, 54, '▲', false, () => { Audio.playSe('click'); this.scrollEquipment(-1); }, this.equipScrollIndex > 0);
      const down = this.rowButton(x + w / 2 + 38, navY, 54, '▼', false, () => { Audio.playSe('click'); this.scrollEquipment(1); }, this.equipScrollIndex < this.equipScrollMax);
      const rangeEnd = Math.min(entries.length, this.equipScrollIndex + visibleCount);
      const page = this.add.text(x + w / 2, navY + 14, `${this.equipScrollIndex + 1}-${rangeEnd} / ${entries.length}`, {
        fontFamily: '"Yu Gothic UI"', fontSize: '12px', color: '#9fb4c4'
      }).setOrigin(0.5);
      this.overlay.add([up, page, down]);
    }
  }

  buildUnifiedInventoryOverlay(x: number, y: number, w: number, h: number) {
    const p = this.gs.player;
    const tabGap = 6;
    const tabW = (w - 32 - tabGap * 2) / 3;
    const tabs: { key: 'all' | 'equip' | 'items'; label: string }[] = [
      { key: 'all', label: 'すべて' },
      { key: 'equip', label: '装備' },
      { key: 'items', label: '道具' }
    ];
    tabs.forEach((tab, index) => {
      const button = this.rowButton(
        x + 16 + index * (tabW + tabGap), y + 44, tabW, tab.label,
        this.inventoryTab === tab.key,
        () => this.setInventoryTab(tab.key)
      );
      this.overlay.add(button);
    });

    const armor = p.armor;
    const summaryY = y + 80;
    const cardGap = 6;
    const cardW = (w - 32 - cardGap * 2) / 3;
    const equippedCards: {
      label: string;
      name: string;
      sub: string;
      texture?: string;
      frame?: number;
      color: number;
      slot?: number;
    }[] = [
      {
        label: '武器',
        name: p.weapon ? weaponFullName(p.weapon) : '素手',
        sub: p.weapon ? `攻${p.weapon.atkMin}-${p.weapon.atkMax}　耐久${p.weapon.dur}/${p.weapon.durMax}` : '装備なし',
        texture: p.weapon?.starred ? starWeaponKey(p.weapon.key) : p.weapon?.key,
        color: p.weapon ? this.elementColor(p.weapon.element) ?? gradeColor(p.weapon.grade) : 0x36585d,
        slot: 0
      },
      {
        label: '服',
        name: armor ? armorFullName(armor) : '装備なし',
        sub: armor ? `防+${armor.defBonus + armor.plus}　${armorTraitDescription(armor)}` : '装備なし',
        texture: armor ? armorTextureKey(armor.key) : undefined,
        color: armor ? gradeColor(armor.grade) : 0x36585d,
        slot: 1
      },
      {
        label: weaponAccessoryLabel(p.weapon),
        name: weaponAccessoryKey(p.weapon) ? `${p.weapon!.name}の${weaponAccessoryLabel(p.weapon)}` : isTwoHanded(p.weapon) ? (p.weapon?.dual ? '二刀流中' : '両手武器装備中') : p.shield ? shieldFullName(p.shield) : '装備なし',
        sub: weaponAccessoryKey(p.weapon) ? '武器の付属品（変更不可）' : isTwoHanded(p.weapon) ? '盾は装備できない' : p.shield ? `防+${p.shield.defBonus + p.shield.plus}　耐久${p.shield.dur}/${p.shield.durMax}` : '装備なし',
        texture: weaponAccessoryKey(p.weapon) ?? (isTwoHanded(p.weapon) ? (p.weapon.starred ? starWeaponKey(p.weapon.key) : p.weapon.key) : p.shield?.key),
        color: isTwoHanded(p.weapon)
          ? this.elementColor(p.weapon.element) ?? gradeColor(p.weapon.grade)
          : p.shield ? this.elementColor(p.shield.element) ?? gradeColor(p.shield.grade) : 0x36585d,
        slot: 2
      }
    ];

    equippedCards.forEach((card, index) => {
      const px = x + 16 + index * (cardW + cardGap);
      const bg = this.add.graphics();
      bg.fillStyle(card.texture?.startsWith('star_') ? STAR_EQUIPMENT_BACKGROUND : 0x0a1c20, 0.98).fillRoundedRect(px, summaryY, cardW, 72, 7);
      bg.lineStyle(1.5, card.color, 0.95).strokeRoundedRect(px, summaryY, cardW, 72, 7);
      const label = this.add.text(px + 8, summaryY + 5, card.label, {
        fontFamily: '"Yu Gothic UI"', fontSize: IS_MOBILE ? '9px' : '11px', color: '#8fded8', fontStyle: 'bold'
      });
      const name = this.add.text(px + 48, summaryY + 25, card.name, {
        fontFamily: '"Yu Gothic UI"', fontSize: IS_MOBILE ? '8px' : '11px', color: '#eef6f7', fontStyle: 'bold',
        wordWrap: { width: cardW - 54 }
      }).setOrigin(0, 0.5);
      const sub = this.add.text(px + 48, summaryY + 50, card.sub, {
        fontFamily: '"Yu Gothic UI"', fontSize: IS_MOBILE ? '7px' : '9px', color: card.slot === 1 && armor?.trait === 'rare_drop' ? '#ff83d9' : '#9fb4c4',
        wordWrap: { width: cardW - 54 }
      }).setOrigin(0, 0.5);
      this.overlay.add([bg, label, name, sub]);
      if (card.texture && this.textures.exists(card.texture)) {
        const icon = this.add.image(px + 27, summaryY + 43, equipmentIconTexture(card.texture), card.frame).setFlipX(equipmentIconFlipX(card.texture))
          .setDisplaySize(IS_MOBILE ? 34 : 40, IS_MOBILE ? 34 : 40);
        if (card.texture.startsWith('sheath_')) icon.setDisplaySize(IS_MOBILE ? 34 : 40, IS_MOBILE ? 7 : 8).setRotation(-Math.PI / 4);
        this.overlay.add(icon);
        if (['sheath_w_katana_divine', 'sheath_star_w_katana_divine'].includes(card.texture)) { const aura = new LegendaryAura(this, icon, 'scabbard'); aura.alternate = card.texture.startsWith('sheath_star_'); }
      }
      if (card.slot !== undefined) {
        const zone = this.add.zone(px, summaryY, cardW, 72).setOrigin(0).setInteractive({ useHandCursor: true });
        zone.on('pointerdown', () => {
          if (card.slot === 2 && weaponAccessoryKey(p.weapon)) return;
          Audio.playSe('click');
          this.pickSlot = card.slot!;
          this.setOverlay('pick');
        });
        this.overlay.add(zone);
      }
    });

    type UnifiedEntry =
      | { type: 'weapon'; item: Weapon; index: number }
      | { type: 'armor'; item: Armor; index: number }
      | { type: 'shield'; item: Shield; index: number }
      | { type: 'item'; group: { kind: ItemKind; item: Item; count: number; firstIndex: number } };
    const equipmentEntries: UnifiedEntry[] = [
      ...p.weapons.map((item, index) => ({ type: 'weapon' as const, item, index })),
      ...p.armors.map((item, index) => ({ type: 'armor' as const, item, index })),
      ...p.shields.map((item, index) => ({ type: 'shield' as const, item, index }))
    ];
    const itemEntries: UnifiedEntry[] = this.stackInventory(p.inventory)
      .map((group) => ({ type: 'item' as const, group }));
    const entries = this.inventoryTab === 'equip' ? equipmentEntries
      : this.inventoryTab === 'items' ? itemEntries
      : [...equipmentEntries, ...itemEntries];

    const listTitle = this.inventoryTab === 'equip'
      ? `所持装備　武器 ${p.weapons.length}/${EQUIPMENT_LIMIT}　服 ${p.armors.length}/${EQUIPMENT_LIMIT}　盾 ${p.shields.length}/${EQUIPMENT_LIMIT}`
      : this.inventoryTab === 'items'
        ? `道具　${p.inventory.length}個（上限なし）　／ 売却は1個ずつ`
        : `所持品一覧　装備 ${equipmentEntries.length}　道具 ${p.inventory.length}`;
    this.overlay.add(this.add.text(x + 16, y + 160, listTitle, {
      fontFamily: '"Yu Gothic UI"', fontSize: IS_MOBILE ? '10px' : '12px', color: '#b8d8d6'
    }));

    const listY = y + 181;
    const rowHeight = IS_MOBILE ? 82 : 36;
    const visibleCount = Math.max(4, Math.floor((h - 223) / rowHeight));
    this.inventoryScrollMax = Math.max(0, entries.length - visibleCount);
    this.inventoryScrollIndex = Phaser.Math.Clamp(this.inventoryScrollIndex, 0, this.inventoryScrollMax);

    if (!entries.length) {
      this.overlay.add(this.add.text(x + 20, listY + 8, '（この分類には何もありません）', {
        fontFamily: '"Yu Gothic UI"', fontSize: '13px', color: '#8a97ab'
      }));
    }

    entries.slice(this.inventoryScrollIndex, this.inventoryScrollIndex + visibleCount).forEach((entry, visibleIndex) => {
      const cy = listY + visibleIndex * rowHeight;
      const actionW = IS_MOBILE ? 72 : 94;
      if (entry.type === 'weapon') {
        const wp = entry.item;
        const equipped = wp === p.weapon;
        const risk = durabilityRisk(wp.dur, wp.durMax);
        const icon = this.framedIcon(x + 33, cy + 14, wp.starred ? starWeaponKey(wp.key) : wp.key, this.elementColor(wp.element) ?? gradeColor(wp.grade), 32);
        const row = this.rowButton(x + 54, cy, w - 76 - actionW, `⚔ ${equipped ? '▶ ' : ''}${weaponFullName(wp)}　耐久${wp.dur}/${wp.durMax}(${risk.label})　${this.weaponEffectText(wp, true)}`, equipped, () => this.gs.equipWeapon(entry.index));
        this.bindEquipmentTooltip(row, icon[1], { kind: 'weapon', item: wp });
        const dropWeapon = (this.gs as any).dropWeapon as ((index:number)=>void) | undefined;
        const action = this.rowButton(x + w - actionW - 10, cy, actionW,
          dropWeapon ? '落とす' : equipped ? '装備中' : `売却 ${this.gs.weaponSellPrice(wp)}G`, false,
          () => dropWeapon ? dropWeapon.call(this.gs,entry.index) : this.gs.sellWeapon(entry.index), !!dropWeapon || !equipped);
        this.overlay.add([...icon, row, action]);
      } else if (entry.type === 'armor') {
        const armor = entry.item;
        const equipped = armor === p.armor;
        const texKey = isPlayerArmor(armor.key) ? armorTextureKey(armor.key) : 'armor_leather';
        const icon = this.framedIcon(x + 33, cy + 14, texKey, gradeColor(armor.grade), 32);
        const row = this.rowButton(x + 54, cy, w - 76 - actionW,
          `服 ${equipped ? '▶ ' : ''}${armorFullName(armor)}　防+${armor.defBonus + armor.plus}`,
          equipped, () => this.gs.equipArmor(entry.index));
        this.bindEquipmentTooltip(row, icon[1], { kind: 'armor', item: armor });
        const action = this.rowButton(x + w - actionW - 10, cy, actionW,
          (this.gs as any).dropArmor ? '落とす' : equipped ? '装備中' : `売却 ${this.gs.armorSellPrice(armor)}G`, false,
          () => (this.gs as any).dropArmor ? (this.gs as any).dropArmor(entry.index) : this.gs.sellArmor(entry.index), !!(this.gs as any).dropArmor || !equipped);
        this.overlay.add([...icon, row, action]);
      } else if (entry.type === 'shield') {
        const sh = entry.item;
        const equipped = sh === p.shield;
        const risk = durabilityRisk(sh.dur, sh.durMax);
        const icon = this.framedIcon(x + 33, cy + 14, sh.key, this.elementColor(sh.element) ?? gradeColor(sh.grade), 32);
        const row = this.rowButton(x + 54, cy, w - 76 - actionW, `🛡 ${equipped ? '▶ ' : ''}${shieldFullName(sh)}　防+${sh.defBonus + sh.plus}　耐久${sh.dur}/${sh.durMax}(${risk.label})`, equipped, () => this.gs.equipShield(entry.index));
        this.bindEquipmentTooltip(row, icon[1], { kind: 'shield', item: sh });
        const action = this.rowButton(x + w - actionW - 10, cy, actionW,
          (this.gs as any).dropShield ? '落とす' : equipped ? '装備中' : `売却 ${this.gs.shieldSellPrice(sh)}G`, false,
          () => (this.gs as any).dropShield ? (this.gs as any).dropShield(entry.index) : this.gs.sellShield(entry.index), !!(this.gs as any).dropShield || !equipped);
        this.overlay.add([...icon, row, action]);
      } else {
        const group = entry.group;
        const available = group.count > 0;
        const count = ` ×${group.count}`;
        const icon = this.framedIcon(x + 33, cy + 14, group.item.textureKey, isRareItem(group.kind) ? 0xff5f67 : this.theme.color, 32);
        const use = () => { this.useInventoryKind(group.kind); if (this.overlayMode !== 'repair') this.setOverlay('inv'); };
        const sellW = 112;
        const useW = 64;
        const actionY = IS_MOBILE ? cy + 30 : cy;
        const sellX = x + w - sellW - 10;
        const useX = sellX - useW - 6;
        const row = this.rowButton(x + 54, cy, IS_MOBILE ? w - 64 : useX - x - 60,
          `${group.item.name}${count}　—　${group.item.desc}`, false, use, available);
        const action = this.rowButton(useX, actionY, useW, available ? '使用' : 'なし', false, use, available);
        const sell = this.rowButton(sellX, actionY, sellW, `売却 ${this.gs.itemSellPrice(group.kind)}G`, false,
          () => this.gs.sellItem(group.kind), available);
        this.overlay.add([...icon, row, action, sell]);
      }
    });

    if (this.inventoryScrollMax > 0) {
      const navY = y + h - 38;
      const up = this.rowButton(x + w / 2 - 92, navY, 54, '▲', false, () => { Audio.playSe('click'); this.scrollInventory(-1); }, this.inventoryScrollIndex > 0);
      const down = this.rowButton(x + w / 2 + 38, navY, 54, '▼', false, () => { Audio.playSe('click'); this.scrollInventory(1); }, this.inventoryScrollIndex < this.inventoryScrollMax);
      const rangeEnd = Math.min(entries.length, this.inventoryScrollIndex + visibleCount);
      const page = this.add.text(x + w / 2, navY + 14, `${this.inventoryScrollIndex + 1}-${rangeEnd} / ${entries.length}`, {
        fontFamily: '"Yu Gothic UI"', fontSize: '12px', color: '#9fb4c4'
      }).setOrigin(0.5);
      this.overlay.add([up, page, down]);
    }
  }

  buildInvOverlay(x: number, y: number, w: number) {
    const p = this.gs.player;
    let cy = y + 52;
    const groups = this.stackInventory(p.inventory);
    if (groups.length === 0) this.overlay.add(this.add.text(x + 16, cy, 'アイテムはありません。', { fontFamily: '"Yu Gothic UI"', fontSize: '14px', color: '#8a97ab' }));
    groups.forEach((grp) => {
      const cntLabel = grp.count !== 1 ? ` ×${grp.count}` : '';
      const icon = this.add.image(x + 30, cy + 14, grp.item.textureKey).setDisplaySize(26, 26);
      const row = this.rowButton(x + 48, cy, w - 64, `${grp.item.name}${cntLabel} — ${grp.item.desc}`, false, () => { this.useInventoryKind(grp.kind); if (this.overlayMode !== 'repair') this.setOverlay('inv'); }, grp.count > 0);
      this.overlay.add([icon, row]);
      cy += 34;
    });
  }

  buildCodexOverlay(x: number, y: number, w: number, h: number) {
    const label = (tx: number, ty: number, value: string, size: number, color = '#dfd9c9', width = w - 40) => {
      const t = this.add.text(tx, ty, value, { fontFamily: '"Yu Gothic UI", Meiryo, sans-serif', fontSize: `${size}px`, color,
        wordWrap: { width, useAdvancedWrap: true }, lineSpacing: 3 });
      this.overlay.add(t); return t;
    };
    const portrait = (m: MonsterDef, cx: number, cy: number, size: number) => {
      const art = this.add.image(cx, cy, m.key);
      art.setScale(size / Math.max(art.width, art.height));
      this.overlay.add(art); return art;
    };
    if (this.monsterDetail) {
      const base = this.monsterDetail, m = difficultyEnemy(base, this.gs.difficulty);
      this.overlay.add(this.rowButton(x + 16, y + 43, 138, '‹ 一覧に戻る', false, () => {
        this.monsterDetail = undefined; this.rebuildOverlay();
      }).setName('monster-detail-back'));
      portrait(m, x + w / 2, y + (IS_MOBILE ? 193 : 172), IS_MOBILE ? 180 : 190);
      label(x + w / 2, y + (IS_MOBILE ? 297 : 277), m.name, IS_MOBILE ? 23 : 28, this.theme.text).setOrigin(.5, 0);
      const element = monsterElement(m), weakTo = element ? ELEMENT_INFO[element].weakTo : undefined;
      const affinity = element ? `${ELEMENT_INFO[element].name}属性 ／ ${weakTo ? `弱点：${ELEMENT_INFO[weakTo].name}` : '弱点なし'}` : '無属性';
      label(x + 24, y + 342, `${affinity}\nHP ${m.hp} ／ 攻撃 ${m.atkMin}〜${m.atkMax} ／ 防御 ${m.def}`, IS_MOBILE ? 14 : 19, '#b6dbe0', w - 48);
      label(x + 24, y + 410, m.gimmickText ?? '固有効果なし', IS_MOBILE ? 15 : 18, '#efd59b', w - 48);
      label(x + 24, y + h - 73, m.key.startsWith('m_hw_') ? 'ハロウィンイベントで出現' : `出現：${m.minFloor}〜${m.maxFloor}階`, 13, '#a0b5bd', w - 48);
      label(x + 24, y + h - 46, `数値は${this.theme.name}の基本能力。戦闘中の強化・弱体は詳細ログで確認。`, IS_MOBILE ? 10 : 13, '#8a9aa5', w - 48);
      return;
    }
    const pageSize = 9, columns = 3, gap = IS_MOBILE ? 7 : 14;
    this.codexScrollMax = Math.max(0, Math.ceil(MONSTER_DEFS.length / pageSize) - 1);
    this.codexScrollRow = Phaser.Math.Clamp(this.codexScrollRow, 0, this.codexScrollMax);
    const discoveredCount = MONSTER_DEFS.filter(monster => this.gs.discovered.has(monster.key)).length;
    label(x + 16, y + 43, `発見 ${discoveredCount} / ${MONSTER_DEFS.length}体 · 絵を押すと詳しい情報`, IS_MOBILE ? 11 : 15, '#9db8c5');
    const colW = (w - 32 - gap * 2) / columns, rowH = (h - 129 - gap * 2) / 3;
    const startY = y + 76;
    MONSTER_DEFS.slice(this.codexScrollRow * pageSize, (this.codexScrollRow + 1) * pageSize).forEach((base, index) => {
      const found = this.gs.discovered.has(base.key), m = difficultyEnemy(base, this.gs.difficulty);
      const px = x + 16 + index % columns * (colW + gap), py = startY + Math.floor(index / columns) * (rowH + gap);
      this.overlay.add(this.add.rectangle(px, py, colW, rowH, found ? 0x10202b : 0x10151d, .94).setOrigin(0).setStrokeStyle(1, found ? this.theme.color : 0x3b4149));
      const artSize = Math.min(IS_MOBILE ? 83 : 102, rowH - (IS_MOBILE ? 80 : 62));
      if (found) portrait(m, px + colW / 2, py + artSize / 2 + 9, artSize).setName(`monster-card-art-${base.key}`);
      else label(px + colW / 2, py + 23, '？', IS_MOBILE ? 47 : 64, '#505c66', colW).setOrigin(.5, 0);
      const nameY = py + artSize + 14;
      label(px + colW / 2, nameY, found ? m.name : '未発見', IS_MOBILE ? 11 : 17, found ? '#f3e4c7' : '#82909a', colW - 12).setOrigin(.5, 0).setAlign('center');
      const element = monsterElement(m);
      if (IS_MOBILE) label(px + colW / 2, py + rowH - 44, found ? element ? `${ELEMENT_INFO[element].name}属性` : '無属性' : '？？？', 10, '#a9cbd1', colW - 10).setOrigin(.5, 0);
      label(px + colW / 2, py + rowH - 24, found ? IS_MOBILE ? '詳細を見る ›' : `${element ? ELEMENT_INFO[element].name : '無'} · HP ${m.hp} · 攻 ${m.atkMin}〜${m.atkMax}  ›` : base.key.startsWith('m_hw_') ? 'イベント' : `${m.minFloor}〜${m.maxFloor}階`, IS_MOBILE ? 10 : 13, '#cbb98f', colW - 10).setOrigin(.5, 0);
      const zone = this.add.zone(px, py, colW, rowH).setOrigin(0).setName(`monster-card-${base.key}`);
      if (found) zone.setInteractive({ useHandCursor: true }).on('pointerdown', () => {
        Audio.playSe('click'); this.monsterDetail = base; this.rebuildOverlay();
      });
      this.overlay.add(zone);
    });
    const navY = y + h - 40;
    this.overlay.add(this.rowButton(x + 16, navY, IS_MOBILE ? 82 : 110, '‹ 前へ', false, () => this.scrollCodex(-1), this.codexScrollRow > 0).setName('codex-prev'));
    label(x + w / 2, navY + 14, `${this.codexScrollRow + 1} / ${this.codexScrollMax + 1}`, 14, this.theme.text, 90).setOrigin(.5);
    this.overlay.add(this.rowButton(x + w - (IS_MOBILE ? 98 : 126), navY, IS_MOBILE ? 82 : 110, '次へ ›', false, () => this.scrollCodex(1), this.codexScrollRow < this.codexScrollMax).setName('codex-next'));
  }
  turnRepairPage(delta: number) {
    if (this.overlayMode !== 'repair') return;
    const next = Phaser.Math.Clamp(this.repairPageIndex + delta, 0, this.repairPageCount - 1);
    if (next === this.repairPageIndex) return;
    this.repairPageIndex = next;
    this.rebuildOverlay();
  }

  buildRepairOverlay(x: number, y: number, w: number, h: number) {
    const p = this.gs.player;
    const count = p.inventory.filter(item => item.kind === 'repair').length;
    this.overlay.add(this.add.text(x + 20, y + 54, `修復石：${count}個　1個で耐久を50回復（最大まで）\n服には耐久がありません。選ばずに閉じると消費しません。`, {
      fontFamily: '"Yu Gothic UI"', fontSize: IS_MOBILE ? '11px' : '13px', color: '#a9d4d5',
      wordWrap: { width: w - 40 }, lineSpacing: 5
    }));
    for (const [i, kind] of (['weapon', 'shield'] as const).entries()) {
      this.overlay.add(this.rowButton(x + 20 + i * (w - 32) / 2, y + 106, (w - 48) / 2,
        kind === 'weapon' ? '武器' : '盾', this.repairKind === kind,
        () => { this.repairKind = kind; this.repairPageIndex = 0; this.rebuildOverlay(); }));
    }
    const owned: (Weapon | Shield)[] = this.repairKind === 'weapon' ? p.weapons : p.shields;
    const rowsPerPage = Math.max(1, Math.floor((h - 154 - 50) / 72));
    this.repairPageCount = Math.max(1, Math.ceil(owned.length / rowsPerPage));
    this.repairPageIndex = Phaser.Math.Clamp(this.repairPageIndex, 0, this.repairPageCount - 1);
    const start = this.repairPageIndex * rowsPerPage;
    if (!owned.length) this.overlay.add(this.add.text(x + 24, y + 164, '修復できる装備を持っていません。', { fontSize: '14px', color: '#bccbce' }));
    owned.slice(start, start + rowsPerPage).forEach((equipment, index) => {
      const cy = y + 154 + index * 72;
      const restored = Math.max(0, Math.min(50, equipment.durMax - equipment.dur));
      const equipped = equipment === p.weapon || equipment === p.shield;
      const bg = this.add.graphics().fillStyle(0x112a31).fillRoundedRect(x + 16, cy, w - 32, 64, 8);
      const icon = this.framedIcon(x + 42, cy + 32, 'starred' in equipment && equipment.starred ? starWeaponKey(equipment.key) : equipment.key, gradeColor(equipment.grade), 36);
      const name = this.add.text(x + 68, cy + 6, `${equipped ? '装備中 ' : ''}${equipment.name} +${equipment.plus}`, {
        fontFamily: '"Yu Gothic UI"', fontSize: '12px', color: '#e1f2ec', wordWrap: { width: w - 172, useAdvancedWrap: true }
      });
      const dur = this.add.text(x + 68, cy + 44, `耐久 ${equipment.dur}/${equipment.durMax}${restored ? ` → ${equipment.dur + restored}` : '（最大）'}`, {
        fontFamily: '"Yu Gothic UI"', fontSize: '11px', color: '#82dfcb'
      });
      const button = this.rowButton(x + w - 94, cy + 17, 74, restored ? '修復する' : '修復不要', restored > 0 && count > 0,
        () => {
          if (!this.gs.repairEquipment(this.repairKind, equipment)) return;
          if (p.inventory.some(item => item.kind === 'repair')) this.rebuildOverlay();
          else this.setOverlay('inv');
        }, restored > 0 && count > 0);
      this.overlay.add([bg, ...icon, name, dur, button]);
    });
    const footerY = y + h - 42;
    this.overlay.add(this.rowButton(x + 20, footerY, 80, '‹ 前へ', false,
      () => this.turnRepairPage(-1), this.repairPageIndex > 0));
    this.overlay.add(this.add.text(x + w / 2, footerY + 14,
      `${this.repairPageIndex + 1} / ${this.repairPageCount}　全${owned.length}個`, {
        fontFamily: '"Yu Gothic UI"', fontSize: '13px', color: '#dfe7f0'
      }).setOrigin(0.5));
    this.overlay.add(this.rowButton(x + w - 100, footerY, 80, '次へ ›', false,
      () => this.turnRepairPage(1), this.repairPageIndex < this.repairPageCount - 1));
  }

  // ============ フロアショップ ============
  buildShopOverlay(x: number, y: number, w: number) {
    const p = this.gs.player;
    this.overlay.add(this.add.text(x + w - 58, y + 16, `所持 ${p.gold} G`, {
      fontFamily: '"Yu Gothic UI"', fontSize: '16px', color: this.theme.text, fontStyle: 'bold'
    }).setOrigin(1, 0));
    this.overlay.add(this.add.text(x + 24, y + 58, '装備修復石は各階1個。変身スクロールも各階1枚まで購入できます。', {
      fontFamily: '"Yu Gothic UI"', fontSize: IS_MOBILE ? '11px' : '13px', color: '#9db8b9',
      wordWrap: { width: w - 48 }
    }));

    const rows: { kind: ShopItemKind; label: string }[] = [
      { kind: 'potion', label: '回復ポーション　体力を40回復' },
      { kind: 'repair', label: '装備修復石　武器か盾の耐久を50回復' },
      { kind: 'slime_scroll', label: 'スライム変身　30ターン／攻撃+5%・防御+1' },
      { kind: 'boss5_scroll', label: '封印王アウレリウス変身　30ターン／攻撃+10%・防御+3' }
    ];
    let cy = y + (IS_MOBILE ? 112 : 102);
    for (const row of rows) {
      const remaining = this.gs.shopRemaining(row.kind);
      const color = row.kind === 'potion' ? 0x61c78d : row.kind === 'slime_scroll' ? 0x70e2c2 : 0xffc96b;
      const card = this.add.graphics();
      const cardH = IS_MOBILE ? 104 : 88;
      card.fillStyle(0x111f26, .98).fillRoundedRect(x + 20, cy, w - 40, cardH, 10);
      card.lineStyle(1.5, remaining > 0 ? color : 0x4c5663, .9).strokeRoundedRect(x + 20, cy, w - 40, cardH, 10);
      const icon = this.add.image(x + (IS_MOBILE ? 54 : 62), cy + cardH / 2, `i_${row.kind}`)
        .setDisplaySize(IS_MOBILE ? 42 : 48, IS_MOBILE ? 42 : 48);
      const textX = x + (IS_MOBILE ? 86 : 104);
      const title = this.add.text(textX, cy + (IS_MOBILE ? 11 : 16), row.label, {
        fontFamily: '"Yu Gothic UI"', fontSize: IS_MOBILE ? '12px' : '14px', color: '#eef5ff', fontStyle: 'bold',
        wordWrap: { width: IS_MOBILE ? w - 118 : w - 210, useAdvancedWrap: true }
      });
      const stock = this.add.text(textX, cy + (IS_MOBILE ? 49 : 48), `価格 ${SHOP_PRICES[row.kind]}G　残り ${remaining}`, {
        fontFamily: '"Yu Gothic UI"', fontSize: IS_MOBILE ? '11px' : '13px', color: remaining > 0 ? '#b8d8d6' : '#ff7b82'
      });
      const button = this.rowButton(
        IS_MOBILE ? textX : x + w - 168,
        cy + (IS_MOBILE ? 70 : 30),
        IS_MOBILE ? 126 : 128,
        remaining > 0 ? '購入する' : '売り切れ',
        remaining > 0,
        () => {
        if (this.gs.buyItem(row.kind)) this.setOverlay('shop');
        }
      );
      this.overlay.add([card, icon, title, stock, button]);
      cy += IS_MOBILE ? 116 : 102;
    }
    this.overlay.add(this.rowButton(x + 20, cy + 8, w - 40, '消耗品を売る → 所持品の道具欄', false,
      () => this.openInventory('items')));
  }

  // ============ ガチャ ============
  buildGachaOverlay(x: number, y: number, w: number, h: number) {
    const p = this.gs.player;
    this.overlay.add(this.add.image(x + w / 2, y + 196 + (h - 220) / 2, 'gacha_shrine_v2').setDisplaySize(w - 32, h - 220).setAlpha(.85));
    // 所持ゴールド（右端の✕ボタンと重ならないよう左に寄せる）
    this.overlay.add(this.add.text(x + w - 60, y + 16, `所持 ${p.gold} G`, {
      fontFamily: '"Yu Gothic UI"', fontSize: '16px', color: this.theme.text, fontStyle: 'bold'
    }).setOrigin(1, 0));

    const tabW = (w - 52) / 2;
    for (const [i, pool] of (['weapon', 'armor'] as const).entries()) {
      this.overlay.add(this.rowButton(x + 20 + i * (tabW + 12), y + 52, tabW,
        pool === 'weapon' ? '武器ガチャ' : '防具ガチャ', this.gachaPool === pool,
        () => { this.gachaPool = pool; this.rebuildOverlay(); }, true, GACHA_PALETTES[pool]));
    }
    const weaponPool = this.gachaPool === 'weapon';
    const palette = GACHA_PALETTES[this.gachaPool];
    const soldOut = weaponPool && this.gs.weaponWonThisFloor;

    // 説明
    this.overlay.add(this.add.text(x + w / 2, y + 103, weaponPool ? '500Gで武器を1本手に入れる' : '500Gで盾・服・鎧を1つ手に入れる', {
      fontFamily: '"Yu Gothic UI"', fontSize: '15px', color: palette.text, fontStyle: 'bold'
    }).setOrigin(0.5));

    // 召喚できる装備と利用条件
    this.overlay.add(this.add.text(x + w / 2, y + 164, [
      weaponPool ? '武器のみ排出  /  属性装備も登場'
        : '盾・服・鎧を排出（所持済みの服は盾へ）',
      weaponPool ? '特別な装備：覇天剣アルカディア+10'
        : '特別な装備：漆黒の盾ルファルゼント+10',
      weaponPool ? soldOut ? 'この階の武器は取得済み' : '武器は1階につき最大1本'
        : '武器を取得済みでも利用できます'
    ].join('\n'), {
      fontFamily: '"Yu Gothic UI"', fontSize: IS_MOBILE ? '10px' : '11px', color: '#859a9c', align: 'center', lineSpacing: 7
    }).setOrigin(0.5));

    // 選択中のガチャに合わせ、光と召喚陣も武器／防具の色にする。
    const idleGlow = this.add.image(x + w / 2, y + h / 2 + 42, 'glow')
      .setBlendMode(Phaser.BlendModes.ADD).setTint(palette.accent).setAlpha(0.3).setScale(2.4);
    const idleRing = this.add.circle(x + w / 2, y + h / 2 + 28, 76, palette.accent, .025)
      .setStrokeStyle(1.5, palette.accent, .5);
    const idleRing2 = this.add.circle(x + w / 2, y + h / 2 + 28, 100, palette.accent, .015)
      .setStrokeStyle(1, palette.accent, .25);
    const idle = this.add.image(x + w / 2, y + h / 2 + 28, 'gacha_ritual_v2', 0).setDisplaySize(180, 180);
    const paintedSigil = this.add.image(x + w / 2, y + h / 2 + 81, 'gacha_ritual_v2', 2).setDisplaySize(250, 85).setBlendMode(Phaser.BlendModes.ADD).setAlpha(.55);
    this.tweens.add({ targets: idle, y: '-=10', duration: 1400, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    this.tweens.add({ targets: idleGlow, alpha: 0.15, duration: 1400, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    this.tweens.add({ targets: idleRing, angle: 360, duration: 9000, repeat: -1 });
    this.tweens.add({ targets: idleRing2, angle: -360, duration: 13000, repeat: -1 });
    this.overlay.add([idleGlow, idleRing2, idleRing, paintedSigil, idle]);

    // 回すボタン
    const bw = 260, bh = 54, bx = x + w / 2 - bw / 2, by = y + h - 84;
    const afford = p.gold >= 500 && !soldOut;
    const g = this.add.graphics();
    const draw = (c: number) => {
      g.clear();
      g.fillStyle(c, 1).fillRoundedRect(bx, by, bw, bh, 12);
      g.lineStyle(2, afford ? palette.accent : 0x555f70).strokeRoundedRect(bx, by, bw, bh, 12);
    };
    draw(afford ? palette.fill : 0x142125);
    const bt = this.add.text(bx + bw / 2, by + bh / 2, soldOut ? 'この階の武器は取得済み' : `500Gで${weaponPool ? '武器' : '防具'}ガチャを回す`, {
      fontFamily: '"Yu Gothic UI"', fontSize: '17px', color: afford ? palette.text : '#5a6577', fontStyle: 'bold'
    }).setOrigin(0.5);
    const zone = this.add.zone(bx, by, bw, bh).setOrigin(0).setInteractive({ useHandCursor: true });
    zone.setName('gacha-pull');
    zone.on('pointerover', () => { if (afford) draw(palette.hover); });
    zone.on('pointerout', () => draw(afford ? palette.fill : 0x142125));
    zone.on('pointerdown', () => {
      if (this.gachaAnimating || !afford) return;
      Audio.playSe('click');
      const result = this.gs.gachaPull(this.gachaPool);
      if (result) this.playGachaAnimation(result);
    });
    this.overlay.add([g, bt, zone]);
  }

  // ============================================================
  // ガチャ演出（宝箱召喚版）
  //  ①暗転→古の宝箱が空から落ちてきて着地（土煙＋振動）
  //  ②宝箱が震え、隙間からランク色の光が漏れて脈動
  //  ③A以上: 宝箱が宙に浮き「静寂」→白フラッシュ→光柱と共に爆発開封
  //    B: 色フラッシュで開封 / C・D: ポンと開封
  //  ④開いた宝箱から品物が飛び出し、装備の等級を表示。S以上は金吹雪
  // ============================================================
  playGachaAnimation(result: GachaResult) {
    if (this.gachaAnimating) return;
    this.gachaAnimating = true;
    playRitual(this, this.L.ov, result, () => {
      this.gachaAnimating = false;
      this.setOverlay('gacha');
      this.refresh();
    });
  }
  rowButton(x: number, y: number, w: number, label: string, highlight: boolean, onClick: () => void,
    enabled = true, palette?: (typeof GACHA_PALETTES)[GachaPool]) {
    const c = this.add.container(0, 0);
    const g = this.add.graphics();
    const base = !enabled ? 0x141a22 : highlight ? (palette?.fill ?? 0x264a48) : (palette?.dim ?? 0x25121e);
    const border = enabled ? (palette?.accent ?? this.theme.color) : 0x303946;
    const lineWidth = palette && highlight ? 2 : 1;
    g.fillStyle(base, 1).fillRoundedRect(x, y, w, 28, 5);
    g.lineStyle(lineWidth, border).strokeRoundedRect(x, y, w, 28, 5);
    const t = this.add.text(x + 10, y + 14, label, { fontFamily: '"Yu Gothic UI"', fontSize: '13px', color: enabled ? (palette?.text ?? '#dfe7f0') : '#66727e', fontStyle: palette && highlight ? 'bold' : 'normal' }).setOrigin(0, 0.5);
    t.setData('localeMaxWidth', w - 18).setText(label);
    if (enabled) {
      const zone = this.add.zone(x, y, w, 28).setName('row-hit').setOrigin(0).setInteractive({ useHandCursor: true });
      zone.on('pointerover', () => { g.clear(); g.fillStyle(palette?.hover ?? 0x3f8f88, 1).fillRoundedRect(x, y, w, 28, 5); g.lineStyle(lineWidth, palette?.accent ?? 0x3fe0d0).strokeRoundedRect(x, y, w, 28, 5); });
      zone.on('pointerout', () => { g.clear(); g.fillStyle(base, 1).fillRoundedRect(x, y, w, 28, 5); g.lineStyle(lineWidth, border).strokeRoundedRect(x, y, w, 28, 5); });
      zone.on('pointerdown', onClick);
      c.add([g, t, zone]);
    } else {
      c.add([g, t]);
    }
    return c;
  }

  showSettings() {
    this.setOverlay('settings');
  }

  showControlsGuide() {
    if (this.gs.busy || this.gs.gameEnded) return;
    this.gs.stopClickPath(); this.gs.clearMoveInput();
    this.setOverlay('none'); this.gs.busy = true;
    createGuideModal(this, [
      ['目的地へ移動', '明るい床をクリック／タップすると自動で移動します。\n連続クリック／タップで停止。矢印キーやスティックでも移動できます。'],
      ['敵へ近づいて攻撃', '敵をクリック／タップすると、近づいて通常攻撃します。\n「持ち物・装備」で武器や防具を比較しましょう。盾は耐久がなくなる前に修理を。'],
      ['スキルと道具', '歩くとスキルがチャージされます。Qキー／右下のボタンで発動できます。\nポーションは道具欄から使用。操作案内は設定からいつでも開けます。'],
      ['お金がたまったらガチャ！', '敵の討伐や宝箱でお金を集めましょう。\nお金がたまったら「ガチャ」をやりましょう！武器や防具を手に入れて、装備を強くできます。']
    ], () => {
      this.gs.busy = false;
      try { localStorage.setItem('chari-dungeon.controls-guide.v2', 'seen'); } catch { /* optional preference */ }
    });
  }
  editCode(value: string) {
    this.codeDigits = value.slice(0, 10);
    this.codeMessage = '';
    this.rebuildOverlay();
  }

  submitCode() {
    const resetSkill = this.codeDigits === '11111111';
    const mode = difficultyFromCode(this.codeDigits);
    const accepted = this.gs.redeemCode(this.codeDigits);
    this.codeDigits = '';
    this.codeMessage = accepted ? '' : 'コードが違います';
    if (accepted && resetSkill) {
      this.codeMessage = 'スキルのクールダウンをリセットしました';
      this.rebuildOverlay();
    } else if (accepted && mode) {
      this.setOverlay('none');
    } else if (accepted) {
      this.catalogCategory = 'all';
      this.catalogPageIndex = 0;
      this.catalogDetail = null;
      this.catalogClaimMessage = '';
      this.setOverlay('itemcatalog');
    } else {
      this.rebuildOverlay();
    }
  }

  handleCodeAndCatalogKey(event: KeyboardEvent): boolean {
    if (this.overlayMode === 'settings') {
      const key = event.key.normalize('NFKC');
      if (/^[0-9]$/.test(key)) {
        event.preventDefault();
        if (!event.repeat) this.editCode(this.codeDigits + key);
      } else if (key === 'Backspace' || key === 'Delete') {
        event.preventDefault();
        this.editCode(key === 'Delete' ? '' : this.codeDigits.slice(0, -1));
      } else if (key === 'Enter') {
        event.preventDefault();
        if (!event.repeat) this.submitCode();
      }
      return true;
    }
    if (!['itemcatalog', 'equipmentcatalog'].includes(this.overlayMode)) return false;
    const key = event.key;
    if (key === 'Escape') {
      event.preventDefault();
      if (this.catalogDetail) { this.catalogDetail = null; this.rebuildOverlay(); }
      else this.setOverlay(this.overlayMode === 'equipmentcatalog' ? 'none' : 'settings');
    } else if (['ArrowLeft', 'ArrowUp', 'PageUp', 'ArrowRight', 'ArrowDown', 'PageDown'].includes(key)) {
      event.preventDefault();
      if (!event.repeat) this.turnCatalogPage(['ArrowLeft', 'ArrowUp', 'PageUp'].includes(key) ? -1 : 1);
    }
    return true;
  }

  turnCatalogPage(delta: number) {
    if (!['itemcatalog', 'equipmentcatalog'].includes(this.overlayMode) || this.catalogDetail) return;
    const next = Phaser.Math.Clamp(this.catalogPageIndex + delta, 0, this.catalogPageCount - 1);
    if (next === this.catalogPageIndex) return;
    this.catalogPageIndex = next;
    this.rebuildOverlay();
  }

  selectCatalogItem(entry: CatalogEntry) {
    if (this.overlayMode === 'equipmentcatalog') {
      if (!this.gs.discoveredEquipment.has(entry.key)) return;
      this.catalogDetail = ITEM_CATALOG.find(item => item.key === entry.key) ?? entry;
      this.rebuildOverlay();
      return;
    }
    const result = this.gs.claimCatalogItem(entry.key, entry.textureKey.startsWith('star_'));
    this.catalogClaimMessage = result.message;
    if (result.status === 'pending') {
      this.setOverlay('equip');
      return;
    }
    this.catalogDetail = ITEM_CATALOG.find(item => item.key === entry.key) ?? entry;
    this.rebuildOverlay();
  }

  buildItemCatalogOverlay(x: number, y: number, w: number, h: number) {
    const equipmentOnly = this.overlayMode === 'equipmentcatalog';
    const addText = (tx: number, ty: number, text: string, size = 14, color = '#dfe7f0', width = w - 40) => {
      const label = this.add.text(tx, ty, text, {
        fontFamily: '"Yu Gothic UI"', fontSize: `${size}px`, color,
        wordWrap: { width, useAdvancedWrap: true }, lineSpacing: 3
      });
      this.overlay.add(label);
      return label;
    };
    const addArt = (entry: CatalogEntry, cx: number, cy: number, size: number) => {
      if (spiritEggElement(entry.key)) {
        const textureKey = 'catalog_spirit_egg_frame';
        if (!this.textures.exists(textureKey)) {
          const texture = this.textures.createCanvas(textureKey, 128, 128)!;
          const ctx = texture.context, gradient = ctx.createLinearGradient(0, 0, 128, 128);
          for (const [stop, color] of [[0,'#ffad92'],[.17,'#efe6a5'],[.34,'#9de4af'],[.56,'#83dbff'],[.75,'#ae9afb'],[1,'#f4a6dc']] as const) gradient.addColorStop(stop,color);
          ctx.beginPath();ctx.moveTo(9,2);ctx.arcTo(126,2,126,126,7);ctx.arcTo(126,126,2,126,7);
          ctx.arcTo(2,126,2,2,7);ctx.arcTo(2,2,126,2,7);ctx.closePath();
          ctx.fillStyle='#172331';ctx.fill();ctx.lineWidth=2.2;ctx.strokeStyle=gradient;ctx.stroke();texture.refresh();
        }
        this.overlay.add(this.add.image(cx,cy,textureKey).setDisplaySize(size+6,size+6).setName('catalog-spirit-egg-frame'));
      }
      const icon = this.add.image(cx, cy, equipmentIconTexture(entry.textureKey,this)).setFlipX(equipmentIconFlipX(entry.textureKey));
      icon.setScale(size / Math.max(icon.width, icon.height));
      this.overlay.add(icon);
      if (entry.category==='weapon' && entry.grade==='SSS') {
        catalogGlow(this,icon,entry.key,entry.textureKey.startsWith('star_'));
      } else if (entry.key === 'w_katana_divine' || !entry.textureKey.startsWith('star_') && ['w_hero_sword', 's_arcadia_guard', 'w_hw_emedral', 's_hw_emerald'].includes(entry.key)) { const aura = new LegendaryAura(this, icon, entry.key.startsWith('w_') ? 'sword' : 'shield'); aura.emerald = entry.key.startsWith('w_hw_') || entry.key.startsWith('s_hw_'); aura.artRotation = icon.texture.key.startsWith('icon_') ? Math.PI / 4 : 0; }
    };
    if (this.catalogDetail) {
      const baseEntry = this.catalogDetail;
      const hasStar = (baseEntry.category === 'weapon' || this.gs.player.onlineEquipmentRules && baseEntry.category !== 'item') && (!equipmentOnly || this.gs.discoveredEquipment.has(starWeaponKey(baseEntry.key)));
      const showStar = hasStar && (this.catalogVariant === 'star' || equipmentOnly && this.catalogVariant !== 'normal');
      const entry = showStar ? {...baseEntry,name:baseEntry.name+'★',textureKey:starWeaponKey(baseEntry.key),description:baseEntry.description+'\n装備中の最大HP +50'} : baseEntry;
      if (showStar) this.overlay.add(this.add.rectangle(x+16,y+88,w-32,h-130,STAR_EQUIPMENT_BACKGROUND).setOrigin(0).setName('star-catalog-background'));
      if (hasStar) {
        for (const [index,variant,label] of [[0,'normal','通常個体'],[1,'star','特殊個体']] as const) {
          this.overlay.add(this.rowButton(x+w-244+index*114,y+50,108,label,showStar ? variant==='star' : variant==='normal',()=>{
            this.catalogVariant=variant;this.rebuildOverlay();
          }));
        }
      }
      this.overlay.add(this.rowButton(x + 16, y + 50, IS_MOBILE ? 96 : 132, IS_MOBILE ? '‹ 一覧' : '‹ 一覧に戻る', false, () => {
        this.catalogDetail = null;
        this.catalogVariant = null;
        this.rebuildOverlay();
      }));
      addArt(entry, x + w / 2, y + 196, IS_MOBILE ? 172 : 200);
      addText(x + 24, y + 320, entry.name, IS_MOBILE ? 21 : 26, '#fff2cb', w - 48);
      addText(x + 24, y + 396, entry.summary, 16, '#58d9d1', w - 48);
      const rareLine = entry.description.split('\n').find(line=>line.startsWith('特殊アイテムのドロップ率'));
      const description = addText(x + 24, y + 432, rareLine ? entry.description.split('\n').filter(line=>line!==rareLine).join('\n') : entry.description, 16, '#dfe7f0', w - 48);
      if (rareLine) addText(x+24,description.y+description.height+6,rareLine,16,'#ff83d9',w-48);
      if (!equipmentOnly) {
        addText(x + 24, y + h - 112, this.catalogClaimMessage, 14, '#fff2cb', w - 48);
        const ownedArmor = !this.gs.player.onlineEquipmentRules && entry.category === 'armor' && this.gs.ownsArmor(entry.key.slice('armor_'.length));
        this.overlay.add(this.rowButton(x + 24, y + h - 74, 168, ownedArmor ? '所持済み' : 'もう1つ取得', true,
          () => this.selectCatalogItem(entry), !ownedArmor));
      }
      addText(x + 24, y + h - 38, '装備の数値は入手時の基本性能です。', 12, '#86a9ad', w - 48);
      return;
    }

    const tabGap = 6;
    const tabs = equipmentOnly ? CATALOG_TABS.filter(tab => tab.key !== 'item') : CATALOG_TABS;
    const tabW = (w - 32 - tabGap * (tabs.length - 1)) / tabs.length;
    tabs.forEach((tab, i) => {
      this.overlay.add(this.rowButton(x + 16 + i * (tabW + tabGap), y + 49, tabW, tab.label,
        this.catalogCategory === tab.key, () => {
          this.catalogCategory = tab.key;
          this.catalogPageIndex = 0;
          this.rebuildOverlay();
        }));
    });
    const columns = IS_MOBILE ? 2 : 3;
    const rows = Math.max(1, Math.floor((h - 164) / 140));
    const page = catalogPage(this.catalogCategory, this.catalogPageIndex, columns * rows, equipmentOnly);
    this.catalogPageIndex = page.page;
    this.catalogPageCount = page.pageCount;
    const total = equipmentOnly ? ITEM_CATALOG.filter(entry => entry.category !== 'item').length : ITEM_CATALOG.length;
    const unlocked = ITEM_CATALOG.filter(entry => entry.category !== 'item' && this.gs.discoveredEquipment.has(entry.key)).length;
    addText(x + 16, y + 87, equipmentOnly ? `開放 ${unlocked} / ${total}種類　入手すると開放` : `${page.total}種類 / 全${total}種類　絵を押すと1個取得`, IS_MOBILE ? 12 : 14, '#86a9ad');
    const gap = 10;
    const cardW = (w - 32 - gap * (columns - 1)) / columns;
    const cardH = (h - 164 - gap * (rows - 1)) / rows;
    page.entries.forEach((entry, index) => {
      const found = !equipmentOnly || this.gs.discoveredEquipment.has(entry.key);
      const hasStar = (entry.category === 'weapon' || this.gs.player.onlineEquipmentRules && entry.category !== 'item') && this.gs.discoveredEquipment.has(starWeaponKey(entry.key));
      const displayEntry = hasStar ? {...entry,name:entry.name+'★',textureKey:starWeaponKey(entry.key)} : entry;
      const px = x + 16 + (index % columns) * (cardW + gap);
      const py = y + 114 + Math.floor(index / columns) * (cardH + gap);
      const color = !found ? 0x465264 : entry.element ? ELEMENT_INFO[entry.element].color : entry.grade ? gradeColor(entry.grade) : this.theme.color;
      const card = this.add.graphics();
      if (hasStar) this.overlay.add(this.add.image(px+cardW/2, py+cardH/2, rubyTexture(this,cardW,cardH)).setDisplaySize(cardW,cardH));
      else card.fillStyle(0x142630).fillRoundedRect(px, py, cardW, cardH, 8);
      card.lineStyle(1, color, .65).strokeRoundedRect(px, py, cardW, cardH, 8);
      this.overlay.add(card);
      if (found) addArt(displayEntry, px + cardW / 2, py + 43, 72);
      else addText(px + cardW / 2, py + 43, "?", 42, "#596579").setOrigin(.5);
      const name = addText(px + 10, py + 85, found ? displayEntry.name : '未入手', IS_MOBILE ? 12 : 15, '#f5ead1', cardW - 20);
      // 長い道具名も省略せず、カード内に収める。
      while (name.height > cardH - 115 && parseInt(name.style.fontSize as string) > 10) {
        name.setFontSize(parseInt(name.style.fontSize as string) - 1);
      }
      addText(px + 10, py + cardH - 22, found ? entry.summary : '???', IS_MOBILE ? 10 : 12,
        `#${color.toString(16).padStart(6, '0')}`, cardW - 20);
      const zone = this.add.zone(px, py, cardW, cardH).setOrigin(0);
      if (found) zone.setInteractive({ useHandCursor: true });
      zone.on('pointerdown', () => {
        this.catalogVariant = null;
        this.selectCatalogItem(entry);
      });
      this.overlay.add(zone);
    });
    const footerY = y + h - 36;
    this.overlay.add(this.rowButton(x + 16, footerY, IS_MOBILE ? 66 : 100, equipmentOnly ? '閉じる' : '設定へ', false, () => this.setOverlay(equipmentOnly ? 'none' : 'settings')));
    this.overlay.add(this.rowButton(x + w / 2 - 76, footerY, 44, '‹', false, () => this.turnCatalogPage(-1), page.page > 0));
    addText(x + w / 2, footerY + 14, `${page.page + 1} / ${page.pageCount}`, 13).setOrigin(.5);
    this.overlay.add(this.rowButton(x + w / 2 + 32, footerY, 44, '›', false, () => this.turnCatalogPage(1), page.page < page.pageCount - 1));
  }

  // ---- 設定オーバーレイ：BGMと効果音（システム音）を別々に調整 ----
  buildSettingsOverlay(x: number, y: number, w: number, h: number) {
    const returnButton = this.rowButton(x + 20, y + h - 36, w - 166, '保存してタイトルへ', true, () => {
      if (this.gs.busy || this.gs.gameEnded) return;
      this.gs.clearMoveInput();
      this.gs.stopClickPath();
      if (!this.gs.saveRun()) return;
      this.gs.scene.stop('UIScene');
      this.gs.scene.start('TitleScene');
    });
    returnButton.setName('settings-return-title');
    this.overlay.add(returnButton);
    this.overlay.add(this.rowButton(x + w - 138, y + h - 36, 118, '操作案内', false, () => this.showControlsGuide()).setName('settings-controls-guide'));
    this.overlay.add(this.add.text(IS_MOBILE ? x + 20 : x + w - 166, IS_MOBILE ? y + h - 120 : y + 18, 'アクセス計測について', {
      fontFamily: '"Yu Gothic UI"', fontSize: '11px', color: '#8de0e4', padding: { x: 4, y: 8 }
    }).setInteractive({ useHandCursor: true }).on('pointerdown', () => {
      window.open('./privacy.html', '_blank', 'noopener,noreferrer');
    }));
    this.overlay.add(addLanguageControl(this,x+w/2,y+h-64,w-40).setName('settings-language'));
    const rows: {
      label: () => string;
      onMinus: () => void;
      onPlus: () => void;
      onToggle: () => void;
      toggleLabel: () => string;
    }[] = [
      {
        label: () => `音楽音量: ${Math.round(Audio.bgmVolume * 100)}%`,
        onMinus: () => Audio.setBgmVolume(Audio.bgmVolume - 0.1),
        onPlus: () => Audio.setBgmVolume(Audio.bgmVolume + 0.1),
        onToggle: () => Audio.toggleBgm(),
        toggleLabel: () => (Audio.bgmOn ? '音楽 入' : '音楽 切')
      },
      {
        label: () => `🔔 効果音音量: ${Math.round(Audio.seVolume * 100)}%`,
        onMinus: () => Audio.setSeVolume(Audio.seVolume - 0.1),
        onPlus: () => Audio.setSeVolume(Audio.seVolume + 0.1),
        onToggle: () => Audio.toggleSe(),
        toggleLabel: () => (Audio.seOn ? '効果音 入' : '効果音 切')
      }
    ];

    let cy = y + 70;
    for (const row of rows) {
      const labelText = this.add.text(x + (IS_MOBILE ? 20 : 30), cy + 4, row.label(), {
        fontFamily: '"Yu Gothic UI"', fontSize: IS_MOBILE ? '15px' : '17px', color: '#dfe7f0'
      });
      this.overlay.add(labelText);

      const mkBtn = (bx: number, by: number, bw: number, text: () => string, onClick: () => void) => {
        const g = this.add.graphics();
        const draw = (c: number) => {
          g.clear();
          g.fillStyle(c, 1).fillRoundedRect(bx, by, bw, 38, 6);
          g.lineStyle(2, 0x3fe0d0).strokeRoundedRect(bx, by, bw, 38, 6);
        };
        draw(this.theme.color);
        const t = this.add.text(bx + bw / 2, by + 19, text(), {
          fontFamily: '"Yu Gothic UI"', fontSize: '17px', color: '#ffffff', fontStyle: 'bold'
        }).setOrigin(0.5);
        const zone = this.add.zone(bx, by, bw, 38).setOrigin(0).setInteractive({ useHandCursor: true });
        zone.on('pointerover', () => draw(0x3f8f88));
        zone.on('pointerout', () => draw(this.theme.color));
        zone.on('pointerdown', () => {
          onClick();
          Audio.playSe('click'); // 変更後の音量で鳴らして確認できる
          labelText.setText(row.label());
          t.setText(text());
        });
        this.overlay.add(this.add.container(0, 0, [g, t, zone]));
      };

      if (IS_MOBILE) {
        const by = cy + 31;
        mkBtn(x + 20, by, 58, () => '－', row.onMinus);
        mkBtn(x + 88, by, 58, () => '＋', row.onPlus);
        mkBtn(x + w - 144, by, 124, row.toggleLabel, row.onToggle);
        cy += 92;
      } else {
        mkBtn(x + 330, cy - 4, 56, () => '－', row.onMinus);
        mkBtn(x + 396, cy - 4, 56, () => '＋', row.onPlus);
        mkBtn(x + 470, cy - 4, 110, row.toggleLabel, row.onToggle);
        cy += 70;
      }
    }

    this.overlay.add(this.add.text(x + (IS_MOBILE ? 20 : 30), cy + 14,
      '音楽と効果音は別々に調整できます。\nコードは下の数字ボタン、またはキーボードから入力できます。', {
      fontFamily: '"Yu Gothic UI"', fontSize: IS_MOBILE ? '11px' : '13px', color: '#8a97ab', lineSpacing: 6,
      wordWrap: { width: w - (IS_MOBILE ? 40 : 60) }
    }));

    const codeY = Math.min(y + h - 252, cy + (IS_MOBILE ? 82 : 88));
    const centerX = x + w / 2;
    this.overlay.add(this.add.text(x + (IS_MOBILE ? 20 : 30), codeY, 'コード入力欄', {
      fontFamily: '"Yu Gothic UI"', fontSize: IS_MOBILE ? '15px' : '17px',
      color: '#58d9d1', fontStyle: 'bold'
    }));

    const displayW = Math.min(w - (IS_MOBILE ? 40 : 60), 420);
    const displayX = centerX - displayW / 2;
    const displayY = codeY + 29;
    const displayBg = this.add.graphics();
    displayBg.fillStyle(0x071317, 1).fillRoundedRect(displayX, displayY, displayW, 38, 7);
    displayBg.lineStyle(1.5, this.theme.color, 1).strokeRoundedRect(displayX, displayY, displayW, 38, 7);
    const displayText = this.add.text(centerX, displayY + 19, this.codeDigits || 'コードを入力', {
      fontFamily: 'Consolas, monospace', fontSize: '18px', color: this.codeDigits ? '#ffffff' : '#63787b',
      letterSpacing: 5
    }).setOrigin(0.5).setName('settings-code-digits');
    this.overlay.add([displayBg, displayText]);

    const buttonW = IS_MOBILE ? 58 : 54;
    const buttonH = 34;
    const gap = 6;
    const gridW = buttonW * 5 + gap * 4;
    const gridX = centerX - gridW / 2;
    const gridY = displayY + 48;
    const codeButton = (bx: number, by: number, bw: number, label: string, onClick: () => void, accent = false) => {
      const g = this.add.graphics();
      const draw = (hover: boolean) => {
        g.clear();
        g.fillStyle(hover ? 0x315957 : accent ? 0x49361d : 0x25121e, 1).fillRoundedRect(bx, by, bw, buttonH, 6);
        g.lineStyle(1.5, accent ? this.theme.color : 0x3f8f88, 1).strokeRoundedRect(bx, by, bw, buttonH, 6);
      };
      draw(false);
      const text = this.add.text(bx + bw / 2, by + buttonH / 2, label, {
        fontFamily: '"Yu Gothic UI"', fontSize: '16px', color: '#ffffff', fontStyle: 'bold'
      }).setOrigin(0.5);
      const zone = this.add.zone(bx, by, bw, buttonH).setOrigin(0).setInteractive({ useHandCursor: true });
      zone.on('pointerover', () => draw(true));
      zone.on('pointerout', () => draw(false));
      zone.on('pointerdown', () => { Audio.playSe('click'); onClick(); });
      this.overlay.add([g, text, zone]);
    };

    [1, 2, 3, 4, 5, 6, 7, 8, 9, 0].forEach((digit, index) => {
      const row = Math.floor(index / 5);
      const col = index % 5;
      codeButton(gridX + col * (buttonW + gap), gridY + row * (buttonH + gap), buttonW, String(digit), () => {
        this.editCode(this.codeDigits + String(digit));
      });
    });

    const actionY = gridY + (buttonH + gap) * 2 + 4;
    codeButton(centerX - 136, actionY, 126, '消去', () => this.editCode(''));
    codeButton(centerX + 10, actionY, 126, '入力', () => this.submitCode(), true);
    const messageText = this.add.text(centerX, actionY + 43, this.codeMessage, {
      fontFamily: '"Yu Gothic UI"', fontSize: '13px', color: '#ff7777', fontStyle: 'bold'
    }).setOrigin(0.5);
    messageText.setName('settings-code-message');this.overlay.add(messageText);
  }
}
