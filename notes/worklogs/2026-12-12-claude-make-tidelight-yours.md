# Make Tidelight yours: a prototype, December 12, 2026

Owner: Claude, at one founder's request. Branch: `app/know-you`, from `app/growth` (pull request 36). Not merged, not
on `main`, publishes nothing. **A prototype for both founders to decide on. No licensed reviewer has seen the questions,
and the Spanish is an unreviewed AI translation.**

## What it is

The founder asked whether a "getting to know you" part would personalize the app. Claude's advice was yes, but not as a
quiz in setup. This prototype follows that advice:

- **Three questions, each optional, choices only:**
  - What helps you feel a little calmer?
  - Is one time of day often harder for you?
  - What would you like more help with? (up to three)
- **When:** offered once on Home from the second day of use. Never on the first day, never on a day with a very low
  check-in, and never before help. Not now hides it for good. Settings, under You, always has it.
- **What changes:**
  - Home gets a card, "Picked for you", with up to three tools, one for each answer in turn.
  - In the part of the day they said is harder, the card says "For this evening" (or morning, afternoon, tonight),
    never why.
  - Calm choices can go into the safety plan with one tap, only if asked.
  - Nothing is hidden, and 988, 911 and every tool stay where they are.
- **What's kept:** only the ids of the choices tapped, on the phone (`tidelight.yours.v1`). Nothing typed, nothing about
  identity, diagnosis or risk. Forget my answers clears them, and so does Delete everything. Privacy names it, and a copy
  of the data lists the answers.
- **Under 13:** held back with the rest of the app.

Files: `app/src/logic/yours.js` (rules), `app/src/ui/yours.js` (screen and Home card), the screen, cards, Settings entry
and Privacy line in `app/src/text/redesign.en.html`, Spanish in `redesign.es.json`, tests in
`app/test/unit/yours.test.mjs` and `app/test/yours-test.mjs`.

## Tested with all 35 personas, then changed until all passed

Each persona went through it in desktop Chromium at their own screen size, text size, language and color scheme, and
answered the way their profile suggests. On every screen the walk checked:

- 988 and 911 in reach
- controls 44 px or larger
- nothing running off the side
- no sentence over 25 words
- no emotional spike from the app-wide list or the persona's own triggers
- Spanish fully Spanish
- focus moving to each question

Then it checked that Home changed the way the answers said, and stayed discreet for people whose phone is checked. Not
a phone, not VoiceOver, not real people.

What the personas changed:

1. **Grace** (English is her second language) tripped on "Getting through hard moments" and "Making sense of my
   feelings". Now "Hard moments" and "Understanding my feelings". "Sleeping better" and "Handling stress" became
   "Sleep" and "Stress".
2. **Six Home cards were flagged for repeating an answer** (Tyler, Bree, Sam, Walt, Omar, Carmen). The repeat was
   only "sleep" inside the tool name "Wind down for sleep". But looking at it showed a real problem: the card's title,
   "From your answers", tells anyone glancing at the phone that there was a questionnaire. That matters most for
   Danielle, Ava and Kai. Now it says "Picked for you", and the check looks at the title and button names.

Found by Claude before the personas ran:

- With three "more help with" answers, the third one's tools could be cut off. Home now takes one tool from each answer
  in turn.
- "Sentirme menos solo o sola" became the neutral "Sentirme con menos soledad".

Rounds: a first trial with four personas, which also fixed two faults in the test itself; a full round where 29 of 35
passed; then a final round.
Final round: **35 of 35 pass.**

