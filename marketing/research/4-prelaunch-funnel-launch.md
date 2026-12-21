# Pre-launch to launch funnel for a free iPhone PWA (private idea journal)

**About the evidence:** Most of what's published on this topic comes from vendor blogs (waitlist tools, email tools) or single-founder stories. I checked the primary sources where I could: HN's own Show HN rules, the WebKit/iOS 26 change, the Lally habit study, and the official stances from X and Instagram. Anything marked **[unverified]** comes from one source, a vendor, or a source that couldn't be confirmed.

---

## 1. Waitlists

**Does a free app need one?** Treat the waitlist as a way to get people's email addresses. Don't use it to make people wait. The best-known benchmark (Lenny Rachitsky, 2022) says conversion drops sharply with time. Roughly 20% convert if people get access within a month, and under 10% if they wait more than three months. https://www.lennysnewsletter.com/p/what-is-good-waitlist-conversion
- **Recommendation:** open the waitlist only 3–6 weeks before launch, and let everyone in on launch day. A private journal gains nothing from feeling exclusive. The reason to collect emails is so you can say "it's live" to people who already care.

**Conversion rates (all weak or vendor-sourced):**
- **Visitor → waitlist sign-up:** about 4–8% for consumer apps from cold traffic, attributed to GetWaitlist; other vendors claim 20–40% from warm traffic **[unverified, vendor]**. SeedProd says no published benchmark exists for coming-soon pages. https://blog.mean.ceo/startup-waitlist-conversion-statistics/ , https://www.seedprod.com/coming-soon-page-conversion-rate/
- **Waitlist → activated user:** about 25–85%, around 50% with fast access; an Indie Hackers founder reports 40–50% **[anecdotal]**. https://www.indiehackers.com/post/anyone-have-benchmarks-for-waitlist-to-signup-conversion-813460d68a
- **Social follower → waitlist:** I found no credible benchmark. A reasonable working assumption: 1–3% of followers sign up, and more from posts that end with a specific call to action **[my estimate, not sourced]**.

