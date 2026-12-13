---
type: handoff
owner: Claude Code, at one founder's request
branch: app/circle-log
---

# The app talks like an assistant, and six personas on how it feels

Date: December 8, 2026. Asked by one founder: "Make the app flow more. Instead of having it feel like a website,
have it feel like a personal assistant, then run all 6 persona tests on it and read flaws with the feel."

**What this is, and isn't.** An AI assistant played the same six people as on December 7
([[worklogs/2026-12-07-claude-persona-walkthroughs]]) through the phone app in desktop Chromium at phone size
(390 by 844), before and after the change. It is not a test with real people, not a phone, and not a screen reader.
No crisis service was contacted. Every word is a draft no reviewer has read, and the Spanish is an unreviewed AI
translation. The public website is unchanged.

## What changed (app only)

- **Tidelight speaks.** A small leaf, then short bubbles, one after another: on the welcome page ("Hi, I'm Tidelight.
  We can take this one small step at a time." then "I'm an app, not a person or a crisis service. Everything here is
  optional." then "Where would you like to start?"), at the top of Home (the greeting and the day's line), on each
  setup question, the date of birth, and the check-in's "how are you feeling" question. The two doors are the
  person's replies.
- **A slim app bar** in place of the website's header (the leaf, the other language, the menu, Get Support Now).
  The website's footer and its general Support list are hidden in the app. The crisis strip, Exit, Get Support Now,
  and the 988 panel are unchanged.
- **"Draft for review"** is a small tag at the top of each screen; the review notes are quiet cards with every word.
- **"Skip the rest for now"** after the date of birth goes to Home; what was skipped stays on "Finish setting up".
- **The check-in** starts nearer the top, without the progress band.
- **About Tidelight is its own page** (asked the same day): the footer under every page is gone in the app, Settings
  has "About Tidelight", and the menu keeps About. The About page already says what the footer did: that Tidelight
  is not a crisis service, what GitHub logs, and the review status. The public website keeps its footer.

Files: `app/src/text/redesign.en.html` and its Spanish, `app/src/redesign-identity.css`, `app/src/ui/onboarding.js`,
`app/tools/build-redesign.mjs` (moves the language link into the bar), `app/src/icon-leaf.svg`.

## Before and after, in numbers

| | Before | After |
| --- | --- | --- |
| Taps from opening the app to Home, for someone who skips setup | 12 | 6 |
| Tidelight lines on the first screen | 0 | 3 |
| Website parts above the first words (header rows, "Leer en español", draft link) | 3 rows, about 290 px | 1 row, about 150 px with the draft tag |
| Call 988 and Call 911 in view, every step, all six | yes | yes |
| Script errors | 0 | 0 |

## Flaws with the feel, ordered by how much they break the "assistant" feeling

### Everyone

1. **Only the first screens talk.** The welcome, Home, setup and the check-in's question speak as Tidelight. As soon
   as a person opens a tool (Hope box, the safety plan, Helping someone, My circle, Places, Privacy), it is a
   website page again: a heading, then two or three paragraphs of explanation before anything to do (Hope box 162
   words, Places 218, Privacy 172 with a 97-word sentence). Four of the six people spend most of their time there.
   Next step, if wanted: give each tool one Tidelight line on top ("Want to add something that helps you keep
   going?") and fold its explanation under "How this works". Those intros are reviewed website words, so this needs
   the reviewer.
2. **Every screen still starts with a row for the draft tag and a row for Back,** about 140 px before the first
   line. Together with the crisis strip and the app bar, the first Tidelight line on a tool screen starts about
   halfway down a small phone. The strip must stay; the draft tag and Back could share one row.
3. **The greeting can sound like a goodbye.** After 10 pm Home says "Good night", which reads as "see you
   tomorrow" from an assistant. Something like "Hi, still up?" or just "Hi" may fit better. A wording question for
   the founders and the reviewer.
4. **"I" and "we" are mixed.** Tidelight now says "I'm Tidelight" and "I'm an app", while older words say "we"
   ("We can make a plan", "We'll gently remind you"). Pick one voice.
5. **An assistant voice raises the "is this a person?" risk.** The welcome says plainly that it is an app, not a
   person or a crisis service, but Home and later screens don't repeat it. A question for the reviewer.

### The child, 11, struggling

6. **The date of birth is still the heaviest moment**: 143 words, the "real date" note, and a page that can't be
   skipped, now phrased as Tidelight asking. It reads more kindly, but it is still a form before any help for a
   child who just said "I'm struggling right now".
7. **The Hope box opens as a form**, with four small radio buttons and 162 words before the first field. An
   assistant would ask one thing: "What's one thing that helps you keep going?"

### The man, 48, struggling

8. **Skip the rest for now worked:** six taps to Home. His Privacy screen is still the long website text.
9. **After the lowest face,** "That sounds really hard." now appears as Tidelight's line inside the support card,
   with Call 988, Text 988 and Call 911 under it. A bubble inside a card looks slightly nested; worth a look on a
   real phone.

### The person of 76, struggling (125% text)

10. **Fixed during this run: the app bar was too wide at 125% text** and the page scrolled sideways on every
    screen. The bar now wraps to a second row when the text is larger; the second run of all six had no sideways
    scrolling.
11. **The bubbles grow tall with larger text**: the three welcome lines take most of the first screen, so the
    doors start below it. Fewer, shorter lines at large text sizes may help.
12. **Ten minutes at a time** still shows about 107 words before it starts.

### The child, 12, helping a friend

13. **Helping someone is the website page**, 145 words on the first screen and 284 after one scroll, with an adult
    instruction ("stay with them … until help comes") in a yellow box. The assistant voice stops exactly where a
    worried child needs it most. "Tell a grown-up you trust" is not offered first.

### The man, 48, helping his son

14. **He went through all seven setup pages** (he didn't skip). They now read as questions from Tidelight, one per
    page, which flowed better than before, but it is still 11 taps.
15. **The parents' section and the reminder** worked as before; both are website text.

### The person of 76, helping someone (125% text)

16. **After a loss is still one of the first tools** on the helping door's Home, as on December 7.

## Checked

- Lint clean; 338 unit tests pass; the word lock shows no reviewed word changed or removed (1,997 reviewed, the new
  lines listed as added since).
- All 62 of the app's browser test files, in desktop Chromium, after fixes found on the way: the app bar wrapping
  at large text and at 320 px wide, the check-in's dawn (its band had been hidden), the reminder tests accepting the
  one quiet-day line, and the crisis test treating each language's Exit address as the same. The crisis check: 598
  passed, no call, text or chat started.
- Six personas before and after, twice after; the second run had no sideways scrolling. Screenshots stayed on the
  computer that ran them.

## What remains

- Both founders and the reviewer decide whether the app should speak as "I", and whether the one line saying it is
  an app is enough.
- Flaw 1 is the big one: the tools still read as website pages.
- Nothing here has run on a real phone or with VoiceOver.

## Fixed the same day, at the founder's request ("Fix the flaws please")

Every reviewed word is unchanged: the lock shows none changed or removed. New lines are drafts for the reviewer.

1. **Tools open with one line from Tidelight**, and their longer explanation folds under "How this works", one tap
   away. Crisis lines stay in view ("You don't have to work through this list…", the Hope box's "not a way to get
   help", My circle's "It isn't a way to get urgent help"). Done for the safety plan, Ten minutes at a time, the
   Hope box, My circle, Privacy (a short summary first; the full description stays open), Helping someone, the
   parents' section, After a loss, For teens, and the Friends and Places tabs. Places keeps its explanation open,
   because it is the consent.
2. **For a child or teen on Helping someone, the first line says to tell a trusted adult right away**: "a grown-up
   … such as a parent, a teacher, or a school counselor" for children, and "an adult you trust … It doesn't have to
   be a parent" for teens. New crisis-related wording: the reviewer's first look.
3. **"Draft for review" shares the row with Back**, or with a tab's title, instead of a row of its own.
4. **After 10 pm Home says "Hi there"**, not "Good night". The old word stays in the file, unused.
5. **One voice:** "I" when Tidelight does something, "we" only for something done together. Three reviewed lines
   still use "we" for Tidelight ("What should we call you?", "So we can suggest the right meditation…", "We'll
   gently remind you to check in."). Changing them needs the reviewer, so they stay.
6. **The date of birth asks first**: the question, the "real date" line, the field, Continue, and "You don't need
   to answer this to get help", with why it's asked under "Why I ask". Still required (open decision 6).
7. **The welcome page asks sooner**: hello, the question, the doors, then one quiet line under them: "I'm an app,
   not a person or a crisis service. Nothing here is required…". At 125% text the doors start about 160 px higher.

Not changed: the Hope box's small radio buttons, Places' long explanation, the 11 setup taps for someone who doesn't
skip, and After a loss as one of the helping door's first tools (a question for the reviewer).

## Third persona run (after the fixes)

All six again, on the build in the preview. No script errors, no sideways scrolling, and Call 988 and Call 911
were in view at every step of every journey. Someone who skips setup reaches Home in 6 taps.

- The age check now has "Yes, that's right" and "No, change the date" on the first screen, because the question
  and field come first.
- Every tool screen the six opened started with Tidelight's line.
- **Found and fixed:** After a loss repeated itself. Tidelight's line ended "There's no right way to grieve", and
  the page's own first line begins "There is no right way to grieve". Tidelight's line is now "I'm so sorry. Take
  this at your own pace."
- Kept in view, after the tests caught them folded: the safety plan's line about where it is kept, and all five
  My circle points. Both were earlier decisions that those lines are never behind a tap; only their openings fold.
- **The Hope box's choices are now full-width rows,** each at least 44 points tall, with the real radio button
  spread over the row, so a tap anywhere on it, the keyboard and screen readers all work. The chosen row is filled
  and ticked, in light and dark.
- Still as before: Helping someone is long once scrolled (it is the website
  page); Places' explanation stays open, as consent; 11 setup taps for those who don't skip.

## Setup in motion, then a thorough six-persona walkthrough of setup (same day, at the founder's request)

**Motion added to first setup** (`app/src/redesign-identity.css`, `app/src/ui/onboarding.js`, `app/src/ui/components.js`):

- Tidelight's lines arrive one after another, each with a small greeting from the leaf; the answers follow (the
  doors, the field, then the button). Going forward, things rise from below; going back, they settle from above.
- A chosen card settles with a small give, and its colors ease in. The progress line fills in as the person moves
  along, and pages already done stay filled.
- The times a person picks arrive one by one when they change. The date of birth's check rises into place.
- "You're all set": a sun rises over the horizon, once, then the words, then Start.
- Home's question and doors arrive in order too, more quickly, after setup and after Exit.
- Nothing moves sideways, nothing loops, and the crisis strip, Exit and the tab bar never move. With the phone's
  Reduce Motion, or Tidelight's own, nothing moves; everything is simply there. The speed follows the person's style
  (Calm or Straightforward).

**The walkthrough.** Each of the six went through every setup page, with choices that fit them: the 11-year-old
typed a name, chose Straightforward and turned reminders on; the man of 48 left his name blank, chose one check-in
a day at 5:30 and 23:30, then "Skip the rest for now"; the person of 76 (125% text) went back a page to check,
allowed location and turned reminders on; the 12-year-old skipped every page but the name; the man helping his son
did it all in Spanish; the person of 76 helping someone chose neither door, with 125% text and Reduce Motion on.
On every page it recorded how long until the main button was fully there, whether it was on the first screen, where
focus was, the smallest control, sideways scrolling, and whether Call 988, Call 911 and Exit were in view, with a
frame mid-motion and one settled.

**First run, five problems, all fixed:**

1. Too slow: about 1.6 seconds before each page's button was fully there (2.2 on the welcome page), about 15
   seconds over a whole setup. Now about 0.9 seconds on average over 53 pages (1.4 on the welcome page, 0.6 in the
   Straightforward style, 0.3 with Reduce Motion). The button can be tapped while it fades in.
2. "Let's go" was below the first screen on the welcome page for all six. It now comes right after the doors, and
   choosing a door brings it into view.
3. At 125% text, Next and Start fell below the first screen on three pages. In setup, Next and Start now stay at the
   bottom of the screen.
4. Focus fell to the top of the page three times: after "Turn on reminders" and "Allow location" (their buttons go
   away) and when "one fewer" reached its limit. Focus now moves to what happened, or to the other button.
5. "Yes, that's right" and "No, change the date" were under 44 points. They are full size now.

**Final run:** no script errors, no requests outside the app, no sideways scrolling, focus never lost, the main
button on the first screen on every page, and Call 988, Call 911 and Exit in view at every step, for all six.
The walkthrough didn't count the reminders the phone stand-in scheduled; the reminder tests cover that.

Not a phone, not real people, and not a screen reader. Motion on a real phone may feel different, especially on an
older one.

## The Friends tab became "My circle" (same day, at the founder's request)

"Friends" made it feel like the app wants people to have followers. The tab, its title, the toolkit's name for it,
"Go to My circle" and the empty-circle line now say "My circle" ("Mi círculo"), in the tab bar on every page. The
section heading "My circle" under the tab's own title is kept for screen readers but not shown twice. The two
reviewed "Friends" words stay in `app/src/text/redesign.en.html`, unused, marked retired, until the reviewer
approves; see [[DECISIONS]].
