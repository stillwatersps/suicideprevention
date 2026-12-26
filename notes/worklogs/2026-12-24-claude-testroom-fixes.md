---
type: handoff
owner: Claude, at one founder's request
branch: app/testroom-fixes
---

# The Testroom review: fixes, choices and proposals

Date: December 24, 2026

AI tester agents left 25 notes on `app/live-fixes` at `60f4ff1`. This branch, on top of it, works through all of them: four
code fixes, six choices one founder made, and wording proposals. **Nothing is merged or published, and no
qualified person has reviewed anything.** The agents' own verdict was that Tidelight isn't ready to share publicly.

## Completed

### Four fixes

| | Files and functions | Before | After | Tests |
| --- | --- | --- | --- | --- |
| **B1** | `assets/check-in.js`: `clearEverything`, `clearOnLeaving`, `cameBack` | On the website, Quick exit and then Back left 16 choices when the page loaded again. Coming back through another page left everything, typed words included. Both languages. | The check-in empties itself when it is left and when it is reopened with Back or a reload. Quick exit's own work took about 12 ms in the test. The app's saving is unchanged. | `check_in_after_leaving` in `tools/test_browser.py` |
| **B2** | `app/src/logic/helps.js`, `ui/helps.js`, `core/config.js` (`helps.tags`) | "What tends to help" could list Sad, Lonely, Numb, Tired, Stressed or Anxious. | Only Happy, Focused and Grateful, a meditation, or a journal entry. Saved data keeps its shape. | 2 unit tests; `helps-test.mjs` |
| **B3** | `app/src/ui/checkin.js`: `finish` | After a very low check-in, a later one that day could end "Logged. Nice." | The calm thanks line, whatever style was chosen. | `livefix-test.mjs` |
| **B4** | `sw.js`, `tools/check_site.py`: `check_offline` | The homepage's loader script wasn't saved for offline. | Saved, and then removed with the welcome screen (D6). The site check now fails if any page's script or stylesheet is missing from the offline list. | `check_site.py`; the offline group |

**B1's tradeoff.** Clearing on every way out also erases the check-in when someone opens another Tidelight page and comes
back. That was chosen because the page can't tell a safe return from someone else pressing Back. Without JavaScript the page
can't clear, but the check-in doesn't run without it either.

**B2, for both founders to confirm:** are Happy, Focused and Grateful the right three? Check-ins saved in the other
language aren't matched, so they are left out.

### Six choices one founder made

Listed in [[DECISIONS]], last entry. The other founder and the reviewer haven't agreed. All new words are drafts.

- **D1** `app/src/logic/safety.js` (`endsGently`), `ui/checkin.js`, `redesign.js`, `app.js`.
- **D2** `app/src/text/redesign.en.html`, `redesign.es.json`; rule 2 in `app/CLAUDE.md` now says what the app does.
- **D3, D4** every page's Get Support Now section. In the app, `tools/build-redesign.mjs` leaves the quiet line out
  of the check-in pages, which have the Hotline's card.
- **D6** `assets/loader.js`, its markup and its styles are gone.
- **D8** `.call-float` in `assets/styles.css`. `tools/check_site.py` lets this one copy be hidden and requires the strip's
  own Call 988 on every page. The app hides it, since its strip never scrolls away.

### Wording proposals

W1 to W12, D5's question, and the Spanish findings are in [[CONTENT-REVIEW]], "Questions from the Testroom review". No
existing wording was changed.

## Checked

Everything ran in desktop Chrome or Chromium, with phone-size emulation. **Nothing was tried on a real phone, or in Safari or
Firefox.** No crisis service was called, texted, chatted with, or sent a form.

| Check | Before, at `60f4ff1` | After |
| --- | --- | --- |
| App unit tests | 370 pass | 373 pass, once a founder approved adding the D1 and D2 lines to the word lock |
| App browser tests | 69 of 69 files pass | 69 of 69 pass. Eight were rerun after a change to the test itself or a timing slip; see below |
| `tools/check_site.py` | passes | passes |
| `tools/test_browser.py` | 6 failures: 4 in matrix, 2 in jumps | The same 6, and no others. They are about the strip being about 6 px too tall at unusual sizes such as 321 by 419 |
| `tools/test_webkit.py` | not run | not run: it needs a Mac |

The new tests for B2 and B3 were run on the old code too and failed there (8 and 2 checks), as they should. B1 was reproduced first.

**Safety fixtures and tests that changed:**

- `app/test/fixtures/crisis-inventory.json` was recorded again, which the founder approved with D2 to D4. Compared entry by
  entry, it only gained links. One reading was taken while the page was still scrolling, and was put back to its old value.
- Seven tests of the support screen's order now compare its big buttons, since a 988 line comes first. Another checks every
  crisis link there, not just the first of each kind.
