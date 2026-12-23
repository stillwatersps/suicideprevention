# Tidelight app: what changed in the redesign

A draft, built November 11, 2026, from one founder's build spec (`BUILD-SPEC.md`). Nothing is
published, no reviewer has read the words, and it has not run on a real phone. `PROGRESS.md` has
the decisions behind each line.

## Phase 0: audit and foundation
- A storage layer with a schema version and migrations (`src/core/storage.js`, `migrations.js`).
- One place for every tunable number (`src/core/config.js`).
- A lint with no new packages (`tools/lint.mjs`) and unit tests on Node's own runner (`test/unit/`).
- The app's instructions (`CLAUDE.md`) and the build record (`PROGRESS.md`).

## Phase 1: design system and tabs
- Design tokens for color (light and dark, AA contrast checked by a test), type, spacing, radius,
  motion, and elevation (`src/tokens.css`).
- Shared components: pill buttons, cards, big choice cards, chips, a stepper, a progress ring,
  badges, empty states.
- Five bottom tabs, each with its own stack: Home, Check-in, Meditate, Location, Friends. Settings
  opens from a gear on Home.
- Every older section has a place: the Daily check-in, Journal, Rediscover, Hope box, and Your
  journey under Check-in; Places that are hard for me under Location; My circle under Friends.
- The crisis strip, Exit, Get Support Now, the Spanish link, both review notices, the privacy
  notice, Support, and the 988 panel stay on every screen, in full.
- The app starts on its own screen instead of the website's Home page.

## Phase 2: onboarding, setup, and check-in settings
- Onboarding: welcome, date of birth (still required), name, check-ins per day, wake and bedtime,
  style, location and a home spot, reminders, done. Shown once.
- A setup ring on Home that lists what's left, worked out from the app's real state.
- Two check-in styles, Calm and Straightforward, that change the words, the flow, and the speed.
- A quick check-in: a mood from five faces, optional tags and a note.
- **A very low mood shows Call 988, Text 988, and Call 911 at once.** So do heavy feelings in the
  five-question Daily check-in.
- Reminders: one per check-in time, spread through the waking day, with discreet words. The four
  older reminders carry over.
- A Settings screen, with a hidden Developer section behind seven taps on the version.

## Phase 3: streaks
- Days in a row, with freezes (one a week, two at most) that cover a missed day.
- A streak card on Home, a streak screen with the month, milestones, and a gentle "new start" card.
- Streaks can be turned off. Nothing celebrates on a day with a very low check-in.

## Phase 4: the meditation engine
- A timeline that owns the clock, and five layers that follow it: three worlds drawn in code
  (Ocean, Forest, Night Sky), a breathing guide, a voice (recordings if added, else the phone's
  text-to-speech), ambient sound (made in code, with seamless loops), and haptic breathing.
- A player with Pause, End (it asks first), and a switch for each layer. The crisis strip stays on
  screen; the stage has its own Get Support Now.
- A completion screen, a session record, and the 60% rule.

## Phase 5: meditation types and suggestions
- Silent (never any sound), 1-minute reset, Deep session, and Sleep (no completion screen).
- "Suggested for you", from the time, headphones, and whether the person is near their own home
  spot. Location is read only while the app is open.
- Session history and total minutes.

## Phase 6: the custom builder
- Length (1 to 30 minutes), situation, sound, world, voice, haptics, body scan, and style, with a
  live preview.
- A generator whose total is always exact, tested over every length and situation.
- Presets: save, rename, edit, duplicate, delete, 20 at most, and two starter suggestions.

## Phase 7: haptics and polish
- One haptics helper with named patterns, a 50 ms throttle, and a setting that silences everything
  but haptic breathing.
- Press states, style-speed transitions, counting numbers, a shimmer, one shared celebration, and
  Reduce Motion throughout.

## Phase 8: final checks and handoff
- `TESTING_CHECKLIST.md` for a real phone, this file, and the final `CLAUDE.md`.
- The reviewer's questions in `notes/CONTENT-REVIEW.md`, and the words packet rebuilt.

## Visual identity: "Dawn at the Shoreline" (`DESIGN-BRIEF.md`)

A visual layer only: no feature was added, removed, or renamed, and no stored data changed.

