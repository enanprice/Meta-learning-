# 02 — *Out of Bed*: Marcus Aurelius argues with his blanket

The rework of short 01. It is shorter, faster and rendered in real 3D. It tells one loose story with one lesson
and no scholars. Vertical 1080×1920, 60 fps, 56 s.

**Hook (0–6 s).** Marcus lies in bed under a blanket in a freezing tent. On screen, word by word as it's
spoken: *"Did you know Rome's philosopher-king, Marcus Aurelius, used to struggle to get out of bed?"*

**Story.** He ruled the most powerful empire on Earth. But most mornings, in an army tent on the Danube, he
didn't want to get up. So he argued with himself, and wrote the argument down. That argument is *Meditations*
5.1, quoted almost in full: dawn, "I'm rising to do the work of a human being"; "or were you made to lie under
the blankets and stay warm?"; "but it's nicer in here"; "so you were born to feel nice?"; "look at the birds,
the ants, the bees, each doing its job". Then he got up. The flap blows open, the bed is empty, and he stands
facing the sunrise.

**Lesson, tied back to the hook.** The hook sets up a contradiction: the *philosopher-king* who couldn't get out of
bed. The ending resolves it. Winning that argument every morning *is* what made him a philosopher-king, not the
title. Then it hands the argument to the viewer: "Now go win yours." The end card
reads "I am rising to do the work of a human being", *Meditations* 5.1, with the original Greek.

## Script

> Did you know Rome's philosopher-king, Marcus Aurelius, used to struggle to get out of bed? He ruled the most
> powerful empire on Earth. But most mornings, in a freezing army tent on the Danube, he just didn't want to get
> up. So the philosopher argued with himself. And he wrote the argument down. "At dawn, when you don't want to get
> up, tell yourself: I'm rising to do the work of a human being." "Or were you made for this? To lie under the
> blankets and stay warm?" "But it's nicer in here." "So you were born to feel nice? Not to act?" "Look at the
> birds, the ants, the bees. Each one doing its job. And you won't do yours?" Then he got up. Not because he felt
> like it. Because it was the work. That's what made him a philosopher-king. Not the title. Winning that argument,
> every morning. Now go win yours.

The quotations are close paraphrases of *Meditations* 5.1 (public-domain George Long translation, 1862). "Then he
got up" is storytelling, not a documented event. The desk shot shows the real Greek of 5.1.

## What changed from 01, and why

| You asked for | What was done |
|---|---|
| Loose story, no scholars | Hadot and the manuscript history are gone. It is one man, one bed, one argument. |
| Hook: Aurelius in bed + "did you know…" | Opens on him in bed with the hook building on screen word by word. |
| Concise, around what he actually did | Built entirely on 5.1, the passage where he talks himself out of bed. |
| Talking a tad faster | Brisker overall, with per-line pacing: quick hook and setup, slower and heavier on the turn ("Then he got up") and the close. The lazy line is slower and muffled, as if said from under the blanket. |
| More 3D, more realistic | Real-time 3D (three.js) with physically based materials, sky lighting, shadows, depth of field and bloom, plus photogrammetry scans of real statues of Marcus. The head in bed is the full-resolution
500k-triangle scan, with a fine marble-grain layer and its own raking key and rim lights for the close-ups. |
| More fps | It was already 60 fps, the most YouTube Shorts, TikTok and Reels play back. The "boring" feeling came from pacing, so the cut is now 13 shots in 58 s (one every ~4.5 s), with faster speech and a tighter script. |

**Creative choice:** Marcus is a living marble statue. He's the real scanned bust lying in bed, and the real
scanned statues standing in the camp and riding at dawn. A realistic animated human isn't possible here, and a fake
one would hit the uncanny valley. Marble is real, recognisable as *him*, and fits the philosophy genre.

## Voice

The narration is **`am_onyx` ×3 + `am_echo`**, a weighted blend of Kokoro voices.

- **Why this blend:** onyx is the deepest voice in the model (about 84 Hz; the blend sits at about 89 Hz). A quarter of echo adds pitch movement, so the delivery reads as measured and reflective rather than flat.
- **How it was chosen:** I tested candidates by transcribing each one back with Whisper (for clarity and the name) and pitch-tracking it (for depth and expressiveness).
- **Pacing:** the base pace is slightly slower (0.98) with per-line pacing.
- **Processing:** the mix adds low-end warmth and a darker, slightly larger room.
- **The name:** "Marcus Aurelius" is given to the model phonetically (MAR-kus aw-REE-lee-us).

