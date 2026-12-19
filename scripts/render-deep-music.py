"""Chari Dungeon ZERO, original field and boss suites, floors 9–30.

Offline only. Python 3.11+ with numpy, soundfile and imageio-ffmpeg.
Run from repo root: python scripts/render-deep-music.py [9 10 ...].
No recorded samples, external sound banks or runtime synthesis required.
"""
from functools import lru_cache
from pathlib import Path
import sys
import subprocess
import imageio_ffmpeg
import numpy as np
import soundfile as sf

SR = 44100
TAU = 2 * np.pi
OUT = Path(__file__).resolve().parents[1] / "public/assets/audio"
# Each floor has a tonic, two lead voices + an arpeggio voice, then two scores.
# Score = title, quarter BPM, eighths per bar, two eight-bar harmonic periods
# and their melodies. Notes are natural-minor degrees 1–7, 8 = octave, 9 a b c
# continue upwards; '_' rests, '+' raises the seventh for the dominant chord.
SUITES = {
    9: ("water", "nereus", 62, "reed", "horn", "harp",
        ("Canals under Glass", 87, 6, "1761437V 3716645V",
         "35 429 618 53 461 587 492 +5 | 3a 974 835 681 6a 865 57 92+"),
        ("The Tide Has Teeth", 138, 6, "1671416V 3761437V",
         "5531 6685 7794 5835 486 538 6a68 9+5 | a53 794 68a 8958 46b 75a 9b79 +95")),
    10: ("twin", "ignivel", 59, "bell", "bow", "steel",
         ("Cinders on the Snow", 92, 8, "1617471V 6437314V",
          "58 686 35 972 4b6 97 851 52+ | 68a b86 a75 749 53a 958 646 +9"),
         ("Boreal Furnace", 161, 8, "1167346V 6374167V",
          "1553 5185 6816 4972 353a 64b8 6865 +959 | 68aa 5357 7949 864 58c8 a865 7947 9+52")),
    11: ("spore", "miseria", 64, "marimba", "flute", "bell",
         ("Mycelium at Dusk", 81, 6, "14514375 61735671",
          "_35 684 72 853 4_6 a75 497 25 | 681 853 94_ a53 752 6a8 924 18"),
         ("The Lantern Queen", 129, 6, "1473367V 1347612V",
          "185 686 9747 a73 57a 86a 974 5+9 | 8358 a75a b86 94b 86a 58c 462 95+")),
    12: ("sand", "kairos", 57, "duduk", "horn", "steel",
         ("Hours in Amber", 90, 8, "116V441V 674V612V",
          "1523 535 681 52+ 468 64 531 2+ | 68a 947 864 952 618 53 429 +5"),
         ("Turn of the Hourglass", 148, 8, "116V471V 6645312V",
          "1315 5512 8686 5+25 4686 792 3153 95+2 | 68a6 8ab8 64b 759 35a7 85c8 962 52+")),
    13: ("wreck", "morgan", 60, "bow", "duduk", "harp",
         ("Names upon the Keel", 78, 6, "1374661V 3167425V",
          "15 375 72 648 6_5 318 853 52 | 5a7 358 68a 97 486 42 752 +5"),
         ("Keelhaul Reel", 134, 6, "1374146V 3716467V",
          "1513 5753 742 468 8535 6864 318 5+2 | a75 a97 851 68a 4648 6a8 9749 +95")),
    14: ("gear", "gerhardt", 61, "steel", "pulse", "marimba",
         ("Brass Pendulum", 108, 7, "1716462V 3675147V",
          "135 427 531 686 468 6a8 642 92+ | 35a 8a6 749 257 835 4b8 97 52+"),
         ("Escapement", 147, 7, "1174632V 1617437V",
          "1513 5358 7497 8646 6816 35a7 4296 +952 | 858c 68a8 5353 7494 864b a75 9794 25+")),
    15: ("tempest", "twins", 63, "flute", "pulse", "steel",
         ("Eye of the Squall", 103, 8, "1374645V 6173437V",
          "581 a75 49 86b a86 468 572 +5 | 68a 85c 9b 7a5 684 357 479 9+5"),
         ("Gale against Thunder", 169, 8, "1761147V 3471612V",
          "1853 4927 6a86 538 1585 4686 7479 +95 | 537a 864b b974 58c8 8a6a 8358 4296 9+52")),
    16: ("root", "elda", 60, "flute", "reed", "harp",
         ("Above a Thousand Springs", 88, 6, "36473145 61736471",
          "357 681 46 972 3a 853 864 752 | 68a 58c b97 a53 186 684 947 18"),
         ("Unbroken Boughs", 127, 6, "3617461V 3473617V",
          "35a 86a 8538 749 4864 318 5358 2+5 | 75a b86 b79 a75 686a 85c8 974 +95")),
    17: ("rose", "valeris", 58, "organ", "bow", "steel",
         ("Nocturne for a Thorn", 77, 6, "114V674V 314V662V",
          "35 531 486 5+ 681 974 64 52 | 57a 853 6b8 952 86a a86 642 +5"),
         ("Masque of the Red Moon", 139, 6, "141V614V 3761432V",
          "1358 6864 8531 +52 68a8 5315 4686 9+5 | a75 794 86a 58c8 b864 a753 462 +95")),
    18: ("mirror", "rifrea", 65, "bell", "flute", "keys",
         ("A Second Reflection", 83, 8, "1637164V 3471612V",
          "853 685 37 947 358 586 684 +25 | 75a b86 947 538 681 835 249 52+"),
         ("Prism Waltz", 143, 6, "1637142V 6473516V",
          "8538 68a6 5375 4974 3585 8648 4264 9+5 | 68a 48b 749 a75 579 85c8 a86 52+")),
    19: ("rift", "void", 56, "pulse", "horn", "marimba",
         ("Weightless Faults", 98, 10, "1176412V 6375146V",
          "15_3 8531 947 68a 486_ 35 642 52+ | 8a68 75a 9b7 52 358c 86b 6a8 9+5"),
         ("Blade of the Beyond", 157, 8, "1761512V 4637614V",
          "1515 4972 6a86 531 7527 3585 6429 +52 | 468b 8a68 537a b974 686a 85c8 b864 9+52")),
    20: ("scales", "justia", 62, "horn", "organ", "bell",
         ("A Feather on the Scales", 76, 8, "146V376V 3167412V",
          "15 684 68a 952 57a 947 86 52+ | 375 58c a86 49b 864 358 642 +9"),
         ("Eclipse of Verdicts", 141, 8, "144V367V 6173432V",
          "1538 4864 68b8 95+2 357a 8a68 7497 +95 | 6818 58c8 b974 a75a b864 3753 4296 5+95")),
    21: ("steam","salamandra",62,"flute","reed","marimba",
         ("Lanterns in the Mist",92,6,"1476154V 3764172V",
          "35 64 797 681 53 645 421 _5 | 581 79a 864 642 35 974 46 5+"),
         ("A River Boiling",136,6,"1416732V 6174351V",
          "1535 646 1585 6816 7935 53a 4246 9+5 | 681a 589 7a97 4a86 535 865 159 ++5")),
    22: ("aurora","skoll",58,"keys","bow","bell",
         ("North without Morning",71,6,"1647312V 6471534V",
          "1_5 68 4b 97 3a5 81 24 _+ | 68a b46 79a 81 5_ 3a 642 9+"),
         ("Howl at the Vanished Moon",142,7,"1614176V 4327162V",
          "858 6a68 535 464b 151 797 686 9+95 | b864 a538 429 9794 531 681 4246 5+5")),
    23: ("torrent","raiju",64,"steel","pulse","harp",
         ("Stairs of Thunder",111,8,"1716437V 3647162V",
          "1853 797 351 6816 4b8 5a7 79 95+ | a85 6818 b864 797 38 618 249 +5"),
         ("Roar of the Rapids",167,8,"1176442V 3671417V",
          "815 838 7975 6a86 4b46 b68 425 9+5 | 853a 689 9797 8515 46b 535 797 5+9")),
    24: ("cinder","garuda",60,"reed","horn","steel",
         ("Thermals over Copper",122,10,"1346761V 7415362V",
          "5315 753 468 681a 974 681 358 59+ | 975 4864 53 572 a53 686 49 +95"),
         ("Molten Plumes",159,8,"1164374V 7613421V",
          "1158 5315 681 64b 35a 797 46b4 95+ | 9797 8a68 835 3575 4b8 249 531 59+")),
    25: ("chime","seraph",65,"bell","organ","keys",
         ("Little Hours of Glass",78,8,"3614714V 6731642V",
          "3_8 6a 15 4b6 79 853 64 9+ | 686 97 3a 851 6a 4b 294 5+"),
         ("Gloria in Silver",146,8,"3641517V 6174362V",
          "358a 681 4b8 1585 579 831 797 9+5 | 68aa 8353 7a9 4b6 a75 868 429 95+")),
    26: ("abyss","kraken",57,"duduk","bow","harp",
         ("Vault of Forgotten Dreams",66,6,"1761462V 6437165V",
          "51 7_4 68 35 4_6 81 42 +5 | 6a 4b 853 79 51 8_ 57 9+"),
         ("The Uncoiling",121,6,"1647461V 3714612V",
          "518 6864 4b6 797 468 681 535 95+ | a53 9794 851 46b 6a86 815 429 +5+")),
    27: ("solar","sol",63,"horn","steel","marimba",
         ("The Gilded Meridian",109,7,"1364172V 3645174V",
          "151 358 6a8 464 535 797 492 95+ | 3a7 681 4b6 57 851 79a 64 +9"),
         ("Furnace of the Sun",154,7,"1416372V 6714641V",
          "185 4646 535 686 3aa5 979 429 9+5 | 686a 794 8515 4b6 681 46b 531 955+")),
    28: ("blizzard","hresvelgr",59,"flute","bow","keys",
         ("A Stair Beyond the Sky",88,6,"1634712V 7364516V",
          "58 68 3a8 46 797 81 42 _9 | 975 35 68a 4b 579 831 68 +5"),
         ("Blades of Rime",169,8,"1734164V 3647312V",
          "5358 9794 3a5 4b6 853 8686 464 9+5 | 38a 68a8 b864 9794 535 151 424 95+")),
    29: ("umbra","vlad",58,"organ","horn","pulse",
         ("Fissures in the Throne",99,8,"1614267V 7346162V",
          "1_1 618 531 46 249 68 797 +5 | 7_4 357 b86 6a 831 61 49 5+"),
         ("Thronebreaker",175,8,"1116647V 3714612V",
          "1515 838 5315 6816 a686 464b 979 95+ | 353a 7979 1518 64b 8a68 5353 492 9+95")),
    30: ("prism","iris",62,"bell","horn","harp",
         ("Seven Lights Return",83,8,"1234567V 6437162V",
          "13 24 35 46 57 68 79 +5 | 8a6 b84 3a 975 831 681 492 5+"),
         ("Iris, First and Last",158,10,"1234567V 6741312V",
          "1358 2469 357a 468b 579c 68a8 79b9 +95 | 681a 9794 4b64 1585 3a75 8531 2496 +595")),
}

