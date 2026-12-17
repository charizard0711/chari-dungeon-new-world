export function createRenderer(
  canvas: HTMLCanvasElement,
  art: Record<string, HTMLImageElement>,
): (pattern: number, clock: number, mode: number, reveal: number, grade: string, shiftTime: number) => void;
