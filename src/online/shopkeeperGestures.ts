type GestureZone = [x: number, y: number, rx: number, ry: number, dx: number, dy: number];

export type ShopGesture = {
  crop: readonly [number, number, number, number];
  zones: readonly GestureZone[];
  draw?: (g: CanvasRenderingContext2D, amount: number, progress: number) => void;
};

type Point = readonly [number, number];

function polygon(g: CanvasRenderingContext2D, color: string, points: readonly Point[]) {
  g.beginPath();
  g.moveTo(...points[0]);
  for (let index = 1; index < points.length; index++) g.lineTo(...points[index]);
  g.closePath();
  g.fillStyle = color;
  g.fill();
}

function line(g: CanvasRenderingContext2D, color: string, width: number, start: Point, end: Point) {
  g.beginPath();
  g.moveTo(...start);
  g.lineTo(...end);
  g.strokeStyle = color;
  g.lineWidth = width;
  g.stroke();
}

const reveal = (amount: number) => Math.min(1, Math.max(0, (amount - .12) / .38));

// Match the painted towels, tickets, quill and teal trim already in the respective booths.
function barberTools(g: CanvasRenderingContext2D, amount: number, progress: number) {
  const opacity = reveal(amount);
  if (opacity <= 0) return;
  const wipe = Math.sin(progress * Math.PI * 4) * amount;
  g.save();
  g.globalAlpha *= opacity;
  g.translate(613 - 9 * amount + 5 * wipe, 903 - 25 * amount);
  g.rotate(.14 * wipe - .25);
  polygon(g, '#4a3343', [[-16, -6], [9, -10], [17, 2], [6, 16], [-13, 12]]);
  polygon(g, '#deb49f', [[-15, -7], [8, -12], [15, 0], [5, 13], [-12, 10]]);
  polygon(g, '#f9d9c1', [[-14, -6], [8, -11], [13, -2], [0, 4]]);
  line(g, '#a37565', 1.4, [-11, 8], [5, 11]);

  g.translate(27 - 4 * wipe, 1);
  g.rotate(.18 * wipe);
  g.lineCap = 'round';
  line(g, '#4c3c36', 5.2, [-24, -11], [4, 1]);
  line(g, '#a3a5b9', 2.9, [-24, -11], [4, 1]);
  line(g, '#f4e6c7', 1.1, [-22, -12], [2, -1]);
  line(g, '#a5a4a2', 2.3, [-21, -4], [4, 1]);
  for (const y of [-2, 5]) {
    g.beginPath();
    g.ellipse(8, y, 5.3, 3.7, y * .08, 0, Math.PI * 2);
    g.strokeStyle = '#8c583c';
    g.lineWidth = 3.3;
    g.stroke();
    g.strokeStyle = '#f2be64';
    g.lineWidth = 1.6;
    g.stroke();
  }
  g.restore();
}

function lotteryTicket(g: CanvasRenderingContext2D, amount: number, progress: number) {
  const opacity = reveal(amount);
  if (opacity <= 0) return;
  g.save();
  g.globalAlpha *= opacity;
  g.translate(650 - 27 * amount, 865 + 12 * amount);
  g.rotate((.3 - .22 * amount) * (1 - progress * .35));
  polygon(g, '#724331', [[-19, -10], [18, -10], [21, 9], [-17, 11]]);
  polygon(g, '#fdecb4', [[-19, -11], [17, -12], [19, 7], [-17, 8]]);
  line(g, '#983124', 1.6, [-14, -9], [-12, 6]);
  line(g, '#983124', 1.6, [12, -10], [14, 5]);
  line(g, '#bf8357', 1.4, [-8, -3], [8, -3]);
  line(g, '#c59161', 1.2, [-7, 1], [5, 1]);
  g.restore();
}

function signDeed(g: CanvasRenderingContext2D, amount: number, progress: number) {
  const opacity = reveal(amount);
  if (opacity <= 0) return;
  const writing = 5 * Math.sin(progress * Math.PI * 5) * amount;
  g.save();
  g.globalAlpha *= opacity;
  g.translate(625 + 16 * amount + writing, 873 + 21 * amount);
  g.rotate(.13 * writing / 5);
  line(g, '#5d4233', 4, [-4, 8], [12, -22]);
  polygon(g, '#a67e5f', [[1, -4], [1, -24], [17, -39], [16, -22], [10, -11]]);
  polygon(g, '#f7e7c4', [[3, -6], [4, -23], [16, -36], [15, -23], [9, -12]]);
  line(g, '#7c5b48', 1.1, [1, -5], [13, -27]);
  g.restore();
}

function nudgeProduct(g: CanvasRenderingContext2D, amount: number, progress: number) {
  const opacity = reveal(amount);
  if (opacity <= 0) return;
  g.save();
  g.globalAlpha *= opacity;
  g.translate(296 - 11 * amount, 337 - 9 * amount);
  g.rotate(.19 * Math.sin(progress * Math.PI * 2) * amount - .1);
  polygon(g, '#39241c', [[-9, -6], [7, -6], [10, 2], [9, 7], [-8, 7], [-10, 4]]);
  polygon(g, '#b58045', [[-8, 1], [9, 1], [9, 5], [-8, 5]]);
  polygon(g, '#233b37', [[-9, -7], [7, -7], [9, 1], [-8, 2]]);
  line(g, '#967245', 1, [-7, -6], [-6, .5]);
  line(g, '#dab347', 1, [-4, -3], [4, -3]);
  g.restore();
}

// All values are in the original kiosk artwork. Only hands and cuffs leave their idle positions.
export const SHOP_GESTURES = {
  barber: {
    crop: [543, 814, 167, 121],
    zones: [[606, 882, 43, 33, -9, -19], [653, 881, 36, 33, 10, -15]],
    draw: barberTools,
  },
  lottery: {
    crop: [576, 784, 144, 137],
    zones: [[657, 839, 36, 37, -23, 12], [687, 813, 19, 21, -7, 5]],
    draw: lotteryTicket,
  },
  estate: {
    crop: [538, 788, 193, 158],
    zones: [[628, 851, 51, 33, 13, 14], [672, 842, 41, 34, 6, 11]],
    draw: signDeed,
  },
  housing_booth: {
    crop: [238, 275, 81, 86],
    zones: [[291, 316, 17, 15, -8, -6], [279, 302, 26, 21, -5, -3]],
    draw: nudgeProduct,
  },
} satisfies Record<string, ShopGesture>;

export type Shopkeeper = keyof typeof SHOP_GESTURES;
