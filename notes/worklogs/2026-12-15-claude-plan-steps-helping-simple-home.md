# My plan step by step, "Is this helping?", and a simpler Home, December 15, 2026

Owner: Claude, at one founder's request. Branch: `app/hard-moment-simplify`, from `app/know-you` (pull request 39,
Make Tidelight yours). Draft pull request 40 into `app/know-you`; not merged, publishes nothing. **A prototype for both founders to decide on. No
licensed reviewer has seen the new words, and the Spanish is an unreviewed AI translation.**

The founder chose three of Claude's eight general suggestions to build (2, 5 and 8) and three to save (3, 4, and the
study part of 8). The saved ones are F1 to F3 in `notes/IDEAS.md`.

## What was built

### My plan, step by step (suggestion 2)

- **What it is:** the person's own safety plan, one part at a time, in the order they wrote it, in their own words.
  Parts with nothing in them are left out. Part 5, professionals and crisis lines, always shows Call 988, Text 988 and
  Call 911. A person with a number can be called or texted from it, on their own number.
- **Where to find it:** from the safety plan, from the screen after a very low check-in, and from All tools, where it can
  also be pinned to Home.
- **How it ends:** "I feel a bit steadier" stops at any point without saying the plan was finished. The end offers
  Start again, Get Support Now, and the plan itself.
- **What it keeps:** nothing new. The crisis bar stays at the top the whole time.
- Files: `app/src/logic/planwalk.js`, `app/src/ui/planwalk.js`.

### Is this helping? (suggestion 8)

- **After a tool:** an optional "Did this help, even a little?" (Yes, A little, Not this time) at the end of the plan
  path, Grounding, and Being kind to yourself. It's asked once a day at most per tool.
- **Every two weeks on Home:** "Is Tidelight helping?" (Yes, A little, Not really, Not sure). Two "Not really" answers
  in a row bring a gentle note that a doctor or counselor may help more, with Care near me and A summary for an
  appointment.
- **When it never asks:** on a day with a very low check-in, or on a day Home already offers Make Tidelight yours.
- **What it keeps:** only the tool, the day and the answer, on the phone. They show in What tends to help, under "What
  you said helped". Privacy names them, the data copy lists them, and Delete everything clears them.
- **Three tools don't ask, because their screens promise to keep nothing:** Ten minutes at a time ("nothing about it
  is kept"), Wind down for sleep ("Nothing here is kept") and Another way to see it ("a place to think, not a
  record"). A unit test now fails if any screen that makes such a promise asks.
- Files: `app/src/logic/helped.js`, `app/src/ui/helped.js`.

### A simpler Home (suggestion 5)

