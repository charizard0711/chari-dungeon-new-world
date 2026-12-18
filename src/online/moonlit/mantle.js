// Chest-relative dimensions in the same 300-unit guide as the painted cels.
export function drawMantle(c, suit, q, profile, ms, action, phase) {
  const part = suit.mantle;
  if (!part || (q.rest && q.cel >= 9)) return;
  const wings = suit.mantleGrade === 'SSS';
  const [x, y] = q.chest;
  const sway = Math.sin(ms * 0.0035 + q.cel * 0.32);
  const height = 47 - y - 19;
  c.save();
  c.translate(x - (profile ? 26 : 0), y - (wings ? 0 : 47));
  if (wings) {
    const span = profile ? 144 : 276;
    c.translate(profile ? -55 : 0, 0);
    // Pivot each side around the central jewel. Keep the two inner edges aligned.
    const walk = action === 'walk';
    const beat = ms * (walk ? 0.0076 : 0.0062);
    const lift = 0.235 * Math.sin(beat) + 0.045 * Math.sin(beat * 2 - 0.6);
    const spread = 0.945 + 0.075 * Math.sin(beat - 0.85);
    const half = part.image.width / 2;
    for (const side of [-1, 1]) {
      c.save();
      c.transform(spread, -side * lift, 0, 1, 0, 0);
      c.drawImage(part.image, side < 0 ? 0 : half, 0, half, part.image.height,
        side < 0 ? -span / 2 : 0, -90, span / 2, 190);
      c.restore();
    }
  } else {
    const width = ((height * part.image.width) / part.image.height) * (profile ? 0.46 : 1);
    c.transform(1, 0, (profile ? -0.26 : 0) + 0.032 * sway, 1, 0, 0);
    c.drawImage(part.image, -width * 0.5, 0, width, height);
  }
  c.restore();
}

// Use the registered undersuit to replace the diagonal scarf and hanging
// panels on the shared north-facing armor sheet. Keep the pauldrons & hands.
export function fitBack(out, skin, w, h, rect, m, pal, scale, female, gloves, id, boot) {
  const [ax, ay, bx, by, , , cx, cy] = m;
  const cloth = pal[1] || pal[2],
    trim = pal[3];
  for (let v = 0; v < h; v++) {
    const y = (v + rect[1] - cy) * scale;
    if (y < -41 || y > 138) continue;
    for (let u = 0; u < w; u++) {
      const j = (v * w + u) * 4,
        px = u + rect[0],
        py = v + rect[1];
      const dx = (px - cx) * scale,
        x = Math.abs(dx);
      const hand = Math.min((px - ax) ** 2 + (py - ay) ** 2, (px - bx) ** 2 + (py - by) ** 2) < 300;
      if (hand) {
        if (!gloves) out.set(skin.subarray(j, j + 4), j);
        else {
          const ramp = pal[5] || cloth;
          const k = Math.floor(8 + skin[j + 1] * 0.54) * 3;
          for (let ch = 0; ch < 3; ch++) out[j + ch] = ramp ? ramp[k + ch] : skin[j + 1] * 0.33;
          out[j + 3] = skin[j + 3];
        }
        continue;
      }
      if (y > 72 && boot?.(px, py) && out[j + 3] && skin[j + 3]) continue;
      if (y > 99 || (id >= 8 && y > 44)) {
        if (y > 99 && boot?.(px, py)) continue;
        if (boot && id >= 8 && y > 77 && skin[j + 3] && skin[j] > skin[j + 2] * 1.22) {
          const k = Math.floor(skin[j + 1] * 0.44) * 3;
          for (let ch = 0; ch < 3; ch++) out[j + ch] = pal[6] ? pal[6][k + ch] : skin[j + 1] * 0.28;
          out[j + 3] = skin[j + 3];
          continue;
        }
        out.set(skin.subarray(j, j + 4), j);
        continue;
      }
      const waist = female ? 27 : 30;
      const width = waist + Math.max(0, 28 - y) * 0.21;
      if (y < -8 && x > width) continue;
      const arm = x > width && skin[j + 3] && y >= -8 && (y <= 47 || x > 47);
      if (!skin[j + 3]) {
        if (y > 0 && !(id >= 8 && x > width + 9 && y < 22)) out[j + 3] = 0;
        continue;
      }
      if (y > 47 && x < 51 && !arm) {
        out.set(skin.subarray(j, j + 4), j);
        continue;
      }
      if (arm) {
        if (id >= 8 && x > width + 6 && out[j + 3] > 100) continue;
        if (x > width + 9 && dx < 0 && out[j + 3] > 128 && y < 35) continue;
        const ramp = pal[2] || cloth;
        const k = Math.floor(12 + skin[j + 1] * 0.49 + 9 * Math.cos(dx * 0.38)) * 3;
        for (let ch = 0; ch < 3; ch++) out[j + ch] = ramp ? ramp[k + ch] : skin[j + 1] * 0.32;
        out[j + 3] = skin[j + 3];
        continue;
      }
      if (y > 47 || x > width + 3) continue;
      out[j + 3] = skin[j + 3];
      if ((y < -30 && x > 26) || (female && y < -21)) continue;
      const belt = y > 36;
      const seam = x < 1.1 || Math.abs(x - width * 0.77) < 1 || Math.abs(y + 24 - x * 0.42) < 1.3;
      const light = 74 + 19 * Math.cos(dx * 0.12) + 9 * Math.sin(y * 0.14) + skin[j + 1] * 0.11;
      const lum = Math.floor(belt ? (y < 38 || y > 45 || x < 7 ? 155 : 50) : seam ? 45 : light);
      const ramp = belt ? trim : cloth;
      for (let k = 0; k < 3; k++) out[j + k] = ramp ? ramp[lum * 3 + k] : lum * [0.54, 0.43, 0.76][k];
    }
  }
}