- New tokens in `src/tokens.css` (ink, sand, paper, shell, coral, seafoam, dawn; five mood tones;
  a night palette), a type scale in Fraunces and Figtree (both bundled, OFL), 4-point spacing,
  four radii, one shadow, one easing curve. The lint fails on any raw color outside the token file.
- The horizon: a flat line with light gathering at its edge, drawn in code. Home's hero, the
  check-in's progress, completion, empty states, and the Ocean scene. No waves.
- Paper grain on the background, a low highlight behind one phrase on Home, line icons at one
  stroke weight, and no emoji in the interface.
- Surfaces: one feature card per section, list rows with hairlines, tinted tiles for quick tools,
  and plain text on the page. Coral primary buttons, a tab bar with a dot on the current tab.
- The crisis strip, Exit, Get Support Now, and the support panel's Call 988 are ink on paper (or
  paper on ink): the plainest, highest-contrast things on screen, with no texture or motion.
- Streaks keep every word they had. Their days are drawn as dots in the new look (a shape for each
  state, never red), and a milestone no longer sets off a burst.
- Location and Friends: short sections with headings and room. Only plain how-to text folds under
  "Learn more" (two paragraphs). All privacy and consent wording, and every urgent-help line,
  stays in view. No word changed.
- In the app, a section reached by a link stops below the crisis strip instead of under it.
- The Daily check-in's first question shows its nine feelings as tiles, two across.
- At the largest text on a small phone the tab bar shows icons only; the names stay for screen readers.
- Mood choices are a tone and a word, not faces. A finished check-in stays on the dawn with two
  choices instead of returning Home by itself. The confetti burst is gone.
- The launch screen and the web view behind the page are sand (night tide in dark mode).
- Automated runs are muted (`test/quiet.mjs`, and a debug-only Simulator launch argument).

## What did not change
- The website's pages and words. One app-only line was added to `assets/check-in.js`.
- Crisis numbers, crisis wording, the review notices, and the privacy notice, except two sentences
  that had to stay true: Delete everything's note now lists the new data it removes, and Your
  journey's note no longer says there are no streaks.

## November 14, 2026: fonts (on `app/literata-font`)
- Headlines are set in Literata, bundled as one file with its license. Body text uses the phone's own font.
  Fraunces and Figtree are no longer in the app. One founder's choice from a side-by-side preview.
- The app's name in the header is one size smaller, so Get Support Now keeps its place beside it.
- No wording, color, or behavior changed.

## November 14, 2026: four fixes before review (on `app/pre-review-fixes`)
- After Quick exit the app opens on Home, not on the screen the person had been on.
- Exactly one minute of meditation in all reads "1 minute in all" ("1 minuto en total").
- On iPhone the Hope box uses the phone's photo picker: the library only, never the camera.
- A privacy manifest (`ios/App/App/PrivacyInfo.xcprivacy`), a draft for a lawyer to confirm.

## November 14, 2026: one version for review (on `app/review-version`)
- Every part of the app is on one branch, brought up to date with pull request 5's branch.
- Meditation history is grouped by month.
- A plainer look, as a proposal: sentence-case labels, rounded-rectangle buttons and chips with the
  pill kept for the crisis buttons, and flat color in place of the glow and grain.
- The reviewer packet's walkthrough is in four parts, with support and crisis screens first.

## Privacy features (November 14, 2026, on `app/privacy-package`, a draft)
- **Lock the app** (Settings, Your data), off until turned on. The phone's own Face ID, Touch ID, or
  passcode opens it. The crisis strip, Quick exit, Get Support Now, Support, and a place alert are
  never behind it. The app switcher shows a plain cover while the lock is on.
- **Remove** on each of today's check-ins (the Check-in tab and Your journey) and on each meditation
  in History.
- **Make a copy of my data** (Settings): one text file through the phone's share sheet. No photos.
- **A sentence about backups** in Settings, in view: the phone's iCloud or Google backup can include
  what the app saves.
- **Open-source licenses** (Settings, About), read from the installed packages when the app is built.
- New: `src/ui/lock.js`, `src/ui/export.js`, `src/logic/export.js`, `test/privacy-test.mjs`,
  `test/unit/export.test.mjs`; four methods in the iPhone plugin; a Face ID sentence in `Info.plist`.


