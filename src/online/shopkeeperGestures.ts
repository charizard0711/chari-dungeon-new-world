type GestureZone = [x: number, y: number, rx: number, ry: number, dx: number, dy: number];

export type ShopGesture = {
  crop: readonly [number, number, number, number];
  zones: readonly GestureZone[];
  draw?: (g: CanvasRenderingContext2D, amount: number, progress: number) => void;
};

// Source-pixel coordinates on the moonlit kiosk sprites.
export const SHOP_GESTURES = {
 barber:{crop:[488,705,134,210],zones:[[554,818,63,93,-7,-17]]},
 lottery:{crop:[548,550,184,279],zones:[[622,683,78,118,9,-23]]},
 estate:{crop:[543,670,222,244],zones:[[660,811,90,70,-9,9]]},
 housing_booth:{crop:[209,225,122,114],zones:[[285,283,43,46,-6,-5]]},
} satisfies Record<string,ShopGesture>;
export type Shopkeeper=keyof typeof SHOP_GESTURES;
