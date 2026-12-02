"""Score, sound design and final mix for "Out of Bed" (all synthesised here, timed to the edit).

Inputs:  build/narration.wav, timeline.js, build/shots.json (written by render.js)
Output:  build/mix.wav (48 kHz stereo, -14 LUFS integrated, -1 dBFS peak)
"""
import json
from pathlib import Path
import numpy as np
import soundfile as sf
from scipy import signal
import pyloudnorm as pyln

HERE = Path(__file__).parent
SR = 48000
TL = json.loads((HERE / "timeline.js").read_text().split("=", 1)[1].strip().rstrip(";"))
SH = json.loads((HERE / "build" / "shots.json").read_text())
DUR = SH["duration"]
N = int(DUR * SR) + SR
t = np.arange(N) / SR
L = TL["lines"]


def shot(code):
    s = next(s for s in SH["shots"] if s["name"].split()[0] == code)
    return s["s"], s["e"]


def word_t(line, word, end=False):
    w = next(w for w in TL["words"] if w["line"] == line and "".join(c for c in w["w"].lower() if c.isalnum()) == word)
    return w["e"] if end else w["s"]


def env(a, b, fi=.5, fo=.7):
    e = np.clip((t - a) / max(fi, 1e-3), 0, 1) * np.clip((b - t) / max(fo, 1e-3), 0, 1)
    return e * e * (3 - 2 * e)


def filt(x, kind, f, order=2):
    return signal.sosfilt(signal.butter(order, f, btype=kind, fs=SR, output="sos"), x)


def ctrl(rate, seed):
    r = np.random.default_rng(seed); pts = r.uniform(-1, 1, int(DUR * rate) + 4)
    return np.interp(t * rate, np.arange(len(pts)), pts)


def noise(seed):
    return np.random.default_rng(seed).standard_normal(N)


def ir(seconds, seed, damp):
    r = np.random.default_rng(seed); n = int(seconds * SR)
    x = r.standard_normal((2, n)) * np.exp(-np.arange(n) / SR * 6.9 / seconds)
    x = np.stack([filt(c, "lowpass", damp) for c in x]); x[:, :int(.01 * SR)] *= np.linspace(0, 1, int(.01 * SR))
    return x / np.sqrt((x ** 2).sum(axis=1, keepdims=True))


def verb(x, imp, wet):
    y = np.stack([signal.fftconvolve(x, imp[0])[:N], signal.fftconvolve(x, imp[1])[:N]])
    return np.stack([x, x]) * (1 - wet) + y * wet


db = lambda x: 10 ** (x / 20)

# ---------------------------------------------------------------- voice
v, vsr = sf.read(HERE / "build" / "narration.wav")
v = signal.resample_poly(v, SR, vsr)
voice = np.zeros(N); voice[:len(v)] = v[:N]
voice = filt(voice, "highpass", 75)
b, a = signal.iirpeak(140 / (SR / 2), 0.7); voice = voice + 0.24 * signal.lfilter(b, a, voice)
voice = voice - 0.25 * filt(voice, "highpass", 7500)
lvl = np.sqrt(np.maximum(filt(voice ** 2, "lowpass", 8), 0) + 1e-9); thr = np.percentile(lvl[lvl > 1e-3], 60)
voice = voice * np.where(lvl > thr, (lvl / thr) ** (1 / 3 - 1), 1.0)
# "But it's nicer in here." — said from under the blanket: muffled and a touch quieter
m = env(L[5]["start"] - .08, L[5]["end"] + .1, .06, .1)
voice = voice * (1 - m) + filt(voice, "lowpass", 900, 3) * 1.25 * m
voice_st = verb(voice, ir(0.75, 1, 3800), 0.13)  # a darker, slightly larger room: reflective, not boomy
speech = filt(np.abs(voice), "lowpass", 3); speech /= speech.max() + 1e-9

# ---------------------------------------------------------------- music
NOTE = {n: i for i, n in enumerate(["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"])}


