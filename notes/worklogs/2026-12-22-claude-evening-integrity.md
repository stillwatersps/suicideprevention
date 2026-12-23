# Saves in order, large text, and a walk through the whole app

December 22, 2026, evening. Owner: Claude, at one founder's request. Branch: `app/sim-walk-fixes`, on top of
`dcbf1b8` and `ea3c9dc`. **Local to one computer: not pushed, no pull request, nothing merged or published.** No
wording, crisis control, clinical threshold, or size budget changed. Fictional information only. No call, text, or
chat was started.

## 1. Saves happen in order (commit `1d8e66f`)

Both reported faults were seen first, in English and Spanish, with a new test, `app/test/order-test.mjs`.

| What a person does | Before | After |
| --- | --- | --- |
| Checks in on a slow phone, then removes that check-in | It came back after the app reopened | Stays removed |
| Checks in on a slow phone, then checks in again | The second one was lost | Both kept, in order |
| Five quick check-ins in a row | One of five kept | All five |
| Delete everything while the phone refuses to save | Plan, letter, name and check-in were left | Deleted as soon as the phone accepts it |
| Closes the app during a slow save | An older version could be what stayed | The newest version the phone accepted |

- **Cause:** each save went straight to the phone, so a slow old one could finish last and overwrite newer
  information.
- **Fix:** `app/src/core/ordered.js`. One save at a time for each stored thing. A newer save replaces one still waiting, a
  removal counts as a save, and a refused save is tried again without ever putting an older version back.
- **Support never waits for it.** The support screen opens before the save is handed over, as in `dcbf1b8`.

## 2. Large text (commit `b99ccd9`, and more below)

| | Before | After |
| --- | --- | --- |
| Check-in title, 320 by 568 | "Registrarme" on eleven lines, a letter each | Whole |
| The same title at sizes in between, such as "Larger text" on an iPhone 17 | "Registrar / me"; "Atrás" in up to five pieces at 150% | Whole, and the draft tag wraps between its own words |
| Spanish Done, 320 by 568, 200% text | 89 of its 104 points in sight | 62 of 62 |
| Spanish Done, 320 by 568, largest text | 80 of its 161 points in sight | 84 of 84 |
| Get Help and the website's other pages inside the app, iPhone | Ignored the phone's text size: with the phone at its largest, Get Help opened at the usual size | Follow it, as the app's own screens do |
| The same pages with large text (seen in a desktop browser) | The crisis strip filled the whole screen, 568 of 568 points; in Spanish also at 390 by 844 | The strip's words stop at 28 points, as on the app's own screens, and the page can be read |
| "Larger text" (on by default at 65 and over) on a phone set larger still | Shrank the words to 19 points | Never smaller than the phone's own size, and kept on Get Help too |
| Menu, largest text | Its list opened below the screen, so a tap seemed to do nothing | The list opens just under the crisis strip |

- **Why Done was cut off:** its padding and tap size grew with the text, so the button was taller than the room left.
  Its words keep their size; the empty space around them no longer grows.
- **How:** a class, `tl-big`, set when the text is large for the screen (`app/src/ui/big-text.js`). Text keeps its size;
  what stood beside a title goes under it. The strip keeps every word and every control at full tap size.
- Also fixed: the "Draft for review" tag over Back on about 30 screens, words running off the side, tab icons that
  shrank to a dot, and lists that slid in although the phone asks for less motion.
- Get Help's text size and the menu were found in the iPhone Simulator, and the "Larger text" fault by reading the styles
  after that. Chromium has no phone text size to follow, so its tests could not show the first and the third; both
  fixes were seen working in the Simulator.
- The in-between sizes were missed at first, seen in the Simulator, and added to the test: nine sizes now, from the
  usual size on a small phone to the largest.
- `app/test/bigtext-test.mjs` walks 68 app screens and the website's 13 pages inside the app, in each language. The
  public website itself was not changed and still has its own large-text limits.

