"""Score, sound design and final mix, all synthesised here so it is ours and timed to the edit.

Inputs:  build/narration.wav, timeline.js, build/shots.json (written by render.js)
Output:  build/mix.wav (48 kHz stereo, -14 LUFS integrated)

Music: a quiet bed in D Dorian. A cello-like drone, a slow string pad following the story's
chords, and a plucked lyre (Karplus-Strong) for the antique colour. It sits ~16 dB under the voice
and ducks further while he speaks. Foley: wind (exteriors loud, muffled inside the tent), fire,
snow footsteps on each heel strike of the walk cycles, reed pen on parchment, cloak flutter on the
ridge, a distant bell in the scriptorium.
"""
import json
from pathlib import Path
import numpy as np
import soundfile as sf
from scipy import signal
import pyloudnorm as pyln

HERE = Path(__file__).parent
SR = 48000
rng = np.random.default_rng(7)

TL = json.loads((HERE / "timeline.js").read_text().split("=", 1)[1].strip().rstrip(";"))
SH = json.loads((HERE / "build" / "shots.json").read_text())
DUR = SH["duration"]
N = int(DUR * SR) + SR
t = np.arange(N) / SR


def shot(prefix):
    for s in SH["shots"]:
        if s["name"].startswith(prefix + " "):
            return s["s"], s["e"]
    raise KeyError(prefix)


def word_t(line, word, k=0, end=False):
    ws = [w for w in TL["words"] if w["line"] == line and "".join(c for c in w["w"].lower() if c.isalnum()) == word]
    w = ws[min(k, len(ws) - 1)]
    return w["e"] if end else w["s"]


def env(a, b, fade_in=.6, fade_out=.8):
    """0..1 gate between a and b seconds with smooth fades."""
    e = np.clip((t - a) / max(fade_in, 1e-3), 0, 1) * np.clip((b - t) / max(fade_out, 1e-3), 0, 1)
    return e * e * (3 - 2 * e)


def sos(kind, f, order=2):
    return signal.butter(order, f, btype=kind, fs=SR, output="sos")


def filt(x, kind, f, order=2):
    return signal.sosfilt(sos(kind, f, order), x)


def smooth_noise(rate, seed):
    """Slow random control signal in [-1,1] (rate in Hz)."""
    r = np.random.default_rng(seed)
    pts = r.uniform(-1, 1, int(DUR * rate) + 4)
    return np.interp(t * rate, np.arange(len(pts)), pts)


def reverb_ir(seconds, seed, damp=6000):
    r = np.random.default_rng(seed)
    n = int(seconds * SR)
    ir = r.standard_normal((2, n)) * np.exp(-np.arange(n) / SR * 6.9 / seconds)
    ir = np.stack([filt(ch, "lowpass", damp) for ch in ir])
    ir[:, :int(.012 * SR)] *= np.linspace(0, 1, int(.012 * SR))
    return ir / np.sqrt((ir ** 2).sum(axis=1, keepdims=True))


def stereo_verb(x, ir, wet):
    y = np.stack([signal.fftconvolve(x, ir[0])[:N], signal.fftconvolve(x, ir[1])[:N]])
    return np.stack([x, x]) * (1 - wet) + y * wet


def db(x):
    return 10 ** (x / 20)


# ---------------------------------------------------------------- voice
v, vsr = sf.read(HERE / "build" / "narration.wav")
v = signal.resample_poly(v, SR, vsr)
voice = np.zeros(N); voice[:len(v)] = v[:N]
voice = filt(voice, "highpass", 75)
# gentle warmth (low shelf ~ +2 dB) and soften the TTS top end
b, a = signal.iirpeak(170 / (SR / 2), 0.8); voice = voice + 0.18 * signal.lfilter(b, a, voice)
voice = voice - 0.25 * filt(voice, "highpass", 7500)
# slow RMS compressor, 3:1 above threshold
lvl = np.sqrt(np.maximum(filt(voice ** 2, "lowpass", 8), 0) + 1e-9)
thr = np.percentile(lvl[lvl > 1e-3], 60)
gain = np.where(lvl > thr, (lvl / thr) ** (1 / 3 - 1), 1.0)
voice = voice * gain
voice_st = stereo_verb(voice, reverb_ir(0.45, 1, damp=5000), 0.10)  # small room, just enough to place it
speech_env = filt(np.abs(voice), "lowpass", 3)
speech_env = speech_env / (speech_env.max() + 1e-9)