- Two Quick exit checks now wait half a second for the page's messages. They failed only on a busy computer.
- `nearby-test.mjs` ("stored nothing") can also fail on a busy computer, on the old code too. It passed when run alone. Not fixed.
- The app passed its size limits by 3 KB, so the build now leaves out what the app never shows. The limits are unchanged, but
  only about 1 KB is left, and new features will need room.

### V1. Crisis details against each provider's page, read December 24, 2026

| Item | Where we show it | What the provider says | Page | Result |
| --- | --- | --- | --- | --- |
| Call or text 988, chat | every page's strip and panel | The same | https://988lifeline.org/get-help/ | match |
| Press 2; AYUDA; chat in Spanish | every page in `es/`; Get Help | The same | https://988lifeline.org/es/obten-ayuda/ | match |
| Press 3; PRIDE | Get Help, For Teens | "Has been restored" | https://988lifeline.org/get-help/what-to-expect/ | match with 988; **not verified** with SAMHSA (D7) |
| 711, then 988; over 240 languages | Get Help | The same | 988's Deaf and languages pages, in [[SAFETY]] | match |
| 988, then 1; 838255; chat | Get Help, every Veterans card | The same | https://www.veteranscrisisline.net | match |
| 1-866-488-7386; START to 678-678; TTY | Get Help, For Teens | The same | https://www.thetrevorproject.org/get-help/ | match |
| HOME to 741741 | Get Help | The same. HOLA or AYUDA, and free or "rates may apply", still disagree between its own pages | https://www.crisistextline.org/about-us/faq/ | match; two old questions still open |
| 800-852-8336; TEEN to 839863; hours | Get Help, For Teens | The same | https://didihirsch.org/teenline/hotline-support/ | match |
| 877-565-8860; hours; 2 for Spanish | Get Help | The same. Its closure dates are still for 2025 | https://translifeline.org/hotline/ | match |
| 1-800-959-8277 | After a loss | The same, 24/7 | https://www.taps.org/suicide | match |
| 1-800-799-7233; START to 88788 | Get Help, the app | The same. Its chat now sits beside an AI chat bot, "Ruth" | https://www.thehotline.org/get-help/ | match |
| 1-800-662-4357; 1-800-985-5990 | Get Help | Refused automated reading | https://www.samhsa.gov | **not verified** |
| 1-833-852-6262 | Get Help | Refused automated reading | https://mchb.hrsa.gov | **not verified** |
| Text-to-911 | Get Help | Refused automated reading | https://www.fcc.gov | **not verified** |

No mismatch was found.

### V2. When the crisis strip scrolled away, before D8

784 page renders, 14 pages, both languages. At 100% text it is pinned everywhere (11 to 17% of the screen; Spanish 29% at 320 by
568). At 150% it stays at 390 px wide and up. At 200% and 310% it never stays on an upright phone, and Call 988
was then in view halfway down on at most 1 of 7 pages. Quick exit always stayed. D8 answers this.

### V3. The four findings read in code

All four were confirmed in a built copy: Sad, Lonely and Numb with a higher mood ended on the full dawn; the Hotline card
was on 2 of 28 app pages; the welcome screen covered Quick exit for 1.86 to 1.93 seconds; and after a very low check-in the
Call 988 button sat 1,037 to 1,374 px down, with the strip on screen throughout.

### V4. Gaps in the review

- **Spanish:** eight findings, in [[CONTENT-REVIEW]].
- **Guidance:** suicidepreventionmessaging.org/safety was read and says what [[SAFETY]] already summarizes.
  reportingonsuicide.org leads to save.org, which this session's network doesn't allow, and Orygen refused automated reading.
- **"Some thoughts need another person."** A new question is in [[CONTENT-REVIEW]].
- **Personal details:** a search of the public notes for email addresses, local paths and committers' names found none. Phone
  numbers inside the PDFs weren't searched.

## Decisions and open questions

- **D5, the Hotline's chat.** *Today:* no link. *Evidence:* its page loads Google Tag Manager, has no address for the chat
  itself, and offers an AI bot beside its advocates. *Options:* no link; a link with a warning; a line that says chat exists. *Founder's
  answer:* leave it and ask. *Who must agree:* the therapist. *Size:* small.
- **D7, press 3 and PRIDE.** *Today:* shown as a draft. *Evidence:* 988's page says the service is restored; SAMHSA's pages
  couldn't be read. *Options:* keep it; hide it until 988 confirms. *Recommendation:* keep it, and ask 988 through a
  contact that isn't a crisis line. *Who must agree:* both founders. *Size:* small.
