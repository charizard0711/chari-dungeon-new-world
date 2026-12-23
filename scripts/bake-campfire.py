"""Bake a looping, rising turbulent heat field into a 10 by 10 WebP sheet."""
from pathlib import Path
import numpy as np
from PIL import Image

rng = np.random.default_rng(71)
grid = rng.standard_normal((256, 256)).astype('f')
y, x = np.mgrid[0:192, 0:144].astype('f')
x = x / 2 - 36
y = 74 - y / 2


def mix(a, b, t):
    return a + (b - a) * t


def noise(u, v, period):
    # Wrap vertically so the hot air travels through the loop boundary.
    i, j = np.floor(u).astype(int), np.floor(v).astype(int)
    a, b = u - i, v - j
    a, b = a*a*(3-2*a), b*b*(3-2*b)
    def row(k):
        return mix(grid[k % period, i % 256], grid[k % period, (i+1) % 256], a)
    return mix(row(j), row(j+1), b)


def sat(z):
    return z.clip(0, 1)


def flame(t):
    # Large eddies stretch upward, with faster shear along the edges.
    s = t * 2 * np.pi
    lift = y - t*240
    eddy = noise(x/10, lift/15, 16)
    curl = noise(x/5 + eddy*.6, lift/8, 30)
    fine = noise(x/2.1 + curl*.65, lift/4 + eddy*.75, 60)
    wind = (3*np.sin(2*s-y*.09) + 1.7*np.sin(5*s-y*.14))
    u = x + sat((y+4)/24)*(wind + 3.5*eddy + 1.7*curl) + .66*fine
    h = y + 3*curl + 1.25*fine
    hot = np.zeros_like(x)
    for offset, base, height, width in [(-10, 2, 28, 4), (-4, 1, 44, 6),
                                         (4, 4, 37, 5), (10, 0, 22, 4),
                                         (-5, -4, 14, 3), (2, -5, 18, 3)]:
        z = (h-base)/height
        r = (u - offset*(1-.48*z)) / width
        fuel = (1.02 - z - .44*r*r + .17*eddy + .17*curl + .09*fine
                + .1*np.sin(7*s+offset))
        hot = np.maximum(hot, fuel * sat((y-base+2+fine)*.35))
    # Keep the diagonal front log visible through the base of the blaze.
    hot *= 1-.95*sat(2.5-abs(y-.86*x-1))*sat((6-y)*.35)*sat((x+10)*.5)
    hot *= sat((60-y)/10)
    stops = [0, .08, .2, .42, .68, .9, 1.2]
    palette = [[242,48,4,0],[255,65,3,90],[255,102,4,217],
               [255,161,12,250],[255,220,64,255],[255,247,151,255],[255,255,236,255]]
    return np.stack([np.interp(hot, stops, channel) for channel in zip(*palette)], -1).astype('uint8')


if __name__ == '__main__':
    sheet = Image.new('RGBA', (1440, 1920))
    for n in range(100):
        sheet.paste(Image.fromarray(flame(n/100)), (n%10*144, n//10*192))
    sheet.save(Path(__file__).resolve().parents[1] /
               'public/assets/online/sanctuary-v1/fire.webp', quality=94, method=5)