**Free tools (verify pricing before committing; several sources are LaunchList's own comparison pages):**
- **Kit (formerly ConvertKit):** free up to 10,000 subscribers, with landing pages, forms and broadcasts but very limited automations. Kit raised paid prices in Sept/Oct 2025. https://kit.com/pricing-updates-2025 , https://moosend.com/blog/convertkit-pricing/ . **Best fit:** one tool for the landing page, the email capture and the emails themselves.
- **Tally:** unlimited free forms and submissions. It's form capture only, with no referral feature. https://app.getlaunchlist.com/blog/best-free-waitlist-software-2026
- **Waitlister:** 100 subscribers free. **LaunchList:** 100 submissions free, then $19 one-time. **KickoffLabs:** 100 visitors/month free.
- **GetWaitlist:** reportedly dropped its free tier for new accounts in June 2025 **[from a competitor's page]**.
- **Alternative:** a single static page on your own domain or Vercel that posts to Kit or Tally.

**What to put on the page:**
- One line naming the problem in the user's own words. Robinhood's page was a single pain line: "Commission-free trading, stop paying up to $10 per trade."
- One line of privacy reassurance, which matters a lot for a journal.
- The email field.
- The launch month.
- One founder sentence with a face or name.
- Skip feature lists and fake counters.

**Referral "move up the list" waitlists:**
- The Robinhood story (about 1M sign-ups) is real in outline, but every detailed account comes from referral-software vendors. https://viral-loops.com/blog/how-robinhood-got-1-million-users/
- The more relevant evidence is a Tuck/Chicago Booth queuing model (Debo & Yang). When a list is small, people see little reason to refer anyone, because there's no meaningful line to jump. https://tuck.dartmouth.edu/news/articles/refer-a-friend-jump-the-line
- **For a free app that lets everyone in on launch day, "move up the line" means nothing.** Skip it.
- If you want word of mouth, use a "send this to the friend who has 40 ideas in their Notes app" share prompt instead **[my recommendation]**.

## 2. Link-in-bio by platform

- **Instagram:** On July 25, 2025, Mosseri said the phrase "link in bio" doesn't affect reach. He didn't say anything about the reach of posts with actual links. https://petapixel.com/2025/07/25/link-in-bio-rumor-not-true-says-instagram-chief/
  - A separate April 2026 policy cuts Discovery reach for accounts built on reposted content. **Post original content only.** https://petapixel.com/2026-04-30/new-instagram-policies-target-reposted-content/
  - Practical setup: one bio link straight to the waitlist page, not a link-tree with 6 options. Use Stories link stickers for direct CTAs. Use "comment IDEA and I'll DM the link" ManyChat-style automation **[common practice, no data found]**.
- **TikTok:** a clickable bio link needs 1,000 followers on a personal account. A Business account may unlock it sooner, but sources conflict, and Buffer (Dec 2025) says proof of business registration may be required. https://buffer.com/resources/how-to-put-a-link-in-tiktok-bio
  - Before 1,000 followers: put the URL as plain text in the bio, and say a short, memorable domain out loud in videos.
- **X:** Musk publicly admitted links in the post body were throttled and told people to put links in replies. X's product head (Oct 2025) says "links are not deboosted." https://cybernews.com/news/musk-x-posts-with-links-suppression/ , https://roboin.io/article/en/2025/10/20/x-product-chief-denies-rumor-that-link-posts-are-deboosted/
  - Buffer's 18.8M-post analysis found link posts from **non-Premium** accounts have had a median engagement of zero since March 2025. https://buffer.com/resources/links-on-x/
  - **Rule: never put the link in the main post. Put it in the first reply, or in the bio.**
- **Reddit:** each subreddit's mods set their own self-promotion rules. A 90/10 participation norm is widely enforced, and links in big subs are often auto-removed. https://redship.io/blog/reddit-self-promotion-rules-2026
- **YouTube Shorts / LinkedIn:** not researched in depth. Generally the link goes in the channel/profile or a pinned comment **[unverified]**.

## 3. Emails to the waitlist before launch

There's no independent data here; vendor advice ranges from every 3–4 days to every 2–3 weeks. https://kickofflabs.com/blog/the-emails-you-need-to-be-sending-during-your-product-launch-waitlist/ , https://www.mailpro.com/blog/product-launch-email-campaign . One playbook: if opens drop below 35%, cut back on frequency or improve the content **[vendor]**.

**Suggested sequence for a 4–6 week window:**
1. **Right away (welcome):** who you are and why you're building it. Ask one question: *"Where do your ideas go to die right now?"* Replies help Gmail deliverability, which matters on a free Gmail sending address, and give you content material.
2. **Weekly, 3–4 emails:** one small, real thing per email.
   - A screenshot of one screen.
   - A decision you made and why (e.g. "no social feed, no public profiles").
   - A reader's reply, quoted anonymously.
   - A useful non-product tip, such as a 2-minute idea-capture habit.
   - Each email should be short enough to read in about 30 seconds.
3. **About 3 days out:** the date, a 20-second screen recording, and "here's how you'll add it to your iPhone." Pre-teaching the install step lowers launch-day drop-off.
4. **Launch day:** one link, one instruction, and "open this on your iPhone in Safari."
5. **Launch +3 days:** "Did it install? Reply if it didn't." This catches people who got stuck installing, and you'll learn from their answers.
6. **Launch +7 days:** "What's the first idea you saved?" This prompts a second session.

Expect unsubscribes to jump during launch week; that's normal.

## 4. Teasing without it feeling like an ad

- **Evidence:** I found **no rigorous study** comparing build-in-public with stealth for consumer apps. Everything is anecdotal. https://mercury.com/blog/build-in-public-or-private
- **Arguments against build-in-public for consumer products:**
  - One founder's anecdote: a quiet consumer launch got 1,200 followers vs 50, and a first paying user in 14 days vs 42 **[single unverified anecdote]**.
  - A DEV piece argues that for non-developer consumer products, showing the unfinished side can hurt the brand: "build quietly, launch loudly."
  - An Indie Hackers thread notes that "build in public" often turns into "market in public" aimed at other founders, not users.
  - Links: https://kubaik.github.io/building-in-public-vs-keeping-it-private-build-or-/ , https://dev.to/shreyan_01/why-building-in-public-is-going-to-damage-your-brand-4l14 , https://www.indiehackers.com/post/build-in-public-seems-to-be-more-market-in-public-d463e38dfe
- **Recommendation (a hybrid):** build in public **about the problem**, not the code.
  - Most content should be broadly relatable, with no product in it:
    - the 3am idea you forgot
    - the Notes app graveyard
    - the embarrassment of saying an idea out loud
    - "ideas I had in 2019 that someone else built"
  - About 1 in 5 posts can be a quiet "I'm making something for this" with a blurred screen or a single detail.
  - Process content (dev logs, MRR screenshots) mostly reaches founders, not your users.
  - Being private is itself a selling point: "nobody sees this but you" is a hook, not a mystery.

## 5. Launch day / week

- **Product Hunt:**
  - **Upside:** awareness, a backlink (domain authority about 90), and some early feedback. Several founders who finished top 3 report signups below expectations and few conversions. The audience is mostly other makers.
  - **Downside:** a MySignature.io analysis says only about 10% of launches get 2,000–5,000 users **[secondary]**. Featuring has been editorial since 2024, and only about 10% of launches get featured **[vendor analysis, unverified]**.
  - **How to do it:**
    - The PH day runs 12:00am–11:59pm PT, and the homepage is randomized for the first few hours.
    - Launch at 12:01am PT on a weekday and check the queue for big-name launches that day.
    - Prepare a first comment explaining the story.
    - Send your email list a "come say hi/give feedback" message, not "upvote me."
  - **Verdict:** worth 1 day of effort, not more. Run it a few days after your social launch, not on the same day.
  - Links: https://www.indiehackers.com/post/why-launching-on-product-hunt-might-not-be-worth-it-for-you-e78f256ae3 , https://www.producthunt.com/p/indiemerger/we-placed-3rd-on-product-hunt-and-earned-543 , https://dev.to/holiney/is-product-hunt-dead-or-what-results-can-you-expect-from-product-hunt-launch-4j3d , https://scour.ing/p/https://awesome-directories.com/blog/product-hunt-launch-guide-2025-algorithm-changes
- **Show HN** (official rules, checked directly at https://news.ycombinator.com/showhn.html):
  - It must be something people can try right now.
  - No landing pages or sign-up pages.
  - Avoid "barriers such as signups or emails."
  - Never ask friends to upvote or comment, because vote rings get penalized.
  - **Fit for you:** a weak audience match (developers, not your users). It's only worth posting if people can try it without an account, e.g. a guest/local-only mode, and an angle like "local-first, private by design" would interest HN.
- **Reddit:**
  - r/SideProject explicitly welcomes launch posts.
  - Most founder subreddits (r/SaaS, r/startups, r/Entrepreneur) ban self-promotion or push it into designated threads.
  - For audience subreddits (productivity, ADHD, writing, creative), only post after genuinely taking part. Frame it as "I built this for myself, here's what I learned," and disclose that you made it.
  - I couldn't confirm r/InternetIsBeautiful's current rules; check its sidebar.
  - Links: https://redship.io/blog/reddit-self-promotion-rules-2026 , https://www.indiehackers.com/post/i-got-4-reddit-accounts-banned-before-i-figured-this-out-c223ec73d6
- **BetaList:** **no longer free.** All submissions are paid, with a refund if you're not selected. Free directory queues are very long: Uneed is 50+ days, OpenHunts about 60 weeks. https://betalist.com/faq , https://saascity.io/directories/betalist , https://www.gappsy.com/directories/betalist-alternatives/ . Low priority.
- **Indie Hackers:** I didn't research it specifically. It's a founder audience, so it's useful for a milestone story post ("how I got my first 500 users from TikTok"), not for acquiring users **[my judgment]**.
- **Newsletters and press for tiny apps:**
  - What works anecdotally: pitch an individual writer, not the outlet. Lead with a story or data point, not "app launch." Include a simple press kit (icon, 3 screenshots, a 1-paragraph description, a founder bio). Ask smaller newsletters for their "new tools" slot. https://www.revenuecat.com/blog/growth/how-to-pitch-your-app-to-techcrunch , https://www.indiehackers.com/post/i-pitched-my-app-to-3-newsletters-heres-what-happened-within-a-week-2e3698e63f
  - **Strongest angle for you:** a solo creator turning a TikTok/IG audience into an app, or a "private, no-AI-training" stance.
  - I didn't compile a vetted list of newsletters that feature apps; that's a gap.

**Suggested order for launch week:**
- **Day 0:** email list + your own socials.
- **Day 1–2:** Reddit posts, if you've earned them.
- **Day 3–4 (Tue–Thu):** Product Hunt.
- **Later:** Show HN, only if there's a no-signup try path.
- **Week 2:** newsletter and press pitches, using real early numbers.

## 6. PWA-specific: getting people through "Add to Home Screen"

- **No published drop-off data.** I couldn't find credible measured install-conversion rates for iOS PWAs. Claims like "+70% conversion" and "delayed prompts convert 3–5× better" have no source **[unverified]**. Measure it yourself:
  - Log a "visited in Safari" event.
  - On launch, check `navigator.standalone === true` or `matchMedia('(display-mode: standalone)')` and log an "opened installed" event.
  - The ratio between the two is your install rate.
  - Links: https://web.dev/learn/pwa/detection , https://www.diva-portal.org/smash/get/diva2:1575591/FULLTEXT02.pdf
- **Facts that matter:**
  - Safari has no `beforeinstallprompt` event, so you can't show a native install button. Users have to go Share → Add to Home Screen (in iOS 26, sometimes behind "More"/"View More").
  - **iOS 26 change (confirmed by WebKit):** sites added to the Home Screen now open as web apps by default ("Open as Web App" toggle is on). https://webkit.org/?p=17333 , https://heise.de/-10749652
  - **In-app browsers (TikTok, Instagram) usually can't install at all.** This is the biggest leak for a social-driven funnel. Detect in-app browsers by user agent and show "Tap ••• → Open in Safari" first.
  - Storage is separate between Safari and the installed icon. Don't make people sign in or start writing in Safari before they install, or it will look like their entries vanished.
  - Web push works only after installation (iOS 16.4+), which is another reason to push installation early.
- **Onboarding pattern** (common practice; none of it is A/B-tested evidence):
  1. If they're in an in-app browser, show an "Open in Safari" screen with an arrow pointing to the menu.
  2. In Safari, show a one-screen illustrated 2-step guide with an animated arrow at the Share button. Annotated screenshots are recommended. https://openpwa.net/reference/installation/ios-add-to-home-screen/
  3. Pin a 10–15 second screen-recording "how to install" video on every social profile and show it on the landing page.
  4. Let them write one idea in Safari before the prompt. Commitment first, then "keep it safe → add to Home Screen." Warn them about the separate storage, or carry the draft across via a URL parameter.
- **Wrapping for the App Store later:**
  - App Review guideline 4.2 / 4.2.2 (Minimum Functionality) rejects apps that are basically websites ("web clippings").
  - Developer-forum reports show Capacitor wrappers rejected **even after adding native Core Location**, with reviewers saying the app wasn't different enough from browsing.
  - PWABuilder's iOS package (a WKWebView Xcode project) is labelled experimental and community-maintained. Some community apps did get approved.
  - Links: https://developer.apple.com/forums/thread/806726 , https://www.mobiloud.com/blog/app-store-review-guidelines-webview-wrapper , https://blog.pwabuilder.com/posts/publish-your-pwa-to-the-ios-app-store/
  - **Verdict:**
    - Wrap only once you have traction and real native value to add: local notifications, widgets, Share Sheet extension ("send to my idea journal"), Siri/Shortcuts, offline-first storage.
    - A Share extension and a home-screen widget are exactly the native features that make sense for an idea journal.
    - Budget $99/yr for an Apple developer account and expect at least one 4.2 rejection.

## 7. Retention after launch

- **Baselines** (no journaling-specific study found):
  - General iOS Day 30 retention is about 3.7% (AppsFlyer per-app average) to about 8% (OneSignal).
  - Health & Fitness sits around Day 1 25–28%, Day 7 10–18%, Day 30 3–8.5%, depending on the source.
  - Lifestyle is the weakest category (about 6% on Day 30); Productivity is the strongest.
  - Links: https://uxcam.com/blog/mobile-app-retention-benchmarks/ , https://businessofapps.com/data/health-fitness-app-benchmarks , https://appsflyer.com/?p=453529
  - **Takeaway:** Day 7 around 15–20% and Day 30 around 8–10% would be good for this category.
- **Habits:** Lally et al. (UCL, 2009, 96 people) found daily habits took a median of 66 days to become automatic, with a range of 18–254. Missing one day didn't hurt; being very inconsistent did. https://www.ucl.ac.uk/news/2009/aug/how-long-does-it-take-form-habit
  - **Design implication:** use forgiving streaks (no punishment for missing a day). Tie use to an existing trigger: "when an idea hits" or "before bed review."
- **Reminders:** opted-in users show better Day 30 activation, e.g. Airship's airline example at 2.9× **[vendor, correlation not causation]**. OneSignal's iOS opt-in rates by category range from about 21% to 52%. https://www.airship.com/mobile-app-push-notification-benchmarks-for-2026/ , https://onesignal.com/mobile-app-benchmarks-2024
  - Ask for push permission **after** the first saved idea, framed as a reminder to "revisit this idea in 3 days."
  - Remember web push only works once the app is installed.
- **Digital-intervention research:** the "law of attrition" (Eysenbach) says people quietly stop using apps, and more effort per session means more drop-off. Self-reported use also overstates real use. https://www.ncbi.nlm.nih.gov/pmc/articles/PMC7556377/
  - **Implication:** capturing an idea has to take under 5 seconds, and you should track real events, not survey answers.
- **What should keep people past week 1** (from the evidence above plus my judgment; not proven for this category):
  1. Near-instant capture by typing or voice.
  2. Bringing the idea back to them later: a resurfacing email or push, "you had this idea 7 days ago — still into it?" A journal you only write into has no reason to be reopened.
  3. A visible record of their own progress.
  4. Strong private-by-default signals, which reduces the embarrassment barrier.
  5. A weekly digest email.
- **Measure:** Day 1, Day 7 and Day 30 retention by sign-up cohort and by traffic source (TikTok vs IG vs Reddit). Do this from day one.

---

**Gaps:** no reliable data on iOS PWA install drop-off, follower→waitlist conversion, or retention specific to journaling apps. Indie Hackers and a vetted list of newsletters that feature apps weren't researched in depth. YouTube Shorts and LinkedIn link rules weren't checked. Pricing for Kit, Waitlister and BetaList should be checked on their own sites before you commit, since several figures come from competitors' comparison pages.