def hz(nm):
    n, o = nm[:-1], int(nm[-1]); flat = len(n) > 1 and n[1] == "b"
    return 440 * 2 ** ((NOTE[n[0]] - flat + 12 * (o + 1) - 69) / 12)


def saw(f, pm=0):
    ph = np.cumsum(np.full(N, f) * (1 + pm) / SR); return 2 * (ph % 1) - 1


chords = [
    (0, ["D3", "A3", "E4"]),                       # night, the hook: open, unresolved
    (L[1]["start"], ["D3", "F3", "A3", "C4"]),     # the empire, the camp
    (L[2]["start"], ["Bb2", "F3", "A3", "D4"]),    # lamplight, writing
    (L[3]["start"], ["G2", "D3", "Bb3", "F4"]),    # dawn, the first line
    (word_t(3, "rising") - .25, ["F2", "C3", "A3", "E4"]),  # "I'm rising": lift
    (L[4]["start"], ["D2", "A2", "F3", "C4"]),     # the counter-argument
    (L[5]["start"], ["Bb2", "F3", "D4"]),          # "nicer in here": warm and lazy
    (L[6]["start"], ["C3", "G3", "F4"]),           # the door bursts: suspended
    (L[7]["start"], ["F2", "C3", "A3", "E4"]),     # birds, ants, bees
    (L[8]["start"], ["Bb2", "F3", "D4", "F4"]),    # then he got up
    (L[9]["start"], ["D2", "A2", "F#3", "D4"]),    # resolve to D major
]
pad = np.zeros((2, N))
for i, (s, notes) in enumerate(chords):
    e_ = chords[i + 1][0] if i + 1 < len(chords) else DUR + 2
    g = env(s - .8, e_ + .8, 1.4, 1.6)
    for k, nm in enumerate(notes):
        f = hz(nm); vib = .0025 * np.sin(2 * np.pi * (4.6 + .3 * k) * t + k)
        layer = filt(sum(saw(f * 2 ** (d / 1200), vib) for d in (-7, 0, 6)) / 3, "lowpass", 900 + 300 * k) * g
        pan = k / max(1, len(notes) - 1) - .5; pad[0] += layer * (1 - pan * .6); pad[1] += layer * (1 + pan * .6)
pad *= (0.75 + 0.25 * ctrl(.15, 3)) * .05
# a slow swell into the last line
pad *= 1 + .6 * env(L[9]["start"] - .5, DUR + 1, 3, 2)
drone = filt((saw(hz("D2"), .0015 * np.sin(2 * np.pi * 5 * t)) + .6 * saw(hz("A2"))) / 1.6, "lowpass", 380, 3) * (.7 + .3 * ctrl(.12, 5))
drone = np.stack([drone, drone]) * .05 * env(0, DUR + 1, 2, 3)


def pluck(f, dur=3.2, bright=.5, seed=0):
    n = int(dur * SR); p = int(SR / f); r = np.random.default_rng(seed); y = np.zeros(n + p)
    y[:p] = filt(r.uniform(-1, 1, p), "lowpass", 1500 + 4000 * bright); d = .4985 + .0013 * (f < 300)
    for s in range(p, n + p, p):
        blk = y[s - p:s]; nxt = d * (blk + np.roll(blk, -1)); y[s:s + p] = nxt[:min(p, n + p - s)]
    return y[p:] * np.exp(-np.arange(n) / SR * .8)


lyre = np.zeros(N); motif = ["D5", "E5", "F5", "A4", "C5", "D5", "A4", "G4"]
notes = [(.5, "A4"), (1.9, "D5")]
for i in range(len(L) - 1):
    gap = L[i]["end"] + .04; notes += [(gap, motif[i % 8]), (gap + .36, motif[(i + 3) % 8])]
for k, nm in enumerate(["D4", "A4", "D5", "F#5", "A5", "D5"]):
    notes.append((L[9]["end"] + .25 + k * .3, nm))
