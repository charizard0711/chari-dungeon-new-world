"""Bake an offline, seamless brazier flame atlas. Requires NumPy and Pillow."""

from pathlib import Path

import numpy as np
from PIL import Image


CELL = 112
COLUMNS = 8
FRAMES = 40
TAU = 2 * np.pi
OUT = Path(__file__).resolve().parents[1] / "public/assets/online/magma-floor-v3/flame-plume.webp"

y, x = np.mgrid[:CELL, :CELL] + .5
x = (x - CELL * .5) / (CELL * .44)
y = (CELL * .89 - y) / (CELL * .76)
rng = np.random.default_rng(819043)
eddies = rng.random((4, 5, 24))
weave = rng.random((5, 7, 32))
smoke_flow = rng.random((4, 4, 21))


def smooth(low, high, value):
    t = np.clip((value - low) / (high - low), 0, 1)
    return t * t * (3 - 2 * t)


def sample_field(field, crosswind, lift, phase, gain):
    """Interpolate a periodic noise lattice that rises through the fuel."""
    temporal, vertical, horizontal = field.shape
    a = (crosswind + 2) * gain
    b = lift - phase * vertical
    c = phase * temporal
    ax, by, cz = np.floor(a).astype(int), np.floor(b).astype(int), int(np.floor(c))
    u, v, w = smooth(0, 1, a - ax), smooth(0, 1, b - by), smooth(0, 1, c - cz)
    a0, a1 = ax % horizontal, (ax + 1) % horizontal
    b0, b1 = by % vertical, (by + 1) % vertical

    def plane(index):
        values = field[index % temporal]
        lower = (1 - u) * values[b0, a0] + u * values[b0, a1]
        upper = (1 - u) * values[b1, a0] + u * values[b1, a1]
        return (1 - v) * lower + v * upper

    return (1 - w) * plane(cz) + w * plane(cz + 1)


def plume(phase, offset, height, width):
    angle = TAU * phase + 5 * offset
    wave = np.sin(angle - 5.5 * y) + .42 * np.sin(2 * angle - 9 * y)
    wind = sample_field(eddies, x + .71 * offset, y * 6, phase, 4) - .5
    axis = offset * (1 - .30 * y) + (.15 * wave + .33 * wind + .09) * np.maximum(y, 0)
    width = width * (1 + .20 * np.sin(y * 6) - .53 * np.maximum(y, 0))
    envelope = np.exp(-.8 * ((x - axis) / np.maximum(.08, width)) ** 2)
    crest = height + .20 * wind + .10 * np.sin(angle - 2 * (x - axis)) + .07 * np.sin(2 * angle - 6 * y)
    head = 1 - smooth(crest * .56, crest, y)
    strand = sample_field(weave, (x - axis) * (1.15 + .45 * y), y * 5.7, phase + .09 * offset, 13)
    turbulent = smooth(.11 + .18 * y, .86, strand)
    return envelope * head * np.maximum(0, .09 + 1.13 * turbulent + .25 * wind)


def render_frame(phase):
    lift = smooth(-.009, .109, y - .10 * x * x)
    center = plume(phase, .0, 1.01, .243)
    outer_left = plume(phase + .36, -.32, .75, .219)
    outer_right = plume(phase + .69, .32, .92, .212)
    flame = (center + .94 * outer_left + .91 * outer_right) * lift
    fringe = 1 - np.exp(-flame * 2.9)
    alpha = np.clip(fringe * (1 - .43 * smooth(.34, .99, y)), 0, 1)
    heat = np.clip((1 - np.exp(-flame * 2.05)) * (1 - .83 * smooth(.12, 1, y)), 0, 1)
    palette = [
        np.interp(heat, [0, .18, .41, .68, 1], channel)
        for channel in ([161, 235, 255, 255, 255], [27, 46, 102, 161, 235], [5, 6, 12, 23, 104])
    ]
    temperature = np.stack(palette, axis=-1)

    # Smoke travels faster and widens with height. Its low opacity preserves the map.
    haze = sample_field(smoke_flow, x - y * .44, y * 5.5, phase + .23, 5)
    smoke_contour = np.exp(-1.65 * ((x - .32 * y + .18 * (haze - .5)) / (.28 + .21 * y)) ** 2)
    smoke = .35 * smoke_contour * smooth(.34, .83, haze) * smooth(.51, .83, y) * (1 - smooth(1.02, 1.22, y))
    smoke *= (1 - alpha)
    combined = alpha + smoke
    premultiplied = temperature * alpha[:, :, None] + np.array([110, 100, 104]) * smoke[:, :, None]
    rgb = premultiplied / np.maximum(combined[:, :, None], .001)
    rgba = np.dstack((rgb, combined * 255)).astype(np.uint8)
    rgba[rgba[:, :, 3] < 3] = 0
    return Image.fromarray(rgba)


def main():
    atlas = Image.new("RGBA", (CELL * COLUMNS, CELL * (FRAMES // COLUMNS)))
    for frame in range(FRAMES):
        atlas.paste(render_frame(frame / FRAMES), ((frame % COLUMNS) * CELL, (frame // COLUMNS) * CELL))
    OUT.parent.mkdir(parents=True, exist_ok=True)
    atlas.save(OUT, quality=86, method=6, exact=False, alpha_quality=92)


if __name__ == "__main__":
    main()
