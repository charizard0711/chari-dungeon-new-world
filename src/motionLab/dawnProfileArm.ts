export type ProfileArmArt = { upper: HTMLCanvasElement; forearm: HTMLCanvasElement; fist: HTMLCanvasElement };
export const DAWN_PROFILE_ARM_PATH = '/assets/characters/wardrobe-v5/dawn-profile-arm-v2.png';

let art: Record<'left' | 'right', ProfileArmArt> | undefined;

/** The atlas is cut once. Each plate runs down from its proximal joint. */
export function dawnProfileArmArt(image: HTMLImageElement) {
  if (art) return art;
  const width = image.width / 3;
  const height = image.height;
  const piece = (column: number, mirror: boolean) => {
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const g = canvas.getContext('2d')!;
    if (mirror) {
      g.translate(width, 0);
      g.scale(-1, 1);
    }
    g.drawImage(image, column * width, 0, width, height, 0, 0, width, height);
    return canvas;
  };
  const facing = (mirror: boolean): ProfileArmArt => ({
    upper: piece(0, mirror), forearm: piece(1, mirror), fist: piece(2, mirror),
  });
  art = { left: facing(true), right: facing(false) };
  return art;
}
