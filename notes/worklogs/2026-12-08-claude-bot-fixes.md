# Fixes from the test with every bot, December 8, 2026

Owner: Claude, from a task a founder scheduled for 3:30 AM Eastern: "Weigh the cons that are worth fixing against the
pros, then if they need to be fixed, send out 5 approaches, test each with every bot, then judge the most optimal fix,
and build it." Branch: `app/growth`, pushed to `app/circle-log` (pull request 36). Not on `main`; publishes nothing.

The test people are scripts in desktop Chrome at phone size, not real people and not a phone. Each approach was
applied on the real screen and met by all eleven, with their own door, age, text size and habits ("reads" uses any
button that fits; "taps" taps only the biggest one). No crisis service was contacted. Harness: a scratch script, not
in the project.

## Weighing

The cons in [[2026-12-08-claude-all-bots]] against the pros they sit next to:

| Con | Pro it touches | Decision |
| --- | --- | --- |
| A helper is walked through seven check-in setup pages | Helpers can be struggling too; nobody is shut out of check-ins | Fix, keeping check-ins one tap away |
| A parent isn't told what she won't see, and My growth looks like her teen's | The teen's privacy | Fix with words only; nothing more is shown |
| Three lines mean nothing to someone new to phones | A short app bar that keeps the crisis strip high | Fix without the bar growing |
| The summary is 30 day-by-day lines | The summary's rule: nothing counted or interpreted | Fix the layout, not the rule |
| Exit by mistake loses your place | Quick exit leaves at once and leaves no way back | **Not fixed.** A way back would show where someone was |
| The date-and-time box is fiddly | The phone's own control, which screen readers know | Not fixed now |
| A parent finds no monitoring | The app belongs to the person struggling | Not fixed: explained instead (the note above) |

## Five approaches each, and every test person's result

Setup for someone helping:

| Approach | Passed | Didn't |
| --- | --- | --- |
| Current | 6/11 | the five helpers: 12 taps to Home |
| A: helpers skip the check-in pages | 11/11 | |
| **B: helpers are asked once, "Check-ins for yourself too?"** | **11/11** | |
| C: for helpers, "Go to Home" is the big button | 11/11 | |
| D: helpers go to Home right after the date of birth | 11/11 | |
| E: a line says these pages set up check-ins for you | 8/11 | the three who tap the biggest button never read it |

Chosen: B. A and D are a tap shorter (6, against 7), but they decide for the helper; B asks, so a helper who is also
struggling is offered check-ins in plain words. C works the same way but turns every check-in page into a "Go to Home"
page. The struggling people's setup is unchanged in all five.

What a supporter will and won't see:

| Approach | Passed | Didn't |
| --- | --- | --- |
| Current | 5/11 | every supporter: not told, and My growth looks like the teen's |
| **A: a short note, and "My own growth"** | **11/11** | |
| B: a "What will I see?" fold | 8/11 | the three who tap the biggest button never open it |
| C: explained only after adding someone; My growth moves to Check-in | 11/11 | |
| D: a short note; My growth moves to Check-in | 11/11 | |
| E: a note, an "Ask them how they're doing" message, and "My own growth" | 11/11 | |

Chosen: A. C says it only once, after the choice is made. D and C move My growth away from My circle, where it is
shared. E's ready message helps a parent but sends a teen a prompt that can feel like being watched, which Riley's
earlier test warned about.

The menu:

| Approach | Passed | Didn't |
| --- | --- | --- |
| Current | 8/11 | the two older people and Walt, at 125% text |
| A: "Menu" beside the lines | 11/11 | |
| B: "More pages" instead of the lines | 11/11 | |
| C: "Menu" and a one-time hint on Home | 11/11 | |
| D: no menu; a "More pages" row on Home | 8/11 | below the screen; they never scroll to it |
| **E: "Menu" in small letters under the lines** | **11/11** | |

Chosen: E. A, B and C made the app bar 52 px taller at the default text size, pushing everything under the crisis
strip down. E keeps the bar's height. It uses the smallest type the app has (13 px at the default size).

The appointment summary:

| Approach | Passed | Didn't |
| --- | --- | --- |
| Current | 10/11 | the therapist: 66 lines, nothing to read first |
| A: week headings | 10/11 | the therapist: 41 lines |
| B: one line per day | 10/11 | the therapist: 36 lines |
| C: only days with a note | 10/11 | the therapist: 19 of 30 days of feelings left out |
| D: an optional "In my own words" at the top | 11/11 | |
| E: a counted overview ("Low on 12 days") | 8/11 | the therapist, Riley and the bug hunter: breaks the rule that nothing is counted |
| **F: D and B together** | **11/11** | 38 lines, the client's own words first |
| G: F, with the field left empty | 10/11 | 36 lines: still half as long |

Chosen: F. Every day and feeling is still there, in the person's words, nothing counted, and it is half as long even
when the client writes nothing at the top.

## Built

- `src/ui/onboarding.js`, `src/text/redesign.en.html`: the `helper` page, only after "I want to learn or help
  someone". "Not now" finishes setup; what's skipped waits on Home under Finish setting up.
- People I support: the note `#tl-supporting-see`, and opening the list focuses and shows it. The first build focused
  the name field, which scrolled the note away at 125% and 200% text; the rerun caught it.
- My circle's card: "My own growth", "How often you use Tidelight. Yours to share, if you like".
- `src/redesign-identity.css`: "Menu" under the three lines.
- `src/logic/summary.js` (`dayLines`, `own`), `src/ui/summary.js`: one line per day; "In my own words" first.
- Spanish for every new line in `redesign.es.json`. **An unreviewed AI translation.**
- The replaced reviewed words ("My growth" on the card, "How often, never what…") are kept unused, and the word lock
  was rewritten with them still in it. Unit tests for `dayLines` and "In my own words".

## Checked

- Lint and unit tests pass. The whole app suite ran on this build: every file passed except the People I support
  test, whose new check (the note on screen when the list opens) failed until opening the list moved to the note;
  it then passed, 40 of 40, with the setup, accessibility and crisis tests rerun on the final build.
- Every bot again on the built app: the six, the bug hunter, Riley, and Dana, Walt and the therapist. No script errors
  and no requests outside the app.
- Not on a real phone. No reviewer or fluent Spanish reader has read the new words.

## Next

- The reviewer reads the new lines, above all the supporter note, which says what a parent won't see.
- Try the helpers' question with a real helper, and the summary with a real clinician.
