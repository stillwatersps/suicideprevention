# Task board

[[00 START HERE|Back to Start Here]]

Choose one small task at a time. Record its owner and branch when you start.
Planning tasks below are suggestions; ownership has not been agreed.

## Setup completed

- [x] Create and publish the shared starter repository.
- [x] Add the supplied homepage SVG and preview.
- [x] Prepare a shared Obsidian vault with a Start Here page.
- [x] Connect the short project notes to Claude's instructions.

## Ready to choose

- [ ] **⚠️ Important, first for attention:** the licensed reviewer looks at idea E1, "Places that
  are hard for me", an opt-in safety-plan feature for the phone app, and the question about it at
  the top of [[CONTENT-REVIEW]]. Both founders agreed on Nov 9, 2026, that it waits for the reviewer.
  A draft is built in the phone app (see Ready for review); it is not agreed to ship. Owner: the
  founder arranging the review. Details at the top of [[IDEAS]].
- [ ] **⚠️ Important:** decide which app suggestions at the end of [[AGE-STRATEGIES]] to build, after
  the reviewer has read them. One founder marked them Important on November 9, 2026, and said not to
  build them yet. Owner: both founders, with the reviewer.
- [x] Decide what the public GitHub Pages link should show until the site is reviewed. Both
  founders chose pull request 12, the one crisis page, on November 9, 2026. See [[DECISIONS]].
- [ ] Publish the one crisis page. Pull request 12 has a website-only publish step since November
  9. Both founders approve and merge it; the repository owner switches Pages to GitHub Actions and
  re-runs the latest Site run, in the order its description gives; pull request 8 is closed. Owner:
  both. **Merging publishes.**
- [ ] Answer whether the Daily check-in saves to the person's own iCloud or Google account, or to
  a Tidelight account, which needs a server. Owner: both. Nothing is built until then.
- [ ] Each founder moves any private notes outside the project folder (decided November 9).
  Owner: each founder.
- [ ] Read [[FOUNDER-BRIEF]] and [[LAUNCH-CHECKLIST]], and name an owner for each part of
  [[UPKEEP]]. Owner: both.
- [x] Agree who reviews the content. Both founders decided on November 9, 2026: the licensed
  therapist reviews the research brief, every draft page, and the phone app's words. A fluent
  Spanish reader is still to be found.
- [ ] Tap-test call and text links on a real iPhone and Android phone, stopping at
  the dial or compose screen. Owner: unassigned. Checklist in [[CONTENT-REVIEW]].
- [ ] Read each crisis resource in [[SAFETY]] on the provider's site and fill in
  "Person confirmed". Owner: unassigned.
- [ ] Confirm the 988 LGBTQ+ youth option (press 3, PRIDE to 988) with 988, including
  its age range and any chat route. The draft Get Help page lists it. Owner:
  unassigned. See [[SAFETY]].
- [ ] Both founders read the safety ground rules in [[SAFETY]] and the crisis rules in
  `CLAUDE.md`, change anything needed, and record them as agreed in [[DECISIONS]]. Agreed as the
  next step on November 9, 2026. Owner: both.
- [ ] Both founders read the updated [[FIRST-VERSION]] and agree it. Owner: both.
- [ ] Confirm both people can download the project, open this vault, and open the
  project in Claude Code. Owner: both. Branch: not needed.
- [x] Agree on supported ages. Both founders decided on November 9, 2026: every age, with date of
  birth at sign-up in the app, and the app held back from under-13s until a lawyer advises. The
  website asks no age. Saved data is the check-in question above.
- [ ] Choose website tools after agreeing on first-version scope.
  Owner: both. Branch: to choose.
- [x] Review the planning drafts on `planning/morning-brief` and merge or revise.
  Merged into `main` as pull request 1 on November 9, 2026, now in `notes/planning/`. They predate
  the website.
- [ ] Licensed therapist reviews [[RESEARCH-BRIEF]] and fills in its review
  tracker. Owner: the founder who supplied the brief arranges it. Branch: not
  needed for the review; record results on a task branch.
- [ ] After review, put approved sections on the website and reconcile them with
  the draft page text on `claude/jolly-mayer-2m6eno`. [[CONTENT-REVIEW]] has a
  table comparing the two. Owner: unassigned.

- [x] GitHub settings both founders agreed on November 9, 2026: Issues and the Wiki off (A4) and
  one approval required for every merge into `main`, administrators included (A2). Done November 9,
  2026, at a founder's request.