# Keep the last tonic near middle C. Put the bass in a playable register.
DEGREES = dict(zip("123456789abc+", [0,2,3,5,7,8,10,12,14,15,17,19,11]))
CHORDS = {"1": (0,3,7), "2": (2,5,8), "3": (3,7,10), "4": (5,8,12),
          "5": (-5,-2,2), "6": (-4,0,3), "7": (-2,2,5), "V": (-5,-1,2)}


def osc(hz, t):
    return np.sin(TAU * hz * t)


@lru_cache(maxsize=192)
def instrument(name, pitch, frames):
    attack, tail = {
        "bass": (.019,.18), "horn": (.051,.21), "reed": (.041,.32),
        "flute": (.055,.29), "duduk": (.033,.21), "organ": (.019,.22),
        "steel": (.004,.32), "keys": (.008,.78), "harp": (.006,.46),
        "bell": (.004,1.35), "marimba": (.004,.34), "bow": (.046,.25),
        "pulse": (.011,.18), "cloud": (.35,.64), "stab": (.016,.17),
    }[name]
    n = frames + round(tail * SR)
    t = np.arange(n, dtype=np.float32) / SR
    f = 440 * 2**((pitch - 69) / 12)
    attack = min(attack, frames / SR * .3)
    a = np.minimum(1, t / attack)
    r = np.clip((n / SR - t) / tail, 0, 1)
    envelope = a*(2-a) * r**2
    # Pitch glides into place before vibrato. Individual string sections drift
    # independently; the two sides are voiced with different tunings and attacks.
    vib = osc(4.83 + pitch % 5 * .073, t) * (1-np.exp(-np.maximum(0,t-.11)*6))
    glide = np.exp(-t*20)
    p = TAU*f*t + .14*vib + .25*glide
    if name == "bass":
        signal = np.sin(p)+.37*np.sin(2*p)+np.sin(3*p)*(.08+.28*glide)
        signal *= .62+.38*np.exp(-3*t)
    elif name in ("cloud", "bow", "horn", "stab"):
        spread = {"cloud":.0048, "bow":.0036, "horn":.0021, "stab":.003}[name]
        fall = {"cloud":1.7,"bow":1.23,"horn":1.33,"stab":1.08}[name]
        signal = np.zeros(n, np.float32)
        for h in range(1, min(12, int(13000/f))):
            mix = h**(-fall)
            if name == "horn" and h in (2,3):
                mix *= 1.57
            signal += (np.sin(p*h)*.52 + np.sin(p*(h*(1-spread))+.21*h)*.31 +
                       np.sin(p*(h*(1+spread*.84))-.37*h)*.27)*mix
        if name == "stab":
            signal *= .1+.9*np.exp(-t*9)
        if name == "cloud":
            signal *= .92+.08*osc(.9,t)
    elif name in ("bell", "harp", "steel", "keys", "marimba"):
        # Non-integer partials and distinct decay times for each resonator.
        partials, decay = {
            "bell": ((1.,2.006,3.98,5.43,6.85,9.1),1.23),
            "harp": ((1.,2.001,3.004,4.013,5.021),2.43),
            "steel": ((1.,2.002,3.01,4.019,5.04,6.09,7.15),3.64),
            "keys": ((1.,2.,3.011,4.021),1.62),
            "marimba": ((1.,3.997,9.6,11.48),5.65)
        }[name]
        signal = np.zeros(n,np.float32)
        for h, ratio in enumerate(partials):
            if f*ratio < 15800:
                signal += osc(f*ratio,t)*np.exp(-t*decay*(1+.81*h))/(1+h)**1.17
        signal += .18*osc(f*1.002,t)*np.exp(-t*decay*1.21)
        signal *= 1.3
    elif name == "organ":
        signal = np.sin(p)+.31*np.sin(2*p)+.28*np.sin(3*p)+.16*np.sin(4*p)+.13*np.sin(6*p)
        signal *= .81+.06*osc(5.83,t)
    elif name == "pulse":
        signal = np.sin(p+.87*np.sin(2*p)*np.exp(-t*12))+.26*np.sin(3*p)+.12*np.sin(5*p)
        signal *= .68+.32*np.exp(-t*7)
    else:
        color = {"flute":.12, "reed":.35, "duduk":.59}[name]
        p = p+.08*vib
        signal = np.sin(p)+color*(.82*np.sin(2*p)+.63*np.sin(3*p)+.32*np.sin(5*p))
        signal += (.055+.055*glide)*np.sin(4*p)
        signal *= .85+.08*glide+.037*osc(4.9,t)
    return (signal*envelope).astype(np.float32)