# ---------------------------------------------------------------- music
NOTE = {n: i for i, n in enumerate(["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"])}


def hz(name):
    n, o = name[:-1], int(name[-1])
    return 440 * 2 ** ((NOTE[n.replace("b", "")] - (1 if "b" in n and len(n) > 1 else 0) + 12 * (o + 1) - 69) / 12)


def saw(f, phase_mod=None):
    ph = np.cumsum(np.full(N, f) * (1 + (phase_mod if phase_mod is not None else 0)) / SR)
    return 2 * (ph % 1) - 1


chords = [  # (start, notes) for the string pad; follows the story beats
    (0, ["D3", "A3", "E4"]),                          # cold night, open fifth + 9th
    (shot("C")[0], ["D3", "F3", "A3", "C4"]),         # camp, Dm7
    (shot("D1")[0], ["Bb2", "F3", "A3", "D4"]),       # lamplight, Bbmaj7
    (shot("E")[0], ["G2", "D3", "Bb3", "F4"]),        # dawn, Gm7
    (word_t(4, "rising") - .3, ["F2", "C3", "A3", "E4"]),  # "I am rising": lift to Fmaj7
    (shot("F1")[0], ["D2", "A2", "F3", "C4"]),        # purple: low Dm
    (shot("F2")[0], ["Bb1", "F2", "D3", "A3"]),
    (shot("G1")[0], ["G2", "D3", "Bb3", "D4"]),       # manuscript
    (shot("G3")[0], ["F2", "C3", "A3", "C4"]),
    (shot("H")[0], ["Bb2", "F3", "D4", "F4"]),        # dawn walk
    (shot("I")[0], ["D2", "A2", "F#3", "D4"]),        # resolve to D major
]
pad = np.zeros((2, N))
for i, (s, notes) in enumerate(chords):
    e_ = chords[i + 1][0] if i + 1 < len(chords) else DUR + 2
    g = env(s - 1.2, e_ + 1.2, 2.0, 2.2)
    for k, nm in enumerate(notes):
        f = hz(nm)
        vib = 0.0025 * np.sin(2 * np.pi * (4.6 + .3 * k) * t + k)
        layer = sum(saw(f * 2 ** (d / 1200), vib) for d in (-7, 0, 6)) / 3
        layer = filt(layer, "lowpass", 900 + 300 * k, order=2) * g * (0.9 if k else 1.0)
        pan = (k / max(1, len(notes) - 1)) - .5
        pad[0] += layer * (1 - pan * .6); pad[1] += layer * (1 + pan * .6)
breath_mod = 0.75 + 0.25 * smooth_noise(0.15, 3)
pad *= breath_mod * 0.05

# drone: low D with a slow bow-like swell; drops out under the scriptorium, returns for the end
drone = (saw(hz("D2"), 0.0015 * np.sin(2 * np.pi * 5 * t)) + .6 * saw(hz("A2"))) / 1.6
drone = filt(drone, "lowpass", 380, order=3) * (0.7 + 0.3 * smooth_noise(0.12, 5))
drone *= (1 - 0.8 * env(shot("G1")[0], shot("G3")[1], 1.5, 2.5)) * env(0, DUR + 1, 2.5, 3.0)
drone = np.stack([drone, drone]) * 0.05

# lyre: Karplus-Strong plucks, D Dorian, sparse phrases, more present in quiet moments


def pluck(f, dur=3.5, bright=.5, seed=0):
    n = int(dur * SR); p = int(SR / f)
    r = np.random.default_rng(seed)
    y = np.zeros(n + p)
    y[:p] = filt(r.uniform(-1, 1, p), "lowpass", 1500 + 4000 * bright) if p > 20 else r.uniform(-1, 1, p)
    d = 0.4985 + 0.0013 * (f < 300)
    for s in range(p, n + p, p):
        blk = y[s - p:s]
        nxt = d * (blk + np.roll(blk, -1))
        y[s:s + p] = nxt[:min(p, n + p - s)]
    return y[p:] * np.exp(-np.arange(n) / SR * 0.8)


