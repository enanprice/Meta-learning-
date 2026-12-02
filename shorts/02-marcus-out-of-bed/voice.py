"""Generate the narration with Kokoro and write word-level timings for captions and editing.

Each script line is synthesised separately so the pause after it can be set by hand (an editor's
pause, not the model's), then everything is stitched into one take. Output:
  build/narration.wav   24 kHz mono, dry
  timeline.js           window.TIMELINE = {duration, lines:[...], words:[...]}
"""
import json, re, sys
from pathlib import Path
import numpy as np
import soundfile as sf
from kokoro import KPipeline

HERE = Path(__file__).parent
SR = 24000
VOICE = sys.argv[1] if len(sys.argv) > 1 else "am_onyx*3+am_echo"  # deep (onyx) with a little of echo's movement; weights after *
SPEED = float(sys.argv[2]) if len(sys.argv) > 2 else 0.98
LEAD_IN = 0.20  # silence before the first word

# (spoken text, caption text, pause after in seconds, is_quote)
# Spoken text carries pronunciation fixes; caption text is what appears on screen.
# (spoken text, caption text, pause after, is_quote, speed multiplier)
# The name is given phonetically so it is always "MAR-kus aw-REE-lee-us". Per-line speed shapes the delivery:
# brisk for the hook and the setup, slower and heavier for the turn and the close, lazy for the blanket's reply.
LINES = [
    ("Did you know Rome's philosopher-king, [Marcus](/mˈɑɹkəs/) [Aurelius](/ɔɹˈiliəs/), used to struggle to get out of bed?",
     "Did you know Rome's philosopher-king, Marcus Aurelius, used to struggle to get out of bed?", 0.50, False, 1.04),
    ("He ruled the most powerful empire on Earth. But most mornings, in a freezing army tent on the Danube, he just didn't want to get up.",
     "He ruled the most powerful empire on Earth. But most mornings, in a freezing army tent on the Danube, he just didn't want to get up.", 0.45, False, 1.08),
    ("So the philosopher argued with himself. And he wrote the argument down.",
     "So the philosopher argued with himself. And he wrote the argument down.", 0.55, False, 1.02),
    ("At dawn, when you don't want to get up, tell yourself: I'm rising to do the work of a human being.",
     "“At dawn, when you don’t want to get up, tell yourself: I’m rising to do the work of a human being.”", 0.45, True, 1.02),
    ("Or were you made for this? To lie under the blankets and stay warm?",
     "“Or were you made for this? To lie under the blankets and stay warm?”", 0.35, True, 1.04),
    ("But it's nicer in here.",
     "“But it’s nicer in here.”", 0.30, True, 0.86),
    ("So you were born to feel nice? Not to act?",
     "“So you were born to feel nice? Not to act?”", 0.40, True, 1.08),
    ("Look at the birds, the ants, the bees. Each one doing its job. And you won't do yours?",
     "“Look at the birds, the ants, the bees. Each one doing its job. And you won’t do yours?”", 0.55, True, 1.04),
    ("Then he got up. Not because he felt like it. Because it was the work.",
     "Then he got up. Not because he felt like it. Because it was the work.", 0.60, False, 0.97),
    ("That's what made him a philosopher-king. Not the title. Winning that argument, every morning. Now go win yours.",
     "That's what made him a philosopher-king. Not the title. Winning that argument, every morning. Now go win yours.", 0.0, False, 0.97),
]


def norm(w):
    return re.sub(r"[^a-z0-9]", "", w.lower().replace("’", "'"))


def main():
    pipe = KPipeline(lang_code="a", repo_id="hexgrad/Kokoro-82M")
    parts = [p.split('*') for p in VOICE.split('+')]; wts = [float(p[1]) if len(p) > 1 else 1.0 for p in parts]
    voice = sum(pipe.load_voice(p[0]) * w for p, w in zip(parts, wts)) / sum(wts)
    chunks = [np.zeros(int(LEAD_IN * SR), dtype=np.float32)]
    t = LEAD_IN
    lines_out, words_out = [], []
    for li, (spoken, caption, pause, quote, mult) in enumerate(LINES):
        line_start = t
        toks = []
        sp = SPEED * mult
        for res in pipe(spoken, voice=voice, speed=sp, split_pattern=None):
            audio = res.audio.numpy() if hasattr(res.audio, "numpy") else np.asarray(res.audio)
            for tk in res.tokens or []:
                if tk.start_ts is None or not re.search(r"[A-Za-z0-9]", tk.text):
                    continue
                toks.append((tk.text, t + tk.start_ts, t + tk.end_ts))
            chunks.append(audio.astype(np.float32))
            t += len(audio) / SR
        # trim the model's trailing silence so pauses are exactly what we set
        line_end = toks[-1][2] + 0.12 if toks else t
        cut = int((t - line_end) * SR)
        if cut > 0:
            chunks[-1] = chunks[-1][:-cut] if cut < len(chunks[-1]) else chunks[-1]
            t = line_end
        # map spoken tokens onto caption words (same order; spoken may split numbers differently)
        cap_words = caption.split()
        cw = []
        ti = 0
        for w in cap_words:
            n = norm(w)
            if ti >= len(toks):
                s, e = cw[-1]["e"], cw[-1]["e"]
            elif n.isdigit():  # "172" was spoken as several tokens
                s = toks[ti][1]
                while ti < len(toks) and (norm(toks[ti][0]) in ("one", "seventytwo", "seventy", "two", "seventy-two") ):
                    e = toks[ti][2]; ti += 1
            else:
                s, e = toks[ti][1], toks[ti][2]
                # tolerate tokenizer splitting contractions ("don" "'t")
                ti += 1
                while ti < len(toks) and norm(toks[ti][0]) and n.startswith(norm(toks[ti - 1][0])) and norm(toks[ti - 1][0]) != n and n.endswith(norm(toks[ti][0])):
                    e = toks[ti][2]; ti += 1
            cw.append({"w": w, "s": round(s, 3), "e": round(e, 3), "line": li})
        if ti != len(toks):
            print(f"warning: line {li}: {len(toks) - ti} unmatched spoken tokens", [x[0] for x in toks[ti:]], file=sys.stderr)
        words_out += cw
        lines_out.append({"i": li, "start": round(line_start, 3), "end": round(t, 3), "text": caption, "quote": quote})
        if pause:
            chunks.append(np.zeros(int(pause * SR), dtype=np.float32))
            t += pause
    audio = np.concatenate(chunks)
    out = HERE / "build"; out.mkdir(exist_ok=True)
    sf.write(out / "narration.wav", audio, SR)
    tl = {"duration": round(len(audio) / SR, 3), "voice": VOICE, "speed": SPEED, "lines": lines_out, "words": words_out}
    (HERE / "timeline.js").write_text("window.TIMELINE = " + json.dumps(tl, indent=1, ensure_ascii=False) + ";\n")
    print(f"narration {tl['duration']:.2f}s, {len(words_out)} words, voice={VOICE} speed={SPEED}")
    for l in lines_out:
        print(f"  {l['start']:6.2f}-{l['end']:6.2f}  {l['text'][:70]}")


if __name__ == "__main__":
    main()
