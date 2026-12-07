import type Phaser from 'phaser';

export const STANDALONE_NPC_GESTURE_KEY = 'online_npc_standalone_gestures_v1';
export const STANDALONE_NPC_GESTURE_FRAMES = {
  leaf: { softNod: 0, nod: 1, regrip: 2 },
  mira: { glanceLeft: 3, glanceRight: 4, settle: 5 },
} as const;

const cell = 128;
type Point = readonly [number, number];
type Section = readonly Point[];

// All sections are registered in coordinates local to the current town NPC atlas.
const leafHead: Section = [[44,3],[89,3],[89,25],[84,31],[79,37],[65,39],[54,37],[48,32],[44,26]];
const leafStaff: Section = [[30,22],[46,22],[48,34],[44,43],[43,52],[33,52],[33,43],[29,36]];
const leafFingers: Section = [[34,53],[44,53],[45,57],[42,60],[34,60],[33,57]];
const miraHead: Section = [[42,3],[88,3],[88,29],[80,33],[74,33],[69,38],[62,39],[55,36],[51,35],[45,36],[42,29]];
const miraHeadLeft: Section = [[45,2],[86,2],[88,31],[81,35],[72,35],[67,37],[57,38],[50,33],[45,27]];
const miraHeadRight: Section = [[40,2],[83,2],[83,32],[76,37],[67,37],[61,36],[55,35],[48,37],[41,32]];

function trace(g: CanvasRenderingContext2D, section: Section) {
  g.beginPath();
  g.moveTo(...section[0]);
  for (const [x, y] of section.slice(1)) g.lineTo(x, y);
  g.closePath();
}

function erase(g: CanvasRenderingContext2D, section: Section) {
  g.save();
  g.globalCompositeOperation = 'destination-out';
  trace(g, section);
  g.fill();
  g.restore();
}

function paintFrame(g: CanvasRenderingContext2D, sheet: CanvasImageSource, frame: number) {
  g.drawImage(sheet, frame % 4 * cell, Math.floor(frame / 4) * cell, cell, cell, 0, 0, cell, cell);
}

function paintSection(g: CanvasRenderingContext2D, sheet: CanvasImageSource, frame: number, section: Section) {
  trace(g, section);
  g.clip();
  paintFrame(g, sheet, frame);
}

function leafNod(g: CanvasRenderingContext2D, sheet: CanvasImageSource, height: number) {
  erase(g, leafHead);
  g.save();
  g.translate(0, 39 * (1 - height) + .6);
  g.scale(1, height);
  paintSection(g, sheet, 0, leafHead);
  g.restore();
}

function leafRegrip(g: CanvasRenderingContext2D, sheet: CanvasImageSource) {
  erase(g, leafStaff);
  g.save();
  g.transform(1, 0, -.073, 1, 52 * .073, 0);
  paintSection(g, sheet, 0, leafStaff);
  g.restore();
  // Preserve the hidden part of the shaft behind the hand at the new grasp.
  g.save();
  g.translate(0, -1);
  paintSection(g, sheet, 0, leafFingers);
  g.restore();
}

function miraGlance(g: CanvasRenderingContext2D, sheet: CanvasImageSource, toLeft: boolean) {
  erase(g, miraHead);
  g.save();
  g.translate(toLeft ? 1 : 3, 0);
  paintSection(g, sheet, toLeft ? 5 : 6, toLeft ? miraHeadLeft : miraHeadRight);
  g.restore();
}

function miraSettle(g: CanvasRenderingContext2D, sheet: CanvasImageSource) {
  erase(g, miraHead);
  g.save();
  g.translate(64, 37);
  g.rotate(.057);
  g.translate(-64, -36);
  paintSection(g, sheet, 4, miraHead);
  g.restore();
}

/** Compose the six small idle poses once per texture manager. */
export function registerStandaloneNpcGestures(textures: Phaser.Textures.TextureManager, sourceKey: string) {
  if (textures.exists(STANDALONE_NPC_GESTURE_KEY)) return true;
  if (!textures.exists(sourceKey)) return false;
  const sheet = textures.get(sourceKey).getSourceImage();
  if (!(sheet instanceof HTMLImageElement || sheet instanceof HTMLCanvasElement)) return false;
  if (sheet.width !== cell * 4 || sheet.height !== cell * 2) return false;

  const texture = textures.createCanvas(STANDALONE_NPC_GESTURE_KEY, cell * 3, cell * 2);
  if (!texture) return false;
  const g = texture.context;
  g.imageSmoothingEnabled = false;
  const poses = [
    () => leafNod(g, sheet, .965), () => leafNod(g, sheet, .925), () => leafRegrip(g, sheet),
    () => miraGlance(g, sheet, true), () => miraGlance(g, sheet, false), () => miraSettle(g, sheet),
  ];
  for (const [frame, pose] of poses.entries()) {
    const x = frame % 3 * cell;
    const y = Math.floor(frame / 3) * cell;
    g.save();
    g.translate(x, y);
    paintFrame(g, sheet, frame < 3 ? 0 : 4);
    pose();
    g.restore();
    texture.add(frame, 0, x, y, cell, cell);
  }
  texture.refresh();
  return true;
}
