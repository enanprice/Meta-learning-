# AI video, animation & voice tools for a solo creator making short vertical comedy (as of Dec 2026) — buyer's guide + prompting guide

Research date: 21 Dec 2026. **All prices are as reported by the cited source on the date shown and are UNVERIFIED against live vendor pricing pages** unless marked "(vendor page)". Many comparison sites are affiliate/SEO pages and disagree with each other; conflicts are flagged.

## 1. Which tools exist now, and what does each one offer (9:16, clip length, consistency, lip-sync, free tier, price, watermark, rights, C2PA)?

### Takeaway
The big change in 2026 is that **OpenAI's Sora is gone**: the app closed in April 2026 and the API shut down in September 2026. The leaders are now **Google (Gemini Omni Flash, which is replacing Veo, plus Veo 3.1, used through Flow or the Gemini app)**, **Kling 3.0**, **Runway Gen-4.5**, MiniMax Hailuo, Luma Ray3.2 and ByteDance Seedance. **Google Flow's free 50 credits a day** is the cheapest real starting point. CapCut is still the free finishing tool for captions and editing.

### Cited Findings

**OpenAI Sora — discontinued**
- OpenAI announced on 24 Mar 2026 that it was discontinuing Sora in both the consumer app and the API. It gave no official reason, and reports point to falling installs and spending — [Axios](https://www.axios.com/2026/03/24/openai-discontinue-sora-video-app); [Engadget](https://engadget.com/ai/openai-is-shutting-down-its-sora-video-generation-app-211023358.html); [CBS News](https://www.cbsnews.com/news/sora-ai-openai-discontinues)
- The app closed on 26 Apr 2026 and the API shut down on 24 Sep 2026 — [Tech Insider (data updated to late Sep 2026)](https://tech-insider.org/best-ai-video-generator-2026/)
- OpenAI's Sora 2 prompting guide is now marked "archived" and "may reference outdated models or APIs." It is still useful as a prompting reference (see Q3) — [OpenAI Cookbook](https://developers.openai.com/cookbook/examples/sora/sora2_prompting_guide)

**Google — Gemini Omni Flash / Veo 3.1 (via Flow, Gemini app, Vids, API)**
- **Omni Flash** (gemini-omni-1.1-flash) was ranked #1 on the Artificial Analysis text-to-video-with-audio leaderboard (Sep 2026, Elo ~1,233). It makes 8 s clips (extendable) at 1080p with native audio, costs ~$6/min on the API, and Google plans to replace Veo in the Gemini app with it — [Tech Insider](https://tech-insider.org/best-ai-video-generator-2026/)
- **Veo 3.1** makes 8 s clips (extendable) and supports 9:16, with native audio and partial multi-character lip-sync. API price is ~$24/min, or ~$4.80/min for Veo 3.1 Lite. Google AI Pro is $19.99/mo — [Tech Insider](https://tech-insider.org/best-ai-video-generator-2026/)
- Google's Vertex prompt guide now refers to "Gemini Omni Flash and Veo" together — [Google Cloud docs](https://docs.cloud.google.com/vertex-ai/generative-ai/docs/video/video-gen-prompt-guide)
- **Flow free tier:** 50 credits a day, with clips capped at 10 s and no extending or upscaling. Generation may be unavailable at peak times (~2–5 PM UTC). Omni Flash 1.2 costs 1 credit/s at 360p or 3 credits/s at 720p. Flow supports vertical 9:16. Paid plans include Flow credits: AI Plus 200/mo, Pro 1,000/mo, Ultra 10,000–25,000/mo. Paid Flow tiers allow 15 s clips. The Gemini app has no video for free accounts. API: no free tier, ~$0.07/s at 720p — [web search summary of several 2026 guides: ai-toolbox, nereo, dev.to, magichour](https://www.nereo.io/blog/google-flow-omni); [dev.to](https://dev.to/theglitchfixer/gemini-omni-12-flash-make-15-second-ai-videos-free-3241); [ai-toolbox](https://www.ai-toolbox.co/gemini-management-and-productivity/how-to-make-ai-videos-gemini-flow-2026) (third-party and UNVERIFIED; Google's own help pages did not come up)
- Sources conflict on Google Vids' free allowance: one says 3 videos a month, others say 60 s of AI video a month — same search set (UNVERIFIED)
- **Watermarks:** in Flow the visible watermark is an optional toggle. It is applied automatically in India, South Korea and Vietnam unless you are on AI Ultra. Every Flow output carries an invisible SynthID watermark. Gemini Apps media also carries C2PA Content Credentials — [Google Flow help](https://support.google.com/flow/answer/16353333?hl=en); [Google Gemini help](https://support.google.com/gemini/answer/17405358?hl=en) (via [dev.to vendor-page roundup, Dec 2026](https://dev.to/rankedbytask/does-ai-output-carry-a-watermark-what-17-tools-vendor-pages-say-dec-2026-5d95))

**Kling (Kuaishou) — Kling 3.0 (Turbo/Omni); 4.0 Flash in limited access**
- Clips are up to 15 s (typically 10–15 s) and 9:16 is supported. It has native audio with lip-sync in five languages, and the Omni variant does per-character lip-sync for two speakers. Its free tier is listed as one of the most generous. Price is ~$15.12/min (720p Standard) or ~$20.16/min (1080p Pro) — [Tech Insider](https://tech-insider.org/best-ai-video-generator-2026/)
- Kling's official quickstart lists 5 s or 10 s clips, 16:9 / 9:16 / 1:1 aspect ratios, and Standard vs Professional modes — [Kling quickstart](https://kling.ai/quickstart/text-to-video-prompt-guide)
- One guide says Kling 3.0's "lip-sync and motion quality are hard to beat for realistic people speaking" — [search summary of 2026 roundups](https://whatpeopleuse.com/blog/best-ai-video-generators-2026) (opinion)
- Kling 3.0 is said to have stronger subject/character consistency (the "Elements" feature) — [fal.ai guide](https://blog.fal.ai/kling-3-0-prompting-guide)
- **Watermark/rights:** non-members must label output with the Kling brand unless Kling gives written permission. Every image and video has an imperceptible watermark. Kling says it is "aligned with open content-provenance standards (e.g. C2PA)" but does not say every file has a manifest — [Kling detection](https://kling.ai/docs/ai-content-detection); [Kling payment policy](https://kling.ai/docs/payment-policy) (via [dev.to roundup](https://dev.to/rankedbytask/does-ai-output-carry-a-watermark-what-17-tools-vendor-pages-say-dec-2026-5d95))

**Runway — Gen-4.5**
- Makes ~10 s clips with native audio and partial multi-character lip-sync. It is praised for character consistency and pro controls (camera moves, motion brush). Costs 12 credits/s. Plans: limited Free, Standard ~$12/mo, Pro ~$28/mo, Max ~$76/mo — [Tech Insider](https://tech-insider.org/best-ai-video-generator-2026/)
- Free plan: "All videos generated on a Free plan feature a Runway watermark." — [Runway help (vendor page, via dev.to)](https://help.runwayml.com/hc/en-us/articles/50404627334547-Free-plan-details)
- Runway's product page says outputs from its own models carry C2PA content credentials on every plan — [Runway](https://runway.com/product/ai-video-generator)
- The official Gen-4.5 help article returned 403 when fetched, so Runway's own prompting structure could not be quoted (see Gaps)

**MiniMax Hailuo — 2.3 / H3**
- Makes 10 s clips. Native audio on H3 only. Price from ~$0.19/video (2.3 Fast); H3 ~$7.80/min; H3 Max ~$2.40/min (as listed — the numbers look inverted, UNVERIFIED) — [Tech Insider](https://tech-insider.org/best-ai-video-generator-2026/)
- Free = only a 3-day welcome pack, watermarked (Dec 17 2026) — [Aliteq](https://aliteq.com/is-hailuo-ai-free); another guide says it has no audio/lip-sync, which conflicts with the H3 native-audio claim above — [search summary](https://blog.segmind.com/higgsfield-ai-competitors-alternatives/)

**Luma — Ray3.2**
- Makes ~10 s clips with native audio and has a usable free tier. It is credit based: a 5 s draft costs from 20 credits, 1080p up to 400 credits, and a 10 s clip costs 3× the 5 s rate — [Tech Insider](https://tech-insider.org/best-ai-video-generator-2026/)
- On the Free and Lite app plans the watermark stays on the file even after you upgrade. API output has no watermark — [Luma licensing](https://lumalabs.ai/learning-hub/licensing); [Luma API FAQ](https://docs.lumalabs.ai/docs/faq) (via dev.to)

**Pika**
- All current downloads, including Free, are watermark-free — [Pika FAQ (vendor page, via dev.to)](https://pika.art/faq)
- Sources conflict on the free tier. An Oct 2026 report says 0 monthly credits (packs only). An older one says 80 credits/mo at 480p. Paid plans run ~$8–10/mo — [search summary](https://blog.segmind.com/higgsfield-ai-competitors-alternatives/) (UNVERIFIED)

**Higgsfield** (an aggregator/studio that runs other companies' models, e.g. it offers Gemini Omni Flash access — [Higgsfield blog](https://higgsfield.ai/blog/best-ways-to-access-gemini-omni-flash-2026))
- Free plan is limited: a few models, one generation at a time, no monthly credits, possibly watermarked. Starter is reported at $19/mo for 270 credits — [Endless](https://endless.app/blog/what-is-higgsfield) (UNVERIFIED; pricing page loads by script)

**Other leaders added:** Seedance 2.0 (~15 s, native audio, ~$9.07/min); Seedance 2.5 launched Jul 2026 with 30 s clips; Wan 3.0 (API only, ~$12/min) — [Tech Insider](https://tech-insider.org/best-ai-video-generator-2026/)

**CapCut (editor + AI features)**
- The free plan includes auto-captions, background removal and 1080p export. Watermarks appear mainly on Pro templates and effects. Caption accuracy is ~90–97% on clear single-speaker English. Pro is ~$7.99/mo, and one source lists a Standard tier ~$9.99/mo — [search summary: freeacademy, techharry Nov 2026](https://www.techharry.com/2026/11/capcut-ai-review.html); [freeacademy](https://freeacademy.ai/blog/capcut-ai-features-complete-guide-review-2026) (UNVERIFIED)

**Adobe Firefly video**
- Standard ~$9.99/mo gives ~2,000 credits (up to 20 five-second videos). Pro is $19.99/mo — [search summary](https://www.depizo.com/2026/08/canva-ai-vs-adobe-firefly-2026-which.html) (UNVERIFIED)
- No automatic visible AI label is added. C2PA Content Credentials are attached automatically when 100% of the pixels are Firefly-generated — [Adobe help (Wayback, Dec 2026)](https://web.archive.org/web/20261201232126/https://helpx.adobe.com/firefly/web/get-started/learn-the-basics/content-credentials-overview.html)

**Canva video**
- Its AI video generation is described as basic. Canva Pro is ~$12.99–$18/mo, and sources conflict on the AI allowance (200 uses vs 500 credits) — [search summary](https://aionx.co/ai-comparisons/canva-ai-vs-adobe-firefly/) (UNVERIFIED). Canva's AI terms do not say it attaches C2PA — [Canva AI terms (Wayback)](https://web.archive.org/web/20261217221821/https://www.canva.com/policies/ai-product-terms/)

**ElevenLabs (voices, SFX)**
- The free plan has **no commercial licence**, requires attribution, and never expires. Starter is ~$6/mo ($5 in one source) and adds a commercial licence only for audio made while you are subscribed. Rights do not let you clone someone else's voice — [bigvu](https://bigvu.tv/blog/elevenlabs-pricing-2026-plans-credits-commercial-rights-api-costs/); [dupple](https://dupple.com/learn/is-elevenlabs-free); [dailyaifixs](https://dailyaifixs.com/blog/elevenlabs-pricing-2026-the-commercial-catch) (UNVERIFIED)
- ElevenLabs puts an inaudible watermark on its audio — [ElevenLabs provenance docs](https://elevenlabs.io/docs/eleven-api/concepts/content-provenance)

**Simple animation tools**
- **Vyond:** no free plan, only a 14-day watermarked trial. Starter is reported at $99/mo or $699/yr, Professional $199/mo or $1,199/yr — [saltfish](https://saltfish.ai/blog/vyond-pricing); [fluxnote](https://fluxnote.io/guides/vyond-free-alternative) (UNVERIFIED, conflicting)
- **Animaker:** free tier allows 3 downloads/mo and 5 AI video generations, with a watermark. Paid plans ~$15 / $25 / $43 per month (annual). One source says it has no permanent free plan — [knowlify](https://knowlify.com/articles/animaker-pricing); [toolradar](https://toolradar.com/tools/animaker/pricing) (UNVERIFIED, conflicting)

**Auto-labelling on platforms (C2PA)**
- **TikTok** automatically labels content made with its own AI effects and uploads carrying C2PA metadata. Once auto-applied, the label reportedly can't be removed. TikTok also began adding invisible watermarks in Nov 2025 — [Storrito](https://storrito.com/resources/tiktoks-2026-ai-labeling-rules-and-what-they-signal-for-platform-governance/); [vidpal](https://www.vidpal.ai/blog/ai-content-labels-tiktok-instagram-youtube-2026) (secondary sources)
- **Meta/Instagram** reads C2PA/IPTC markers at upload and applies an "AI info" label. Sources disagree on video self-disclosure rules — [clipspeed](https://www.clipspeed.ai/blog/ai-generated-video-disclosure-rules.html)
- **YouTube** may auto-label content with C2PA metadata or content it detects as AI. One source reports a 27 May 2026 YouTube post saying the label is permanent when metadata shows the video was fully AI-generated. Creators must still disclose realistic synthetic content in Studio — [clipspeed](https://www.clipspeed.ai/blog/ai-generated-video-disclosure-rules.html); [socialscalehub](https://www.socialscalehub.com/academy/ai-content-disclosure-rules-2026-tiktok-instagram-youtube)
- C2PA metadata can be lost when a file is re-exported — [watermark roundup search summary](https://www.prismposter.com/blog/ai-video-without-watermark)
- EU AI Act Article 50 transparency enforcement starts 2 Aug 2026 — [clipspeed](https://www.clipspeed.ai/blog/ai-generated-video-disclosure-rules.html)

### Inferences
- Expect any clip from Google, Runway or Firefly to carry provenance signals (SynthID and/or C2PA). Assume TikTok/YouTube may label it "AI-generated". For comedy that is obviously fake (talking animals, cartoon style) the label costs little, and it is safer to disclose than to strip metadata. Stripping may break platform rules, and invisible watermarks survive re-export anyway.
- Kling's rule that non-members must label output with the Kling brand matters for "clean" posting: pay or credit Kling.
- On free tiers, the ElevenLabs licence (non-commercial) is the main rights trap for a monetised account.

### Gaps
- Live vendor pricing pages were not fetched (budget). Every price is from secondary sources and should be re-checked.
- Commercial-use rights on free plans per tool were not found in vendor sources (the dev.to roundup leaves this column empty).
- Max clip length, 9:16 support and lip-sync for Pika, Higgsfield, Luma and Firefly were not confirmed from vendor docs.
- Doodly, Plotagon-style tools and phone-only apps were not researched (budget). CapCut mobile and Google Flow on the web work on a phone, but this was not verified.
- Platform labelling details come from secondary blogs, not TikTok/Meta/YouTube primary pages.

## 2. Which tool is best for (a) 2D/cartoon/claymation, (b) a realistic short scene, (c) a talking character with lip-sync, (d) a fake phone/Notes-app screen?

### Takeaway
(a) and (b): Google Omni Flash / Veo via Flow, with Kling as the runner-up. (c) Kling 3.0 Omni, or Veo/Omni for single speakers. (d) **Screen-record a real phone.** AI video models still render on-screen text unreliably.

### Cited Findings
- Veo/Omni is the usual pick for quality and native audio. Kling is the value/realism pick. Runway is the pick for control and editing — [comparison search summary](https://whatpeopleuse.com/blog/best-ai-video-generators-2026); [Tech Insider](https://tech-insider.org/best-ai-video-generator-2026/)
- Kling 3.0 Omni does per-character lip-sync for two speakers, and Kling lip-syncs in 5 languages. Most other models are rated "partial" for multi-character lip-sync — [Tech Insider](https://tech-insider.org/best-ai-video-generator-2026/)
- Text rendering: in the T2VTextBench human-evaluation benchmark, on-screen text fidelity is a real weakness, and models are "unstable when text is transformed over time" — [arXiv T2VTextBench](https://arxiv.org/html/2505.04946v1). In a Jan 2026 10-model test, most models added nonsensical text overlays, and "text generation remains unsolved" — [Vondy](https://vondy.com/learn/best-ai-video-generator)
- Common advice: generate the video with no words, then add text in an editor — [HackerNoon](https://hackernoon.com/how-to-add-text-to-ai-generated-video-without-it-looking-broken)
- Kling's own guide warns that models "are not sensitive to numbers" and struggle with complex physics — [Kling quickstart](https://kling.ai/quickstart/text-to-video-prompt-guide)

### Inferences
- For a fake Notes app or texting screen, type the real text on a real phone and screen-record it (free, perfectly readable). Then cut it together with AI reaction shots in CapCut. You could also build the "screen" as captions/overlays in CapCut.
- For a cartoon or claymation look, Flow's free tier is enough to test styles. Put the style word early in the prompt and repeat it in every shot (see Q3). Vyond/Animaker are a poor fit on price and look for viral comedy.

### Gaps
- No 2026 head-to-head specifically on claymation/2D styles was found. The style recommendation is inferred from overall quality rankings.

## 3. How to prompt these tools (structure, shot-by-shot, consistency, text, length & stitching) — including the official guides

### Takeaway
All the official guides boil down to: **Subject + Action + Scene, then Camera, Style/Lighting, and Audio/Dialogue as separate sentences.** Use one shot per generation, one camera move and one action per shot. Keep dialogue to a line or two per 4–8 s. Re-describe characters word-for-word in every shot, or use reference/character features. Add text afterwards.

### Cited Findings
**Google (Veo / Omni Flash) — official Vertex prompt guide** — [Google Cloud](https://docs.cloud.google.com/vertex-ai/generative-ai/docs/video/video-gen-prompt-guide)
- Elements: **Subject** ("Specificity helps avoid generic outputs"), **Action** ("describes movements, interactions, and subtle expressions"), **Scene/context** ("the 'where' and the 'when'"), **Camera angles**, **Camera movements** (static, pan, tilt, dolly, truck, zoom, crane, handheld, whip pan, arc), **Lens/optical effects**, **Visual style & aesthetics** (lighting, mood, art style, ambiance), **Temporal elements** (pacing, slow-mo), **Audio** (SFX, ambience, dialogue), **Cinematic terms** (match cut, jump cut), **Negative prompts**.
- Audio: "Clearly specify if you want audio," and put audio in separate sentences from the visuals.
- Dialogue: pair a description of the speaker with their line, and add tone or accent in the same prompt.
- Negative prompts: "Describe what you don't want to see." List the unwanted items rather than writing "no"/"don't".
- Not every element is needed in every prompt. Keep gradual changes subtle in short clips.

**OpenAI Sora 2 (archived guide; model discontinued, but the method transfers)** — [OpenAI Cookbook](https://developers.openai.com/cookbook/examples/sora/sora2_prompting_guide)
- Template: a prose scene description (characters, costumes, scenery, weather), then a **"Cinematography"** block (camera shot, mood), an **"Actions"** list of distinct beats, and a short **"Dialogue"** block with consistently labelled speakers.
- "One camera setup, one subject action, and one lighting recipe at a time" per shot. Shots can be stitched in editing.
- A 4 s shot fits one or two short exchanges and 8 s a few more. Long speeches sync poorly.
- Shorter clips follow instructions more reliably: the guide suggests two 4 s clips rather than one 8 s clip.
- Consistency: reusable "characters" from a 2–4 s reference clip, no more than two per generation. "Keep descriptions and phrasing consistent across shots."

**Kling — official quickstart** — [Kling](https://kling.ai/quickstart/text-to-video-prompt-guide)
- "Prompt = Subject (Subject Description) + Subject Movement + Scene (Scene Description)". Camera language, lighting and atmosphere are optional add-ons. Use simple, short sentences, and fit the visuals to a 5–10 s clip.
- Camera language (lens, close-up, bokeh) "should be differentiated from camera motion control" (the UI controls).
- Third-party Kling 3.0 advice: define the core subjects at the start and describe them the same way in every shot. 2–5 sentences per single-shot prompt, one element per sentence — [fal.ai](https://blog.fal.ai/kling-3-0-prompting-guide). Alternative order: Scene → Characters → Action → Camera → Audio & Style — [imagine.art](https://www.imagine.art/blogs/kling-3-0-prompt-guide)
- Kling's camera blog: camera movement works best when tied to the subject and scene — [Kling camera control](https://kling.ai/blog/kling-ai-camera-control-video-guide)

**Runway** — the official Gen-4.5 guide was blocked (403). Third-party sources describe Runway's strengths as camera moves, motion brush and character-consistency/reference tools — [comparison summary](https://whatpeopleuse.com/blog/best-ai-video-generators-2026)

**Length & stitching**
- Per-generation limits: Omni/Veo 8 s (10 s in Flow free, 15 s paid); Kling 5/10 s (up to 15 s on 3.0); Runway ~10 s; Hailuo/Luma ~10 s; Seedance 2.5 30 s — [Tech Insider](https://tech-insider.org/best-ai-video-generator-2026/); [Flow free cap](https://www.nereo.io/blog/google-flow-omni)
- Free Flow users can't extend clips — [nereo](https://www.nereo.io/blog/google-flow-omni). So for 20–30 s, generate 3–4 separate shots and stitch them in CapCut.

**On-screen text** — unreliable (see Q2). Add it in post — [HackerNoon](https://hackernoon.com/how-to-add-text-to-ai-generated-video-without-it-looking-broken)

### Inferences — a merged template for vertical comedy shots
```
[STYLE LOCK, repeat every shot]: Vertical 9:16, claymation stop-motion look, warm soft key light.
[CHARACTER LOCK, copy-paste identically]: Gary, a tired middle-aged man in a stained grey hoodie, messy brown hair, round glasses.
Shot 2 of 4. Scene: cramped kitchen at 3am, only the fridge light on.
Action: Gary slowly opens the fridge, stares, then closes it without taking anything.
Camera: static medium close-up, eye level.
Audio: fridge hum, a single cricket outside.
Dialogue: Gary (flat, deadpan): "Nothing's changed in ten minutes."
Avoid: text, captions, subtitles, logos, extra people.
```
- Put "text, captions, subtitles" in the avoid list, so the model doesn't render garbled words, then add captions in CapCut. (Inference that combines Google's negative-prompt advice with the text-rendering findings.)
- Comedy timing comes from the edit, not the model. Generate each beat as its own short shot.

### Gaps
- Runway's official prompting text could not be quoted.
- No 2026 vendor-published guidance on text rendering was found for any model.

## 4. Cheapest realistic workflow for one 20–30 s funny vertical video (cost & time)

### Takeaway
**About $0–$6 and roughly 2–4 hours.** Write the script yourself (or with a chatbot). Generate 3–4 shots of 6–10 s in Google Flow's free tier, spread over a day or two because of the daily credit limit. Screen-record any phone/text bits on a real phone. Add captions, music and cuts in CapCut free. Use ElevenLabs Starter (~$6) only if you need a commercial-safe narrator voice; otherwise use the model's native audio or your own voice.

### Cited Findings
- Flow free = 50 credits/day. Omni Flash 1.2 costs 3 credits/s at 720p or 1 credit/s at 360p, with a 10 s cap per clip — [nereo](https://www.nereo.io/blog/google-flow-omni) (UNVERIFIED)
- AI Plus adds 200 Flow credits/mo. AI Pro is $19.99/mo with 1,000 credits — [nereo](https://www.nereo.io/blog/google-flow-omni); [Tech Insider](https://tech-insider.org/best-ai-video-generator-2026/)
- CapCut free gives auto-captions and 1080p export with no watermark on standard edits — [techharry](https://www.techharry.com/2026/11/capcut-ai-review.html)
- ElevenLabs free = non-commercial with attribution; Starter ~$6/mo — [bigvu](https://bigvu.tv/blog/elevenlabs-pricing-2026-plans-credits-commercial-rights-api-costs/)
- Pay-as-you-go comparison (API): Omni Flash ~$6/min, so a 30 s video is ~$3 of footage before retakes. Veo 3.1 Lite ~$4.80/min. Kling ~$15–20/min — [Tech Insider](https://tech-insider.org/best-ai-video-generator-2026/)

### Inferences (cost/time arithmetic — estimates, not sourced figures)
- 25 s of final footage at 720p = 75 credits if every take is a keeper. Realistically, with 2–3 takes per shot that is ~150–225 credits, or about 3–5 days of free Flow credits. Alternatives: draft at 360p (1 credit/s) to test prompts, then re-render only the winners at 720p; or buy one month of AI Plus.
- Time: ~30 min script + shot list, ~1–2 h generating and picking takes, ~30–60 min editing in CapCut. Total ~2–4 h for a first video, faster once the character and style prompts are reused.
- Budget alternative: Kling's free credits for a talking two-person scene with lip-sync. Add Kling branding unless you pay.
- Expect an "AI-generated" label on TikTok/YouTube if the C2PA/SynthID signal survives. Plan the joke so the label doesn't spoil it.

### Gaps
- Exact credit cost for Veo 3.1 (as opposed to Omni) inside Flow was not found.
- Real-world retake ratios for comedy timing are an assumption, not a sourced figure.