## 3. A walk through the app, English and Spanish

Four made-up people (15, 21, 42 and 72), first launch to Delete everything, plus about 1,500 random taps, and about 1,170 more on the final build. Under-13s
still reach the stop page. Faults found and fixed, each with a test that failed first:

- **Reminders could stay set after being turned off, or be set twice,** when the phone was slow to answer. Changes to
  reminders now wait their turn.
- **After Delete everything,** a reminder's own words, a one-off reminder, or the home spot could arrive late and stay;
  and an open share panel or appointment summary still showed check-ins.
- **Places that are hard for me:** tapping Remove twice took out the next person too, and tapping the import from My
  circle twice added people twice.
- **The date of a very low check-in** was kept for good. It is now dropped once that day is over.

No script error, blank screen, covered crisis control, or request to another site was seen.

Files: `app/src/core/ordered.js`, `app/src/ui/big-text.js`, `app/src/ui/home-spot.js`,
`app/src/ui/menu-fit.js` (new); `app/src/app.js`,
`app-return.js`, `app-tabbar.js`, `app-tabbar.css`, `extras.js`, `native.js`, `redesign.js`, `redesign-identity.css`, `tokens.css`, `app/src/core/`,
`app/src/ui/`, `app/tools/build.mjs`; tests `order-test`, `bigtext-test`, `late-test`, `people-test` (new, all in `npm test`),
`strip-test` and `quick-test` (made stricter).

## Checks

- **The whole of `npm test` on one final build: 76 steps, 0 failed.** The steps were run six at a time on a copy of the
  code in this commit, not as one chain. Among them: crisis 584 checks, safety 174, accessibility 341, privacy 172,
  network 14, budget 12, strip 378, order 90, late 28, people 192, bigtext 124, quick 514, pages 485, redesign 940,
  app 180, damaged data 40, unit 384.
- The run before it had 1 failure in 76: the first version of the title fix made the set-aside meditation builder scroll
  sideways. Fixed in the code; no test, budget or safety rule was relaxed to pass.
- `python3 tools/check_site.py` passes. No page of the public website changed, so its browser tests were not run.

- **iOS Simulator, iPhone 17, iOS 27.3, muted, Spanish:** at the largest text, Home, Menu, Check-in with a mood picked
  and Done whole on screen, and Get Help; at the usual size, Get Help and Settings; "Larger text" with the phone set
  larger; and a very low check-in from start to the support screen. No crisis control was tapped. Slow and refused saves were tested in desktop Chromium only, with a stand-in
  for the phone.
- **Not tested:** a real iPhone, VoiceOver, a real thumb, or Android (which has never been built).

## For the founders, the reviewer, or a lawyer

**Later the same evening:** 1, 2 and 3 are settled for one founder and fixed. See
[[worklogs/2026-12-22-claude-delete-everything]].

1. After Delete everything, the note that today had a very low check-in stays until the day ends, so nothing
   celebrates that day. Keep it, or delete it too?
2. "Everything on this page has been deleted" shows even if the phone refuses at that moment. The app now tries
   again a few times, whenever another save works, and when it is reopened from the background. If it is closed for
   good before the phone accepts, the words could stay. The line is locked wording, so it is unchanged.
3. Setup says skipped steps wait "on Home, under Finish setting up". That list is now in Settings.
4. Still open from earlier today: 988 below gentler options after a very low check-in; the feeling words for
   "Very low"; Exit opens the doors and doesn't hide the app; "Location" or "Places"; the bar on a finished check-in.
5. A check-in keeps its words in the language used at the time, so a person who switches language sees both.

## Next

1. Try it on a real iPhone: check in, turn text to its largest, use VoiceOver.
2. Decide the five items above.
3. Give the words to the licensed reviewer and a fluent Spanish reader.
4. Share this branch as a draft pull request, when a founder says so.
5. Set aside Shortcuts and the Watch app in Xcode, as the fewer-features proposal asks.
