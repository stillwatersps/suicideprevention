# Simulator walk of the newest app, and four look-only fixes

December 22, 2026. Owner: Claude, at one founder's request. Branch: `app/sim-walk-fixes`, from
`app/live-personas` (commit `41591cf`). Local only: see "Where it is". Merging it would publish nothing.

## What was done

- Xcode had been updated to 27.3 and had no iPhone simulator. The iOS 27.3 simulator was downloaded with
  Xcode's own command, at the founder's say-so.
- The newest app (`app/live-personas`) was built with Xcode 27.3 and walked on the iPhone 17 simulator
  (iOS 27.3), muted: setup, Home, a very low quick check-in, Meditate, Location and My circle. No crash.
  The crisis strip, Exit, Get Support Now and the Spanish link were on every screen seen. No crisis button
  was tapped. **This is the iOS Simulator, not a real phone.**

## What the walk found

1. After a very low check-in, Call 988, Text 988 and Call 911 are one swipe below the first screen, under
   the gentler options. The strip at the top is unchanged. This is the December 13 proposal; it touches the
   founder's safety rule 2 in `app/CLAUDE.md`. For both founders and the reviewer.
2. The feeling words after "Very low" are Tired, Stressed, Happy, Focused, Anxious and Grateful.
3. Nothing visibly changes after a mood is picked: the feeling words and Done are below the screen.
4. An empty gray bar sat above the check-in question and the breathing circle.
5. Setup says skipped steps wait "on Home, under Finish setting up"; that list is now in Settings.
6. Smaller: the suggested session's words were squeezed into a narrow column on Meditate; on Home the
   "Get help" tile had a border and the tiles beside it had no color; the date of birth field touched
   Continue; the tab is "Location" and its screen is "Places".
7. Today's check-in is listed as "After school" for someone in the 25 to 64 group.

Items 2, 3, 4 and 5 match problems 5, 7, 8 and 4 in [[2026-12-22-claude-live-persona-walks]].

## What was changed

One block at the end of `app/src/redesign-identity.css`. No word, link or control changed.

- **Home's quick tiles** that are buttons get their tint back. The website's own button rule had removed
  it; the "Get help" tile is a link and kept its own look.
- **The suggested session** (Meditate, and the same card on Home): Start sits under the words.
- **The date of birth**: space between the field, Continue, and the lines under them.
- **The bar above a check-in** is hidden until the check-in is finished.

## Not changed, and why

- **The bar still shows on a finished, ordinary check-in**, as a flat band. The plainer look of November 14
  took the light out of it, and `test/safety-test.mjs` expects it there at the end. Removing it means
  changing a safety test, which is a founder's decision.
- **"Location" and "Places"**: a wording choice for both founders.
- Items 1, 2, 3, 5 and 7: wording or order, for both founders and the reviewer.

## Checks

- Passed: the app's lint, its 370 unit tests, `python3 tools/check_site.py`.
- Seen in the iOS Simulator after the change: the tinted tiles, the suggested session, and no bar on the
  check-in's first steps. Seen in desktop Chromium at phone size only: the date of birth spacing, and the bar
  on a finished check-in.
- The test browser was no longer on the computer; it was downloaded again with the project's own install
  command, at the founder's say-so. Then, in desktop Chromium with stand-ins for the phone:
  `npm run test:safety` (174 passed, 0 failed), and the app (180), redesign (940), suggest-card (52), three
  (117), under13 (41), fewer (28), faults (55) and accessibility (341) tests, all with 0 failed.
- **Not run: the whole of `npm test`.** It runs on GitHub for a pull request, and should pass before this is
  shared.

## Where it is

Committed on `app/sim-walk-fixes` on one computer. **Not pushed, no pull request, nothing merged.**

## Next

1. The founder says whether to push it; run `npm test` first, or let GitHub run it on a draft pull request.
2. Both founders choose among the items under "Not changed".
