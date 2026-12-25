// One cycle per cast. All geometry is local to the caller's world transform.
// Use Path2D so that even the caller's in-progress canvas path survives.
const tau = 2 * Math.PI
const clamp = t => Math.max(0, Math.min(1, t))
const out = t => 1 - (1 - clamp(t)) ** 3
const fade = (t, attack, release) => out(t / attack) * clamp((1 - t) / release) ** 1.5

function random(seed) {
  let n = (seed + 1) * 31337
  return () => {
    n ^= n << 13
    n ^= n >>> 17
    n ^= n << 5
    return (n >>> 0) / 4294967296
  }
}

function ink(c, path, color, alpha, width) {
  const a = c.globalAlpha
  c.globalAlpha = a * clamp(alpha)
  if (width) {
    c.strokeStyle = color
    c.lineWidth = width
    c.stroke(path)
  } else {
    c.fillStyle = color
    c.fill(path)
  }
  c.globalAlpha = a
}

function radiance(c, path, p, weight, strength = 1) {
  if (weight > 1) ink(c, path, p.mid, .049 * strength, 13 * weight)
  ink(c, path, p.mid, .12 * strength, 7 * weight)
  ink(c, path, p.mid, .42 * strength, 3.5 * weight)
  ink(c, path, p.light, .9 * strength, 1.9 * weight)
  ink(c, path, p.hot, strength, weight)
}

function point(path, a, r, move = false) {
  const x = r * Math.cos(a), y = r * Math.sin(a)
  if (move) path.moveTo(x, y)
  else path.lineTo(x, y)
}

function gleam(path, x, y, r) {
  for (let i = 0; i < 8; i++) {
    const a = i * tau / 8, d = i % 2 ? .14 * r : r
    const px = x + d * Math.cos(a), py = y + 1.45 * d * Math.sin(a)
    if (i) path.lineTo(px, py)
    else path.moveTo(px, py)
  }
  path.closePath()
}

const seals = new Map()
function makeSeal(seed) {
  if (seals.has(seed)) return seals.get(seed)
  const rand = random(seed)
  const n = [6, 8, 5, 7, 6, 4][seed % 6], sector = tau / n
  const frame = new Path2D(), runes = new Path2D(), inlay = new Path2D()
  const filigree = new Path2D(), jewels = new Path2D(), stars = new Path2D()
  for (const r of [97, 81, 51]) {
    frame.moveTo(r, 0)
    frame.arc(0, 0, r, 0, tau)
  }
  // Raised radial finials with diamond sockets and a broken outer bezel.
  for (let i = 0; i < n; i++) {
    const a = i * sector
    point(frame, a, 72, true)
    point(frame, a - .073, 90)
    point(frame, a, 108)
    point(frame, a + .073, 90)
    frame.closePath()
    point(jewels, a, 82, true)
    point(jewels, a - .035, 90)
    point(jewels, a, 99)
    point(jewels, a + .035, 90)
    jewels.closePath()
    point(frame, a + .09, 101, true)
    frame.arc(0, 0, 101, a + .09, a + sector * .61)
    gleam(stars, 99 * Math.cos(a), 99 * Math.sin(a), 5.5)
    point(inlay, a, 75, true)
    point(inlay, a + sector * .5, 40)
    point(inlay, a + sector, 75)
    point(inlay, a, 75, true)
    point(inlay, a + 2 * sector, 75)
    point(filigree, a, 68, true)
    point(filigree, a + .18, 54)
    point(filigree, a - .18, 54)
    filigree.closePath()
    const m = Math.round(42 / n)
    for (let j = 1; j < m; j++) {
      const b = a + j * sector / m
      // Engraved angular characters, drawn tangent to the rim.
      point(runes, b, 85, true)
      point(runes, b, 93)
      point(runes, b + .037, rand() < .5 ? 89 : 85)
      point(runes, b, 89, true)
      point(runes, b - .036, rand() < .5 ? 92 : 85)
      if (rand() < .45) point(runes, b, 85)
    }
  }
  const seal = {frame, runes, inlay, filigree, jewels, stars}
  seals.set(seed, seal)
  return seal
}

