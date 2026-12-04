"""Build original monster attack effects as mono 48 kHz PCM, without playback."""

from pathlib import Path
import wave

import numpy as np


SAMPLE_RATE = 48000
OUTPUT = Path("public/assets/online/mob-attack-audio-v1")


def time(seconds):
    return np.arange(round(SAMPLE_RATE * seconds)) / SAMPLE_RATE


def env(t, rise, decay):
    return np.minimum(t / rise, 1) * np.exp(-t / decay)


def noise(t, rng, *bands):
    frequency = np.fft.rfftfreq(t.size, 1 / SAMPLE_RATE)
    spectrum = np.fft.rfft(rng.normal(0, 1, t.size))
    response = sum(gain * np.exp(-.5 * ((frequency - center) / width) ** 2)
                   for center, width, gain in bands)
    value = np.fft.irfft(spectrum * response, n=t.size)
    return value / max(.01, np.sqrt(np.mean(value * value)))


def tone(t, f, end=None):
    rate = f if end is None else f + (end - f) * t / t[-1] / 2
    return np.sin(2 * np.pi * t * rate)


def add(dst, sound, delay, gain=1):
    start = round(delay * SAMPLE_RATE)
    length = min(dst.size - start, sound.size)
    if length > 0:
        dst[start:start + length] += sound[:length] * gain


def contact(t, rng, center, width, decay):
    body = noise(t, rng, (center, width, 1), (2700, 1600, .24))
    return body * env(t, .0018, decay)


def throat(t, rng, pitch, formants):
    shake = noise(t, rng, (18, 14, 1))
    frequency = pitch * (.76 + .36 * np.exp(-t * 10) + .085 * np.sin(32 * t) + .033 * shake)
    phase = np.cumsum(2 * np.pi * frequency / SAMPLE_RATE)
    voice = np.zeros_like(t)
    for harmonic in range(1, 31):
        hz = frequency * harmonic
        air = .17 + sum(amplitude * np.exp(-.5 * ((hz - center) / width) ** 2)
                         for center, width, amplitude in formants)
        voice += np.sin(harmonic * phase + harmonic * .31) * air / harmonic ** .69
    rasp = noise(t, rng, (650, 370, 1), (1820, 610, .44), (3650, 1100, .14))
    return (voice * .84 + rasp * (.20 + .07 * shake)) * env(t, .021, .132)


def flap(t, rng, center, strength):
    air = noise(t, rng, (center, center * .65, 1), (2450, 1120, .33))
    snap = tone(t, 106, 48) * env(t, .017, .045)
    return strength * (air * env(t, .034, .065) + snap * .48)


def ring(t, frequencies, decay):
    return sum(tone(t, f) * amplitude * env(t, .003, decay * (1 - .10 * i))
               for i, (f, amplitude) in enumerate(frequencies))


def gel(t, rng):
    value = contact(t, rng, 225, 180, .044) * .54
    for delay, f in ((.017, 284), (.043, 351), (.087, 182), (.132, 227)):
        add(value, tone(t, f, f * .56) * env(t, .003, .025), delay, .3)
    return value + tone(t, 86, 42) * env(t, .007, .093) * .36


def brush(t, rng):
    value = flap(t, rng, 580, .47)
    for delay in (.043, .064, .099):
        add(value, contact(t, rng, 920, 470, .012), delay, .18)
    add(value, tone(t, 146, 76) * env(t, .004, .052), .046, .3)
    return value


def skitter(t, rng):
    value = np.zeros_like(t)
    for delay, center, gain in ((0, 1600, .38), (.032, 2300, .32), (.074, 920, .64)):
        add(value, contact(t, rng, center, 550, .013), delay, gain)
    add(value, ring(t, [(390, .25), (617, .12), (1183, .15)], .047), .069)
    return value


def bat(t, rng):
    value = flap(t, rng, 950, .48)
    add(value, flap(t, rng, 1450, .63), .061)
    add(value, tone(t, 1160, 730) * env(t, .003, .025), .025, .17)
    add(value, contact(t, rng, 1980, 760, .025), .117, .21)
    return value


def raven(t, rng):
    value = flap(t, rng, 435, .46)
    add(value, throat(t, rng, 203, [(420, 120, .9), (1280, 330, .8)]), .026, .69)
    add(value, flap(t, rng, 700, .48), .103)
    return value


def fang(t, rng):
    value = throat(t, rng, 148, [(425, 150, .8), (1020, 235, .82), (2430, 490, .34)])
    add(value, contact(t, rng, 2250, 920, .019), .072, .32)
    add(value, contact(t, rng, 355, 190, .037), .079, .32)
    return value


def beast(t, rng):
    value = throat(t, rng, 75, [(292, 155, .96), (690, 240, .75), (1510, 410, .38)])
    add(value, throat(t, rng, 63, [(395, 160, .62), (930, 285, .53)]), .077, .55)
    add(value, stone(t, rng), .099, .61)
    return value