- [ ] Switch Pages to GitHub Actions (A3), right after pull request 12 merges, then re-run the
  latest Site run. Owner: the repository owner. Steps in pull request 12's description and
  [[worklogs/2026-11-06-claude-approved-ideas]].
- [ ] A fluent Spanish reader checks all nine pages in `es/` and the Spanish lines on the English pages, using
  `notes/review-packet/tidelight-spanish-review-packet.pdf`. Owner: unassigned. A machine check on December 7, 2026, fixed four
  things and left seven questions for the reader: [[worklogs/2026-12-07-claude-spanish-check]].
- [ ] Give `notes/review-packet/tidelight-review-packet.pdf` to the licensed therapist, and
  record the results in [[CONTENT-REVIEW]]. Owner: the founder arranging the review.
- [ ] Someone with lived experience of a suicide loss reads After a loss. Owner: unassigned.
- [ ] A lawyer reads About and privacy, and advises on under-13s (COPPA) and the app stores'
  rules before the app is offered to them. Owner: unassigned.
- [ ] Try the first version on a real iPhone and Android phone, using [[PHONE-TEST]]. Owner:
  both. The iOS Simulator run on November 7 doesn't replace this.
- [ ] Decide on idea D4, recovery stories, in [[IDEAS]]. Owner: both.
- [ ] Close draft pull request 8 (idea C5), as both founders decided on November 9, 2026, with
  pull request 12 replacing those pages. Owner: the founder who opened it. Pull requests 1 and 7 were merged into `main` on November 9.
- [ ] Run the small user test in [[USER-TEST]] after the reviewer approves the plan.
  Owner: unassigned.
- [ ] Name who rechecks the crisis numbers monthly, and who gets failed-run notices from the
  daily and monthly checks. Both founders agreed on November 9, 2026, to split the two jobs. GitHub sends a
  scheduled workflow's notices to one account: the one that created it, last changed its
  schedule lines, or re-enabled it. That founder checks their notification settings, and the
  other checks the Actions tab on a set day. Owner: both.

- [ ] Check the name Tidelight against the U.S. trademark office's search and existing
  organizations before buying a domain or printing cards. Both founders agreed to keep the name
  on November 9, 2026. Owner: both. The rename is in [[DECISIONS]].
- [ ] Optional: rename the GitHub organization `stillwatersps`. This changes the
  website address, so update `tools/check_live.py`, the 404 page links, and the notes
  in the same change. Owner: the repository owner.

- [ ] Read the National Domestic Violence Hotline row in [[SAFETY]] on its own pages, fill in "Person
  confirmed", and ask the Hotline whether texts in Spanish are answered in Spanish. Owner: unassigned. Card
  on `app/dv-card`.

- [ ] Fix the 12 problems the live walks found. Owner: Claude, at a founder's request. Branch: `app/live-fixes`, on top
  of `app/live-personas`, draft pull request 42. The new words need the reviewer. See
  [[worklogs/2026-12-22-claude-live-persona-walks]].
- [ ] Build the calm scene widget in Xcode and try it on a real iPhone, using `app/TESTING_CHECKLIST.md`. Owner:
  unassigned. Branch: `app/calm-widget`. See [[worklogs/2026-12-22-claude-calm-widget]].
- [ ] Decide whether to walk the other 29 people. Owner: both.

- [ ] Choose what to do with what the December 22 Simulator walk found and left alone: 988 one swipe down after
  a very low check-in, the feeling words, the bar on a finished check-in, and "Location" or "Places". Owner: both.
  Four look-only fixes are on `app/sim-walk-fixes`, shared as `app/overnight-hardening`. Handoff:
  [[worklogs/2026-12-22-claude-simulator-walk-fixes]].
- [ ] Try a quick check-in on a real iPhone: Done in sight after a mood, support at once after a low one, one entry
  after tapping Done twice. Owner: unassigned. Built by Claude at one founder's request on the same local branch.
  Handoff: [[worklogs/2026-12-22-claude-quick-checkin-reliability]].
- [ ] **Try the app on a real iPhone, then with VoiceOver,** using [[IPHONE-VOICEOVER-TEST]] (15 minutes for the part that matters most, then 45 to 60). Owner: the founder
  with the Mac.
