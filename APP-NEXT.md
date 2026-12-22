# Twiceover: what to build next

Approved on 22 Dec 2026. App code: `enanprice/idea-pocket`, folder `pocket/`.

Done: Recently deleted (30 days, Library).

To build, in this order unless told otherwise:
1. **Expand an idea: questions, then a plan** (decided 22 Dec 2026). Inside "Dig deeper", not a second button.
   - Tap it: the AI asks two or three sharp questions about this idea, using what was said and added later. Answer by voice or typing, or skip any.
   - Then a short plan in the person's own words: what it is, the first three steps, the one thing most likely to sink it. The first step can become the idea's first step, as now.
   - Answers are kept with the idea, so nothing typed or said is lost if they leave halfway.
   - Web research becomes optional after the plan ("Look at what's out there"). It is the dear part: about 20 to 50 cents a go, by the app's own estimate. Questions and plan need no web search.
   - Today's report already ends with "Only you can answer" questions and nowhere to answer them. This replaces that dead end.
   - Code: `pocket/src/DigDeeper.tsx`, `research.ts`, and the server's `supabase/functions/transcribe/core.ts` (new actions beside `next` and `research`, same sign-in and daily limits).
   - Needs the Anthropic key on the server to give real answers. Until then, test with made-up ones.
2. New idea flies into its place in the galaxy after saving (also good for videos).
3. Suggested topic, one tap to accept.
4. Swipe cards in Look again.
5. Full export with the recordings.
6. Record button light that follows your voice.

Rules that stay: AI keys only on the server, sign-in needed, daily limits per person, never log what was said.