def stone(t, rng):
    value = tone(t, 81, 39) * env(t, .004, .112) * .67
    value += contact(t, rng, 152, 118, .089) * .31
    for delay, center, gain in ((.004, 750, .47), (.042, 1170, .19), (.088, 920, .16), (.143, 540, .11)):
        add(value, contact(t, rng, center, 260, .033), delay, gain)
    return value


def blade(t, rng):
    value = flap(t, rng, 1720, .36)
    add(value, contact(t, rng, 3080, 1300, .018), .064, .39)
    add(value, ring(t, [(490, .24), (718, .28), (1171, .22), (2860, .09)], .089), .066)
    add(value, tone(t, 121, 62) * env(t, .006, .047), .066, .34)
    return value


def frost(t, rng):
    value = flap(t, rng, 2150, .32)
    add(value, contact(t, rng, 4300, 1430, .019), .045, .42)
    for i, center in enumerate((3140, 2317, 1832, 3846)):
        add(value, ring(t, [(center, .11), (center * 1.28, .06)], .088), .05 + .026 * i)
    return value + tone(t, 190, 81) * env(t, .009, .067) * .23


def flame(t, rng):
    value = flap(t, rng, 300, .58)
    add(value, flap(t, rng, 620, .48), .041)
    for delay, gain in ((.024, .32), (.073, .19), (.131, .16), (.192, .14)):
        add(value, contact(t, rng, 2520, 1660, .018), delay, gain)
    return value + tone(t, 62, 41) * env(t, .015, .123) * .44


def thunder(t, rng):
    value = tone(t, 106, 45) * env(t, .004, .147) * .49
    for delay, gain in ((0, .52), (.024, .32), (.059, .38), (.106, .25), (.176, .15)):
        add(value, contact(t, rng, 3450, 1850, .012), delay, gain)
    return value + contact(t, rng, 238, 151, .165) * .46


def shade(t, rng):
    value = flap(t, rng, 925, .54)
    add(value, throat(t, rng, 98, [(480, 155, .8), (1650, 388, .67)]), .021, .61)
    add(value, tone(t, 164, 49) * env(t, .026, .144), .047, .36)
    return value


def pulse(t, rng):
    value = flap(t, rng, 1340, .29)
    add(value, ring(t, [(370, .34), (823, .29), (1319, .14), (2111, .1)], .117), .034)
    add(value, tone(t, 512, 226) * env(t, .005, .059), .047, .23)
    return value


def hit(t, rng):
    return (contact(t, rng, 540, 370, .033) * .48
            + contact(t, rng, 1600, 1150, .015) * .19
            + tone(t, 129, 59) * env(t, .004, .064) * .59)


def split(t, rng):
    value = flap(t, rng, 835, .57)
    add(value, blade(t, rng), .025, .44)
    add(value, stone(t, rng), .104, .51)
    for index in range(12):
        delay = .086 + index * .026 + rng.uniform(0, .019)
        center = rng.uniform(1810, 4360)
        gain = .34 * np.exp(-index * .17)
        add(value, contact(t, rng, center, 1100, .017), delay, gain)
        add(value, ring(t, [(center, .13), (center * 1.37, .06)], .083), delay, gain)
    return value


def save(name, duration, design, seed):
    t = time(duration)
    dry = design(t, np.random.default_rng(seed))
    mixed = dry.copy()
    for delay, gain in ((.033, .11), (.061, .08), (.106, .057), (.164, .034)):
        add(mixed, dry, delay, gain)
    mixed *= np.minimum(1, t / .002) * np.clip((duration - t) / .066, 0, 1)
    mixed = np.tanh(mixed * 1.19)
    mixed *= .83 / np.max(np.abs(mixed))
    with wave.open(str(OUTPUT / (name + ".wav")), "wb") as file:
        file.setparams((1, 2, SAMPLE_RATE, 0, "NONE", "not compressed"))
        file.writeframes((mixed * 32767).astype("<i2").tobytes())


def main():
    OUTPUT.mkdir(parents=True, exist_ok=True)
    cues = (
        ("gel", .43, gel), ("brush", .45, brush), ("skitter", .38, skitter),
        ("bat", .43, bat), ("raven", .54, raven), ("fang", .52, fang),
        ("beast", .77, beast), ("stone", .61, stone), ("blade", .48, blade),
        ("frost", .54, frost), ("flame", .63, flame), ("thunder", .69, thunder),
        ("shade", .63, shade), ("pulse", .53, pulse), ("hit", .36, hit), ("split", .91, split),
    )
    for index, (name, duration, design) in enumerate(cues):
        save(name, duration, design, 261204 + index * 137)
    print(f"Generated {len(cues)} original 48 kHz monster effects")


if __name__ == "__main__":
    main()