- [ ] Read the four new deletion and setup lines in [[CONTENT-REVIEW]], "Questions about Delete everything in the app". Owner:
  both, then the reviewer and a fluent Spanish reader. Built by Claude at one founder's request on `app/sim-walk-fixes`,
  shared as `app/overnight-hardening`. Handoff: [[worklogs/2026-12-22-claude-delete-everything]].
- [ ] Decide what is still open at the end of [[worklogs/2026-12-22-claude-delete-everything]]. Owner: both, with the reviewer.
- [ ] **Read [[worklogs/2026-12-23-morning-report]],** then decide the questions in its section 8. Owner: both.
- [ ] **Look at `app/overnight-hardening` and pull requests 42 and 43, brought together.** Done by Claude on December 23
  and 24, 2026, at one founder's request, on `app/joined-live-and-hardening`, a draft pull request into
  `app/overnight-hardening`. The whole suite passes on it; not merged. Both founders decide whether it replaces the
  three, whether the joined check-in is right on the smallest screen, and what moves out of the app's two big files
  before the next feature, since both are at their size limits. Owner: both. Handoff:
  [[worklogs/2026-12-23-claude-joining-live-fixes-and-hardening]].
- [ ] Fix the two checks that fail on GitHub for pull request 44 and everything built on it: the monthly crisis check
  has no entry for the National Domestic Violence Hotline, and one unit test runs out of stack on GitHub's computer,
  so the app's browser tests never run there. Owner: unassigned. Found December 24, 2026; see "Already failing before
  the join" in [[worklogs/2026-12-23-claude-joining-live-fixes-and-hardening]].
- [ ] **Read [[REVIEW-FIRST-PAGE]] and settle its "For both founders" table** before the reviewer, the Spanish reader and the
  lawyer get their parts. Owner: both. Written December 23, 2026.
- [ ] Look over the choices made in the night of December 22 to 23, in [[DECISIONS]] under that date: the app lock now asks
  before it is turned off, and a backup never brings back the lock, the age group or watching places. Owner: both. Handoff:
  [[worklogs/2026-12-23-claude-overnight]].

## In progress

Nothing else has been claimed. Add an owner above when you start.

## Ready for review

- [ ] Fewer features: streaks, the meditation builder, Apple Health, the Lock Screen session and One small thing set
  aside (not deleted), one recommendation on Home, setup in Settings, one Looking back screen. Owner: Claude, at one
  founder's request. Branch: `app/fewer-features`, on pull request 40's branch. Not merged. Still to do on a Mac: set
  aside Shortcuts and the Watch app. Handoff: [[worklogs/2026-12-20-claude-fewer-features]].
- [ ] My plan step by step, "Is this helping?", and a simpler Home: a prototype at one founder's request, tested with
  all 35 personas, then reread for bugs on December 15, 2026. Owner: Claude. Branch: `app/hard-moment-simplify`, draft
  pull request 40 into pull request 39's branch. Not merged. Both founders decide; the reviewer reads every new line. Handoff:
  [[worklogs/2026-12-15-claude-plan-steps-helping-simple-home]].
- [ ] "Make Tidelight yours": three optional questions that decide what Home suggests, a prototype at one
  founder's request, tested with all 35 personas. Owner: Claude. Branch: `app/know-you`, draft pull request 39 from pull request 36's
  branch. Not merged. Both founders decide whether to keep it; the reviewer reads every question. Handoff:
  [[worklogs/2026-12-12-claude-make-tidelight-yours]].
- [ ] Send check-ins to My circle, a daily reminder to share, and My circle joined to Places that are hard
  for me, in the phone app, at one founder's request. Owner: Claude. Branch: `app/circle-log`, draft pull
  request 36 into `claude/jolly-mayer-2m6eno`; not on `main`. Handoff and the walkthroughs' 18 problems:
  [[worklogs/2026-12-07-claude-persona-walkthroughs]]. Both founders choose which problems to change.

- [ ] Two doors, one for someone struggling now and one for learning or helping, on the website and in
  the phone app, at one founder's request. Owner: Claude. Branches: `site/two-doors` and `app/two-doors`,
  both merged into `claude/jolly-mayer-2m6eno` on December 7, 2026, at a founder's request; not on `main`. Handoff: [[worklogs/2026-12-07-claude-two-doors]]. The reviewer's
  questions are in [[CONTENT-REVIEW]], "Questions about the two doors".