lyre = np.zeros(N)
phr = [(0.6, "A4"), (2.2, "D5"), (3.4, "C5"), (5.0, "A4")]  # (time, note): the opening, then answers between lines
motif = ["D5", "E5", "F5", "A4", "C5", "D5", "A4", "G4"]
anchors = [TL["lines"][i]["end"] + .05 for i in range(len(TL["lines"]) - 1)]
for i, a_ in enumerate(anchors):  # a two-note answer in each gap between spoken lines
    phr.append((a_, motif[i % len(motif)])); phr.append((a_ + .42, motif[(i + 3) % len(motif)]))
for k, tt in enumerate(np.arange(shot("G1")[0] + .3, shot("G1")[1], 1.6)):  # slow figure in the scriptorium
    phr.append((tt, ["D4", "F4", "A4", "C5", "A4"][k % 5]))
for k, nm in enumerate(["D4", "A4", "D5", "F#5", "A5", "D5"]):  # final arpeggio, D major
    phr.append((TL["lines"][10]["end"] + .2 + k * .32, nm))
for i, (tt, nm) in enumerate(phr):
    y = pluck(hz(nm), 3.5, .45 + .1 * (i % 3), seed=i)
    s = int(tt * SR)
    if s < N:
        lyre[s:s + len(y)] += y[:N - s] * (0.9 if i % 2 else 1.0)
lyre_st = stereo_verb(lyre, reverb_ir(2.6, 2, damp=4500), 0.45) * 0.09

music = pad + drone + lyre_st
music = np.stack([ch for ch in stereo_verb(music.mean(0), reverb_ir(3.0, 3, 3500), 0.35)]) * .5 + music * .5

# ---------------------------------------------------------------- foley
noise = lambda seed: np.random.default_rng(seed).standard_normal(N)
ext = (env(*shot("A1"), .05, .3) + env(*shot("A2"), .3, .3) + env(*shot("C"), .3, .3) + env(shot("F1")[0], shot("F2")[1], .3, .3) * 1.6
       + env(shot("H")[0], DUR + 1, .4, 2.0) * .8)
inside = env(*shot("B"), .3, .3) + env(shot("D1")[0], shot("D2")[1], .3, .3) * .6 + env(*shot("E"), .3, .3)
gust = 0.55 + 0.45 * smooth_noise(0.25, 11)
windL = filt(noise(1), "bandpass", [180, 1100]) * gust + 0.25 * filt(noise(2), "bandpass", [1400, 2600]) * np.clip(smooth_noise(0.4, 12), 0, 1)
windR = filt(noise(3), "bandpass", [180, 1100]) * gust + 0.25 * filt(noise(4), "bandpass", [1400, 2600]) * np.clip(smooth_noise(0.4, 13), 0, 1)
muffled = filt(noise(5), "lowpass", 300) * gust * 1.6  # wind against the leather, heard from inside
wind = np.stack([windL * ext + muffled * inside, windR * ext + muffled * inside]) * 0.020


def crackle(rate, seed, level_env):
    r = np.random.default_rng(seed)
    out = np.zeros(N)
    times = np.cumsum(r.exponential(1 / rate, int(DUR * rate * 1.3)))
    for tt in times[times < DUR]:
        s = int(tt * SR); L = int(r.uniform(.004, .03) * SR)
        burst = r.standard_normal(L) * np.exp(-np.arange(L) / (L / 4)) * r.uniform(.2, 1) ** 2
        out[s:s + L] += burst[:N - s]
    out = filt(out, "highpass", 900) + 0.6 * filt(noise(seed + 50), "lowpass", 160) * 0.3
    return out * level_env


fire = crackle(18, 21, env(*shot("A2"), .3, .4) * 1.0 + env(*shot("C"), .4, .4) * 0.55 + env(*shot("D1"), .3, .3) * .25 + env(*shot("A1"), .3, .3) * .15) * 0.05