@lru_cache(maxsize=32)
def percussion(name, variant):
    rng = np.random.default_rng(20261213+variant)
    n = int(SR*{"kick":.65, "tom":.9, "rim":.15, "splash":1.9,
               "snare":.38, "hat":.17, "swell":1.9}[name])
    t = np.arange(n,dtype=np.float32) / SR
    noise = rng.standard_normal(n, dtype=np.float32)
    noise = np.convolve(noise, [.16,.25,.18,-.18,-.25,-.16], mode="same")
    if name in ("kick", "tom"):
        f = 50 if name == "kick" else [84,114,98,68][variant]
        pitch = TAU*(f*t+2.4*(1-np.exp(-t*37)))
        wave = np.sin(pitch) + .29*np.sin(1.53*pitch)*np.exp(-t*7)
        wave += .18*noise*np.exp(-t*120)
        wave *= np.exp(-t*(9 if name=="kick" else 6))
    elif name in ("rim","snare"):
        wave = np.sin(TAU*(186*t+.63*(1-np.exp(-t*58))))*np.exp(-t*29)
        if name == "snare":
            wave = .53*wave + noise*np.exp(-t*17)
        else:
            wave = (.65*osc(528,t)+.48*osc(833,t)+noise)*np.exp(-t*64)
    else:
        ring = sum(osc(freq,t) for freq in (3951,4188,5413,6153,8013))/12
        wave = (noise+ring)*np.exp(-t*(29 if name=="hat" else 3.1))
    wave *= np.minimum(1,t/.002)*np.minimum(1,(n/SR-t)/.03)
    return (wave[::-1] if name=="swell" else wave).astype(np.float32)