- [ ] **The phone app, as one version.** Everything in the app pull requests below, on one branch and up to
  date with pull request 5's branch. Owner: Claude, at one founder's request. Branch: `app/review-version`, one
  draft pull request, number 30, into `claude/jolly-mayer-2m6eno`. Both founders review this one in place of pull
  requests 16, 19, 20, 21, 25, 26, 27, 28 and 29, and decide on the plainer look. Seven of the older ones were
  closed on November 14, 2026, by the founder who opened them; 16 and 21 are for the other founder to close. The reviewer gets [[REVIEWER-PACKET]] from this branch. Handoff:
  [[worklogs/2026-11-14-claude-app-review-version]].

- [ ] Privacy features for the phone app: an optional app lock, Remove on one check-in or one meditation, a
  copy of your data, a backup sentence, and a licenses screen. Owner: Claude, at one founder's request. Branch:
  `app/privacy-package`, draft pull request 31 into `app/review-version`. Both founders decide whether to keep
  each, and whether the lock should use the phone's passcode or a code of its own; the reviewer and a lawyer
  read the questions in [[CONTENT-REVIEW]]; someone tries the lock on a real iPhone with section 9b of
  `app/TESTING_CHECKLIST.md`. Handoff: [[worklogs/2026-11-14-claude-app-privacy-package]].

- [ ] Forty features for the phone app (seven were already there; thirty-three built, one commit each).
  Owner: Claude, at one founder's request. Branch: `app/forty-features`, draft pull request 33 into
  `app/next-features`. Both founders read the list in `app/PROGRESS.md` and decide which to keep, and decide
  the three proposals in [[DECISIONS]]; a clinician reads the new words in [[CONTENT-REVIEW]], "After a
  crisis" first; a fluent Spanish reader reads the Spanish; someone tries it on a real iPhone.
  Handoff: [[worklogs/2026-11-18-claude-app-forty-features]].

- [ ] Twenty more features for the phone app (a safety plan, grounding, a widget, a summary for an
  appointment, a privacy screen, Shortcuts, Apple Health, an iPad layout, an Apple Watch app, and others).
  Owner: Claude, at one founder's request. Branch: `app/next-features`, draft pull request 32 into
  `app/privacy-package`. Both founders decide which to keep; the reviewer and a lawyer read "Questions about
  the app's next features" in [[CONTENT-REVIEW]]; someone tries sections 1d to 1h of
  `app/TESTING_CHECKLIST.md` on a real iPhone, iPad, Android phone, and watch. **The watch app has never run.**
  Handoff: [[worklogs/2026-11-15-claude-app-next-features]].

- [ ] Phone app redesign from one founder's build spec (`app/BUILD-SPEC.md`): tabs, onboarding, quick
  check-in, streaks, meditation, haptics. Owner: Claude. Branch: `app/redesign-dev`, draft pull request 25
  into `app/first-build`. Both founders read `app/BUILD-SPEC.md`, the six safety rules in `app/CLAUDE.md`,
  and the questions in [[CONTENT-REVIEW]], then try it on a real phone with `app/TESTING_CHECKLIST.md`.
  Handoff: [[worklogs/2026-11-11-claude-app-redesign]].
- [ ] Phone app visual identity from one founder's design brief (`app/DESIGN-BRIEF.md`): look only, no
  feature changes. Owner: Claude. Branch: `app/visual-identity`, draft pull request 26 into
  `app/redesign-dev`. Both founders compare the screens (`app/design/COMPARISON.md`), read the copy changes
  in the pull request and the new questions in [[CONTENT-REVIEW]], then try it on a real phone.
  Handoff: [[worklogs/2026-11-11-claude-app-visual-identity]].
- [ ] Phone app launch readiness from one founder's brief (`app/LAUNCH-BRIEF.md`): tests, measurements,
  fixes, and documents; no new wording. Also the tab bar on every page inside the app. Owner: Claude.
  Branch: `app/launch-readiness`, draft pull request 27 into `app/redesign-dev`. Both founders read
  [[FOUNDER-SUMMARY]], decide the items in [[LAUNCH-BACKLOG]], send [[REVIEWER-PACKET]] and
  [[LEGAL-PACKET]], and try the app on a real iPhone with `app/TESTING_CHECKLIST.md`.
  Handoff: [[worklogs/2026-11-12-claude-app-launch-readiness]].