- **What Home shows:** the two big choices at the top (the doors, a founder's earlier decision) and the door's tools,
  then one next small step, the quick actions, and "More on Home" for the rest (the streak, the toolkit and All tools,
  the step card). It is on by default in this prototype. Settings, under You, can show everything as before.
- **How the step is chosen:** the check-in while any are left today, then the first pick from Make Tidelight yours,
  then the suggested meditation. In the part of the day the person said is often harder, their own pick comes first.
- **All tools** reads as four groups: For a hard moment, Calm and rest, Understanding how I feel, Over time. Nothing was
  removed, and search still finds every tool. There is no usage data to say which tools are least used, by design, so
  nothing was retired.
- **Page size:** the Spanish app page reached 305 KB, over its 300 KB hard stop, so the open-source notices moved to
  `assets/licenses.js`, shared by both languages. The page is now 297 KB, which leaves about 3 KB.

## Tested with all 35 personas

Each persona went through it in desktop Chromium at their own screen size, text size, language and color scheme. They
were two weeks in, with a safety plan written and their Make Tidelight yours answers. The walk covered:

- Home
- "Is Tidelight helping?"
- More on Home and All tools
- the whole plan path, then "Did this help?"
- What tends to help

On every screen it checked:

- 988 and 911 in reach
- controls 44 px or larger
- nothing running off the side
- no sentence over 25 words
- no emotional spike
- Spanish fully Spanish
- focus moving to each part

Not a phone, not VoiceOver, not real people.

**First round: 22 of 35.** What the personas changed:

- **Grace** (English is her second language): "Go through my plan", "keep going through your plan" and "go on to the
  next part" are phrasal verbs. The path is now "My plan, step by step", and the lines say "keep using" and "try the
  next part".
- **Jonah:** "talk to someone now" doesn't say who. Now "call or text 988", and the button is "Get Support Now".
- **Tyler and Hank:** "Your journey" reads as wellness talk. Claude's new sentence in What tends to help no longer names
  it.

**Problems with the test itself, fixed:** controls measured at 43.99 px; a check-in started from a card that Simple Home
had rightly hidden.

**Found, but there before this work, and not changed:** "Your journey" as a tool name (Tyler, Hank), and "If it's a
child or teen" in the helper door card on Home (Walt, 71). Left for the founders.

**Second round: 35 of 35.**

| # | Persona | Tested on | What happened | Result |
| --- | --- | --- | --- | --- |
| 1 | Marisol | older Android, Spanish | Plan: 10 screens looked at, 11 taps. After a very low check-in: the plan path offered, no questions asked. | Pass |
| 2 | Tyler | phone | Plan: 14 screens looked at, 11 taps. | Pass |
| 3 | Ava | small phone | Plan: 14 screens looked at, 11 taps. | Pass |
| 4 | Desmond | phone | Plan: 14 screens looked at, 11 taps. | Pass |
| 5 | Ruth | iPad, 150% text | Plan: 14 screens looked at, 11 taps. | Pass |
| 6 | Jonah | large phone | Plan: 14 screens looked at, 11 taps. | Pass |
| 7 | Kai | older Android | Plan: 14 screens looked at, 11 taps. | Pass |
| 8 | Bree | phone, dark mode | Plan: 10 screens looked at, 11 taps. After a very low check-in: the plan path offered, no questions asked. | Pass |
| 9 | Hank | older Android | Plan: 14 screens looked at, 11 taps. | Pass |
| 10 | Lena | phone | Plan: 10 screens looked at, 11 taps. After a very low check-in: the plan path offered, no questions asked. | Pass |
| 11 | Mateo | phone | Plan: 14 screens looked at, 11 taps. | Pass |
| 12 | Priya | large phone, 200% text | Plan: 14 screens looked at, 11 taps. | Pass |
| 13 | Sam | older Android | Plan: 14 screens looked at, 11 taps. | Pass |
| 14 | Grace | phone | Plan: 14 screens looked at, 11 taps. | Pass |
| 15 | Denise | phone | Plan: 14 screens looked at, 11 taps. | Pass |
| 16 | Jordan | phone | Plan: 14 screens looked at, 11 taps. | Pass |
| 17 | Luis | phone | Plan: 14 screens looked at, 11 taps. | Pass |
| 18 | Aaliyah | small phone | Plan: 14 screens looked at, 11 taps. | Pass |
| 19 | Walt | iPad, 150% text | Plan: 14 screens looked at, 11 taps. | Pass |
| 20 | Rachel | large phone | Plan: 14 screens looked at, 11 taps. | Pass |
| 21 | Omar | large phone | Plan: 14 screens looked at, 11 taps. | Pass |
| 22 | Evelyn | phone, 125% text | Plan: 14 screens looked at, 11 taps. | Pass |
| 23 | Noah | iPad | Held back at the age check, as for the rest of the app. | Pass |
| 24 | Tasha | phone | Plan: 14 screens looked at, 11 taps. | Pass |
| 25 | Carmen | older Android | Plan: 14 screens looked at, 11 taps. | Pass |
| 26 | Eli | phone | Plan: 14 screens looked at, 11 taps. | Pass |
| 27 | Frank | phone, 125% text | Plan: 14 screens looked at, 11 taps. | Pass |
| 28 | Jess | phone | Plan: 14 screens looked at, 11 taps. | Pass |
| 29 | Dr. Nwosu | iPad | Plan: 14 screens looked at, 11 taps. | Pass |
| 30 | Marcus | phone | Plan: 14 screens looked at, 11 taps. | Pass |
| 31 | Linda | large phone | Plan: 14 screens looked at, 11 taps. | Pass |
| 32 | Ben | phone | Plan: 14 screens looked at, 11 taps. | Pass |
| 33 | Chris | phone, screen reader order | Plan: 14 screens looked at, 11 taps. | Pass |
| 34 | Danielle | phone | Plan: 14 screens looked at, 11 taps. | Pass |
| 35 | Rob | older Android, slow 3G | Plan: 14 screens looked at, 11 taps. | Pass |

## Checked

- Unit tests (367), lint, `tools/check_site.py` with the plain-English check (it caught one 28-word sentence, now
  split), and the word lock: pass.
- The new app test, `app/test/three-test.mjs` (114 checks, English and Spanish, light and dark, with an accessibility
  audit): pass.
- The full app suite. On the first run, the failures were all expected follow-ons:
  - Tests going straight to the streak, toolkit, All tools or step card now open More on Home first, through one helper,
    `moreOnHome`.
  - The budget was raised to 2,380 KB, with the reason in `notes/LAUNCH-READINESS.md`.
  - The data copy has a 22nd section.
  - The ride answer was dropped, as above.
  - The tool counts now include My plan, step by step, and All tools has group headings. The network test now checks
    `assets/licenses.js` is plain data.
  - Checks that the streak is hidden when streaks are off now open More on Home first, so Simple Home doesn't make
    them pass by hiding it anyway.
- Final run: 5,839 passed and 0 failed, in 67 test files. Three of them were run again on their own after the last fixes
  to the tests.

## A reread for bugs, repetition and contradictions, December 15, 2026

At a founder's request, Claude reread line by line all the code written in this conversation:
- Make Tidelight yours, the plan path, "Is this helping?" and Simple Home
- the under-13 stop page
- Get Support Now's cards
- the proposal fixes
- the build and plain-English tools
- the new tests

It also read the modules they plug into, and searched the whole app and the shared notes for anything that repeats or
contradicts. Fixed on this branch:

| Found | Kind | Fixed |
| --- | --- | --- |
| "Did this help?" said "Only you see it", and Home's question said "only you see your answer". Everywhere else the app says anyone who can unlock the phone can read what's saved | Overclaim | Now "Your answer stays on this phone" |
| Wind down for sleep says "Nothing here is kept" and Another way to see it says "not a record", yet both asked "Did this help?" and kept the answer | Contradiction | They no longer ask. A unit test guards every screen |
| Make Tidelight yours said Home "shows these first", and three lines said the answers decide what Home "shows first". Under Simple Home a waiting check-in comes first | Contradiction | Now "what Home suggests" |
| Settings said "One next step", but Home still shows the two big choices at the top and the door's tools | Contradiction | The setting now says the two big choices stay. One founder chose on December 16, 2026, to keep them at the top, and a test now guards that |
| The data copy listed "Is Tidelight helping?" answers as raw dates under the wrong heading | Bug | Its own heading, with dates as the screen says them |
| `recordHelped` and its comment still said Ten minutes at a time was recorded; `HELPED_TOOLS` and `YOURS_CHOICES` were unused; `escapeHtml` in the build was left unused | Dead code, contradicting comment | Removed |
| A second date formatter and a hand-made date key repeated `sayDay` and `dateKey` | Repetition | They reuse the shared ones |
| The Home step rule lived in a screen file with no test | Untested | Moved to `app/src/logic/homestep.js`, with a unit test |
| A build comment said the licenses file is about 75 KB (it is about 8 KB), and `licensesHtml()` no longer returns HTML | Wrong comment, misleading name | Corrected and renamed |
| At 331% text in Spanish on a small phone, the new Settings choice ran off the screen: its longer Spanish words couldn't break. Found by the full suite after the rewording | Bug | Choice titles and descriptions may now break inside a word, app-wide |
| `notes/PRIVACY-INVENTORY.md` lacked four stored keys: two from today and two from earlier in this conversation (My growth, People I support). STATUS had no rows for pull requests 39 and 40. TASKS still said "Not pushed" | Notes out of date | Added and corrected |

The eight replaced lines are kept unused, as the word lock asks, in both languages.

Checked, and not a problem:
- The 988 and 911 bar stays on screen when scrolling at 100%, 150% and 200% text, on phone and iPad sizes. So "988 and
  911 are at the top of the screen whenever you need them" holds there.
- Duplicate ids, duplicate word keys, and words the code asks for that the page lacks: none.

Left, and why:
- Under 13, Exit calls the stop page twice. It's harmless, on a safety path, so it stays.
- The Veterans and LGBTQ+ cards' links set "no referrer" although every page already does. That's harmless.
- The plan path offers Call and Text for a person in the plan, where the plan screen offers only Call. This is a
  difference, not a contradiction.
- My persona harness flags more idioms ("go through", "get through") than `tools/check_plain.py`, whose list may only
  shrink. Adding them would need the reviewer's rewrites of older lines first.

## Open, for both founders and the reviewer

1. Whether Simple Home becomes the default for everyone. (Settled by one founder on December 16, 2026: the two big
   choices and the door's tools stay at the top. The other founder hasn't agreed.)
2. Whether "Is this helping?" fits the earlier choice not to have a feedback button. That choice was about data leaving
   the website. These answers never leave the phone.
3. Whether the plan path should be the main way into the plan after a very low check-in, rather than one of two buttons.
4. The reviewer reads every new line, especially the plan path's six prompts and the "Not really" note.