def hall(send, rate, boss):
    # Overlap-add stereo room, with the reverb tails folded onto beat one.
    block = 131072
    t = np.arange(2*SR) / SR
    result = np.zeros_like(send)
    for side in range(2):
        rng = np.random.default_rng(608+side)
        ir = rng.standard_normal(len(t))*np.exp(-t*(5.7 if boss else 3.6))
        ir = np.convolve(ir,[.08,.22,.4,.22,.08],mode="same")
        ir *= np.clip((t-.021)/.06,0,1)
        ir *= .65/np.linalg.norm(ir)
        response = np.fft.rfft(ir,2*block)
        wet = np.zeros(len(send)+2*block,dtype=np.float32)
        signal = .65*send[:,side]+.35*send[:,1-side]
        for i in range(0,len(send),block):
            wet[i:i+2*block] += np.fft.irfft(response*np.fft.rfft(signal[i:i+block],2*block))
        wet[:2*block] += wet[len(send):]
        result[:,side] = wet[:len(send)]
        for offset,amplitude in ((1.5,.29),(3,.15),(4.5,.06)):
            result[:,side] += np.roll(send[:,1-side],round(offset*rate))*amplitude
    return result

def render(floor, boss):
    field, enemy, key, lead, power, pluck, calm, danger = SUITES[floor]
    title,bpm,meter,chords,melody = danger if boss else calm
    eighth = SR*30/bpm
    harmony = chords.replace(" ","")
    phrases = melody.replace("|","").split()
    assert len(harmony)==len(phrases)==16
    # Opening, exposition, answer, bridge, recapitulation and pickup.
    sections = [0,1,2,3,4,5,6,7] if boss else [0,1,2,4,5,7]
    frames = round(8*len(sections)*meter*eighth)
    dry = np.zeros((frames,2),np.float32)
    send = np.zeros_like(dry)
    rng = np.random.default_rng(611+floor+int(boss)*100)
    def place(samples, when, gain, pan, wet):
        pos = round(when*eighth)%frames
        span = len(samples)
        for channel,sign in enumerate((-1,1)):
            data = samples*(gain*((1+sign*pan)*.5)**.5)
            count = min(span,frames-pos)
            dry[pos:pos+count,channel] += data[:count]
            send[pos:pos+count,channel] += data[:count]*wet
            if count<span:
                dry[:span-count,channel] += data[count:]
                send[:span-count,channel] += data[count:]*wet

    def note(kind,pitch,when,length,level,pan=0):
        timbre = instrument(kind,pitch,round(length*eighth))
        wet = {"bass":.03,"cloud":.53,"stab":.27,"harp":.52,"bell":.57}.get(kind,.3 if boss else .48)
        place(timbre,when+rng.uniform(-.016,.016),level*rng.uniform(.92,1.08),pan,wet)

    accents = {6:(0,3),7:(0,3,5),8:(0,3,6),10:(0,3,6,8)}[meter]
    for section_index,section in enumerate(sections):
        verse = section in (0,1,3,5)
        quiet = section in (0,4)
        climax = section in (2,6,7)
        for j in range(8):
            bar = section_index*8+j
            start = bar*meter
            idx = j if verse else j+8
            chord = CHORDS[harmony[idx]]
            root = key+chord[0]
            pad = "organ" if floor in (17,20,25,29,30) and not quiet else "cloud"
            for i,interval in enumerate(chord):
                pitch = key+interval
                note(pad,pitch-(12 if i>0 and pitch>68 else 0),start,meter*.96,
                     .044 if pad=="organ" else .076,(-.7,.6,-.17)[i])
                if climax:
                    note("bow",pitch-12,start,meter*.8,.051,(-.48,.22,.72)[i])
            bass = root-24 if root>=57 else root-12
            note("bass",bass,start,meter*(.32 if boss else .73),.225 if boss else .16)
            if not quiet or boss:
                for k in accents[1:]:
                    pitch = bass+(7 if k==accents[-1] else 12)
                    note("bass",pitch,start+k,.82,.138 if boss else .083)
            # Make the harmonic rhythm breathe, resolving the final dominant
            # only once the loop returns. The instruments enter at different bars.
            if section!=4 or j>=4:
                line = ((0,2,1,2,3,2,1,2),(0,1,2,1,3,2,1,0),(3,2,1,0,2,1,0,1))[floor%3]
                for k in range(meter):
                    if (quiet or floor in (9,13,20,22,26,30) and not boss) and k%2 and k not in accents:
                        continue
                    index = line[(k+section%2*2)%8]
                    pitch = key+(chord[index] if index<3 else chord[0]+12)
                    note(pluck,pitch,start+k,.93,.067 if k in accents else .047,.43 if k%2 else -.46)
                    if boss and k in accents:
                        note("stab",root-12,start+k,.86,.137,-.24)
                        note("stab",root-5,start+k+.04,.76,.085,.32)
            if j==0:
                place(percussion("swell",section%4),start-1.9*SR/eighth,.081,.3,.5)
                place(percussion("splash",section%4),start,.145 if boss else .048,-.34,.43)
            if not quiet or boss or j>=4:
                hits = accents if boss else (0,)
                for k in hits:
                    place(percussion("kick",0),start+k,.4 if boss else .2,0,.07)
                if boss or climax or floor in (12,14,19,23,24,27):
                    for k in ((2,6) if meter==8 else (3,)):
                        place(percussion("snare" if boss else "rim",j%4),start+k,
                              .245 if boss else .097,-.19,.29)
                for k in range(meter):
                    if not boss and k%2==0:
                        continue
                    place(percussion("hat",k%4),start+k,.057 if boss else .026,.32,.15)
                if j%4==3:
                    for k in range(4 if boss else 2):
                        place(percussion("tom",k),start+meter-2+k*(.5 if boss else 1),
                              .13+k*.028,-.36+.23*k,.36)
            if section==0 and j<4 and not boss:
                note(pluck,key+chord[2]+12,start+1,2,.072,.37)
                continue
            phrase = phrases[idx]
            if section==4:
                # Trade the main hook for a lower, more distant answer.
                phrase = phrase[0]+phrase[-1]
            if len(phrase)==2:
                cuts = (0,3 if meter in (6,7) else meter//2)
            elif len(phrase)==3:
                cuts = (0,meter//2,meter-1) if j%2 else (0,2,meter//2+1)
            else:
                cuts = {6:(0,1,3,4),7:(0,2,3,5),8:(0,3,4,6),10:(0,3,6,8)}[meter]
                if j%2 and meter==8:
                    cuts=(0,1,3,5)
            for k,symbol in enumerate(phrase):
                if symbol=="_":
                    continue
                length = (cuts+(meter,))[k+1]-cuts[k]
                pos = start+cuts[k]
                pitch = key+DEGREES[symbol]
                voice = power if boss else lead
                if section in (3,4):
                    voice = lead if boss else ("bow" if lead=="bell" else "keys")
                if j%4==3 and k==len(phrase)-1 and section in (1,5,6):
                    note(pluck,pitch+12,pos+.49,.8,.058,.59)
                note(voice,pitch-(12 if section==4 else 0),pos,length*.91,
                     .222 if boss else .17,.09 if verse else -.08)
                if climax or section==5:
                    note("horn" if boss else "bow",pitch-12,pos+.024,length*.88,
                         .11 if boss else .062,.36)
                if boss and section in (2,6,7) and length>=2 and k==0:
                    note("steel",pitch+12,pos,.83,.08,-.43)
                if not boss and section==7 and j%2:
                    note("bell",pitch,pos+.26,length,.043,-.63)

    mixed = dry+hall(send,eighth,boss)
    mixed -= mixed.mean(axis=0)
    mixed = np.tanh(mixed*1.22)
    mixed *= (10**(-18.6/20))/np.sqrt(np.mean(mixed**2))
    high = np.abs(mixed)>.68
    mixed[high] = np.sign(mixed[high])*(.68+.13*np.tanh((np.abs(mixed[high])-.68)/.13))
    out = OUT/f"village-{field}.mp3" if floor>30 else OUT/f"floor{floor:02}-{enemy if boss else field}-v1.mp3"
    subprocess.run([imageio_ffmpeg.get_ffmpeg_exe(),"-loglevel","error","-y",
        "-f","f32le","-ac","2","-ar",str(SR),"-i","-","-codec:a","libmp3lame","-b:a","144k",
        "-metadata","title="+title,"-metadata","album=Chari Dungeon ZERO",str(out)],
        input=mixed.astype("<f4",copy=False).tobytes(),check=True)
    audio,sr = sf.read(out,dtype="float32")
    assert sr==SR and len(audio)==frames and audio.shape[1]==2
    db = 10*np.log10(np.mean(audio**2))
    seam = np.max(np.abs(audio[0]-audio[-1]))
    peak = np.max(np.abs(audio))
    print(out.name,title,round(frames/SR,1),"sec",f"{db:.2f} dBFS  peak={peak:.3f}  seam={seam:.4f}",flush=True)
    assert -20<db<-17 and peak<.97 and seam<.12
    assert min(np.mean(a**2) for a in np.array_split(audio,int(frames/SR)))>.00009
    instrument.cache_clear()


if __name__=="__main__":
    for number in map(int,sys.argv[1:] or SUITES):
        render(number,False)
        render(number,True)
