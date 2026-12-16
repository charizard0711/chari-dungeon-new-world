// ========================================================================
// オーディオマネージャー
// - BGMと効果音(システム音)の音量・ミュートを別々に管理
// - 本物の音源ファイルが読み込めていればそれを、無ければ仮チップチューンを使用
// - Phaser の sound マネージャー(ゲーム全体で共有)経由で再生
// ========================================================================
import Phaser from 'phaser';
import { BGM_DEFS, SE_DEFS, FILE_BGM_NAMES, BgmName, SeName } from './config';
import { renderBgm, renderSe } from './synth';

const transientAudioKeys: ReadonlySet<string> = new Set(FILE_BGM_NAMES.map(name => BGM_DEFS[name].key));

class AudioManagerImpl {
  private game: Phaser.Game | null = null;
  private currentBgm: Phaser.Sound.BaseSound | null = null;
  private currentName: BgmName | null = null;
  private preloaded?:{key:string};
  private pendingAudio = new Map<string, Promise<boolean>>();

  bgmVolume = 0.2;  // 初期音量20%
  seVolume = 0.2;   // 初期音量20%
  bgmOn = true;
  seOn = true;

  init(game: Phaser.Game) {
    if (new URLSearchParams(location.search).get('mute') === '1') {
      this.bgmOn = false;
      this.seOn = false;
    }
    if (this.game) return;
    this.game = game;
    // ブラウザの自動再生制限：最初のクリック/キー入力で解除されたら
    // 再生中のはずのBGMをかけ直す
    const sm = game.sound;
    if ((sm as any).locked) {
      sm.once(Phaser.Sound.Events.UNLOCKED, () => {
        const name = this.currentName;
        this.currentName = null;
        this.stopBgmSound();
        if (name) this.playBgm(name);
      });
    }
  }

  // 全効果音を先に合成してキャッシュしておく（初回再生の遅延防止）
  preloadSynthSe() {
    for (const name of Object.keys(SE_DEFS) as SeName[]) {
      void this.ensure(SE_DEFS[name].key, () => renderSe(name));
    }
  }

  // キャッシュに無ければ仮音源を合成して登録
  private ensure(key: string, make: () => Promise<AudioBuffer>): Promise<boolean> {
    if (!this.game) return Promise.resolve(false);
    if (this.game.cache.audio.exists(key)) return Promise.resolve(true);
    const pending = this.pendingAudio.get(key);
    if (pending) return pending;
    const request = this.makeAudio(key, make).finally(() => this.pendingAudio.delete(key));
    this.pendingAudio.set(key, request);
    return request;
  }

  private async makeAudio(key: string, make: () => Promise<AudioBuffer>): Promise<boolean> {
    if (!this.game) return false;
    if (this.game.cache.audio.exists(key)) return true;
    try {
      const buf = await make();
      // 非同期中に他所で登録済みになっていたら二重登録しない
      if (!this.game.cache.audio.exists(key)) this.game.cache.audio.add(key, buf);
      return true;
    } catch (e) {
      console.warn('音源生成に失敗:', key, e);
      return false;
    }
  }

  private async makeBgm(name: BgmName): Promise<AudioBuffer> {
    if (FILE_BGM_NAMES.includes(name) && this.game?.sound instanceof Phaser.Sound.WebAudioSoundManager) {
      try {
        const response = await fetch(BGM_DEFS[name].path);
        if (!response.ok) throw new Error(`BGM HTTP ${response.status}`);
        return await this.game.sound.context.decodeAudioData(await response.arrayBuffer());
      } catch (error) {
        console.warn('BGM読み込み失敗。内蔵音源を使用:', name, error);
      }
    }
    return renderBgm(name);
  }

  preloadBgm(name: BgmName) {
    if (!this.game || this.game.config.audio.noAudio) return;
    const key = BGM_DEFS[name].key;
    const lease = this.preloaded = {key};
    const discardIfUnused = () => {
      if (this.preloaded?.key !== key && this.currentBgm?.key !== key && this.currentName !== name)
        this.game?.cache.audio.remove(key);
    };
    void this.ensure(key, () => this.makeBgm(name)).then(discardIfUnused);
    return () => {
      if (this.preloaded === lease) this.preloaded = undefined;
      discardIfUnused();
    };
  }

  async playBgm(name: BgmName) {
    if (!this.game || this.game.config.audio.noAudio) return;
    if (this.currentName === name && this.currentBgm?.key === BGM_DEFS[name].key && this.currentBgm.isPlaying) return;
    const def = BGM_DEFS[name];
    this.currentName = name;
    const ok = await this.ensure(def.key, () => this.makeBgm(name));
    if (!ok) return;
    if (this.currentName !== name) {
      if (transientAudioKeys.has(def.key) && this.currentBgm?.key !== def.key && this.preloaded?.key !== def.key) this.game.cache.audio.remove(def.key);
      return;
    }
    if (this.currentBgm?.key === def.key && this.currentBgm.isPlaying) return;
    this.stopBgmSound(def.key);
    const snd = this.game.sound.add(def.key, {
      loop: def.loop ?? true,
      volume: this.bgmOn ? def.volume * this.bgmVolume : 0
    });
    this.currentBgm = snd;
    snd.play();
  }

  stopBgm() {
    this.currentName = null;
    this.stopBgmSound();
  }

  private stopBgmSound(nextKey?: string) {
    if (!this.currentBgm) return;
    const key = this.currentBgm.key;
    this.currentBgm.stop();
    this.currentBgm.destroy();
    this.currentBgm = null;
    // The title and longer floor tracks can be decoded again from the browser cache on reentry.
    if (key !== nextKey && this.preloaded?.key !== key && transientAudioKeys.has(key)) this.game?.cache.audio.remove(key);
  }

  async playSe(name: SeName) {
    if (!this.game || !this.seOn) return;
    const def = SE_DEFS[name];
    const ok = await this.ensure(def.key, () => renderSe(name));
    if (ok) this.game.sound.play(def.key, { volume: def.volume * this.seVolume });
  }

  // ---- 音量・ミュート操作（設定画面から呼ばれる）----
  setBgmVolume(v: number) {
    this.bgmVolume = Phaser.Math.Clamp(v, 0, 1);
    this.applyBgmVolume();
  }

  setSeVolume(v: number) {
    this.seVolume = Phaser.Math.Clamp(v, 0, 1);
  }

  toggleBgm() {
    this.bgmOn = !this.bgmOn;
    this.applyBgmVolume();
  }

  toggleSe() {
    this.seOn = !this.seOn;
  }

  private applyBgmVolume() {
    if (this.currentBgm && this.currentName) {
      const def = BGM_DEFS[this.currentName];
      (this.currentBgm as Phaser.Sound.WebAudioSound).setVolume(
        this.bgmOn ? def.volume * this.bgmVolume : 0
      );
    }
  }
}

// シングルトン
export const Audio = new AudioManagerImpl();
