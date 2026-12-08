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
