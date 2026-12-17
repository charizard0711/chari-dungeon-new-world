// Rendering only. No reward logic or persistent image cache.
export function createRenderer(cv, art) {
  const c = cv.getContext('2d', { alpha: false }),
    PI = Math.PI,
    T = PI * 2,
    { sin, cos, exp, pow } = Math;
  if (!c) throw Error('Canvas unavailable');
  const clamp = (x) => Math.max(0, Math.min(1, x)),
    ease = (x) => {
      x = clamp(x);
      return x * x * (3 - 2 * x);
    },
    out = (x) => 1 - (1 - clamp(x)) ** 4;
  let seed = 28;
  function rand() {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  }
  const dust = Array.from({ length: 210 }, () => [rand(), rand(), rand(), rand()]);
  function layer(x, y, r, s, alpha, fn) {
    if (alpha <= 0 || !s) return;
    c.save();
    c.translate(x, y);
    c.rotate(r);
    c.scale(s, s);
    c.globalAlpha *= clamp(alpha);
    fn();
    c.restore();
  }
  const image = (id, x, y, w, h = w) => c.drawImage(art[id], x - w / 2, y - h / 2, w, h);
  function glow(x, y, w, h, col, a) {
    layer(x, y, 0, 1, a, () => {
      c.scale(w, h);
      let g = c.createRadialGradient(0, 0, 0, 0, 0, 1);
      g.addColorStop(0, col);
      g.addColorStop(0.32, col + '86');
      g.addColorStop(1, col + '00');
      c.fillStyle = g;
      c.fillRect(-1, -1, 2, 2);
    });
  }
  function line(x, y, X, Y, col, width = 1) {
    c.strokeStyle = col;
    c.lineWidth = width;
    c.beginPath();
    c.moveTo(x, y);
    c.lineTo(X, Y);
    c.stroke();
  }
  function ring(r, color, w = 1, a = 0, b = T) {
    c.strokeStyle = color;
    c.lineWidth = w;
    c.beginPath();
    c.arc(0, 0, r, a, b);
    c.stroke();
  }
  function star(x, y, r, col, a = 1) {
    layer(x, y, 0, r, a, () => {
      c.fillStyle = col;
      c.beginPath();
      c.moveTo(0, -1);
      for (let i = 0; i < 4; i++) {
        c.quadraticCurveTo(0.06, -0.06, 1, 0);
        c.rotate(PI / 2);
      }
      c.fill();
    });
  }
  function text(s, y, size, col, space = 0) {
    c.textAlign = 'center';
    c.letterSpacing = space + 'px';
    c.font = 'bold ' + size + 'px Georgia,"Yu Mincho",serif';
    c.fillStyle = col;
    c.fillText(s, 0, y);
    c.letterSpacing = '0px';
  }
  function seal(t, r, col, a) {
    layer(0, 0, t * 0.21, r / 250, a, () => {
      for (const k of [175, 182, 220, 224, 246, 250]) ring(k, col, k === 220 ? 1.6 : 0.75);
      for (let i = 0; i < 120; i++) {
        c.rotate(T / 120);
        line(0, 228, 0, i % 5 ? 233 : 243, col, i % 5 ? 0.7 : 2);
      }
      for (let i = 0; i < 12; i++) {
        c.rotate(T / 12);
        line(0, 175, 151.5, -87.5, col);
        star(0, 249, 12, col);
        layer(0, 201, PI, 1, 1, () => {
          text(['ᚱ', 'ᚷ', 'ᚦ', 'ᛟ', 'ᚢ', 'ᛞ', 'ᚲ', 'ᛗ', 'ᚨ', 'ᛏ', 'ᛉ', 'ᚹ'][i], 7, 19, col);
        });
      }
      c.rotate(-t * 0.65);
      for (let i = 0; i < 6; i++) {
        c.rotate(T / 6);
        ring(262, col, 2, 0, 0.75);
        star(262, 0, 8, col);
      }
    });
  }
  const palette = ['#5cceff', '#ffbd48', '#f987f5'],
    rain = ['#fb8099', '#ffae50', '#fff29c', '#54ffcd', '#51d4ff', '#a595ff', '#fb89e5'];
  function frame(id, clock, mode, reveal, grade, shiftTime) {
    let t = clock;
    if (id === 5 && clock >= 1.91) {
      const a = clock - 1.91;
      t = a < 0.95 ? 1.91 : a < 1.79 ? 1.91 - 1.11 * ease((a - 0.95) / 0.84) : 0.8 + a - 1.79;
    }

    const u = t - reveal;
    const E = (a, b) => ease((t - a) / (b - a)),
      pulse = (x, w) => exp(-(((t - x) / w) ** 2)),
      trans = mode === 1 ? 3.18 : mode === 2 ? 4.63 : 99,
      boost = E(trans - 0.15, trans + 0.23),
      black = mode === 2 ? E(3.17, 3.8) * (1 - E(4.37, 4.73)) : 0;
    const col = boost > 0.4 ? palette[mode] : palette[0],
      flash = pulse(trans, 0.16),
      strike = pulse(reveal, 0.19),
      zoom = 1 + 0.09 * E(0, 1.8) + 0.12 * E(1.9, 3.5) + 0.1 * boost - 0.22 * out(u / 0.85);
    const shake = flash * 7 + strike * 11 + 3 * E(0.65, 1.1) * (1 - E(1.55, 1.9));
    c.setTransform(cv.width / 1280, 0, 0, cv.height / 720, 0, 0);
    c.fillStyle = '#020610';
    c.fillRect(0, 0, 1280, 720);
    c.save();
    c.translate(640 + shake * sin(t * 101), 360 + shake * cos(t * 126));
    layer(0, 0, 0, zoom, 1, () => {
      for (let i = -1; i <= 1; i++)
        layer(i * 860, 0, 0, 1, 1, () => {
          if (i) c.scale(-1, 1);
          image('temple', 0, 16, 860, 1040);
        });
      c.fillStyle = '#04102382';
      c.fillRect(-700, -400, 1400, 800);
      let v = c.createRadialGradient(0, -25, 80, 0, 0, 640);
      v.addColorStop(0, '#02081800');
      v.addColorStop(1, '#020514eb');
      c.fillStyle = v;
      c.fillRect(-710, -410, 1420, 820);
      c.globalCompositeOperation = 'lighter';
      for (let j = 0; j < 9; j++)
        layer(
          -96 + j * 24,
          -450,
          0.09 * sin(j + t * 0.27) + (4 - j) * 0.07,
          1,
          0.06 + 0.04 * sin(j + t),
          () => {
            c.fillStyle = '#8deeff';
            c.beginPath();
            c.moveTo(0, 0);
            c.lineTo(66, 830);
            c.lineTo(-56, 830);
            c.fill();
          },
        );
      for (let x of [-270, 270]) glow(x, -21, 116, 155, '#ff790d', 0.42 + 0.12 * sin(t * 15 + x));
      glow(0, 214, 315, 45, col, 0.39);
      layer(0, 214, 0, 1, 1, () => {
        c.scale(1, 0.19);
        seal(t * 2, 244, col, 0.65);
      });
    });
    c.fillStyle = 'rgba(2,5,18,' + (0.33 * E(1.6, 2.6) + 0.14 * E(reveal, reveal + 0.6)) + ')';
    c.fillRect(-700, -400, 1400, 800);
    const cy = -12 - 66 * out(u / 0.53);
    layer(0, cy, 0, 1, 1, () => {
      c.globalCompositeOperation = 'lighter';
      glow(0, 0, 510, 425, col, 0.22 + 0.16 * boost + 0.14 * strike);
      seal(
        t + 2 * boost,
        285 - 82 * E(1.5, 2.4) + 64 * boost + 65 * out(u / 0.6),
        col,
        0.44 + 0.14 * sin(3 * t),
      );
      for (let j = 0; j < 3; j++)
        layer(
          0,
          0,
          sin(t * 0.45 + j) * 0.49 + (j * PI) / 3,
          1,
          E(1.3, 2.7) * 0.7 * (1 - E(reveal - 0.12, reveal)),
          () => {
            c.scale(1, 0.32);
            ring(315, col + '68');
            let b = t * (1.6 + j * 0.5) + boost * 5 + (j * T) / 3;
            ring(315, col, 3, b - 1, b);
            glow(315 * cos(b), 315 * sin(b), 18, 50, '#fffedd', 1);
          },
        );
    });
    let power = E(0.26, 1.58),
      vanish = E(1.55, 2.23);
    layer(0, -6, 0, 0.92 + 0.12 * power - 0.36 * vanish, 1 - vanish, () => {
      glow(0, 238, 180, 20, '#000000', 0.94);
      image('machine', 0, 0, 336, 504);
      layer(0, 99, power * T * (id === 2 ? -1 : 1), 1, 1, () => {
        c.beginPath();
        c.arc(0, 0, 41, 0, T);
        c.clip();
        image('machine', 0, -99, 336, 504);
      });
      c.globalCompositeOperation = 'lighter';
      layer(0, 99, power * T * (id === 2 ? -1 : 1) + 0.6, 1, E(0.22, 0.44) * (1 - E(1.48, 1.69)), () => {
        for (let j = 0; j < 21; j++) {
          glow(60, 0, 10, 9, '#ffcc58', 0.8 * (1 - j / 21));
          c.rotate(id === 2 ? 0.04 : -0.04);
        }
      });
      glow(0, -229, 85, 100, '#38faff', 0.55 + 0.4 * sin(t * 7));
      for (let i = 0; i < 22; i++) {
        const b = i * 2.4 + power * 5,
          m = 32 + 70 * dust[i][2];
        glow(cos(b) * m, -54 + sin(b) * m * 0.75, 20, 20, rain[i % 7], power * (0.6 + 0.37 * sin(i + 9 * t)));
      }
      glow(0, 191, 127, 88, '#abfaff', E(1.14, 1.61));
    });
    if (id === 4) {
      let open = E(2.29, 2.46) * (1 - E(2.91, 3.07));
      layer(0, -159, 0, 1, open, () => {
        glow(0, -10, 710, 230, '#030007', 1);
        for (let s of [-1, 1])
          layer(s * 305, 0, -s * 0.28, 1, 1, () => {
            c.scale(s, open);
            glow(0, 0, 212, 83, '#ee001d', 0.8);
            c.fillStyle = '#fa1431';
            c.beginPath();
            c.moveTo(-82, -14);
            c.quadraticCurveTo(-22, 6, 88, -15);
            c.quadraticCurveTo(-14, 47, -82, -14);
            c.fill();
            glow(0, 3, 80, 16, '#ffde96', 1);
            c.fillStyle = '#26000b';
            c.beginPath();
            c.ellipse(0, 4, 4, 14, 0, 0, T);
            c.fill();
            c.globalCompositeOperation = 'lighter';
            glow(52, 0, 217, 2, '#ff3940', 1);
            star(14, 1, 8, '#fff6d5');
          });
      });
    }
    if (t > 1.38 && u < 0.6) {
      let p = clamp((t - 1.38) / 1.11),
        y = 179 * (1 - p) - 183 * 4 * p * (1 - p) - 12 * p + 6 * sin(t * 4) * p + 57 * black - 36 * flash;
      let size = 39 + 282 * out((t - 1.38) / 1.45) + 27 * boost + 80 * E(reveal - 0.37, reveal) - 38 * black;
      layer(
        0,
        y,
        -T * (1 - out(p)) + 0.04 * sin(t * 5) + 0.06 * flash * sin(t * 76),
        size / 320,
        E(1.38, 1.6) * (1 - E(reveal + 0.04, reveal + 0.51)),
        () => {
          c.globalCompositeOperation = 'lighter';
          glow(0, 0, 222, 225, col, 0.74);
          c.globalCompositeOperation = 'source-over';
          let key = boost > 0.45 || !mode ? grade.toLowerCase() : 'b',
            split = out((u + 0.09) / 0.58);
          if (id === 3 && t >= 2.23 && t < 2.385) {
            image('sssclosed', 0, 0, 320);
            c.save();
            c.globalCompositeOperation = 'source-atop';
            let grad = c.createLinearGradient(-151, -80, 124, 100);
            rain.forEach((h, i) => grad.addColorStop(i / 6, h));
            c.globalCompositeOperation = 'hard-light';
            c.globalAlpha = 0.86;
            c.fillStyle = grad;
            c.beginPath();
            c.arc(0, 4, 114, 0, T);
            c.fill();
            ring(119, grad, 9);
            c.restore();
            for (let j = 0; j < 7; j++) star(131 * cos((j * T) / 7), 131 * sin((j * T) / 7), 16, rain[j]);
          } else if (split === 0) image(key + 'closed', 0, 0, 320);
          else
            for (let k of [-1, 1])
              layer(k * 40 * split, k * 215 * split, k * split * 0.51, 1, 1, () =>
                image(key + (k === 1 ? 'bottom' : 'top'), 0, 0, 320),
              );
          c.globalCompositeOperation = 'lighter';
          glow(0, 8, 177, 6 + strike * 39, '#fff1bb', 0.36 + 0.63 * strike);
          star(0, 10, 12 + 10 * sin(4 * t), '#fffde7');
        },
      );
    }
    if (mode === 2 && t > 3.1 && t < 4.8) {
      c.fillStyle = 'rgba(1,3,10,' + black * 0.92 + ')';
      c.fillRect(-700, -400, 1400, 800);
      glow(0, 56, 240, 3, '#ffcfa6', pulse(4.19, 0.23));
      star(0, 56, 18, '#fff4d3', pulse(4.2, 0.26));
    }
    c.save();
    c.globalCompositeOperation = 'lighter';
    for (const [i, [p, q, z, d]] of dust.entries()) {
      let color = mode === 2 && boost > 0.2 ? rain[i % 7] : i % 3 ? col : '#ffcf88';
      let x = (p - 0.5) * 1410 + 28 * sin(t + q * 21),
        y = 380 - ((q * 800 + t * (12 + 39 * z)) % 800),
        l = 1 + z * 2;
      if (i < 86 && t > 1.15 && u < 0) {
        let b = p * T + t * (1 + z) + boost * 5,
          rad = (120 + 380 * q) * (1 - E(reveal - 0.74, reveal));
        x = cos(b) * rad;
        y = sin(b) * rad * 0.72;
        l *= 1.35;
      }
      star(x, y, l, color, (0.53 + 0.46 * cos(t * 2 + d * 33)) * (1 - black));
      if (i < 110 && (u > -0.1 || t > trans - 0.12)) {
        let age = u > -0.1 ? u + 0.1 : t - trans + 0.12,
          h = out(age / 1.45),
          a = p * T,
          r = (125 + q * 734) * h,
          dx = cos(a) * r,
          dy = sin(a) * r * 0.85 + age * age * 88;
        layer(dx, dy, a, 1, 1 - ease(age / 1.7), () => {
          line(0, 0, -(1 - h) * 119 * z, 0, color, 1 + z * 2);
          star(0, 0, 2 + 6 * d, color);
        });
      }
    }
    if (mode === 2 && boost > 0)
      for (let j = 0; j < 7; j++)
        layer(0, cy, t * 0.7 + (j * T) / 7, 1, boost * 0.8, () => {
          ring(256 + 9 * sin(t * 3), rain[j], 3, 0, 0.86);
          glow(251, 0, 93, 70, rain[j], 0.6);
        });
    for (const a of [strike, flash])
      if (a > 0.001) {
        glow(0, 0, 790, 13 + 95 * a, '#fff9dc', a);
        glow(0, 0, 58 * a, 520, '#fffde6', a);
        glow(0, 0, 590, 540, col, a);
      }
    c.restore();
    if (mode && t > trans && u < 0)
      layer(
        0,
        221,
        0,
        0.94 + 0.06 * out((t - trans) * 3),
        E(trans, trans + 0.24) * (1 - E(reveal - 0.65, reveal - 0.28)),
        () => {
          c.shadowColor = '#000';
          c.shadowBlur = 12;
          text(mode === 1 ? 'G O L D   C H A N C E' : 'R A I N B O W   S H I F T', 0, 26, '#ffe5a4', 2);
          text(mode === 1 ? '金色の予兆' : '運命の逆転', 36, 19, '#ffffff', 5);
        },
      );
    // Reuse the actual inventory image, including the rolled color variant.
    if (u > 0 && art.prize?.naturalWidth) {
      const f = out(u / 0.68);
      const variant = !!art.normal,
        age = u - shiftTime;
      const changed = variant && age >= 0;
      // Let the ordinary item settle for 800 ms before the charge begins.
      const charge = variant ? ease((age + 0.62) / 0.62) * (1 - ease(age / 0.16)) : 0;
      const burst = variant ? pulse(reveal + shiftTime, 0.13) : 0;
      if (variant && age > -0.62) {
        layer(0, cy, 0, 1, 1, () => {
          c.globalCompositeOperation = 'lighter';
          for (let i = 0; i < 7; i++) {
            const angle = (i * T) / 7 + age * 1.4;
            const radius = 206 + age * 55;
            layer(0, 0, angle, 1, 0.8 * ease((age + 0.6) / 0.55), () => {
              ring(radius, rain[i], 3, 0, 0.87);
              glow(radius, 0, 116, 85, rain[i], 0.55);
            });
          }
          for (let i = 0; i < 66; i++) {
            const [p, q, z] = dust[i];
            const r = changed ? (120 + 370 * z) * out(age / 1.18) : (140 + 330 * z) * (1 - charge);
            const a = p * T + age * (1.4 + q);
            star(cos(a) * r, sin(a) * r, 3 + 7 * q, rain[i % 7], changed ? 1 - ease(age / 1.45) : charge);
          }
        });
      }
      layer(
        6 * charge * sin(u * 104),
        cy + 3 * charge * cos(u * 88),
        (1 - f) * -1.35,
        0.18 + 0.82 * f + 0.12 * burst,
        out(u / 0.27),
        () => {
          c.shadowColor = changed ? '#ffcf55' : col;
          c.shadowBlur = 26;
          const key = variant && !changed ? 'normal' : 'prize';
          const img = art[key];
          const scale = 335 / Math.max(img.naturalWidth, img.naturalHeight);
          image(key, 0, 0, img.naturalWidth * scale, img.naturalHeight * scale);
          c.shadowBlur = 0;
          const b = -134 + 268 * clamp((u - 0.24) / 0.86);
          star(b, -b, 23, '#ffefac', pulse(reveal + 0.72, 0.32));
        },
      );
      if (burst > 0.001) {
        layer(0, cy, 0, 1, burst, () => {
          c.globalCompositeOperation = 'lighter';
          glow(0, 0, 485, 370, '#fffbe3', 1);
          glow(0, 0, 680, 33, '#ffffff', 1);
          glow(0, 0, 54, 470, '#fffae6', 1);
        });
      }
      layer(0, 171, 0, 1, ease((u - 0.2) / 0.34), () => {
        glow(0, 0, 300, 74, '#04091b', 0.97);
        text(grade.toUpperCase(), 8, 46, '#fff2c5', 5);
        if (changed)
          layer(0, 59, 0, 1 + 0.38 * (1 - out(age / 0.4)), ease(age / 0.22), () => {
            c.shadowColor = '#ffad28';
            c.shadowBlur = 18;
            text('★ 色違い', 0, 34, '#ffdf7a', 5);
          });
      });
    }
    if (id === 5 && clock > 1.91 && clock < 3.9) {
      let a = clock - 1.91,
        alpha = 1 - ease((a - 1.74) / 0.25);
      layer(0, -150, 0, 1, alpha, () => {
        c.globalCompositeOperation = 'lighter';
        glow(0, 0, 730, 490, '#a3efff', 0.1 + 0.7 * exp(-a * 17));
        ring(185, '#ccfaff', 2);
        ring(198, '#c8f2ff');
        for (let j = 0; j < 60; j++) {
          c.rotate(T / 60);
          line(0, 186, 0, j % 5 ? 192 : 205, '#c4faff', j % 5 ? 1 : 3);
        }
        layer(0, 0, 0.45 - 2 * T * ease((a - 0.95) / 0.84), 1, 1, () => {
          line(0, 22, 0, -184, '#ffe592', 3);
          star(0, -169, 12, '#fffad2');
        });
        star(0, 0, 17, '#ffffff');
        glow(0, 0, 76, 6, '#a9fcff', 1);
      });
    }
    c.restore();
  }
  return frame;
}