## Marcus, animated

Marcus is a **living marble statue**: a rigged human body rendered in marble, with the scanned head of Marcus
Aurelius mounted on the head bone and a soldier's neck scarf (*focale*) hiding the join. `src/marcus.js` poses it
procedurally:
- **Solver:** each pose is a set of world-space targets (pelvis position and lean, ankles, hands, head turn), solved with aim constraints and two-bone IK. Knees and elbows bend correctly and feet stay where they're put.
- **The walk:** stance feet are pinned while the pelvis bobs and sways, arms swing opposite the legs, and every step leaves a footprint in the snow.
- **The get-up:** he throws the blanket into a heap at the foot of the bed, sits up, turns and puts his feet on the floor, stands, and turns toward the door.
- **Writing:** he sits at the desk with a reed pen in his right hand, which moves along the lines while the Greek appears on the page.

## How it's made## How it's made

- `voice.py` — Kokoro-82M narration plus word timings (`timeline.js`).
- `src/main.js` — WebGL renderer with ACES tone mapping and soft shadows. Post chain: depth of field → tone map →
  bloom → grade (grain, vignette, slight chromatic fringe). The text overlay is drawn on top.
- `src/tent.js` — the tent interior:
  - leather walls on a timber frame;
  - a camp bed with a wool blanket and fur pelt draped over a body-shaped volume every frame (breathing, pulled up
    over the chin, thrown back), plus the scanned head on a pillow;
  - a desk with an oil lamp and parchment written in Greek, a brazier, a helmet scan and a hanging cloak;
  - moonlight or dawn through a door flap that blows open, volumetric shaft, breath vapour, dust.
- `src/world.js` — the frozen Danube:
  - displaced snow terrain, river ice, ~3,400 painted spruces;
  - a camp of ~100 instanced tents, a palisade and gate, watchtowers, the lamplit praetorium;
  - fires in scanned stone fire pits, smoke, banners;
  - the two statues, a bird flock and GPU snow.
- `src/shots.js` — the 13 shots, cut on word timestamps. `src/overlay.js` — hook, captions, labels, end card.
- `render.js` — 3,501 frames across 4 headless Chromium workers (software WebGL, ~35–40 min). `serve.js` is the
  local server it needs.
- `mix.py` — score, foley and mix (see the docstring).

Rebuild:

```bash
npm install
node serve.js 8766 &
NO_PROXY=127.0.0.1 node render.js 4
python mix.py
ffmpeg -framerate 60 -i build/frames/%05d.jpg -i build/mix.wav -c:v libx264 -preset slow -crf 18 -pix_fmt yuv420p -c:a aac -b:a 192k -movflags +faststart -shortest out/out-of-bed.mp4
```

## Credits (required: put these in the video description)

3D scans, CC BY (credit required):
- "Bust of Marcus Aurelius" — The Fitzwilliam Museum — https://sketchfab.com/3d-models/dba064e7f177442c9e20f755042bf662
- "Marcus Aurelius" — geoffreymarchal — https://sketchfab.com/3d-models/b730b407370340468e3ec7626dd8b5ea
- "Equestrian Statue of Marcus Aurelius" — leifchri92 — https://sketchfab.com/3d-models/ce97ca797b0a4be9894fe2d9af10a717
- "Roman Legionnaire Helmet" — AlbertoGalindo3D — https://sketchfab.com/3d-models/608c6fdd20174b7b8c77ac585042664c
- "viking - human riged model" (Marcus's animated body) — mohsenmousavi2313 — https://sketchfab.com/3d-models/60e84691cdc14f17a21a2867d64c4bb4

Other assets:
- Textures, skies and the stone fire pit are CC0 from Poly Haven (polyhaven.com).
- Fonts: Cormorant Garamond and GFS Didot (SIL OFL).
- Voice: Kokoro-82M (Apache 2.0).
- Music and sound: original, synthesised in `mix.py`.

Paste-ready description:

```
Marcus Aurelius — emperor of Rome — had to argue himself out of bed. He wrote the argument down (Meditations 5.1).

3D scans (CC BY): Bust of Marcus Aurelius — The Fitzwilliam Museum; Marcus Aurelius — geoffreymarchal; Equestrian Statue of Marcus Aurelius — leifchri92; Roman Legionnaire Helmet — AlbertoGalindo3D; viking human rigged model — mohsenmousavi2313 (all via Sketchfab). Textures & skies: Poly Haven (CC0).

#stoicism #marcusaurelius #discipline #philosophy #selfimprovement
```