## Two doors (December 7, 2026, a draft)
- The welcome page asks, optionally, "What brings you here?": "I'm struggling right now" or "I want to learn
  or help someone". The answer stays on this phone and can be changed in Settings or cleared.
- Home puts that door's tools first in one card whose title never names the door: the plan, the circle,
  places, the hope box, and ten minutes at a time; or helping someone, a child or teen, and after a loss.
- Choosing "struggling right now" says at once where help is, with a link to Support.

## Sending my check-ins to my circle (December 7, 2026, a draft)
- My circle has "Send today's check-ins to my circle" and "Send the last 7 days to my circle": the words open
  first to read and change, then one message to everyone in the circle, sent only by the person.
- An optional daily reminder to share, only for the person, with the app's discreet words. It turns off when the
  circle is emptied.
- Check-in reminders now plan at most 57 ahead (was 60), to leave room within the iPhone's 64.
- Places that are hard for me can add the people in My circle in one tap ("Add the people in My circle"), the
  mirror of My circle's own button. It copies names and numbers on this phone and tells nobody. A place alert is
  not added to "What I've shared with my circle", because that would keep a record of being at a place.
- On a phone that can't watch places (the Android app, for now), Places that are hard for me says so with its
  existing line, instead of showing nothing. Not yet run on an Android phone.
- My circle's "Learn more" folds the how-to for sharing again, now that "Send my check-ins" follows it.
- "What happens to what you share here" has a screen of its own, at a founder's request after seeing it on a
  phone. It stood as a card under every tab; a row with its heading now opens it, and Back returns to the tab.
  Every word is unchanged. `test/share-privacy-test.mjs` checks it in both languages.
- Home's highlighted phrase sat low in the letters' tails, with square tops and rounded bottoms, and reached into
  the space before it (seen on a phone). It is now a band of its own size, from just under the baseline to most of
  the lowercase height, that starts and ends with the letters. `test/highlight-test.mjs` checks where it sits.
  A sweep of every screen in both languages, at the default, 150% and 200% text, found nothing spilling out of a
  card, no cut-off text, and every icon centred on its words; at 200% the icons move above the words, on purpose.
- The tab bar on the website's pages inside the app (Get help, Help someone, For teens and the rest) had no
  background under the signage design, so the page's words showed through it (seen on a phone). It now uses the
  pages' own background. `test/tabbar-pages-test.mjs` checks all 24 pages in light and dark.
- The meditation suggestion said only "Silent" and "Silent and ready anywhere", which a founder couldn't read at a
  glance on a phone. It now gives the length ("Silent, 3 min"), a sentence on what the session is, and one on why it
  was picked ("Picked because it's late."), on Home and on Meditate, in both languages. New words, for review; the
  earlier short reasons stay in the text, unused on the card. `test/suggest-card-test.mjs` checks all four.
- The welcome page lost its tall horizon, which the plainer look had made two flat bands that read as an empty
  gap (seen on a phone, in dark mode), and the empty row where Back and Skip are hidden on that page. Its heading
  now starts about 400 points higher, and the doors and "Let's go" fit on the first screen. No words changed.

## The doors first, Exit to the doors, and a gentle return (December 8, 2026, a draft)

At a founder's request. New words wait for the reviewer and a fluent Spanish reader; none is reviewed.
- The two doors are the first thing on the welcome page and at the top of Home: large cards, each title in the
  heading size with one line under it. "I'm struggling right now" now reads "We can make a plan with people you
  trust, at your own pace", and "I want to learn or help someone" reads "Learn the signs and ways to help,
  whenever you're ready". Under them: "Nothing here is required. Choose one, or neither." The welcome page's
  "Find your calm, anywhere." moved below the doors, unchanged. On Home both doors are always there, and choosing
  one shows its tools underneath.
- Exit, in the app, goes straight back to those doors on Home, with no weather.gov. It closes what was open (a
  meditation stops, the menu closes) and keeps the strip. From the website's pages inside the app it opens the
  app's own page at the doors. **This means Exit no longer hides Tidelight from someone watching**; the founder
  chose it knowing that (`notes/DECISIONS.md`). Inside the app, the About and For Teens pages and the check-in's
  privacy note now say what Exit does there, and that it doesn't hide Tidelight. The public website's Quick exit
  and its pages are unchanged.
