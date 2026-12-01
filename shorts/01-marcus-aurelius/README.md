# 01 — *To Himself*: Marcus Aurelius on the Danube

A vertical short (1080×1920, 60 fps, 82 s) for the virtue/meaning/self-improvement account. It tells one true
story and lands one lesson.

**Story.** In the early 170s AD the Roman emperor spent years in army camps on the Danube, at war with
Germanic tribes while plague ran through the legions. At night he wrote private notes in Greek. We now call
them the *Meditations*. One entry is him arguing himself out of bed (5.1). In another he warns himself not to
become "Caesarified" (6.30). He never meant them for anyone else.

**Lesson.** Virtue isn't something you have. It's something you practise, every morning, because knowing a
principle once isn't enough. The closing line is 10.16: *stop talking about what a good man should be — be one.*

`out/to-himself-web.mp4` is the committed copy (CRF 23). `build.sh` regenerates the full-quality master.

## Why this topic, and how it's built to hold attention

What the research on faceless short-form channels agrees on (vendor data, so treat the numbers as directional):
- **The first 2–3 seconds decide most drop-off.** The first line is a contradiction viewers can't leave
  unresolved: *the most powerful man on Earth… trying to talk himself out of bed.* It is on screen within 0.6 s.
- **Change the picture every 2–4 seconds.** There are 14 shots across 7 locations, and inside each shot the
  camera or the subject keeps moving.
- **One complete idea per video.** One story, one lesson. Everything else was cut.
- **Captions on.** Much short-form is watched muted. The captions are phrase-by-phrase, with the spoken word
  lit and quotes set in gold italic.

The niche details are for people already into Stoicism, and each one is there to reward them, not to pad:
he wrote in **Greek, not Latin**; the manuscript title **Τῶν εἰς ἑαυτόν, "To Himself"**; his coined verb
**ἀποκαισαρωθῇς** ("Caesarified") in 6.30; **Pierre Hadot**'s reading of the book as *spiritual exercises*
rather than a diary (*The Inner Citadel*); and the **Vatican manuscript, Vat. gr. 1950**, one of the two main
witnesses to the text. The original Greek is written on screen in the close-ups.

## Script (as narrated)

> Around the year 172, the most powerful man on Earth was lying in a freezing tent on the Danube, trying to
> talk himself out of bed. Marcus Aurelius had spent years at war on Rome's northern frontier, with plague moving
> through the camps. And at night, by lamplight, he wrote. Not in Latin, but in Greek. Not for Rome, but for
> himself. One entry is basically an argument with his blanket: "At dawn, when you don't want to get up, tell
> yourself: I am rising to do the work of a human being." Another: "See that you don't become a Caesar. Don't get
> dyed in the purple." He was Caesar. He was warning himself about his own job. He never meant anyone to read it.
> The oldest copies just call it "To Himself." The scholar Pierre Hadot argued it isn't really a diary. It's
> training. The same few principles, written again and again, because knowing them once was never enough. Virtue
> wasn't something he had. It was something he practised. Every morning. In the cold. In his own words: "Stop
> talking about what a good man should be. Be one."

The quotations are close paraphrases of the public-domain George Long translation (1862): *Meditations* 5.1, 6.30
and 10.16. "Around 172" is deliberately loose. The campaigns against the Quadi, which one section of the book
names, ran roughly 171–174.

## Shot list

| # | Shot | Line |
|---|------|------|
| A1 | Frozen Danube at blue hour; camp, watchtowers, fires; slow push | hook |
| A2 | Inside the camp; sentries at a fire, the lamplit praetorium | "…on Earth was lying…" |
| B  | Tent at night; awake under the blanket, breath in the moonlight | "…out of bed." |
| C  | Tracking walk through the camp at dusk; pyre smoke beyond (the plague) | line 2 |
| D1 | Writing by lamplight, his shadow huge on the tent wall | line 3 |
| D2 | Close on the page: 5.1 appearing in Greek under the reed pen | "…but in Greek" |
| E  | Dawn: lies awake, sits up, swings his legs down, stands as he says "rising" | lines 4–5 |
| F1 | Ridge above the legion drawn up in the snow; purple cloak in a gale | line 6 |
| F2 | Closer; he looks down at the end of "his own job" | line 7 |
| G1 | A scriptorium centuries later; the codex in a beam of light | line 8 |
| G2 | The title page; Hadot credit | "…isn't really a diary" |
| G3 | The same two principles written over and over | "…again and again" |
| H  | Out of the tent into sunrise, walking to the river | line 10 |
| I  | At the river's edge, sun up; the last line as a title card | line 11 |

## How it's made

Everything is generated in this folder. There is no stock footage, no stock music and no AI video model.

- `voice.py` — narration with the open-weights **Kokoro-82M** TTS (`am_michael`). Each line is synthesised
  separately so the pauses are set by hand. The script also writes word-level timings (`timeline.js`), which
  drive the captions, the cuts and the character's actions.
- `engine.js` — the painted 2.5D renderer. Every background is baked once and then re-brushed with tens of
  thousands of strokes sampled from its own colours. The rest is computed each frame:
  - a rigged character with two-bone IK legs and a real gait (stance feet are pinned, so they never slide), with
    footprints at each plant, breathing, blinks and a procedural cloak;
  - key-light rim lighting computed from the figure's silhouette;
  - snow with depth of field, fire, smoke, breath vapour and dust in light shafts;
  - film grain, canvas texture and vignette.
- `scenes.js` — the 14 shots and the edit (cut points are tied to word timestamps).
- `main.js` — compositor: crossfades, grade, captions, end card.
- `render.js` — renders all 4,948 frames across 4 headless Chromium workers (~6 minutes).
- `mix.py` — original score and foley, synthesised with numpy:
  - score in D Dorian: cello drone, string pad following the story's chords (it lifts to F major on
    "rising" and resolves to D major at the end), and a Karplus-Strong lyre answering in the gaps;
  - foley: wind, fire, snow footsteps on each heel strike, reed pen, cloak flutter and a distant bell;
  - mix: voice at −16 LUFS, music ~16–18 dB under it with ducking; master at −14 LUFS, −1 dBFS peak.

Rebuild (needs Node + Playwright, ffmpeg, and a Python 3.12 venv with `kokoro soundfile scipy pyloudnorm`):

```bash
./build.sh /path/to/venv/bin/python
```

Preview live in a browser with sound after a build: open `index.html?play`.

## Known limits / next steps

- The character is stylised (flat-shaded and painted, lit mostly as a silhouette), not photoreal. It holds up in
  wide and medium shots. The F2 close-up is where the style shows most.
- The voice is a good open model, but it is still TTS. Recording the narration yourself, or using a
  premium voice, is the single biggest upgrade available. `timeline.js` would need regenerating from that audio
  (e.g. forced alignment) so the cuts stay in sync.
