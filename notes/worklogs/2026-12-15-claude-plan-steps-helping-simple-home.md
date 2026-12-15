# My plan step by step, "Is this helping?", and a simpler Home, December 15, 2026

Owner: Claude, at one founder's request. Branch: `app/hard-moment-simplify`, from `app/know-you` (pull request 39,
Make Tidelight yours). Not pushed, not merged, publishes nothing. **A prototype for both founders to decide on. No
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
  path, Grounding, Wind down for sleep, Being kind to yourself, and Another way to see it. It's asked once a day at
  most per tool.
- **Every two weeks on Home:** "Is Tidelight helping?" (Yes, A little, Not really, Not sure). Two "Not really" answers
  in a row bring a gentle note that a doctor or counselor may help more, with Care near me and A summary for an
  appointment.
- **When it never asks:** on a day with a very low check-in, or on a day Home already offers Make Tidelight yours.
- **What it keeps:** only the tool, the day and the answer, on the phone. They show in What tends to help, under "What
  you said helped". Privacy names them, the data copy lists them, and Delete everything clears them.
- **Ten minutes at a time doesn't ask.** Its screen promises "nothing about it is kept", and its test checks that.
- Files: `app/src/logic/helped.js`, `app/src/ui/helped.js`.

### A simpler Home (suggestion 5)

- **What Home shows:** one next small step, the quick actions, and "More on Home" for the rest (the streak, the toolkit
  and All tools, the step card). It is on by default in this prototype. Settings, under You, can show everything as
  before.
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

## Open, for both founders and the reviewer

1. Whether Simple Home becomes the default for everyone.
2. Whether "Is this helping?" fits the earlier choice not to have a feedback button. That choice was about data leaving
   the website. These answers never leave the phone.
3. Whether the plan path should be the main way into the plan after a very low check-in, rather than one of two buttons.
4. The reviewer reads every new line, especially the plan path's six prompts and the "Not really" note.