export function sigil(c, x, y, r, phase, palette, seed = 0) {
  if (phase <= 0 || phase >= 1 || !(r > 0)) return
  const p = palette, t = phase
  const {frame, runes, inlay, filigree, jewels, stars} = makeSeal(seed)
  const size = r * (.005 + .005 * out(t * 3.6) + .001 * t ** 6)
  const spin = (seed % 2 ? 1 : -1) * (.46 * out(t * 2.5) + t * .5)
  c.save()
  c.translate(x, y)
  c.scale(size, size * .79)
  c.rotate(spin + seed)
  c.lineJoin = 'round'
  c.globalAlpha *= fade(t, .21, .3)
  ink(c, frame, p.dark, .85, 3.5)
  ink(c, runes, p.dark, .85, 3)
  ink(c, jewels, p.mid, .85)
  c.globalCompositeOperation = 'lighter'
  radiance(c, frame, p, .86)
  ink(c, runes, p.light, .96, 1.35)
  ink(c, jewels, p.hot, .9)
  ink(c, stars, p.hot, .75 + .25 * Math.cos(19 * t))
  c.rotate(-spin * 2.35)
  ink(c, inlay, p.mid, .36, 3)
  ink(c, inlay, p.light, .84, .9)
  ink(c, filigree, p.light, .72, 1)
  c.restore()
}

export function lightning(c, x1, y1, x2, y2, phase, palette, seed = 0) {
  const t = phase, p = palette, len = Math.hypot(x2 - x1, y2 - y1)
  if (t <= 0 || t >= 1 || len < 1) return
  const rand = random(seed)
  const core = new Path2D(), forks = new Path2D(), sparks = new Path2D()
  const segments = Math.min(40, Math.max(7, Math.ceil(len / 9)))
  const amp = Math.min(18, len * .09)
  const reveal = out(t * 6)
  const jitter = t * 44 + seed * 3
  core.moveTo(0, 0)
  for (let i = 1; i <= segments; i++) {
    const u = Math.min(i / segments, reveal)
    const x = u * len
    const bend = Math.sin(Math.PI * u)
    const y = amp * bend * (Math.sin(jitter * .21 + u * 12) +
      .35 * Math.sin(jitter + i * 5) + (rand() - .5) * 1.65)
    core.lineTo(x, y)
    if (i % 4 === 2 && i < segments - 1) {
      const side = rand() > .5 ? 1 : -1
      const length = amp * (1 + 1.9 * rand())
      forks.moveTo(x, y)
      for (let k = 1; k <= 5; k++) {
        const d = k / 5
        const fx = x + length * (d * .94 + (rand() - .5) * .45)
        const fy = y + length * side * (d * .8 + .11 * Math.sin(jitter + k))
        forks.lineTo(fx, fy)
        if (k === 5) gleam(sparks, fx, fy, 1 + 1.7 * rand())
      }
    }
    if (u >= reveal) break
  }
  gleam(sparks, reveal * len, 0, 4 + 8 * Math.exp(-((t - .16) ** 2) * 85))
  c.save()
  c.translate(x1, y1)
  c.rotate(Math.atan2(y2 - y1, x2 - x1))
  c.lineJoin = c.lineCap = 'round'
  c.globalAlpha *= fade(t, .09, .41) * (.8 + .2 * Math.sin(jitter))
  c.globalCompositeOperation = 'lighter'
  radiance(c, forks, p, .75)
  radiance(c, core, p, 1.45 + .75 * Math.cos(t * 17))
  ink(c, sparks, p.hot, .96)
  c.restore()
}

function facet(path, x, y, angle, width, length, edge) {
  const dx = Math.cos(angle), dy = Math.sin(angle)
  path.moveTo(x - dx * length, y - dy * length)
  path.lineTo(x - dy * width * edge, y + dx * width * edge)
  path.lineTo(x + dx * length * .68, y + dy * length * .68)
  if (edge === 0) return
  path.lineTo(x + dy * width * .14, y - dx * width * .14)
  path.closePath()
}