def crunch_at(times, level, seed):
    r = np.random.default_rng(seed)
    out = np.zeros(N)
    for tt in times:
        s = int(tt * SR)
        if s < 0 or s >= N:
            continue
        L = int(.16 * SR)
        x = np.zeros(L)
        for g in range(14):  # granular snow squeak
            o = int(r.uniform(0, .1) * SR); gl = int(r.uniform(.004, .02) * SR)
            if o + gl < L:
                x[o:o + gl] += r.standard_normal(gl) * np.hanning(gl) * r.uniform(.3, 1)
        x = filt(x, "bandpass", [500, 5000]) * np.exp(-np.arange(L) / (.06 * SR))
        out[s:s + L] += x[:N - s] * level * r.uniform(.75, 1)
    return out


def heel_strikes(t0, t1, T, lt_offset):
    out = []
    for oi in (.5, 0):
        for n in range(-10, 200):
            lt = (n - oi) * T - lt_offset
            if 0 <= lt <= t1 - t0:
                out.append(t0 + lt)
    return sorted(out)


cs, ce = shot("C"); hs, he = shot("H")
steps = crunch_at(heel_strikes(cs, ce, 1.22, 2.4), .9, 31) + crunch_at(heel_strikes(hs, he, 1.3, 0), 1.0, 32)
steps = steps * 0.06

# reed pen scratching: on while text is being written in the close-ups and the lamplight shot
pen_gate = env(*shot("D1"), .2, .2) * .5 + env(*shot("D2"), .2, .2) + env(*shot("G3"), .2, .2)
strokes = np.clip(np.sin(2 * np.pi * 7.3 * t + 2 * smooth_noise(2, 41)) * .8 + smooth_noise(6, 42) * .6, 0, 1) ** 1.5
pen = filt(noise(43), "bandpass", [2200, 6500]) * strokes * pen_gate * 0.03

# cloak flutter on the ridge
flap = np.clip(smooth_noise(9, 51), 0, 1) ** 2 * (0.5 + 0.5 * gust)
cloth = filt(noise(52), "bandpass", [90, 700]) * flap * env(shot("F1")[0], shot("F2")[1], .3, .3) * 0.05

# distant bell as we arrive in the scriptorium, centuries later
bell = np.zeros(N); gs = shot("G1")[0] + .2
for ratio, amp, dec in ((0.5, .6, 4.0), (1.0, 1.0, 3.0), (1.19, .5, 2.2), (1.5, .4, 2.0), (2.0, .35, 1.4), (2.74, .2, 1.0)):
    tt = np.clip(t - gs, 0, None)
    bell += amp * np.sin(2 * np.pi * 220 * ratio * tt) * np.exp(-tt / dec) * (t >= gs)
bell_st = stereo_verb(filt(bell, "lowpass", 2500), reverb_ir(3.5, 9, 3000), .7) * 0.012
room = filt(noise(61), "lowpass", 200) * env(shot("G1")[0], shot("G3")[1], .5, .5) * 0.01

sfx = wind + np.stack([fire, fire]) + np.stack([steps, steps * .9]) + np.stack([pen, pen]) + np.stack([cloth * 1.1, cloth * .9]) + bell_st + np.stack([room, room])

# ---------------------------------------------------------------- mix
meter = pyln.Meter(SR)


def norm_to(x, lufs):
    cur = meter.integrated_loudness(x.T)
    return x * db(lufs - cur)


voice_st = norm_to(voice_st, -16.0)
music = norm_to(music, -31.0)  # "very subtle"
sfx = norm_to(sfx, -33.0)
duck = 1 - 0.45 * np.clip(filt(speech_env, "lowpass", 1.5) * 3, 0, 1)  # about -5 dB under speech
mix = voice_st + music * duck + sfx * (1 - 0.3 * (1 - duck))
mix *= env(0, DUR, .3, 1.2)
mix = norm_to(mix, -14.0)
peak = np.abs(mix).max()
if peak > db(-1.0):  # soft limit the rare peak instead of turning everything down
    lim = db(-1.0)
    mix = np.where(np.abs(mix) > lim * .8, np.sign(mix) * (lim * .8 + (lim * .2) * np.tanh((np.abs(mix) - lim * .8) / (lim * .2))), mix)
mix = mix[:, :int(DUR * SR)]
sf.write(HERE / "build" / "mix.wav", mix.T.astype(np.float32), SR, subtype="PCM_24")
print(f"mix.wav {DUR:.2f}s  integrated {meter.integrated_loudness(mix.T):.1f} LUFS  peak {20*np.log10(np.abs(mix).max()):.1f} dBFS")