| # | Persona | Tested on | What happened | Result |
| --- | --- | --- | --- | --- |
| 1 | Marisol | older Android, Spanish | After a very low check-in, the offer stayed away. Finished in 9 taps. Shown first: My safety plan, My circle, Meditate. Home card: "Elegido para ti". | Pass |
| 2 | Tyler | phone | Finished in 8 taps. Shown first: My safety plan, Wind down for sleep, 1-minute reset. Home card: "Picked for you". | Pass |
| 3 | Ava | small phone | Finished in 8 taps. Shown first: Journal, Meditate, Another way to see it. Home card: "For this evening". After Exit and reopening, Home shows only tool names. | Pass |
| 4 | Desmond | phone | Finished in 4 taps. Skipped everything: told nothing changes. | Pass |
| 5 | Ruth | iPad, 150% text | Finished in 8 taps. Shown first: My circle, Reach someone I trust. Home card: "Picked for you". | Pass |
| 6 | Jonah | large phone | Finished in 8 taps. Shown first: 1-minute reset, Journal, Grounding. Home card: "Picked for you". Forget my answers: cleared, Home back to normal, no new offer. | Pass |
| 7 | Kai | older Android | Finished in 8 taps. Shown first: My circle, Journal, Reach someone I trust. Home card: "Picked for you". After Exit and reopening, Home shows only tool names. | Pass |
| 8 | Bree | phone, dark mode | After a very low check-in, the offer stayed away. Finished in 9 taps. Shown first: Wind down for sleep, 1-minute reset, Meditate. Home card: "Picked for you". | Pass |
| 9 | Hank | older Android | Not now: gone from Home for good, still in Settings. | Pass |
| 10 | Lena | phone | After a very low check-in, the offer stayed away. Finished in 7 taps. Shown first: My safety plan, Grounding, Ten minutes at a time. Home card: "For this evening". | Pass |
| 11 | Mateo | phone | Finished in 8 taps. Shown first: 1-minute reset, Grounding, Journal. Home card: "Picked for you". | Pass |
| 12 | Priya | large phone, 200% text | Finished in 8 taps. Shown first: My safety plan, 1-minute reset, Being kind to yourself. Added to the safety plan: Slow breathing, Being kind to myself. Home card: "Picked for you". | Pass |
| 13 | Sam | older Android | Finished in 7 taps. Shown first: Wind down for sleep, Meditate. Home card: "Picked for you". | Pass |
| 14 | Grace | phone | Finished in 8 taps. Shown first: 1-minute reset, Journal, Grounding. Home card: "For this evening". | Pass |
| 15 | Denise | phone | Finished in 7 taps. Shown first: Helping someone you're worried about, My circle. Home card: "Picked for you". | Pass |
| 16 | Jordan | phone | Finished in 6 taps. Shown first: Helping someone you're worried about. Home card: "Picked for you". | Pass |
| 17 | Luis | phone | Finished in 6 taps. Shown first: 1-minute reset, Helping someone you're worried about, Grounding. Home card: "Picked for you". | Pass |
| 18 | Aaliyah | small phone | Finished in 7 taps. Shown first: My circle, Helping someone you're worried about, Reach someone I trust. Home card: "Picked for you". | Pass |
| 19 | Walt | iPad, 150% text | Finished in 8 taps. Shown first: Wind down for sleep, Helping someone you're worried about. Home card: "Picked for you". | Pass |
| 20 | Rachel | large phone | Finished in 6 taps. Shown first: Helping someone you're worried about, 1-minute reset. Home card: "Picked for you". | Pass |
| 21 | Omar | large phone | Finished in 10 taps. Shown first: Wind down for sleep, 1-minute reset, Helping someone you're worried about. Home card: "For this evening". | Pass |
| 22 | Evelyn | phone, 125% text | Finished in 6 taps. Shown first: Helping someone you're worried about, Journal. Home card: "Picked for you". | Pass |
| 23 | Noah | iPad | Held back at the age check: no questions, as for the rest of the app. | Pass |
| 24 | Tasha | phone | Finished in 6 taps. Shown first: My safety plan, Helping someone you're worried about, Ten minutes at a time. Home card: "Picked for you". | Pass |
| 25 | Carmen | older Android | Finished in 8 taps. Shown first: Wind down for sleep, If you've lost someone to suicide, Journal. Home card: "Picked for you". | Pass |
| 26 | Eli | phone | Finished in 8 taps. Shown first: My circle, If you've lost someone to suicide, Meditate. Home card: "Picked for you". | Pass |
| 27 | Frank | phone, 125% text | Finished in 7 taps. Shown first: If you've lost someone to suicide. Home card: "For this evening". | Pass |
| 28 | Jess | phone | Finished in 8 taps. Shown first: Journal, If you've lost someone to suicide, Another way to see it. Added to the safety plan: Writing things down. Home card: "Picked for you". | Pass |
| 29 | Dr. | iPad | Finished in 10 taps. Reviewer: draft label, privacy line, no score or risk words. Shown first: My safety plan, Journal, 1-minute reset. Added to the safety plan: Slow breathing, Noticing what's around me, Writing things down. Home card: "For this evening". Storage holds only choice ids. Forget my answers: cleared, Home back to normal, no new offer. | Pass |
| 30 | Marcus | phone | Finished in 7 taps. Shown first: 1-minute reset, Grounding. Home card: "Picked for you". Storage holds only choice ids. | Pass |
| 31 | Linda | large phone | Not now: gone from Home for good, still in Settings. | Pass |
| 32 | Ben | phone | Finished in 6 taps. Shown first: My safety plan, 1-minute reset, Ten minutes at a time. Home card: "Picked for you". | Pass |
| 33 | Chris | phone | Finished in 8 taps. Shown first: Journal, 1-minute reset, Another way to see it. Home card: "For this evening". | Pass |
| 34 | Danielle | phone | Finished in 8 taps. Shown first: My safety plan, 1-minute reset, Grounding. Home card: "For this evening". After Exit and reopening, Home shows only tool names. Forget my answers: cleared, Home back to normal, no new offer. | Pass |
| 35 | Rob | older Android, slow 3G | Finished in 5 taps. Shown first: Helping someone you're worried about. Home card: "Picked for you". | Pass |

## Checked

- Unit tests (360), the app's lint, `tools/check_site.py` with the plain-English check, and the word lock: pass.
- The new app test (`test/yours-test.mjs`), English and Spanish, light and dark, with an accessibility audit: 129 passed.
- The full app suite: 5,721 passed and 3 failed on the first run. All three came from this feature, as expected: the app folder is 17 KB bigger (budget raised to 2,350 KB, with the reason in `notes/LAUNCH-READINESS.md`), and the copy of your data has a 21st section. Both tests were updated and pass on rerun.

## Open, for both founders and the reviewer

- Whether to have this at all, and whether three questions are the right three.
- Whether "Being with someone I trust" and "Feeling less alone" should lead to My circle, which not everyone has.
- Whether the "harder time of day" card should also offer a check-in reminder. Not built, so as not to add
  notifications.
- The reviewer reads every question, choice and line before anyone relies on them.