export function shards(c, x, y, r, phase, palette, seed = 0) {
  if (phase <= 0 || phase >= 1 || !(r > 0)) return
  const t = phase, p = palette, rand = random(seed)
  const back = new Path2D(), face = new Path2D(), facets = new Path2D()
  const trails = new Path2D(), glints = new Path2D()
  const n = 6 + seed % 4, dir = seed % 2 ? -1 : 1
  const orbit = r * (.29 + .58 * out(t * 2.8) + .25 * t ** 6)
  for (let i = 0; i < n; i++) {
    const a = i * tau / n + seed + dir * (t * 3.25 + 1.1 * out(t * 2))
    const rx = orbit * (.85 + .15 * rand()), ry = .67 * rx
    const lift = r * (.05 + rand() * .14) * Math.sin(Math.PI * t)
    const u = rx * Math.cos(a), v = ry * Math.sin(a) - lift
    const l = (r * .084 + 3) * (.72 + .55 * rand()) * (.88 + .23 * Math.sin(a))
    const width = l * (.23 + .17 * rand())
    const angle = a + dir * (.43 + 1.12 * t)
    facet(back, u, v, angle, width, l, -1)
    facet(face, u, v, angle, width, l, 1)
    facet(facets, u, v, angle, width, l, 0)
    const tail = a - dir * (.23 + .53 * rand()) * out(t * 4)
    trails.moveTo(u, v)
    trails.ellipse(0, -lift, rx, ry, 0, a, tail, dir > 0)
    const glint = 1 + 5 * Math.max(0, Math.sin(19 * t + i * 2.7)) ** 5
    gleam(glints, u - Math.cos(angle) * l, v - Math.sin(angle) * l, glint)
  }
  c.save()
  c.translate(x, y)
  c.lineJoin = 'round'
  c.globalAlpha *= fade(t, .15, .21)
  ink(c, back, p.dark, .94)
  ink(c, face, p.mid, .95)
  ink(c, face, p.light, .9, 1.15)
  c.globalCompositeOperation = 'lighter'
  ink(c, trails, p.mid, .22, 4)
  ink(c, trails, p.light, .75, .86)
  ink(c, back, p.mid, .22, 5)
  ink(c, back, p.mid, .62, .95)
  ink(c, facets, p.hot, .82, 1.34)
  ink(c, glints, p.hot, .96)
  c.restore()
}

export function fracture(c, x, y, r, phase, palette, seed = 0) {
  if (phase <= 0 || phase >= 1 || !(r > 0)) return
  const t = phase, p = palette, rand = random(seed)
  const cracks = new Path2D(), branches = new Path2D(), debris = new Path2D()
  const faces = new Path2D(), embers = new Path2D()
  const count = 7 + seed % 4, reach = out(t * 3.8)
  for (let i = 0; i < count; i++) {
    let angle = tau * (i + rand() * .53) / count
    const length = r * (.7 + rand() * .39)
    const twist = (rand() - .5) * .68
    point(cracks, angle, 0, true)
    let last = 0
    for (let k = 1; k <= 7; k++) {
      const d = (k - .36 + .36 * rand()) / 7
      const start = angle
      angle += (rand() - .5) * .38 + twist * .15
      if (last < reach) {
        const progress = clamp((reach - last) / (d - last))
        point(cracks, start + (angle - start) * progress, Math.min(d, reach) * length)
      }
      last = d
      const side = rand() > .5 ? 1 : -1
      if (k % 2 === 0 && reach > d) {
        const extension = out((reach - d) * 4)
        point(branches, angle, d * length, true)
        point(branches, angle + .14 * side * extension, (d + .09 * extension) * length)
        point(branches, angle + .28 * side * extension, (d + .08 * extension) * length)
        point(branches, angle + .39 * side * extension, (d + .17 * extension) * length)
      }
      // Small pieces lift away from the impact on a ballistic arc.
      const flight = clamp((t - d * .16) * (1.25 + .51 * rand()))
      const pos = length * d * (.44 + .64 * flight)
      const altitude = 4 * flight * (1 - flight) * r * (.17 + rand() * .29)
      const u = Math.cos(angle) * pos
      const v = Math.sin(angle) * pos - altitude
      const size = (.015 + .04 * rand()) * r * Math.sin(Math.PI * flight)
      if (size > .45) {
        if (k % 2 === 0) gleam(embers, u, v, size * .59)
        else {
          const spin = angle + side * flight * 6.4
          facet(debris, u, v, spin, size * .8, size, 1)
          facet(faces, u, v, spin, size * .7, size, -1)
        }
      }
    }
  }
  c.save()
  c.translate(x, y)
  c.scale(1, .8)
  c.globalAlpha *= fade(t, .06, .35)
  c.lineJoin = 'bevel'
  ink(c, cracks, p.dark, .9, 6)
  ink(c, branches, p.dark, .76, 2.8)
  c.save()
  c.globalCompositeOperation = 'lighter'
  const heat = .28 + .72 * (1 - t ** 1.5)
  radiance(c, cracks, p, 1.43, heat)
  radiance(c, branches, p, .61, heat)
  ink(c, embers, p.hot, .92)
  c.restore()
  ink(c, debris, p.dark, .98)
  ink(c, faces, p.mid, .94)
  ink(c, faces, p.light, .85, .96)
  c.restore()
}