- A welcome back on Home after a day with no check-in, for someone who was using the app before: "Good to see
  you. Yesterday has no check-in. You can add one now, or leave the day blank. Either is okay." Add yesterday
  opens the quick check-in marked "For yesterday", kept at midday yesterday and counted toward no streak and no
  today. Leave it blank puts the card away for the day. It never says "missed". A very low mood for yesterday
  still shows support at once.
- Reminders ease off instead of piling up while the app goes unopened: every check-in time today and tomorrow,
  then one a day to day 6, then one every third day, then none. Two weeks unopened with three check-ins a day is
  now 14 reminders, not 42. From day 2 they say "No catching up needed. Tidelight is here whenever you'd like."
  unless the person wrote their own words.
- Tests: `test/welcome-back-test.mjs` (30 checks), `test/unit/missed.test.mjs`, and the Exit checks in
  `test/crisis-test.mjs`, rewritten for the new Exit, with its inventory re-recorded for Exit's new link only.

## The app talks like an assistant (December 8, 2026, a draft)
- Tidelight speaks in short bubbles beside a small leaf: on the welcome page ("Hi, I'm Tidelight…", then that it is
  an app, not a person or a crisis service), at the top of Home, on every setup question, the date of birth, and
  the check-in's question. The two doors are the replies, with their corner toward the person.
- A slim app bar replaces the website's header: the leaf (its name is still read out), the other language, the
  menu, and Get Support Now. The website's footer and general Support list are hidden in the app.
- "Draft for review" is a small tag at the top of each screen, and the review notes are quiet cards. Every word
  stays.
- "Skip the rest for now" after the date of birth: Home in 6 taps instead of 12, with what was skipped left on
  "Finish setting up".
- The check-in starts nearer the top, without the progress band.
- About Tidelight is its own page in the app, not a footer under every page: Settings has "About Tidelight",
  and the menu keeps About. The About page already says everything the footer did. The public website keeps its
  footer.
- Six persona walkthroughs before and after: `notes/worklogs/2026-12-08-claude-assistant-feel.md`.
- The same day, the personas' flaws: each tool opens with one line from Tidelight and folds its explanation under
  "How this works" (crisis lines stay in view); a child or teen on Helping someone is told first to tell a trusted
  adult; "Draft for review" shares the Back row; "Hi there" after 10 pm; the date of birth asks first and folds
  "Why I ask"; the welcome page asks before explaining. No reviewed word changed.
- The Hope box's "What is it?" choices are full-width rows at least 44 points tall; the whole row is the button.
- First setup moves: Tidelight's lines arrive one after another, the answers follow, a chosen card settles, the
  progress line fills, Next and Start stay on screen, and a sun rises on "You're all set". Nothing moves with Reduce
  Motion. A six-persona walkthrough of setup found five problems, all fixed (see the handoff).
- The Friends tab is "My circle" ("Mi círculo"), everywhere it is named, at one founder's request: "Friends" sounded
  like followers. The reviewed word "Friends" stays in the word file, unused, until the reviewer approves.

## Lean storage (December 8, 2026)
- Check-ins, the calendar and the Daily check-in's times are kept in a compact form on the phone: a heavy year takes 143 KB
  instead of 383 KB. Every screen and backup sees the ordinary form, and nothing a person wrote is changed. Hope box photos
  are kept at 1080 pixels. See `notes/worklogs/2026-12-08-claude-lean-storage.md`.

## Trust circles on the phones only (December 8, 2026, a draft)
- "People I support" on the My circle tab, for someone who was added to a person's circle: a list of up to 10 names,
  each with what helps them, saved on this phone only. Off until "Someone added me to their circle". "Remove this
  list" and Delete everything clear it; backups include it.
- "Let them know" beside each person in My circle: Messages opens with a short note about being added; nothing is
  sent until Send.
- The privacy screen says the list is kept on this phone. English and Spanish. `test/supporting-test.mjs`,
  `test/unit/supporting.test.mjs`.

## My growth and reflections with starter ideas (December 8, 2026, a draft)
- My growth, from the My circle tab: how often, never what (check-ins, meditations, Hope box additions, reflections
  kept, journal entries, days with good things), this week and the last four, with a message for the circle the person
  sees first and sends from Messages. A small per-day tally counts Hope box additions and kept reflections, never words.