for i, (tt, nm) in enumerate(notes):
    y = pluck(hz(nm), 3.2, .45 + .1 * (i % 3), seed=i); s = int(tt * SR)
    if s < N: lyre[s:s + len(y)] += y[:N - s]
lyre_st = verb(lyre, ir(2.6, 2, 4500), .45) * .09
music = pad + drone + lyre_st
music = verb(music.mean(0), ir(3.0, 3, 3500), .35) * .5 + music * .5

# ---------------------------------------------------------------- foley
inside = sum(env(*shot(c), .15, .15) for c in ["S1", "S4", "S6", "S7", "S8", "S9", "S11"]) + .5 * (env(*shot("S5"), .15, .15) + env(*shot("S5b"), .15, .15))
outside = sum(env(*shot(c), .15, .3) for c in ["S2", "S3", "S10", "S12", "S13", "S14"])
gust = .55 + .45 * ctrl(.25, 11)
wl = filt(noise(1), "bandpass", [180, 1100]) * gust + .25 * filt(noise(2), "bandpass", [1400, 2600]) * np.clip(ctrl(.4, 12), 0, 1)
wr = filt(noise(3), "bandpass", [180, 1100]) * gust + .25 * filt(noise(4), "bandpass", [1400, 2600]) * np.clip(ctrl(.4, 13), 0, 1)
muff = filt(noise(5), "lowpass", 280) * gust * 1.6
wind = np.stack([wl * outside + muff * inside, wr * outside + muff * inside]) * .02
# the flap bursts open: a rushing gust and the leather snapping
b0, _ = shot("S9")
burst = filt(noise(6), "bandpass", [150, 3000]) * env(b0, b0 + 2.4, .15, 1.6) * 3.0
snaps = np.zeros(N)
for k, tt in enumerate([b0 + .12, b0 + .4, b0 + .62, b0 + 1.1, b0 + 1.7]):
    s = int(tt * SR); n = int(.06 * SR); snaps[s:s + n] += np.random.default_rng(k).standard_normal(n) * np.exp(-np.arange(n) / (.012 * SR)) * (1.2 - k * .18)
snaps = filt(snaps, "bandpass", [200, 2500]) * 1.5
wind = wind + np.stack([burst + snaps, burst * .9 + snaps]) * .02


def crackle(rate, seed, lvl):
    r = np.random.default_rng(seed); out = np.zeros(N)
    for tt in np.cumsum(r.exponential(1 / rate, int(DUR * rate * 1.3))):
        if tt >= DUR: break
        s = int(tt * SR); n = int(r.uniform(.004, .03) * SR); out[s:s + n] += (r.standard_normal(n) * np.exp(-np.arange(n) / (n / 4)) * r.uniform(.2, 1) ** 2)[:N - s]
    return (filt(out, "highpass", 900) + .2 * filt(noise(seed + 50), "lowpass", 160)) * lvl


fire = crackle(14, 21, .35 * inside + .6 * env(*shot("S3"), .3, .3) + .2 * env(*shot("S2"), .3, .3)) * .05
# sleepy breathing, in time with the vapour on screen (one exhale every 3.3 s)
ph = (t % 3.3) / 3.3
breathing = filt(noise(31), "bandpass", [300, 2200]) * (np.clip(np.sin(np.pi * np.clip((ph - .02) / .5, 0, 1)), 0, 1) ** 2 + .35 * np.clip(np.sin(np.pi * np.clip((ph - .62) / .35, 0, 1)), 0, 1) ** 2)
breathing *= sum(env(*shot(c), .2, .2) for c in ["S1", "S6", "S7", "S8"]) * .012
# cloth: the burrow under the blanket and the blanket thrown back
cloth = np.zeros(N)
for tt, dur_, lvl in [(L[5]["start"] - .05, .9, .8), (shot("S11")[0] + .1, .7, 1.3), (shot("S4")[0] + .2, .8, .5)]:
    cloth += filt(noise(int(tt * 10)), "bandpass", [250, 3500]) * env(tt, tt + dur_, .05, .4) * (.5 + .5 * np.clip(ctrl(18, int(tt)), 0, 1)) * lvl