- [ ] Phone app fonts: Literata for headlines and the phone's own font for body text, chosen by one founder
  from a side-by-side preview. Look only. Owner: Claude. Branch: `app/literata-font`, a draft pull request
  into `app/launch-readiness`. The other founder looks at it, and both try it on a real phone, where the
  body font is the phone's own. Handoff: [[worklogs/2026-11-14-claude-app-literata-font]].
- [ ] Four fixes to the phone app before review: Home after Quick exit, "1 minute in all", the phone's photo
  picker for the Hope box, and a draft privacy manifest. Owner: Claude, at one founder's request. Branch:
  `app/pre-review-fixes`, a draft pull request into `app/literata-font`. Both founders decide the two items
  that were not built (the short crisis strip at the largest text sizes, and crisis links inside sentences),
  with the reviewer. Handoff: [[worklogs/2026-11-14-claude-app-pre-review-fixes]].
- [ ] My circle (E2, no accounts) and Hope box (F9) in the phone app, at one founder's request. Owner:
  Claude. Branch: `app/my-circle-and-hope-box`, draft pull request into `app/hard-places-and-reminders`.
  Not merged, never run on a phone. Handoff: [[worklogs/2026-11-10-claude-circle-and-hope-box]].
- [ ] Give `notes/review-packet/tidelight-app-words.html` (every word the app adds, numbered) to the
  licensed reviewer and the fluent Spanish reader. Owner: unassigned.

- [ ] Phone app first draft: on-phone saving, age setup, and Share this reflection for the Daily check-in,
  at one founder's request. Owner: Claude. Branch: `app/first-build`, draft pull request into
  `claude/jolly-mayer-2m6eno`. Not merged, never run on a phone. Next: the reviewer reads
  `app/src/text/en.html` and [[AGE-STRATEGIES]], a fluent reader checks `app/src/text/es.html`, a lawyer
  advises on under-13s, and someone tries it on a real iPhone and Android phone. Handoff:
  [[worklogs/2026-11-09-claude-phone-app-first-build]].
- [ ] Check-in reminders and shared check-ins in the app, at one founder's request. Owner: Claude. Branch:
  `app/daily-check-ins`, draft pull request into `app/first-build`. Not merged, never run on a phone. Next: both
  founders read [[CHECK-IN-SCHEDULE]] and decide, the reviewer reads the new words in `app/src/text/`, and someone
  tries the reminders on a real phone. Handoff: [[worklogs/2026-11-09-claude-daily-check-ins]].
- [ ] Both founders read [[LOCATION-ALERT]] and choose a route with the reviewer. Route A is now a draft on
  `app/hard-places-and-reminders`, so the choice is whether to keep, change, or drop it. Owner: both.
- [ ] "Places that are hard for me" (E1) in the app, at one founder's request. Owner: Claude. Branch:
  `app/hard-places-and-reminders`, draft pull request into `app/first-build`, built on top of `app/daily-check-ins`
  (pull request 19). Not merged, never run on a real phone. Next: both founders decide, the reviewer reads the new
  words in `app/src/text/` and the questions in [[CONTENT-REVIEW]], a lawyer advises on minors and location data, and
  someone tries it on a real iPhone with the app closed. Handoff: [[worklogs/2026-11-10-claude-hard-places]].
- [ ] Both founders go through [[IDEAS-ROUND-3]] and mark each idea Approved, Not now, or No. Owner: both.
- [ ] Add the app's words (`app/src/text/`) to the review packets, so the reviewer's packet covers them.
  Owner: unassigned.

- [ ] Daily check-in page, English and Spanish, at one founder's request. Owner: Claude. Branch:
  `site/daily-check-in`, merged into `claude/jolly-mayer-2m6eno` (pull request 5's branch) on
  November 9, 2026, at a founder's request. Not on `main`. Both founders decide whether typing
  belongs on the site and whether to build the phone app one founder chose for saving ([[CHECK-IN-BACKEND]]).

- [ ] Choose a visual design: Shoreline, now merged into pull request 5's branch at one founder's
  request on November 9, 2026, or signage (pull request 11, still open). Owner: both. Comparison screenshots are in
  [[worklogs/2026-11-08-claude-shoreline-redesign]].
- [ ] Shoreline redesign, stylesheet only, at one founder's request. Owner: Claude. Branch:
  `site/pro-max-redesign`, merged into `site/first-version-finish` and then pull request 5's branch on
  November 9, 2026, at a founder's request. Not on `main`.

Move a task here when its branch is ready for the other person to review.

- [ ] App: the doors first and bigger, Exit straight to the doors, a gentle welcome back after a day with no
  check-in, and reminders that ease off. Owner: Claude, at one founder's request. Branch: `app/circle-log` (pull
  request 36). Handoff: [[worklogs/2026-12-08-claude-doors-exit-return]]. Exit no longer hides the app: a proposal
  for the other founder and the reviewer, in [[DECISIONS]].

