# Twiceover: what to build next

Approved on 22 Dec 2026. App code: `enanprice/idea-pocket`, folder `pocket/`.

Done: Recently deleted (30 days, Library). Expand an idea: questions, then a plan, inside "Dig deeper" (22 Dec 2026). New idea fly-in: "Watch it land" after saving (22 Dec 2026). Suggested topic, one tap (22 Dec 2026; free, on the phone, no AI). Swipe cards in Look again (22 Dec 2026). Full export with recordings, one .zip, in Settings (22 Dec 2026). Record button light that follows your voice (22 Dec 2026). It didn't glow on the real iPhone; fixed 23 Dec 2026 and confirmed on the phone. Topics are big planets, ideas are their moons, and you choose each moon's size: Normal, Big or Huge (23 Dec 2026).

Moon sizes stay on one phone until this is run in Supabase (it's also in `pocket/supabase/schema.sql`): `alter table public.notes add column if not exists importance smallint check (importance between 0 and 2);`

Still to do on expand: the server needs the Anthropic key, then try about ten real ideas and tune the wording of `askQuestions` and `makePlan` in `pocket/supabase/functions/transcribe/index.ts`. The questions have only been tested with made-up answers.

To build: nothing left on the approved list. Confirmed on a real iPhone (23 Dec 2026): record light, galaxy smoothness, swipe cards, the "Save everything" .zip opens. Next: 3 testers, then the other 12. Not yet tried on the phone: signing in with a second email, deleting an idea and bringing it back.

Simplified for testers (23 Dec 2026): first screen says what the app does; Settings cut down, the rest under More settings; no filter tabs in the Web until there's something to filter. "Dig deeper" and "Suggest one" stay hidden until the server has the Anthropic key, then show up by themselves (within the hour, or tap Sync now).

Rules that stay: AI keys only on the server, sign-in needed, daily limits per person, never log what was said.
