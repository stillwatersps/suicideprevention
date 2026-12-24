# Current status

Checked November 11, 2026, on the task branch named below. A note inside a pull
request can't say when it merged, so check GitHub if this looks out of date.

**December 7, 2026: everything that publishes nothing is merged into `claude/jolly-mayer-2m6eno`**
(pull request 5's branch), at one founder's request: pull requests 11 (signage), 16, 22, 23, 24, 30 to 33
(the phone app), 34, and 35 (two doors), and the app's two doors (`app/two-doors`). Pull request 21 was
already inside pull request 30. **Signage is now the look on pull request 5's branch**, in place of
Shoreline. Nothing is on `main` and nothing was published: pull requests 5, 8 and 12 are still open.
Where a row below says "not merged" for one of those branches, this paragraph is newer. See [[DECISIONS]].

## What is where

| Where | What | State |
| --- | --- | --- |
| `site/two-doors` | Two doors on the homepage, under 988 and 911: "I'm struggling right now" and "I want to learn or help someone", leading to two new pages in English and Spanish (`right-now/`, `learn/`), at one founder's request. See [[worklogs/2026-12-07-claude-two-doors\|the handoff]] | Pull request 35, merged into `claude/jolly-mayer-2m6eno` on December 7, 2026, at a founder's request. **Not on the public website**, not reviewed |
| `app/circle-log` | In the phone app, at one founder's request: "Send my check-ins to my circle" (today's or the last 7 days, read and changed first, then sent only when the person taps Send in Messages), a daily reminder to share that never names anyone, and one-tap buttons that copy people between My circle and Places that are hard for me. Also six AI persona walkthroughs and their problem log, run twice. Android has no places support; the app now says so instead of looking switched on. Since December 9 it also holds the 35-persona walkthrough report, the under-13 stop page, the Veterans and LGBTQ+ young people cards in Get Support Now on every page, the fixes chosen from the proposal, and gentler options before 988 after a very low check-in. See [[worklogs/2026-12-07-claude-persona-walkthroughs\|the walkthroughs]] and [[worklogs/2026-12-10-claude-proposal-fixes\|the proposal fixes]] | [Draft pull request 36](https://github.com/stillwatersps/suicideprevention/pull/36) into `claude/jolly-mayer-2m6eno`. Merging it publishes nothing. **Not merged.** Desktop Chromium only; never run on a phone; no reviewer has read the new words |
| `app/know-you` | "Make Tidelight yours": three optional questions, offered once on Home from the second day and always in Settings, that decide what Home suggests. Only the choices tapped are kept, on the phone. Merged in: gentler options before 988 after a very low check-in. Tested with all 35 personas. See [[worklogs/2026-12-12-claude-make-tidelight-yours\|the handoff]] | [Draft pull request 39](https://github.com/stillwatersps/suicideprevention/pull/39) into `app/circle-log`. Merging it publishes nothing. **Not merged.** Neither founder has agreed; no reviewer has read the words; desktop Chromium only |
| `app/hard-moment-simplify` | On top of `app/know-you`: My plan, step by step; a private "Is this helping?" (answers stay on the phone); and a simpler Home with "More on Home", on by default here. Tested with all 35 personas, then reread for bugs, repetition and contradictions on December 15, 2026. See [[worklogs/2026-12-15-claude-plan-steps-helping-simple-home\|the handoff]] | [Draft pull request 40](https://github.com/stillwatersps/suicideprevention/pull/40) into `app/know-you`. Merging it publishes nothing. **Not merged.** Neither founder has agreed; no reviewer has read the words; desktop Chromium only |
| `app/joined-live-and-hardening` | Pull requests 42, 43 and 44 brought together: `app/calm-widget` (which holds `app/live-fixes`) merged into `app/overnight-hardening`, six conflicts settled, and what only showed once the branches met put right: three faults in the quick check-in, words cut in two in the support cards, and the app's size brought back inside its budget. See [[worklogs/2026-12-23-claude-joining-live-fixes-and-hardening\|the handoff]] | Shared December 24, 2026, as a draft pull request into `app/overnight-hardening`. **Not merged.** Publishes nothing. The whole suite passes on it. Desktop Chromium only; not in the Simulator, never on a real phone; no reviewer has read the words |
| `app/calm-widget` | On top of `app/live-fixes`: a second iPhone widget, a calm scene with one button the person picks. Written without Xcode, never built or run. See [[worklogs/2026-12-22-claude-calm-widget\|the handoff]] | Draft pull request 43 into `app/live-fixes`, not merged. Publishes nothing |
| `app/live-fixes` | On top of `app/live-personas`: all 12 problems from the live walks fixed, in English and Spanish. New words are drafts. See [[worklogs/2026-12-22-claude-live-persona-walks\|the handoff]] | Draft pull request 42 into `app/fewer-features`, not merged. Publishes nothing |
| `app/sim-walk-fixes` | On top of `app/live-personas`: a walk of the newest app in the iOS Simulator (iPhone 17, iOS 27.3) and four look-only style fixes it led to. Then the quick check-in: Done in sight as soon as a mood is picked, support at once whatever the phone's storage does, and one check-in however often Done is tapped. That evening: saves happen in order, large text no longer breaks titles or fills the screen with the crisis strip, and reminders and share panels no longer outlast Delete everything. Then Delete everything itself: "deleted" is said only once the phone's storage, read again, holds none of it; it can be retried, and finishes if the app is closed half-way; the day of a very low check-in goes too. Four new draft lines, and [[IPHONE-VOICEOVER-TEST]] is ready to use. See [[worklogs/2026-12-22-claude-simulator-walk-fixes\|the walk]] [[worklogs/2026-12-22-claude-quick-checkin-reliability\|the check-in]], and [[worklogs/2026-12-22-claude-evening-integrity\|the evening]], [[worklogs/2026-12-22-claude-delete-everything\|Delete everything]]. Overnight into December 23: every button pressed in both languages, the app attacked by a team of AI agents and what they found fixed, and [[REVIEW-FIRST-PAGE]], one page saying who has to review what. seven attack rounds in all. **Start with [[worklogs/2026-12-23-morning-report\|the morning report]].** See [[worklogs/2026-12-23-claude-overnight\|the night]] | Shared December 23, 2026, as one combined commit on `app/overnight-hardening`, a draft pull request into `app/live-personas`. **Not merged.** Publishes nothing. It overlaps with pull request 42 (`app/live-fixes`), which grew from the same version: see [[TASKS]]. Desktop Chromium and the iOS Simulator; never on a real phone |
| `app/live-personas` | On top of `app/dv-card`: a driver that lets an AI model use the app as a made-up person, and a pilot with six of the 35 that found 12 problems. No app change. See [[worklogs/2026-12-22-claude-live-persona-walks\|the handoff]] | Part of draft pull request 42, not merged. Publishes nothing |
| `app/dv-card` | On top of `app/fewer-features`: a National Domestic Violence Hotline card on both Get Help pages and in the app, from the Hotline's own pages read December 21, 2026. See [[worklogs/2026-12-21-claude-domestic-violence-card\|the handoff]] | Part of draft pull request 42, not merged. Publishes nothing. **Not reviewed** |
| `app/fewer-features` | On top of `app/hard-moment-simplify`: streaks, the meditation builder, Apple Health, the Lock Screen session and One small thing for today set aside (hidden, not deleted), one recommendation on Home, setup in Settings, and one Looking back screen. "Places that are hard for me" stays. See [[worklogs/2026-12-20-claude-fewer-features\|the handoff]] | Draft pull request into `app/hard-moment-simplify`. Merging it publishes nothing. **Not merged.** The other founder and the reviewer haven't agreed; Shortcuts and the Watch app still need a Mac |
| `app/two-doors` | The same two doors in the phone app: asked once on the welcome page, kept on the phone, changeable in Settings, with a Home card that puts that door's tools first and never names the door | Merged into `claude/jolly-mayer-2m6eno` on December 7, 2026, with the rest of the app, at a founder's request. Publishes nothing. Not reviewed, never run on a phone |
| `main`, commit `ad0ba65` when checked | Homepage, placeholder Get Help, Help Someone, and Research pages, notes, and since November 9 the planning drafts and the November 6 notes correction (pull requests 1 and 7) | Public through GitHub Pages |
| `claude/jolly-mayer-2m6eno` | Everything below from `site/phone-accessibility-content`, the [[RESEARCH-BRIEF]] PDF and notes, and improvement ideas one founder approved: Spanish pages, quick exit, dark mode, offline support, a shorter Get Help, automatic checks, website-only publishing, live-site monitoring, a readability report, myths and facts, printable wallet cards, and a teen page. See [[worklogs/2026-11-06-claude-approved-ideas\|first batch]] and [[worklogs/2026-11-06-claude-second-batch\|second batch]] | Draft pull request 5 into `main`, **not merged, not on the public website** |
| `site/first-version-finish` | Everything on the branch below, renamed Tidelight, plus the November 7 work: every finding of a 14-area AI audit checked and applied in both languages, three independent code reviews and their fixes, an iPhone landscape fix found in the iOS Simulator, a stricter publish check, the audit's questions for the reviewer, and rebuilt review packets. Later on November 7 it also took in a one-page first-version description, [[FIRST-VERSION]], and review sections for the Spanish lines on English pages. See [[worklogs/2026-11-07-claude-first-version-finish\|the handoff]] | Merged into `claude/jolly-mayer-2m6eno` on November 9, 2026, at a founder's request, with pull requests 13, 14 and 15 merged into it first. Closes pull request 10. **Not on the public website** |
| `site/compact-crisis-strip` | A compact one-row crisis strip that stays on screen with larger text and on older phones on their side, where the full strip scrolls away. A proposal. Its handoff is on that branch | Merged into `site/first-version-finish`, and so into `claude/jolly-mayer-2m6eno`, on November 9, 2026, at a founder's request. Closes pull request 13. **Not on the public website** |
| `site/signage-redesign` | The signage design, reworked on November 9, 2026, at one founder's request, so it replaces Shoreline: bold system type, a forest-green help sign holding call, text, and chat, an amber Call 988 button, a numbered index on Home, and a contents column on wide reading pages. It keeps the compact crisis strip and restyles the Daily check-in. No wording, links, or behavior changed. See [[worklogs/2026-11-07-claude-signage-redesign\|the handoff]] | Draft pull request 11 into `claude/jolly-mayer-2m6eno`. Merging it swaps Shoreline for signage there and publishes nothing. **Not merged, not on the public website** |
| `site/pro-max-redesign` | A second proposed visual design, "Shoreline", built with the ui-ux-pro-max design skill at one founder's request: paper and ink, one tide blue for help, AAA contrast, stylesheet only. An alternative to pull request 11. See [[worklogs/2026-11-08-claude-shoreline-redesign\|the handoff]] | Merged into `site/first-version-finish`, and so into `claude/jolly-mayer-2m6eno`, on November 9, 2026, at a founder's request, so Shoreline is now the look on pull request 5. Closes pull request 14. Pull request 11, signage, stays open. **Not on the public website** |
| `site/daily-check-in` | A Daily check-in and self-discovery page in English and Spanish, built from one founder's spec on Shoreline. Works in the page; saves nothing. One founder chose a phone app with iCloud or Google backup for saving; not built. See [[worklogs/2026-11-09-claude-daily-check-in\|the handoff]] and [[CHECK-IN-BACKEND]] | Merged into `site/pro-max-redesign`, and so into `claude/jolly-mayer-2m6eno`, on November 9, 2026, at a founder's request. Closes pull request 15. **Not on the public website** |
| `app/review-version` | **The whole phone app in one place, for review.** It holds everything on the app branches below (first build, check-in reminders, places, My circle and Hope box, the redesign, the look, launch readiness, the Literata font, and the four fixes), brought up to date with pull request 5's branch, which settles the conflict pull request 16 had. Added on it: meditation history grouped by month; a plainer look, as a proposal; and the reviewer packet reordered with support and crisis screens first. See [[worklogs/2026-11-14-claude-app-review-version\|the handoff]] | Draft pull request 30 into `claude/jolly-mayer-2m6eno`. Merging it publishes nothing. **Not merged.** It replaces pull requests 16, 19, 20, 21, 25, 26, 27, 28 and 29. The founder who opened 19, 20 and 25 to 29 closed those seven on November 14, 2026; their branches are kept. Pull requests 16 and 21, opened by the other founder, are still open for that founder to close. Seen in the iOS Simulator; never run on a real phone |
| `app/forty-features` | Forty features for the phone app, at one founder's request, on top of `app/next-features`. Seven were already in the app; the other thirty-three were built one at a time, each with the whole suite and the four repository checks passing before the next: a letter to myself, reach someone I trust, ten minutes at a time, darker at night, care near me, three good things, a first week, my toolkit and a searchable list of every tool, words for telling someone, the safety plan as a page, screens for teens, parents, veterans, LGBTQ+ young people, after a crisis and after a loss, a backup file, comfort settings, an interactive widget and a breathing session on the Lock Screen, and others. "After a crisis" is the highest-risk new wording. Three proposals wait in [[DECISIONS]]. [[worklogs/2026-11-18-claude-app-forty-features\|the handoff]] | [Draft pull request 33](https://github.com/stillwatersps/suicideprevention/pull/33) into `app/next-features`. Merging it publishes nothing. **Not merged.** The other founder hasn't seen the list; no reviewer, fluent Spanish reader, or lawyer has read the new words; none of it has run on a real phone |
| `app/next-features` | Twenty more features for the phone app, at one founder's request, on top of `app/privacy-package`, each built and fully checked before the next: a safety plan, the crisis strip at the largest text, AYUDA filled in for Spanish texts, two Get Help sections and the Help Someone page shown inside the app, grounding, a widget, a voice recording sheet, "what tends to help", a line when the phone can't save, an optional last line on a share, a summary for an appointment, a privacy screen (not a privacy policy), Shortcuts, Apple Health (mindful minutes only, off until turned on), the iPad layout, and an Apple Watch app. Most of it is new wording. See [[worklogs/2026-11-15-claude-app-next-features\|the handoff]] | [Draft pull request 32](https://github.com/stillwatersps/suicideprevention/pull/32) into `app/privacy-package`. Merging it publishes nothing. **Not merged.** The other founder hasn't seen it; no reviewer or lawyer has; none of it has run on a real phone, iPad, or watch, and the watch app has never run at all |
| `app/privacy-package` | Privacy features for the phone app, at one founder's request, on top of `app/review-version`: an optional app lock that uses the phone's own Face ID, Touch ID, or passcode and never covers crisis help; Remove on each of today's check-ins and each meditation in the history; "Make a copy of my data"; a sentence in Settings about phone backups; and an open-source licenses screen. It adds wording, so it adds questions in [[CONTENT-REVIEW]]. See [[worklogs/2026-11-14-claude-app-privacy-package\|the handoff]] | [Draft pull request 31](https://github.com/stillwatersps/suicideprevention/pull/31) into `app/review-version`. Merging it publishes nothing. **Not merged.** The other founder hasn't seen it; no reviewer or lawyer has; the lock has never run on a real phone |
| `app/first-build` | The phone app's first draft in `app/`: the website's pages in a Capacitor app, with on-phone saving, age setup by date of birth (idea E3), and Share this reflection (E2a) for the Daily check-in, plus [[AGE-STRATEGIES]]. See [[worklogs/2026-11-09-claude-phone-app-first-build\|the handoff]] | Draft pull request into `claude/jolly-mayer-2m6eno`. Merging it publishes nothing: the app isn't part of the website. **Not merged, never run on a phone** |
| `app/redesign-dev` | A redesign of the phone app from one founder's build spec (`app/BUILD-SPEC.md`): five bottom tabs, onboarding, a quick check-in in two styles, streaks, a meditation player with four types and a builder, and haptics. It sits on `app/daily-check-ins`, `app/hard-places-and-reminders`, and `app/my-circle-and-hope-box`. The crisis strip, Exit, Get Support Now, the Spanish link, and the review notices stay on every screen. See [[worklogs/2026-11-11-claude-app-redesign\|the handoff]] and `app/PROGRESS.md` | Draft pull request 25 into `app/first-build`. Merging it publishes nothing. **Not merged.** The other founder hasn't seen the spec; no reviewer or lawyer has seen it; never run on a real phone |
| `app/visual-identity` | A new look for the phone app from one founder's design brief (`app/DESIGN-BRIEF.md`), "Dawn at the Shoreline": new colors and type (Fraunces and Figtree, bundled), a horizon drawn in code, plainer and higher-contrast crisis buttons, streak wording unchanged, long explanations folded under "Learn more". Visual layer only, on top of `app/redesign-dev`. Automated test runs are now muted. See [[worklogs/2026-11-11-claude-app-visual-identity\|the handoff]] and `app/design/COMPARISON.md` | [Draft pull request 26](https://github.com/stillwatersps/suicideprevention/pull/26) into `app/redesign-dev`. Merging it publishes nothing. **Not merged.** The other founder hasn't seen the brief; no reviewer has seen it; never run on a real phone |
| `app/launch-readiness` | Hardening the phone app from one founder's launch readiness brief (`app/LAUNCH-BRIEF.md`): a test for every crisis path and every safety rule, an accessibility audit, a performance budget, tests for damaged data and for "nothing leaves the phone", Spanish parity, and twelve faults fixed. Also the tab bar on every page inside the app, at the same founder's request. No wording was changed. New notes: [[FOUNDER-SUMMARY]], [[LAUNCH-READINESS]], [[REVIEWER-PACKET]], [[LEGAL-PACKET]], [[APP-STORE-READINESS]], [[PRIVACY-INVENTORY]], [[LAUNCH-BACKLOG]]. See [[worklogs/2026-11-12-claude-app-launch-readiness\|the handoff]] | [Draft pull request 27](https://github.com/stillwatersps/suicideprevention/pull/27) into `app/redesign-dev`, on top of pull request 26's commits. Merging it publishes nothing. **Not merged.** The other founder hasn't seen the brief; no reviewer or lawyer has seen anything; never run on a real phone |
| `app/literata-font` | The phone app's fonts, changed at one founder's choice after a side-by-side preview: Literata for headlines (one bundled file, open license) and the phone's own font for everything else, in place of Fraunces and Figtree. The app's name in the header is set one size smaller, so Get Support Now stays beside it at the same screen widths as before. No wording, color, or behavior changed. See [[worklogs/2026-11-14-claude-app-literata-font\|the handoff]] | Draft pull request into `app/launch-readiness` (pull request 27's branch). Merging it publishes nothing. **Not merged.** The other founder hasn't seen it; never run on a real phone |
| `app/pre-review-fixes` | Four fixes to the phone app before it goes to a reviewer and a lawyer, at one founder's request: the app opens on Home after Quick exit; one minute reads "1 minute in all"; on iPhone the Hope box uses the phone's photo picker, library only, never the camera; and a draft privacy manifest. Two more that the founder asked for were not built, because they conflict with the app's safety rules: a short crisis strip at the largest text sizes, and taller tap areas for crisis links inside sentences. See [[worklogs/2026-11-14-claude-app-pre-review-fixes\|the handoff]] | Draft pull request into `app/literata-font`. Merging it publishes nothing. **Not merged.** Seen in the iOS Simulator; never run on a real phone. The other founder and the reviewer haven't seen it |
| `app/hard-places-and-reminders` | In the app: "Places that are hard for me" (idea E1), built on top of `app/daily-check-ins`. The person adds their own places on a map, chooses up to 5 people from their contacts, a wait time, and a message; the phone watches the places itself and, after the wait, shows a neutral notification; the alert screen counts down and then opens the phone's Messages composer, which the person still has to tap Send in. No built-in list of places. Also the iOS 27 fixes that let the app run at all (scene life cycle, iOS 15 target, folder routing). See [[worklogs/2026-11-10-claude-hard-places\|the handoff]] | Draft pull request into `app/first-build`. Publishes nothing. **Not merged, run in the iOS Simulator only, never on a real phone; the reviewer hasn't seen it** |
| `app/daily-check-ins` | In the app: four optional check-in reminders (morning, midday, after school or work, before bed), today's check-ins listed in Your journey, and Share today's check-ins or Share the last 7 days through the share sheet. The app's tests now run on GitHub, and saved dates read as dates again after the app reopens. Three notes: [[LOCATION-ALERT]] (the logistics of alerting chosen people near a hard place), [[CHECK-IN-SCHEDULE]], and [[IDEAS-ROUND-3]] (forty ideas). See [[worklogs/2026-11-09-claude-daily-check-ins\|the handoff]] | Draft pull request into `app/first-build`. Publishes nothing. **Not merged, never run on a phone** |
| `site/minimal-public-preview` | One crisis page with 988 and 911 in English and Spanish, in place of the four live pages: option B for open decision 1 in [[DECISIONS]]. Its handoff is on that branch | Draft pull request 12 into `main`, **not merged.** Both founders chose it on November 9, and it now has a website-only publish step. **Merging publishes it within about a minute.** It replaces the same pages as pull requests 5 and 8, so it conflicts with both |
| `site/first-version-build` | Everything on the branch above, plus the rest of the first version: Not sure what you're feeling?, After a loss, About and privacy, saving 988 to contacts, review status, the full Spanish Research page, review packets, phone test steps, and browser tests. See [[worklogs/2026-11-06-claude-first-version\|the handoff]] | Merged into `claude/jolly-mayer-2m6eno` on November 7, 2026, at a founder's request, which closes pull request 9. **Not on the public website** |
| `site/phone-accessibility-content` | A second round: fixes from an independent review, stronger site checks, and updated notes | Merged into `claude/jolly-mayer-2m6eno` on November 6, 2026, at a founder's request, so pull request 6 is closed by that merge. Pull request 5 is the one place to review. **Not on the public website** |
| `notes/founder-decisions` | Both founders' answers to 14 questions recorded in [[DECISIONS]], this note, [[TASKS]], and an updated [[FIRST-VERSION]]. See [[worklogs/2026-11-09-claude-founder-decisions\|the handoff]] | A draft pull request into `claude/jolly-mayer-2m6eno`, built on pull request 17. Publishes nothing. **Not on the public website** |
| `site/approved-items-1110` | Ideas one founder approved on November 8: crisis strip fixes (jump links, split-screen phones, more test sizes), review packets that show what screen readers say and what changed since an approval, the crisis numbers re-read with a first name check ([[NAME-CHECK]]), a phone-test QR code and accessibility checks with axe-core, Escape twice for Quick exit, a browse-privately guide, a clearer Spanish link, four more crisis lines and what to say to 988 on Get Help, two new draft pages (Make a safety plan, After a suicide attempt), and a section on a friend who posts online. See the November 9 and 10 handoffs in `worklogs/` | A draft pull request into `claude/jolly-mayer-2m6eno`. Publishes nothing. **Not merged, not reviewed, not on the public website** |
| `fix/spanish-pill-spacing` | A layout fix for six Spanish buttons that read with no spaces, such as "EnviarPRIDEal 988", and a browser check for it. No wording or link changed. See [[worklogs/2026-11-25-claude-spanish-button-spaces\|the handoff]] | A draft pull request into `claude/jolly-mayer-2m6eno`, opened November 25, 2026. Publishes nothing. **Not merged, not on the public website** |
| `claude/charming-swartz-e8d31c`, commit `546308d` when checked | Corrections to `notes/STATUS.md` and `notes/TASKS.md` on `main`, plus a handoff, no page changes | Merged into `main` as pull request 7 on November 9, 2026, so those notes are public |
| `site/live-page-corrections`, commit `dd44812` when checked | Only the first four known issues below, on the four live pages, plus a handoff. No draft content | Draft pull request 8 into `main`, **not merged**. Merging publishes those page changes and the handoff. Its description covers the conflict with pull request 5 |
| `planning/morning-brief` | First planning drafts, now in `notes/planning/` | Merged into `main` as pull request 1 on November 9, 2026, so they are public. Partly out of date |

Unmerged doesn't mean private. The repository is public, so anyone on GitHub can
read every branch.

Your Obsidian shows whichever branch your project folder is on. To read these notes
before merging, switch your project to that branch in GitHub Desktop, or read them on
GitHub. On `main` you won't see them until the branch is merged and you download `main`.

## Current phase

`main` is a public early preview. A complete first version, with unreviewed draft content, is
on a task branch, ready for phone testing and human review. It is not ready for the public.
Both founders agreed 14 decisions on November 9, 2026, listed in [[DECISIONS]]; most still
need a setting changed or work done. Professional review hasn't happened yet. It has been tried in desktop
Chrome, phone-size emulation, WebKit on a Mac, and the iOS Simulator (iPhone 17, iOS 27.2), but
not on a real phone.

## In place on main

- The shared repository, the Obsidian vault in `notes/`, and Claude's instructions.
- The supplied design in `design/homepage.svg`.
- Homepage and three placeholder pages, merged through pull requests 3 and 4 and
  public at https://stillwatersps.github.io/suicideprevention/.
- The first planning drafts in `notes/planning/` and the November 6 correction to `main`'s status
  and task notes, merged through pull requests 1 and 7 on November 9, 2026, by a founder.
- [[SHARED-MEMORY]] explains how notes reach the other computer.

## On the task branches, waiting for review

- See [[worklogs/2026-11-06-claude-site-improvements|the handoff]] for what changed
  and what was checked.
- Draft content on every page except the page-not-found page, marked for review. [[CONTENT-REVIEW]] lists
  every call, text, and chat control, and every question for a qualified reviewer.
- [[SAFETY]] now records each crisis resource and where it was read.
- Pages ask search engines not to list them. This is a proposal in [[DECISIONS]].
- A founder-supplied research and website-copy brief (PDF plus a searchable copy)
  is in [[RESEARCH-BRIEF]], awaiting a licensed therapist's review. Review it
  alongside [[CONTENT-REVIEW]], which compares it with the draft pages. The Not sure page
  uses Pathway A's wording, word for word.

- A complete first version on `claude/jolly-mayer-2m6eno` (pull request 5): 19 pages in English and Spanish,
  renamed from Stillwater to Tidelight on November 7, 2026. See [[worklogs/2026-11-07-claude-rename-tidelight|the rename handoff]].
  [[PHONE-TEST]] says how to try it on a phone. `notes/review-packet/` has printable packets
  for the licensed therapist and a fluent Spanish reader. See
  [[worklogs/2026-11-06-claude-first-version|the handoff]] for what was and wasn't tested.
- The November 7 audit, code reviews, and Simulator results are on `site/first-version-finish`,
  draft pull request 10. See [[worklogs/2026-11-07-claude-first-version-finish|that handoff]].
- [[FIRST-VERSION]] describes what the first version is and isn't, and its main journeys, for both
  founders to correct and agree. See [[worklogs/2026-11-07-claude-first-version-brief|its handoff]].
- The Spanish lines on English pages, such as the links to Spanish every page shares and the Spanish
  parts of Get Help, After a loss, the wallet card and the page-not-found page, now have their own
  sections in the Spanish packet, and the publish check needs a fluent reader's approval for them.
  See [[worklogs/2026-11-07-claude-spanish-sections|that handoff]].

## Known issues

- **The Android phone app does not work and has never been built** (found November 16, 2026). The iPhone app
  is the only one that runs, and only in the Simulator so far. See
  [[worklogs/2026-11-16-claude-app-check-before-forty|the check before forty more features]].
- Offline support (idea A6) saves copies of this site's pages on a visitor's phone or
  computer. On a shared device that is another trace of the visit, like browser
  history, and Quick exit can't remove it. A question for the reviewer in
  [[CONTENT-REVIEW]].
- The Spanish pages are an AI translation no fluent reader has checked. Many outside
  sources and services they point to are in English only.
- Quick exit only replaces the current page. Back can still reach Tidelight pages opened
  earlier in that tab, as testing showed. The About pages say so.
- The teen page and the wallet cards are drafts. Supported ages are undecided, and
  the cards should not be printed for handing out until reviewed.
- Some sentences on the pages are over 25 words, most of them in Spanish. Many are research
  summaries, and the longest explain when 988 may involve emergency services.
  `tools/check_readability.py` lists them for the reviewer.
- With larger text, and on short screens 568 to 703 px wide such as older phones on their side,
  the full crisis strip scrolls away. A compact one-row strip now pins there instead, merged into
  pull request 5's branch on November 9, 2026 (it was pull request 13). Still a proposal for both
  founders and the reviewer. See [[DECISIONS]].

On `main`, and public now. The task branches correct each of these, and draft pull
request 8 would correct the first four on its own:

- The footer says content "is still being reviewed", which overstates it.
- Pages have no `noindex` tag, so search engines may list them.
- The homepage says "Privacy first" and doesn't mention that the web host logs
  visitors' IP addresses.
- Help Someone says to "call or text 988 together". The official pages Claude read
  don't describe that, so the draft dropped it.
- `notes/STATUS.md` and `notes/TASKS.md` on `main` describe the project as of November 6, from
  pull request 7, merged November 9. A session opened on `main` reads that older picture. See [[TASKS]].

Everywhere:

- No qualified person has reviewed any crisis or health wording, on `main` or on
  the task branches.
- Pages publishes every file on `main`, including these notes, so unverified or
  draft notes are public web addresses. Both founders decided on November 9 to publish the
  website only, through GitHub Actions. Not done yet.
- Until then, merging pull request 5 publishes notes and pages together.
- Call and text links have never been tried on a real phone, or with VoiceOver or
  TalkBack. The iOS Simulator showed the contact card and Quick exit, but it can't place calls.

## Still to confirm

- Both people have the latest project on their computers and can open this vault.
- Which design, after trying both on a real phone.
- Whether the check-in saves to the person's iCloud or Google account, or to a Tidelight account.
- The names: who rechecks crisis numbers, who gets GitHub's emails, the Spanish reader, a lawyer.

## Next useful step

Both founders agreed these on November 9, 2026. Details in [[DECISIONS]] and [[TASKS]].

1. Done November 9, 2026, at a founder's request: Issues and the Wiki are off, and every merge into
   `main` needs one approval from someone other than its author, with no exception for
   administrators. An approval is dropped when new commits are pushed. No status check is required
   by name, because the check is named differently on pull requests 5 and 12. Still to do: switch
   Pages to GitHub Actions, in step 3.
2. **Book the licensed therapist and find a fluent Spanish reader.** Give them the packets in
   `notes/review-packet/`, and record results in [[CONTENT-REVIEW]]. The reviewer looks first at idea
   E1 in [[IDEAS]], marked Important. Everything in pull request 5 waits for this.
   One founder also marked the app suggestions at the end of [[AGE-STRATEGIES]] Important, to come
   back to after the reviewer has read them. Not built.
3. **Publish the one crisis page.** Pull request 12 now has a website-only publish step, added
   November 9, and was marked ready for review the same day. It waits for the founder who didn't
   open it to approve it on GitHub; then either founder merges it. Then the repository owner switches Pages to
   GitHub Actions and re-runs the latest Site run, in the order its description gives. Then close
   pull request 8. Merging publishes. Before or right after the merge, a founder reads 988's Get
   Help page to confirm the page's numbers and words, fills in "Person confirmed" in [[SAFETY]], and taps each link on a real iPhone and Android
   phone, stopping at the dial or message screen. Nobody has done either yet.
4. **Try Shoreline and signage on a real phone,** using [[PHONE-TEST]], and merge or close pull
   request 11.
5. **Both founders read** the updated [[FIRST-VERSION]], [[SAFETY]], and the crisis rules in
   `CLAUDE.md`, and record them as agreed. Pull requests 17 and 18 were merged into pull request 5's
   branch on November 9, 2026, at a founder's request; neither published anything.
6. **Smaller steps:** the trademark check, a lawyer for under-13s, owners for upkeep, and private
   notes moved outside the project folder.

On November 9, 2026, at one founder's request, every pull request that publishes nothing was merged
into `claude/jolly-mayer-2m6eno`: 15 (Daily check-in) into 14 (Shoreline), 14 and 13 (compact strip)
into 10, and 10 into pull request 5's branch. Pull request 11 (signage) stays open, because it
rewrites the same stylesheet as Shoreline. Merging pull
request 5 into `main` publishes everything, so do that only after the decision and review. Pull
requests 8 and 12 are separate, and merging either one publishes it: 8 corrects four problems on
`main`'s pages, and 12 replaces those pages with one crisis page. Pull requests 1 and 7 were merged
into `main` on November 9. Pull request 11 goes into this branch and publishes nothing; merging it
swaps Shoreline for signage.

Later on November 9, 2026, one founder asked for forty ideas and for two of them worked out in full. Both founders now read
[[LOCATION-ALERT]] and [[CHECK-IN-SCHEDULE]] and decide, go through [[IDEAS-ROUND-3]], and the reviewer reads the app's new
words. The reminders and shared check-ins are a draft on `app/daily-check-ins`, never run on a phone.

Overnight into November 10, 2026, one founder asked for idea E1 to be built. It is a draft on
`app/hard-places-and-reminders`, run in the iOS Simulator and never on a real phone. The reviewer and a lawyer see
it before anyone uses it; see the questions in [[CONTENT-REVIEW]] under "Questions about the phone app".

## End-of-session update

Keep this page short: current phase, completed work, open questions, and next
step. Put detailed changes in a task-specific handoff in `worklogs/`.
