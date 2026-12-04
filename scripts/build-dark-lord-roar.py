"""Synthesize the Dark Lord's original defeat roar as a mono 48 kHz WAV."""

from pathlib import Path
import wave

import numpy as np


RATE = 48000
DURATION = 2.18
OUTPUT = Path(__file__).resolve().parents[1] / 'public/assets/online/action-audio-v1/dark-lord-defeat-roar.wav'


def noise(t, generator, *bands):
    hz = np.fft.rfftfreq(t.size, 1 / RATE)
    filter_shape = sum(gain * np.exp(-0.5 * ((hz - center) / width) ** 2) for center, width, gain in bands)
    filtered = np.fft.irfft(np.fft.rfft(generator.normal(size=t.size)) * filter_shape, n=t.size)
    return filtered / np.sqrt(np.mean(filtered ** 2))


def vocal_body(t, generator, pitch, delay):
    age = np.maximum(0, t - delay)
    tension = np.minimum(age / .22, 1) * np.exp(-np.maximum(0, age - .28) / .71)
    flutter = noise(t, generator, (15, 11, 1), (40, 13, .26))
    fundamental = pitch * (.67 + .45 * tension + .055 * flutter + .028 * np.sin(2 * np.pi * age * 21))
    phase = np.cumsum(fundamental) * (2 * np.pi / RATE)
    timbre = np.clip((age - .12) / .63, 0, 1)
    voice = np.zeros_like(t)
    for harmonic in range(1, 49):
        frequency = harmonic * fundamental
        throat = .48 * np.exp(-.5 * ((frequency - (650 - 195 * timbre)) / 142) ** 2)
        mouth = .38 * np.exp(-.5 * ((frequency - (1330 - 330 * timbre)) / 255) ** 2)
        teeth = .20 * np.exp(-.5 * ((frequency - (2370 - 150 * timbre)) / 570) ** 2)
        voice += np.sin(harmonic * phase + (.34 * harmonic)) * (.22 + throat + mouth + teeth) / harmonic ** .87

    attack = np.minimum(age / .078, 1) ** .96
    tail = np.exp(-np.maximum(0, age - .3) / .34)
    breath = noise(t, generator, (560, 320, 1), (1310, 430, .72), (3190, 900, .26))
    pulse = .78 + .19 * np.sin(phase * .5) + .12 * np.sin(phase * .29)
    return (voice * pulse + breath * (.14 + .09 * tension)) * attack * tail * (age < 1.42)


def room(signal, generator):
    reflections = np.zeros_like(signal)
    for start, end, gain in [(29, 115, .13), (116, 380, .052), (381, 890, .021)]:
        taps = generator.uniform(start, end, 16)
        for tap in taps:
            offset = round(tap * RATE / 1000)
            reflections[offset] += gain * generator.uniform(.35, 1) * generator.choice([-1, 1])
    padded = 1 << ((signal.size * 2 - 1).bit_length())
    frequencies = np.fft.rfftfreq(padded, 1 / RATE)
    muffle = 1 / (1 + (frequencies / 1400) ** 1.6)
    return np.fft.irfft(np.fft.rfft(signal, padded) * np.fft.rfft(reflections, padded) * muffle, padded)[:signal.size]


def main():
    generator = np.random.default_rng(963705)
    t = np.arange(round(RATE * DURATION)) / RATE
    body = vocal_body(t, generator, 92, .028)
    undertone = vocal_body(t, generator, 62, .048) * .52
    secondary = vocal_body(t, generator, 74, .078) * .26
    sub = np.sin(2 * np.pi * (65 - 16 * np.minimum(t, .8)) * t) * .24
    sub *= np.minimum(t / .12, 1) * np.exp(-t / .31)
    exhale = noise(t, generator, (850, 570, 1), (2690, 930, .33)) * np.minimum(t / .06, 1) * np.exp(-t / .22) * .18
    dry = np.tanh((body + undertone + secondary + sub + exhale) * 1.4)
    dry *= np.clip((1.44 - t) / .16, 0, 1)
    track = dry + room(dry, generator) * .74
    track *= np.minimum(1, t / .008) * np.clip((DURATION - t) / .24, 0, 1)
    track -= np.mean(track)
    track *= .85 / np.max(np.abs(track))

    OUTPUT.parent.mkdir(parents=True, exist_ok=True)
    with wave.open(str(OUTPUT), 'wb') as output:
        output.setnchannels(1)
        output.setsampwidth(2)
        output.setframerate(RATE)
        output.writeframes(np.rint(track * 32767).astype('<i2').tobytes())


if __name__ == '__main__':
    main()
