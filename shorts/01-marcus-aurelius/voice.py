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
VOICE = sys.argv[1] if len(sys.argv) > 1 else "am_michael"
SPEED = float(sys.argv[2]) if len(sys.argv) > 2 else 1.0
LEAD_IN = 0.20  # silence before the first word

# (spoken text, caption text, pause after in seconds, is_quote)
# Spoken text carries pronunciation fixes; caption text is what appears on screen.
LINES = [
    ("Around the year one seventy-two, the most powerful man on Earth was lying in a freezing tent on the Danube, trying to talk himself out of bed.",
     "Around the year 172, the most powerful man on Earth was lying in a freezing tent on the Danube, trying to talk himself out of bed.", 0.70, False),
    ("Marcus Aurelius had spent years at war on Rome's northern frontier, with plague moving through the camps.",
     "Marcus Aurelius had spent years at war on Rome's northern frontier, with plague moving through the camps.", 0.60, False),
    ("And at night, by lamplight, he wrote. Not in Latin, but in Greek. Not for Rome, but for himself.",
     "And at night, by lamplight, he wrote. Not in Latin, but in Greek. Not for Rome, but for himself.", 0.80, False),
    ("One entry is basically an argument with his blanket.",
     "One entry is basically an argument with his blanket.", 0.40, False),
    ("At dawn, when you don't want to get up, tell yourself: I am rising to do the work of a human being.",
     "“At dawn, when you don’t want to get up, tell yourself: I am rising to do the work of a human being.”", 0.85, True),
    ("Another. See that you don't become a Caesar. Don't get dyed in the purple.",
     "Another: “See that you don’t become a Caesar. Don’t get dyed in the purple.”", 0.50, True),
    ("He was Caesar. He was warning himself, about his own job.",
     "He was Caesar. He was warning himself about his own job.", 0.85, False),
    ("He never meant anyone to read it. The oldest copies just call it, To Himself.",
     "He never meant anyone to read it. The oldest copies just call it “To Himself.”", 0.55, False),
    ("The scholar Pierre [Hadot](/ɑdˈO/) argued it isn't really a diary. It's training. The same few principles, written again and again, because knowing them once was never enough.",
     "The scholar Pierre Hadot argued it isn't really a diary. It's training. The same few principles, written again and again, because knowing them once was never enough.", 0.85, False),
    ("Virtue wasn't something he had. It was something he practiced. Every morning. In the cold.",
     "Virtue wasn't something he had. It was something he practised. Every morning. In the cold.", 0.95, False),
    ("In his own words. Stop talking about what a good man should be. Be one.",
     "In his own words: “Stop talking about what a good man should be. Be one.”", 0.0, True),
]


def norm(w):
    return re.sub(r"[^a-z0-9]", "", w.lower().replace("’", "'"))


def main():
    pipe = KPipeline(lang_code="a", repo_id="hexgrad/Kokoro-82M")
    chunks = [np.zeros(int(LEAD_IN * SR), dtype=np.float32)]
    t = LEAD_IN
    lines_out, words_out = [], []
    for li, (spoken, caption, pause, quote) in enumerate(LINES):
        line_start = t
        toks = []
        for res in pipe(spoken, voice=VOICE, speed=SPEED, split_pattern=None):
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
