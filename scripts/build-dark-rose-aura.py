"""Bake one seamless rose-flame loop, with separate layers for behind and in front of the boss."""

from math import pi, tau
from pathlib import Path

import numpy as np
from PIL import Image

WIDTH, HEIGHT, FRAMES, COLUMNS = 128, 160, 16, 4
GROUND = 144
X, ROW = np.meshgrid(np.linspace(-1, 1, WIDTH), np.arange(HEIGHT))
Z = (GROUND - ROW) / GROUND
LIFT = np.maximum(Z, 0)

# Roots spread across the feet. Adjacent tongues curl together and separate as they rise.
TONGUES = (
    (-.67, .60, .19, 1.6), (-.46, .76, .23, 4.0), (-.29, .91, .22, .4),
    (-.07, .99, .23, 2.7), (.14, .86, .22, 4.7), (.37, .79, .23, 2.1),
    (.59, .62, .22, 5.7), (.73, .44, .15, .7),
)


def soft(low, high, value):
    t = np.clip((value - low) / (high - low), 0, 1)
    return t * t * (3 - 2 * t)


def palette(dark, light, strength):
    t = np.expand_dims(np.clip(strength, 0, 1), -1)
    return np.array(dark) * (1 - t) + np.array(light) * t


def layer(rgb, opacity):
    rgba = np.empty((HEIGHT, WIDTH, 4), dtype=np.uint8)
    rgba[..., :3] = rgb
    rgba[..., 3] = np.clip(opacity * 255, 0, 255).astype(np.uint8)
    return Image.fromarray(rgba)


def frames(phase):
    drift = np.sin(9 * LIFT + 7 * X - phase)
    turbulence = (
        .58 * np.sin(15 * LIFT + 10 * X - phase + drift * 1.3)
        + .28 * np.sin(28 * LIFT - 17 * X - 2 * phase + drift)
        + .14 * np.sin(46 * LIFT + 25 * X - 3 * phase)
    )
    tongues = np.zeros_like(X)
    for root, height, width, offset in TONGUES:
        top = height + .048 * np.sin(phase + offset)
        amount = LIFT / top
        sway = np.sin(amount * 6 - phase + offset) * .12 + np.sin(amount * 11 - 2 * phase + offset) * .027
        center = root * (1 - LIFT * .37) + amount * sway
        spread = width * np.maximum(1 - amount**2, 0)**.72
        distance = (spread - np.abs(X - center)) + .055 * turbulence
        current = soft(-.052, .065, distance) * (1 - soft(.92, 1.06, amount))
        tongues = np.maximum(tongues, current)

    floor_fade = soft(-.09, .07, Z)
    safe_edge = (1 - soft(.88, .985, np.abs(X))) * (1 - soft(.94, .995, Z))
    fire = tongues * floor_fade * safe_edge
    center = .055 * np.sin(phase - LIFT * 8)
    core = np.exp(-((X - center) / (.53 - .21 * LIFT))**2)
    core *= 1 - soft(.61, .94, LIFT)
    heat = soft(-.55, .8, turbulence + .17 * core)
    foot = np.exp(-((X / .67)**2 + ((Z - .009) / .051)**2))

    # Opaque wine-red smoke outside, then hot red edges and a violet plasma core.
    back = layer((102, 7, 57), foot * .51 * safe_edge)
    back.alpha_composite(layer(palette((62, 0, 13), (199, 9, 43), heat),
                               fire * (.74 + .20 * heat)))
    red_edge = (1 - soft(.29, .74, core)) * soft(.10, .47, tongues)
    back.alpha_composite(layer(palette((168, 7, 35), (251, 40, 79), heat),
                               fire * red_edge * (.26 + .26 * heat)))
    rim = .34 + .078 * np.sin(LIFT * pi) - .16 * LIFT + .028 * turbulence
    corona = np.exp(-((np.abs(X - center) - rim) / .12)**2) * (1 - soft(.66, .93, LIFT))
    violet = np.maximum(core, corona * .81) * soft(-.8, .44, turbulence + .61) * fire
    back.alpha_composite(layer(palette((98, 12, 186), (203, 112, 251), heat),
                               violet * (.59 + .36 * heat)))

    # Leave the face, chest and raised weapon unobstructed between the two side wisps.
    shoulder = .48 + .055 * np.sin(LIFT * 12 - phase + X * 3) - .15 * LIFT
    side = np.exp(-((np.abs(X - center) - shoulder) / .098)**2)
    lower = 1 - soft(.35, .68, Z)
    front = layer((255, 41, 126), foot * .21 * safe_edge)
    front.alpha_composite(layer(palette((125, 30, 209), (247, 162, 255), heat),
                                fire * side * lower * (.16 + .33 * heat)))
    outer_wisp = np.exp(-((np.abs(X) - shoulder - .093) / .084)**2)
    front.alpha_composite(layer(palette((91, 4, 37), (245, 34, 92), heat),
                                fire * outer_wisp * lower * (.12 + .26 * heat)))
    for i in range(11):
        life = (phase / tau * (1 + i % 2) + i * .381966) % 1
        direction = -1 if i % 2 else 1
        x = direction * (.41 + (i % 4) * .085 - life * .14) + .046 * np.sin(life * pi * 2 + i)
        y = .06 + life * (.74 + (i % 3) * .053)
        opacity = np.sin(pi * life)**1.5 * (.28 + (i % 3) * .10)
        spark = np.exp(-((X - x) / .016)**2 - ((Z - y) / .018)**2)
        front.alpha_composite(layer((255, 149, 216), spark * opacity * safe_edge))
    return back, front


def main():
    rows = FRAMES * 2 // COLUMNS
    sheet = Image.new("RGBA", (WIDTH * COLUMNS, HEIGHT * rows))
    for frame in range(FRAMES):
        for index, image in enumerate(frames(frame / FRAMES * tau)):
            cell = frame + index * FRAMES
            sheet.paste(image, (cell % COLUMNS * WIDTH, cell // COLUMNS * HEIGHT))
    destination = Path(__file__).resolve().parents[1] / "public/assets/online/dark-lord-v2/awakened-flame.webp"
    sheet.save(destination, "WEBP", quality=87, method=6, alpha_quality=94)


if __name__ == "__main__":
    main()