- [ ] App: My growth (counts only, shared by the person as a text), reflections with starter ideas, and a walkthrough
  as someone severely depressed. Owner: Claude, at one founder's request. Branch: `app/circle-log` (pull request 36).
  Handoff: [[worklogs/2026-12-08-claude-growth-reflections]]. Seven things that might hurt are listed there for both
  founders and the reviewer, starting with "Good morning" after a very low check-in and the "0 day streak".

- [ ] App: trust circles on the phones only (Option A, one founder's choice): "People I support" for someone in a
  circle, and "Let them know" beside each person in My circle. Owner: Claude, at one founder's request. Branch:
  `app/circle-log` (pull request 36). Handoff: [[worklogs/2026-12-08-claude-trust-circles]]. A proposal for the other
  founder and the reviewer, in [[DECISIONS]].

- [ ] App: talks like an assistant (Tidelight's lines in bubbles, a slim app bar, "Skip the rest for now"), with six
  persona walkthroughs on how it feels. Owner: Claude, at one founder's request. Branch: `app/circle-log` (pull
  request 36). Handoff: [[worklogs/2026-12-08-claude-assistant-feel]]. The biggest flaw found: the tools still read
  as website pages. Whether the app says "I" is a question for both founders and the reviewer.

- [ ] Welcoming language check: wording that could feel unwelcoming, labeling, or male-only in Spanish,
  logged with each replacement and the reason. Owner: Claude, at one founder's request. Branch:
  `claude/jolly-mayer-2m6eno`. Handoff: [[worklogs/2026-12-07-claude-welcoming-language]]. Not on
  `main`. For the licensed therapist and a fluent Spanish reader.

- [ ] Fix navigation, phone layout, and accessibility, and draft page content.
  Owner: Claude, at the user's request. Branch: `site/phone-accessibility-content`,
  pull request 6 into `claude/jolly-mayer-2m6eno`, the branch behind draft pull request 5.
  Handoff: [[worklogs/2026-11-06-claude-site-improvements]]. Merged into that branch on
  November 6, 2026. Not on `main`.
- [ ] Write the Get Help, Help Someone, and Research pages. First drafts are in the
  same pull requests. They still need professional review before anyone relies on
  them.
- [ ] Verify crisis resources on provider sites. Claude read each page; see
  [[SAFETY]]. A person still needs to confirm them.
- [ ] Correct the four known problems on the live pages, with no draft content. Owner:
  Claude, at the user's request. Branch: `site/live-page-corrections`, draft pull
  request 8 into `main`. Not merged. Both founders chose on November 9, 2026, to close it once
  pull request 12 merges, since 12 replaces those pages.

- [ ] Build nine approved ideas: automatic checks, website-only publishing, offline
  support, dark mode, a shorter Get Help, quick exit, and Spanish pages. Owner:
  Claude, at one founder's request. Branch: `claude/jolly-mayer-2m6eno`, draft pull
  request 5. Handoff: [[worklogs/2026-11-06-claude-approved-ideas]]. Not merged.

- [ ] Build the second batch: live-site and link monitoring, a readability report,
  myths and facts, printable wallet cards, a teen page, and a user test plan. Owner:
  Claude, at one founder's request. Branch: `claude/jolly-mayer-2m6eno`, draft pull
  request 5. Handoff: [[worklogs/2026-11-06-claude-second-batch]]. Not merged.

- [ ] Finish the first version for testing and review: Not sure page, After a loss page, About
  and privacy page, save 988 to contacts, review status, Spanish Research page, review packets,
  browser tests, and phone test steps. Owner: Claude, at one founder's request. Branch:
  `site/first-version-build`, pull request 9 into `claude/jolly-mayer-2m6eno`. Handoff:
  [[worklogs/2026-11-06-claude-first-version]]. Merged into that branch on November 7, 2026, at a
  founder's request. Not on `main`. No qualified person has reviewed it.

- [ ] Finish the first version's audit, tests, and notes: every checked audit finding applied in
  both languages, three code reviews and their fixes, iOS Simulator tests and the landscape fix
  they found, a stricter publish check, and the audit's questions for the reviewer. Owner:
  Claude, at one founder's request. Branch: `site/first-version-finish`, pull request 10, merged into
  `claude/jolly-mayer-2m6eno` on November 9, 2026, at a founder's request. Handoff:
  [[worklogs/2026-11-07-claude-first-version-finish]]. Not on `main`. No qualified person has reviewed it.

- [ ] Write a one-page first-version description and main user journey: [[FIRST-VERSION]].
  Owner: Claude, at one founder's request. Built on a branch on one computer and merged into
  `site/first-version-finish` (draft pull request 10) on November 7, 2026, in commit `911e7fe`. Handoff:
  [[worklogs/2026-11-07-claude-first-version-brief]]. Not on `main`. A proposal: both founders need
  to agree it.

- [ ] Give the Spanish lines on English pages their own sections in the Spanish packet, and make
  the publish check need them approved. Owner: Claude, at one founder's request. Built on a branch
  on one computer and merged into `site/first-version-finish` (draft pull request 10) on November 7,
  2026, in commit `7d05f06`. Handoff: [[worklogs/2026-11-07-claude-spanish-sections]]. Not on `main`. No
  fluent reader has checked any Spanish.

- [ ] Keep a compact crisis strip on screen with larger text and on older phones on their side.
  Owner: Claude, at one founder's request. Branch: `site/compact-crisis-strip`, draft pull request
  13, merged into `site/first-version-finish` and then pull request 5's branch on November 9, 2026, at
  a founder's request. Handoff: [[worklogs/2026-11-07-claude-compact-strip]]. A proposal for both
  founders and the reviewer. Pull request 11 would now conflict with it and with Shoreline.

- [ ] Build a one-page public site as an option for open decision 1. Owner: Claude, at one
  founder's request. Branch: `site/minimal-public-preview`, draft pull request 12 into
  `main`. Its handoff is on that branch. Not merged. **Merging publishes.** Both founders chose it
  on November 9, 2026, and it now has a website-only publish step. Next: mark it ready for review,
  the founder who didn't open it approves it, and then merge it in the order its description gives.
  No qualified person has reviewed the wording, and no person has confirmed its numbers or tried
  its links on a real phone.

- [ ] Build the ideas approved November 8: strip fixes, packet and test tools, privacy, four more crisis lines, two new
  draft pages, and a section on a friend online. Owner: Claude, at one founder's request. Branch: `site/approved-items-1110`,
  a draft pull request into `claude/jolly-mayer-2m6eno`. Not merged. Content is a draft for the licensed reviewer and a
  fluent Spanish reader; no person has confirmed the new crisis lines.
- [ ] Redesign the site's look: a public-signage system with bold system type, a forest-green
  help sign on every page with an amber Call 988 button, a numbered index on Home, and a reading
  layout with a contents column on wide screens. No wording, links, or behavior changed. Owner:
  Claude, at one founder's request. Branch: `site/signage-redesign`, draft pull request 11 into
  `claude/jolly-mayer-2m6eno`. Reworked November 9 so merging it swaps Shoreline for signage, with
  the compact strip and the Daily check-in kept. Merging it publishes nothing. Handoff:
  [[worklogs/2026-11-07-claude-signage-redesign]]. Not merged. Both founders compare it with
  Shoreline on a real phone and choose.

## Completed work

Move finished tasks here and link their handoff note.

- [x] Merge the first homepage, phone layout included, with a real photo.
  Built by Claude at the user's request; merged through pull request 3.
  Handoff: [[worklogs/2026-11-06-claude-homepage-first-build]].
  This records the merge, not clinical review or production readiness.
- [x] Add placeholder pages and link them from the menu, cards, and footer.
  Merged through pull request 4 on November 5, 2026, Eastern time, commit `d610002`.
  Handoff: [[worklogs/2026-11-06-claude-site-pages]].
- [x] Correct `main`'s notes, with no page changes, so `main` stops saying pull
  request 4 is unmerged. Built by Claude at the user's request on
  `claude/charming-swartz-e8d31c`. Merged into `main` through pull request 7 on November 9,
  2026, by a founder, so those notes are public.
  Handoff: [[worklogs/2026-11-06-claude-main-notes-correction]].

Use [[templates/Task|The task template]]. Keep detailed notes in
[[worklogs/README|Worklogs]]. Coordinate before both people edit this board.