- Reflections are easier to find (the Check-in tab's card says Reflections) and each question has three starter ideas.
- A walkthrough as someone severely depressed and sensitive: `notes/worklogs/2026-12-08-claude-growth-reflections.md`.
- After a walkthrough as someone severely depressed: "Hi. I'm glad you're here." after a very low check-in; streaks off by
  default for "I'm struggling right now"; the date of birth asks "When were you born?"; after "Very low", "This stays
  private on this phone…" with "Tell someone I trust"; the Hope box asks what brings a little comfort, nothing chosen
  first; reflections one at a time, gentlest first; "Continue" for "Let's go". Each chosen from five versions.
- The app's words move to `assets/words-<lang>.js`, so the check-in pages stay under 300 KB.

## After the test with every bot (December 8, 2026, a draft)
- Someone who chose "I want to learn or help someone" is asked once, after their name, "Would you like check-ins for
  yourself too?", with "Not now" as the big button: 7 taps to Home instead of 12. "Yes" goes through the check-in pages
  as before, and what's skipped waits on Home.
- People I support says first what a supporter won't see (check-ins, journal, moods) and that the person can send a
  message, and opens at that line. My circle's card is "My own growth".
- The app bar's menu shows the word "Menu" under the three lines, without the bar growing taller.
- The appointment summary has one line per day, and an optional "In my own words" line at the top. Nothing is counted.
- Each chosen from five versions tried by all eleven test people: `notes/worklogs/2026-12-08-claude-bot-fixes.md`.

## The app in Signage (December 8, 2026, a draft)
- A founder saw the colors and type switch while clicking through: the app's own screens were "Dawn at the
  Shoreline" (warm sand, serif headlines, coral buttons, rounded) and the website pages it opens were Signage.
  The founder chose Signage everywhere. The tokens now hold Signage's colors in light and dark, square corners,
  heavy headlines in the phone's own font, and no paper grain. Wording, layout and behavior are unchanged.
- "Menu" under the three lines on the website pages inside the app too.
- Every screen and in-app page, clicked through in light and dark: one background, one crisis strip, one app bar,
  one heading style (`notes/worklogs/2026-12-08-claude-app-signage.md`).

## The Hope box doesn't put itself down (December 9, 2026, a draft)
- The Hope box's line now starts "If you're thinking about suicide, call 988 or text 988…", without "A hope box is
  not a way to get help." A founder: it made the strategies feel worthless. The same in Spanish. The old reviewed
  words are kept unused until the reviewer approves.

## Under 13: a kind stop (December 9, 2026, a draft)
- The founders decided on November 9 that the app isn't offered to under-13s until a lawyer has advised. The app now
  follows it: after the age check, an under-13 sees "Thank you for telling me", that Tidelight is for 13 and older,
  to tell a grown-up they trust today, that a promise not to tell is one to break, and how to call or text 988 and call
  911. The crisis strip and Quick exit stay above it. Every later launch, Exit, and reminder tap comes back to it;
  "My date of birth is wrong" is the only way on. Found by the walkthrough as Noah, 12.
- The age check's list for under-13s now says the app stops; the two lines that promised parts of the app are kept unused.
- `test/under13-test.mjs`, English and Spanish.

## Get Support Now: Veterans and LGBTQ+ young people (December 10, 2026, a draft)
- From a founder's research brief (`notes/research/2026-12-09-get-support-now-brief.pdf`): two cards under the 988
  actions in Get Support Now, on all 29 pages the app carries, in English and Spanish. Veterans opens the Veterans Crisis
  Line's own page, with a link to VA's ongoing support; LGBTQ+ young people opens The Trevor Project, with a link to how
  it handles privacy. Plain links (they work without JavaScript), no referrer sent, nothing stored, no identity asked.
- The provider pages were read on December 9 and 10, 2026 (`notes/SAFETY.md`). The brief says 988's LGBTQ+ youth option
  ended in July 2025; 988's own pages say it is restored. It stays, as 988 describes it, until the founders decide.

## Fixes chosen from the proposal (December 10, 2026, a draft)
- Helping: steps for teens (an adult first) and for someone far away; a section for teachers and coaches; caregivers.
- Get Support Now: the Veterans and LGBTQ+ cards right under the 988 buttons, and a sourced line on how rarely
  emergency services are involved.
- For teens: who might be told, near the top. After a loss: grief years later. Privacy: "a suicide prevention tool,
  not a crisis service". Welcome: no tagline.
- Plain English: a check that fails on new long sentences or idioms, and fixes on the crisis path.
  `notes/worklogs/2026-12-10-claude-proposal-fixes.md`.

## Make Tidelight yours (December 12, 2026, a prototype)
- Three optional questions: what helps you feel calmer, whether one time of day is often harder, and what you'd like
  more help with. Offered once on Home from the second day of use, never on a day with a very low check-in, and always
  in Settings. Not now hides it for good.
- The answers only change what Home shows first ("Picked for you", or "For this evening" in the harder part of the day,
  never why). Calm choices can go into the safety plan with one tap, only if asked.
- Only choice ids are kept, on the phone. Forget my answers and Delete everything clear them. Held back under 13 with
  the rest of the app. `notes/worklogs/2026-12-12-claude-make-tidelight-yours.md`.
## After a very low check-in: gentler options first (December 13, 2026, a draft)
- At a founder's request: a prompt to call 988 first could come as a shock. The screen now opens with "Here are some
  things that might help right now", the person's own safety plan, letter or message (if they have them), Grounding,
  Ten minutes at a time, and Other ways to reach someone. Then "If you'd like to talk to someone" with Call 988, Text 988
  and Call 911. One line near the top says 988 and 911 are at the top of the screen, where the crisis bar keeps them.
  `notes/worklogs/2026-12-13-claude-gentler-low-checkin.md`.

## My plan step by step, "Is this helping?", and a simpler Home (December 15, 2026, a prototype)
- My plan, step by step: the person's own safety plan, one part at a time, in the order they wrote it. Empty parts are
  left out; part 5 always shows Call 988, Text 988 and Call 911. Reached from the plan, from the screen after a very low
  check-in, and from All tools. "I feel a bit steadier" stops at any point. Nothing new is kept.
- Is this helping?: an optional "Did this help, even a little?" at the end of the plan path, Grounding and Being kind
  to yourself; and every two weeks on Home, "Is Tidelight helping?". Two "Not really" in a row bring a gentle note that
  a doctor or counselor may help more. Never asked on a day with a very low check-in. Answers stay on the phone and show
  in What tends to help. Ten minutes at a time, Wind down for sleep and Another way to see it don't ask: each promises
  to keep nothing.
- A reread the same day fixed two overclaims ("only you see it"), three contradictions, dead code and repetition; see
  the handoff.
- A simpler Home: one next small step (the check-in while any are left, then a Make Tidelight yours pick, then the
  suggested meditation; in the harder part of the day, their pick first), the quick actions, and "More on Home" for the
  rest. Settings can show everything. All tools reads as four groups. The open-source notices moved to
  `assets/licenses.js` to keep each page under 300 KB. `notes/worklogs/2026-12-15-claude-plan-steps-helping-simple-home.md`.

## Fewer features (December 20, 2026, a proposal)
- Set aside, not deleted (one line in `CONFIG.shelved` brings each back): streaks, the meditation builder and presets,
  Apple Health, the Lock Screen breathing session, and One small thing for today. "Places that are hard for me" stays.
- One recommendation on Home; "Finish setting up" moved into Settings; no double Check in on Simple Home; one
  "Looking back" row and screen for My week, What tends to help, My growth and Your journey.
- Shortcuts and the Watch app need setting aside in Xcode on a Mac. `notes/worklogs/2026-12-20-claude-fewer-features.md`.

## December 22, 2026: the quick check-in, easier to finish and steadier
- Done is in sight as soon as a mood is picked, at every size and text size tested.
- Support after a low mood no longer waits for the phone to save. One check-in is kept, however often Done is tapped.
- Saves happen in order: a slow old one can't undo a newer check-in, a removal, or Delete everything.
- At large text, titles and buttons keep their words whole, the whole of Done is in sight, and the crisis strip leaves
  room to read on the website's pages inside the app too.
- On iPhone, Get Help and the website's other pages inside the app follow the phone's text size, "Larger text" is never
  smaller than the phone's own size, and the menu opens in sight at the largest text.
- Reminders, the home spot, and an open share panel no longer outlast being turned off or Delete everything.
  `notes/worklogs/2026-12-22-claude-evening-integrity.md`.

## December 22, 2026: Delete everything tells the truth
- "Everything on this page has been deleted." shows only once the phone's storage, read again, holds none of it. Before, it
  showed at once, and on a phone that refused, the check-ins came back after reopening.
- If the phone refuses or is slow, the page says so, keeps trying, and offers "Try deleting again". Closed half-way, it
  finishes the next time the app opens. Photos, reminders and the phone's copy of the places count too.
- The day of a very low check-in goes too. The rest of the day after any deletion is calm.
- Setup says what was skipped waits in Settings.
- The calendar's numbers and one link under the 988 panel no longer push the page sideways at the largest text.

## The night of December 22 to 23, 2026: pressed, attacked, and mended
- With the app lock on, a map, share sheet or picker left open is closed when the app is left, so nothing stays in front of
  the lock screen. Exit closes the map. Turning the lock off asks the phone first, and the older layout has the lock too.
- A backup file is made safe before any of it is kept: a bad number can't stop the app from opening. The app lock, the age
  group and whether places are watched stay as this phone has them.
- Two quick taps on Remove take one thing. Removing a Daily check-in also clears its feeling and needs.
- After Delete everything, words typed but not added are cleared. An answered place alert puts the place and names away.
- The under-13 page can't be walked round with Back.
- A long word breaks instead of running off the screen; a few buttons and cards line up.
- An answer to a hard-place alert, given after leaving the place, no longer switches off the next visit's alert. The message
  links to where the phone is, and to the saved place only when the phone doesn't answer.
- Restore refuses a file with nothing of the person's own in it, or with a part it can't read, before anything on the phone
  changes. The phone's own copy of the chosen file is removed at once.
- What is dialled is the number as typed, letters and extensions included, and each person's number shows beside the name.
- Delete everything also takes back reminders already on the lock screen, and stops Read aloud.
- Call 988, Text 988 and Call 911 beside the date of birth are there at once. They used to fade in over most of a second.
- With VoiceOver or a keyboard, no button leaves the person at the top of the page again. "Reduce animations" stops everything
  that moves. "What happens to what you share here" opens on the lock screen.
- "Call 988" is clear of the phone's clock from the first moment, right after an install too, and the website's heading no longer
  flashes by. With the phone on its side, the strip's color reaches both edges.
- A hard-place alert is one alert a visit: it rings once, "I'm okay" and Send count from the moment the app starts, what was sent stays
  said, and an alert for a place already left never opens Messages. Its lines no longer touch, and its answer is in sight.
- Phone numbers are dialled as written, from any country, and drawn in the order they are dialled. Hidden marks in a name can't make
  a button say 988 for someone else.
- A backup is checked by the app before it says it is ready, and has room for the longest journal the app keeps. One endless line
  can't freeze a screen. The appointment summary answers at once after years of check-ins.
- Undo can't bring back what was removed. Photos no longer escape Delete everything when the phone's clock was wrong.
- "Save 988 to your contacts" works in the app. A phone that can't watch places says only that. Ticks are Tidelight's green.
- Typing no longer pushes the crisis strip off an iPhone's screen, upright or on its side; the tab bar steps aside and the field stays
  in sight. The map for a place opens under the strip on its side too, and the name being typed there keeps its room.
- Read aloud can't trip over itself when it is stopped, and one screen's fault never stops a change of screen.
- Words typed and not saved yet stay when another button on the same screen is used. After Delete everything no setting tells which
  door was chosen. A hard-place alert that comes while typing ends up in sight. The map says what is missing while a name is typed.
- Writing made on purpose to be slow to draw can't freeze the journal. Restoring a backup takes back the reminders from before.
- The screens share one copy of their two lookups (`src/core/dom.js`), and Capacitor's unused web requests are left out of the script.
- New tests: undo, live-walk, watcher (the iPhone's place watcher, on a Mac), press (every control on every screen), wander (a seeded random walk), lock-screens, traces, write, clock, back,
  focus, iphone, leftovers, typing.
  `notes/worklogs/2026-12-23-claude-overnight.md`.
