import { gradeColor } from '../data';
import type { EquipmentGrade } from '../types';
import './gachaPresentation.css';
export interface GachaPrize {
  name: string;
  grade: EquipmentGrade;
  starred: boolean;
  normalIconUrl?: string;
  icon: HTMLElement;
}
export const shiftTime = 2.1;
const machine = 'assets/online/gacha-cinema-v1.webp';
function load(src: string) {
  const image = new Image();
  image.src = src;
  return image.decode().then(() => image);
}

// Select a cosmetic cue only after the server has granted the equipment.
export function chooseOmen(grade: EquipmentGrade, roll = Math.random()) {
  const count = grade === 'SSS' ? 5 : grade === 'SS' ? 4 : grade === 'S' ? 2 : 0;
  return count && roll < 0.3 ? 1 + Math.floor((roll * count) / 0.3) : 0;
}
export function createGachaPresentation(onPhase?: (value: string) => void) {
  const element = document.createElement('div');
  element.className = 'town-gacha-stage';
  element.dataset.phase = 'idle';
  element.innerHTML = `<img class="gacha-machine" src="${machine}" alt="魔法のガチャ">
 <canvas hidden aria-hidden="true"></canvas>
 <div class="gacha-prize"><span class="gacha-prize-grade"></span><div class="gacha-prize-icon"></div><strong class="gacha-prize-name"></strong></div>
 <p class="gacha-caption" role="status">運命のカプセルを、ひとつ。</p>`;
  const canvas = element.querySelector('canvas')!;
  const caption = element.querySelector('p')!;
  const phase = (value: string, message = '') => {
    element.dataset.phase = value;
    caption.textContent = message;
    onPhase?.(value);
  };
  // Warm only the common art on opening the shop. No playback while idle.
  const common = Promise.all([
    import('./gachaCinema.js'),
    load('assets/ui/gacha-v2/shrine.webp'),
    load(machine),
  ]).catch(() => null);
  let running = false,
    disposed = false,
    skipped = false,
    wake: (() => void) | undefined;
  function skip() {
    if (!running || skipped) return;
    skipped = true;
    onPhase?.('skip');
    wake?.();
  }
  async function playMovie(result: GachaPrize) {
    const grade = result.grade.toLowerCase(),
      id = chooseOmen(result.grade);
    const mode = grade === 'sss' ? 2 : grade === 'ss' ? 1 : 0;
    const reveal = [4.05, 5.4, 6.55][mode];
    const opening = reveal + (id === 5 ? 2.9 : 0);
    const art: Record<string, HTMLImageElement> = {};
    const parts = new Set([grade + 'closed', grade + 'top', grade + 'bottom']);
    if (mode) parts.add('bclosed');
    if (id === 3) parts.add('sssclosed');
    const ready = Promise.all([
      common,
      result.starred && result.normalIconUrl
        ? load(result.normalIconUrl)
            .then((image) => {
              art.normal = image;
            })
            .catch(() => {})
        : undefined,
      ...Array.from(parts, async (key) => {
        const file = key.replace(/(closed|top|bottom)$/, '-$1');
        art[key] = await load('assets/online/exploration-v3/capsule-' + file + '.webp');
      }),
    ])
      .then(([base]) => base)
      .catch(() => null);
    let timer = 0;
    const cancel = new Promise<null>((resolve) => {
      wake = () => resolve(null);
      timer = window.setTimeout(wake, 2200);
    });
    const base = await Promise.race([ready, cancel]);
    clearTimeout(timer);
    wake = undefined;
    if (!base || skipped || disposed) return;
    const [module, temple, machineImage] = base;
    art.temple = temple;
    art.machine = machineImage;
    const prizeImage = result.icon.querySelector('img');
    if (prizeImage) art.prize = prizeImage;
    const shift = !!(art.normal && prizeImage && prizeImage.src !== art.normal.src);
    if (!shift) delete art.normal;
    const duration = shift ? shiftTime + 1.45 : 1.25;
    let shifted = false;
    canvas.width = element.clientWidth < 440 ? 768 : 1024;
    canvas.height = (canvas.width * 9) / 16;
    const draw = module.createRenderer(canvas, art);
    canvas.hidden = false;
    await new Promise<void>((resolve) => {
      let raf = 0,
        last = -1,
        drop = false,
        opened = false;
      const start = performance.now();
      const stop = () => {
        cancelAnimationFrame(raf);
        clearTimeout(timer);
        wake = undefined;
        resolve();
      };
      wake = stop;
      timer = window.setTimeout(stop, (opening + duration + 0.8) * 1000);
      function tick(now: number) {
        const t = (now - start) / 1000;
        if (disposed || skipped || document.hidden) {
          stop();
          return;
        }
        if (now - last >= 31 || last === -1) {
          last = now;
          try {
            if (!drop && t >= 1.38) {
              drop = true;
              phase('drop');
            }
            if (!opened && t >= opening) {
              opened = true;
              phase('opening');
            }
            if (shift && !shifted && t >= opening + shiftTime && prizeImage?.naturalWidth) {
              shifted = true;
              phase('variant');
            }
            draw(id, t, mode, reveal, grade, shiftTime);
          } catch {
            stop();
            return;
          }
        }
        if (t >= opening + (art.prize?.naturalWidth ? duration : 0.48)) stop();
        else raf = requestAnimationFrame(tick);
      }
      phase(id === 1 ? 'silent' : 'spinning');
      tick(start);
    });
  }
  function releaseCanvas() {
    canvas.hidden = true;
    canvas.width = canvas.height = 0;
  }
  return {
    element,
    get running() {
      return running;
    },
    skip,
    dispose() {
      disposed = true;
      skip();
      releaseCanvas();
    },
    async play(request: () => Promise<GachaPrize>) {
      if (running || disposed) return;
      running = true;
      skipped = false;
      phase('waiting', '抽選中…');
      try {
        const prize = await request();
        if (disposed) return;
        element.dataset.grade = prize.grade;
        element.dataset.rare = String(['S', 'SS', 'SSS'].includes(prize.grade) || prize.starred);
        element.style.setProperty(
          '--prize-color',
          '#' + gradeColor(prize.grade).toString(16).padStart(6, '0'),
        );
        element.querySelector('.gacha-prize-grade')!.textContent = prize.grade;
        element.querySelector('.gacha-prize-name')!.textContent =
          prize.name + (prize.starred ? ' 色違い' : '');
        element.querySelector('.gacha-prize-icon')!.replaceChildren(prize.icon);
        if (!skipped && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
          try {
            await playMovie(prize);
          } catch {
            /* Always show a granted item even if graphics are unavailable. */
          }
        }
        if (disposed) return;
        phase('reveal', '新しい装備を獲得しました');
        return prize;
      } catch (error) {
        if (!disposed) phase('idle', '抽選できませんでした。');
        throw error;
      } finally {
        running = false;
        releaseCanvas();
      }
    },
  };
}