- **D9, a word filled in for other text links.** *Today:* only 988 in Spanish fills in AYUDA, in the app. *Evidence:* the DV Hotline's own text
  links fill in START, and Teen Line's fill in TEEN. *Options:* leave blank; fill in the provider's own word.
  *Recommendation:* fill in only where the provider's page does, after a phone test of AYUDA. *Who must agree:* both
  founders. *Size:* small, but it touches every crisis check.
- **The word lock: settled.** One founder approved adding the 17 new D1 and D2 entries to `addedSince` in
  `app/test/fixtures/reviewed-strings.json`, on December 24, 2026. Nothing already locked changed. Being in the lock doesn't
  mean a line is reviewed: these are still drafts.
- **The monthly crisis check** (`tools/check_crisis_sources.py`) never covered the National Domestic Violence Hotline, so
  "Check the website" was failing on `app/live-fixes` too. It now reads two of the hotline's own pages.

### Every note, and where it went

| Notes | Ended as |
| --- | --- |
| nmy12245b4w5wo1 (B1), nmy116xfw0uqgzi (B2), nmy12926y7u20cr (B3), nmy1214973akzzz (B4) | Fixed. Ready to retest |
| nmy116xfp0p064z, nmy11nmk30couki (D1); nmy12926w7pquk8 (D2); nmy116xfx0zooff (D3); nmy12149532mmx3 (D4); nmy1214952u0ktu (D6); nmy1214922pe0y0 (D8) | Built from one founder's choice. Ready to retest; waiting on the other founder and the reviewer |
| nmy11nmk70hf5pi (D7), nmy1214952ym0fs (D9) | Decision prepared |
| nmy11nmk80m1wd6, nmy1217p03kkdxv (V1) | Checked, no mismatch; some pages waiting on a person |
| nmy1217p13p7wwe (D5) | Proposed, a question for the therapist |
| nmy12926z7yre37 (W2), nmy129270839zfj (W3), nmy12927187snof (W1), nmy1292728csxxy (W4), nmy1292728gyim6 (W5), nmy1292748kdphq (W6), nmy12245c51njs7 (W7), nmy1217p23t233d (W8), nmy12149636tv94 (W9) | Proposed. W10 is a proposal too, with no note of its own |

W11 is no longer needed, because D6 removed the welcome screen.

## Next step

**Only a person can do these** (also in [[PHONE-TEST]] and [[TASKS]]):

1. On a real iPhone and Android phone, tap each call and text link, stop at the dial or message screen, and cancel. Check the
   app's Spanish AYUDA link above all.
2. Set the largest text, scroll a crisis page, and see that Call 988 stays in the corner.
3. Open the homepage in a new tab and press Quick exit at once.
4. In Safari and in Chrome, type a made-up check-in, press Quick exit, then Back. It should come back empty.
5. Open each provider's page and fill in "Person confirmed" in [[SAFETY]]. Start with the ones marked not verified.
6. Read SAMHSA's page on press 3, or ask 988 through a contact that isn't the crisis line.
7. The licensed therapist reviews the wording: "After a crisis", D1, D2, W1 and W6 first.
8. A fluent Spanish reader reviews the Spanish.
9. Both founders agree or change D1 to D9.

## Recheck, December 24, 2026

AI tester agents read commit `782f906` again, without running it, and named two bugs this branch had added. Claude
reproduced each one before changing anything. No page wording, crisis link list or word lock changed.

**1. Back lost the support screen: reproduced, fixed.** In both languages: Okay with Sad, "See some support", Grounding,
Back opened the Check-in tab's first screen. Now Back returns to support, with its 988 and 911 buttons, from all nine tools
that screen can open. Leaving support for another tab, or by its own Back, still leaves the tab on its first screen.
`livefix-test.mjs` covers every tool, and the quiet ending on a check-in for yesterday, in both languages. It fails on the old code.

- Seen on the way, not changed: after a **very low** check-in, going to another tab and back to Check-in starts a new
  check-in, not support or the first screen. It did this before this branch too.

**2. No Call 988 for part of the scroll: reproduced, fixed.** The corner button now shows as soon as the strip's own Call
988 is not whole on screen. Quick exit behaves as before. Until the strip has gone, the button moves up if it would lie on
Quick exit or on another call or text link. The test now steps through the scroll 4 px at a time, at 16 screen sizes and
four text sizes, on Get Help and Right now in both languages.

- One exception. With 310% text on very small screens (200 by 400, 250 by 500, 320 by 256), "call 911" alone fills the
  screen for a few pixels of scrolling, and no 44 px button fits beside it. There the button keeps to the bottom edge and lies
  on the edge of that link, whose middle stays clear to tap. The test allows only that case.

**3. Test gaps: closed, and one more problem found.**

- `check_site.py` now fails if a page loses its partner violence line or the line's link. The app's `pages-test.mjs` taps the line
  on every page the app shows, and the card on the two check-in pages, and checks that it lands on the Hotline's card.