cloth *= .03
# birds: wingbeats on take-off and a few calls
bt0 = shot("S10")[0] + .5
wings = filt(noise(41), "bandpass", [400, 4000]) * np.clip(np.sin(2 * np.pi * 9 * t + 3 * ctrl(3, 42)), 0, 1) ** 3 * env(bt0, bt0 + 3.5, .1, 2.5) * .04
calls = np.zeros(N); r = np.random.default_rng(7)
for k in range(9):
    tt = bt0 + .3 + r.uniform(0, 4.5); s = int(tt * SR); n = int(.18 * SR); tl = np.arange(n) / SR
    f0 = r.uniform(1800, 2600); fsw = f0 * (1 + .35 * np.sin(np.pi * tl / .18)); calls[s:s + n] += np.sin(2 * np.pi * np.cumsum(fsw) / SR) * np.hanning(n) * r.uniform(.3, .7)
calls = filt(calls, "highpass", 1000) * .008
banner = filt(noise(51), "bandpass", [90, 600]) * np.clip(ctrl(8, 52), 0, 1) ** 2 * env(*shot("S2"), .2, .2) * .03
r2 = np.random.default_rng(91)
pen_gate = .5 * env(*shot("S5"), .2, .2) + env(*shot("S5b"), .2, .2)
strokes = np.clip(np.sin(2 * np.pi * 7.3 * t + 2 * ctrl(2, 93)), 0, 1) ** 1.5 * (((t * .9) % 1) < .9)  # pen lifts at each new line, as in the animation
pen = filt(noise(94), "bandpass", [2200, 6500]) * strokes * pen_gate * .03
ws, we = shot("S12"); steps = np.zeros(N)
for oi in (.5, 0):
    for k in range(-3, 40):
        ts = ws - .3 + (k - oi) * 1.15
        if ws <= ts < we:
            s0 = int(ts * SR); Ln = int(.16 * SR); x = np.zeros(Ln)
            for _ in range(14):
                o = int(r2.uniform(0, .1) * SR); gl = int(r2.uniform(.004, .02) * SR)
                if o + gl < Ln: x[o:o + gl] += r2.standard_normal(gl) * np.hanning(gl) * r2.uniform(.3, 1)
            steps[s0:s0 + Ln] += (filt(x, "bandpass", [500, 5000]) * np.exp(-np.arange(Ln) / (.06 * SR)))[:N - s0]
steps *= .07
sfx = np.stack([pen, pen]) + np.stack([steps, steps * .9]) + wind + np.stack([fire, fire]) + np.stack([breathing, breathing]) + np.stack([cloth, cloth]) + verb(wings + calls, ir(1.2, 8, 6000), .25) + np.stack([banner * 1.1, banner * .9])

# ---------------------------------------------------------------- mix
meter = pyln.Meter(SR)
norm = lambda x, l: x * db(l - meter.integrated_loudness(x.T))
voice_st = norm(voice_st, -16.0); music = norm(music, -31.0); sfx = norm(sfx, -32.0)
duck = 1 - .45 * np.clip(filt(speech, "lowpass", 1.5) * 3, 0, 1)
mix = voice_st + music * duck + sfx * (1 - .3 * (1 - duck))
mix *= env(0, DUR, .2, 1.0)
mix = norm(mix, -14.0)
lim = db(-1.0)
mix = np.where(np.abs(mix) > lim * .8, np.sign(mix) * (lim * .8 + lim * .2 * np.tanh((np.abs(mix) - lim * .8) / (lim * .2))), mix)
mix = mix[:, :int(DUR * SR)]
sf.write(HERE / "build" / "mix.wav", mix.T.astype(np.float32), SR, subtype="PCM_24")
print(f"mix.wav {DUR:.2f}s  {meter.integrated_loudness(mix.T):.1f} LUFS  peak {20 * np.log10(np.abs(mix).max()):.1f} dBFS")
