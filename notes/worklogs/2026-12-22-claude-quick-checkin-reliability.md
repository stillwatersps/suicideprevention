# Quick check-in: Done in sight, support at once, one check-in kept

December 22, 2026. Owner: Claude, at one founder's request. Branch: `app/sim-walk-fixes`, on top of commit
`edf38cd`. **Local to one computer: not pushed, no pull request, nothing merged or published.** No wording,
crisis control, or safety threshold changed.

## The three problems, seen before any fix

Reproduced with a new test, `app/test/quick-test.mjs`, run on the app as it was. It measures where Done is
before anything scrolls, because Playwright scrolls to whatever it clicks.

| Problem | Before | After |
| --- | --- | --- |
| Done out of sight after a mood is picked | In sight in 2 of 48 layouts (an iPad at the usual text size, both languages) | In sight and tappable in 48 of 48 |
| Support waits for the phone to save | About 4.3 seconds late behind a 4-second save, moods 1 and 2, both languages | On screen within half a second, with the save slow, failing, or both |
| Tapping Done again while it saves | Ten taps kept up to 10 check-ins; 6 even with a quick save | One |

The 48 layouts: English and Spanish, six screens (320 by 568 to an iPad, and a phone on its side), four text
sizes (usual, 150%, 200%, the largest).

Found on the way, and fixed: after a save that failed, the app stopped following up on the check-in, so today's
list stayed empty. While a save was slow, the day was not yet marked as quiet, and the Check-in tab
opened on the check-in just finished.

## What changed

- **Done stays at the bottom of the screen**, above the tab bar, from the moment a mood is picked, as Continue
  already does in setup. The picked mood is kept in sight above it. The optional words and note scroll under it,
  and Done still comes after them for a keyboard or a screen reader. Where the text is so large that Done would
  take over 40% of the room, it keeps its place in the page and is brought into view.
- **The next step comes first, then the save.** This holds for every mood, so the thanks line can also show
  before the phone has finished saving. If it can't save, the existing "can't save" line says so.
- **One submission per check-in.** Nothing is switched off: tabs, Back and Exit work during a slow save, and
  a second check-in can be started straight away.
- **A thumb that bounces.** Done appears where the thumb just was, and the next step puts other buttons where
  Done was. A repeated touch in the same place within about a third of a second is let go. Never held back:
  the crisis strip, Exit, Get Support Now, the tab bar, any call or text link, and anything but touch. No crisis
  link sat where Done had been in any of the layouts measured.

Files: `app/src/ui/checkin.js`, `app/src/app.js`, `app/src/redesign.js`, `app/src/redesign.css`,
`app/src/redesign-identity.css` (two comments shortened, for the size budget), `app/src/core/config.js`,
`app/src/core/device-storage.js` (a stand-in for a slow or failing phone, for tests only),
`app/src/text/redesign.en.html` and `.es.html` (Done moved out of the optional part; same words),
`app/test/quick-test.mjs` (new, part of `npm test`), `app/package.json`.

## Checks

- **Every step of `npm test` was run on the final version**, the browser files six at a time instead of one after another:
  72 steps, 71 passed, 1 failed. 370 unit tests passed. The safety (174), accessibility, crisis, redesign (940), network and
  size-budget tests passed. The new test passed with 506 checks.
- **The one failure is not from this work.** `test/yours-test.mjs` ("Make Tidelight yours") sometimes runs its accessibility
  audit while the screen is still fading in, and reads the contrast too low. Run alone, in turn, the commit
  before this work failed the same 19 of 24 audits as this version. The audit taken a moment later finds nothing. The test
  was fixed afterwards, at the founder's request: see "Later the same day".
- A first full run caught real faults in an earlier version of this change: the repeated-tap rule held back fast mouse
  clicks, and the styles were 205 bytes over budget. The rule is now for touch only, and the styles were shortened. No
  existing test or ceiling was changed.
- `python3 tools/check_site.py` passes.
- **iOS Simulator, iOS 27.3, muted:** iPhone 17 in English (picking the lowest row, changing the mood, the note, a very low
  mood, one entry kept) and in Spanish at a large text size; an iPhone SE, 3rd generation, picking the row where
  Done appears. No crisis control was tapped. A slow or failing save was tested in Chromium only.

## Later the same day: the "Make Tidelight yours" test

`app/test/yours-test.mjs` now lets the screen's fade finish before its audit, with the same line `test/a11y-test.mjs`
uses. What it checks and how strictly are unchanged. A failure now names what was found; before, the test audited twice and printed the
second result. Four runs alone and six at once: 129 passed, 0 failed, each time. With the words made too faint on
purpose, it still fails and names the contrast. The rest of `npm test` was not run again, since only this test file changed.

## Still open

- With the largest text on the smallest phones, Done is brought into view and the picked mood can be scrolled
  off the top. At 320 by 568 in Spanish, about half of the button shows.
- Picking a mood near the bottom moves the page a little, so Get Support Now can slide under the crisis strip,
  as with any scrolling. The strip itself never moves.
- Not from this work: at a large text size, the Check-in screen's title breaks into single letters beside "Draft for
  review" ("Registrarme", one letter a line). Seen in the Simulator. Not changed.
- A check-in the phone could not save is written again only with the next check-in. Until then it is in the app's
  memory only. That was so before.
- Never run on a real phone. The repeated-touch rule was tested with Chromium's touch, not a thumb.
- For the other founder and the reviewer: whether the feeling words fit a very low mood, and 988 one swipe down
  after it, are unchanged and still open ([[2026-12-22-claude-simulator-walk-fixes]]).

## Next

The founder says whether to share the branch. Then someone tries a quick check-in on a real iPhone.