- The corner button is tested down to 200 px wide, and with JavaScript off. At 250 px wide with 200% or larger text its words
  did spill out. It now sits above Quick exit there and has the full width.
- **Found while testing:** with the largest text, long words made pages wider than the screen, and in phone-size
  emulation Quick exit and the corner button then sat partly or wholly out of sight. This was so on Spanish pages even at 320 px wide with 310% text, and
  for Quick exit before this branch. Long words now wrap there. The test had missed it by measuring the wider page; it now
  measures what a person sees.
- The app's build leaves out the corner button's script and styles, which it never uses, to stay in its size limit.

**4. Wording questions:** added to W1, W7, D1, D2 and D3 in [[CONTENT-REVIEW]], in both languages. Nothing on the pages changed.

**Checked** in desktop Chrome and Chromium with phone-size emulation, not on a phone and not in Safari or Firefox:

- `npm run test:safety` passed on the fix for item 1 before its commit. For items 2 and 3 its parts ran within the full run
  below, on the finished code.
- Every part of `npm test`, on the finished code: 373 unit tests and all 69 browser test files pass, with none run twice.
- `tools/check_site.py` passes, on 29 pages.
- `tools/test_browser.py`: the same 6 failures as before this work (4 in matrix, 2 in jumps), and no others.
- `tools/test_webkit.py` was not run: it needs a Mac.

### After the push: GitHub's browser check failed, December 25, 2026

The corner button's test failed on GitHub on commit `ba6e57e`, though it had passed here. GitHub's computer uses another font,
which moves every line. The same failures came back here with the font Liberation Sans, and they were real:

- **"Call 911" could break up.** On very narrow screens with very large text, the strip's 911 line was squeezed beside Quick exit.
  The long-word fix in item 3 then split its words, even "911" into "91" and "1". Now the words stay whole. Where the line and
  Quick exit can't sit side by side, Quick exit takes the next row, which is nearer the top than it was.
- **The corner button could touch Quick exit** in a wide font, in Spanish, even at normal text size. The room kept for Quick
  exit is now measured for wide fonts.
- **The exception in item 2 is replaced.** Where the strip's links leave no clear place, the button takes the place that covers the
  least of them, and never covers Quick exit. It can sit right beside it for a few pixels of scrolling.
- **The homepage's cards** no longer push the page wider than a 200 px screen with 310% text.
- Not changed: at 200 px wide with 310% text in a wide font, the border of the Spanish Quick exit is wider than the screen. Its
  words are all on screen. Making it narrower would mean shrinking Quick exit, so it was left alone.

The test now also covers both homepages, tries screens up to 320 px wide in three widths of font, and fails if a word in the
strip's links breaks over two lines. It fails on the styles from `ba6e57e`.

Checked on the finished code, in desktop Chrome and Chromium with phone-size emulation: every group of `tools/test_browser.py`, with
only the same 6 failures, which don't happen on GitHub's computer; `tools/check_site.py`; and the app's `test:safety`,
`pages-test.mjs`, and `a11y-test.mjs`. The rest of the app's tests were left to GitHub. Not tried on a phone.

On commit `d5d37ab` GitHub's browser check ran out of its 20 minutes and was cancelled, because the longer corner test pushed the job over.
No test had failed, but three groups hadn't run. The corner test now changes the font without loading the page again, at the same 99,774
points of the scroll, and `tools/test_browser.py --parallel` runs the slowest groups side by side. GitHub uses that. Every group still
runs, and the ones that measure time still have the computer to themselves.

### Support again after a very low check-in, December 25, 2026

A founder answered the question left open above: after a **very low** check-in, coming back to the Check-in tab from another tab now
shows support again, where it used to start a new check-in. Starting a check-in, from Check-in or Home, still starts a new one. Back,
and a second tap on the Check-in tab, still leave support for the tab's first screen. The gentle ending is unchanged: after it, the
tab opens on its first screen. No wording changed. `livefix-test.mjs` covers all four other tabs, a check-in for yesterday, and both
languages, and fails on the old code.

- Support stays there for as long as the app stays open, until the person leaves it, so it can still be there the next day.

Checked in desktop Chromium with phone-size emulation, not on a phone: every part of `npm test`, 373 unit tests and all 69 browser test
files, `test:safety` included, with none run twice.

On commit `dd7923a` GitHub's app check reached its 75 minutes and was cancelled during the last file, the new support tests above. It had taken
about 70 minutes before. Nothing had failed. `npm test` now ends with `app/tools/test-all.mjs`, which finds every browser test file by itself and
runs three at a time. `budget-test.mjs`, which measures time, and `nearby-test.mjs`, which can fail on a busy computer, still run alone. The same
69 files run, any failure still fails the check, and no test or time limit changed.
