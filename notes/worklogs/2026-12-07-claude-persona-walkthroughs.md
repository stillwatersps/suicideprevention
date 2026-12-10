---
type: handoff
owner: Claude Code, at one founder's request
branch: app/circle-log
---

# Six persona walkthroughs of the phone app

Date: December 7, 2026.

**What this is, and isn't.** An AI assistant played six people through the phone app in desktop Chromium at phone
size (390 by 844), with the app's stand-ins for the phone, on `app/circle-log` (pull request 5's branch with the two
doors and the circle sending). It is not a test with real people, not a phone, and not a screen reader. No crisis
service was contacted: call and text links were only measured. [[USER-TEST]] is still the plan for real people.
Each step was recorded with a screenshot and measured: taps so far, words on screen, the longest sentence, the
smallest text, whether Call 988 and Call 911 were in view, small controls, and sideways scrolling. The script and
screenshots stayed on the computer that ran them.

The six: as someone struggling, a child about 11 with ADHD, a man of 48, and a person of 76 (with text at 125%);
then as someone helping a struggling person, a child of 12 worried about a friend, a man of 48 worried about his
son, and a person of 76 (text at 125%).

## What held up in all six

- Call 988, text 988 and call 911 were in view at every step of every journey. No script errors, no sideways
  scrolling.
- After the lowest face ("Very low"), the check-in went straight to "That sounds really hard" with Call 988, Text 988
  and Call 911, for all three people struggling.
- The Home card for each door put the right kind of tools first and never named the door.
- The reminder to check in on someone, for the father, says only "A reminder you set." and never a name.

## Fixed during the walkthroughs

- **Every status line in the app was a 3 px bar with its words cut off**, including "Help is at the top of every
  screen, any time. Get help now" after choosing "I'm struggling right now". The website's welcome screen (pull
  request 23) used unscoped class names (`tl-status`, `tl-center`, `tl-crisis`) that the app uses too. Fixed on pull
  request 5's branch in commit `47caaf7`; `app/test/door-test.mjs` now checks the line is readable, not only present.

## Problems found, for both founders and the reviewer

Ordered by how much they could get in the way of someone in a hard moment.

### Everyone

1. **Setup takes 11 or 12 taps before Home**: the welcome page, the door, three for the date of birth, then seven
   setup pages to skip one by one. The crisis strip stays on screen, but for someone who chose "I'm struggling right
   now", and most of all a child with ADHD, that is a long way to their own tools. A possible change: after that
   door, a "Skip the rest for now" that goes to Home, with the rest left on the "Finish setting up" list.
2. **The welcome headline is "Find your calm, anywhere."**, right above "I'm struggling right now". It reads like a
   meditation app to someone in crisis. A question for the reviewer.
3. **Every screen spends its first 290 px (460 px at 125% text) on the header, Get Support Now, Leer en español,
   Draft for review and Back** before its content. At 125% text the door's tools on Home and the support card's
   buttons after a very low check-in start below the first screen. The strip's Call 988 and Call 911 are still in
   view.
4. **The date of birth is required and can't be skipped**, with about 130 words and a pink "Please enter your real
   date of birth. It matters." Help is on screen and the page says help doesn't need the answer, but it is a heavy
   page for a struggling child, and a wall for a private adult. A question for the reviewer.

### The child, 11, struggling

5. **An under-13 is accepted and goes on.** Both founders decided on November 9 that the app isn't released to
   under-13s until a lawyer advises. The app has no gate; that is fine for a draft, but it must be decided before
   release. The child's pages also assume "the grown-up with you", who may not be there.
6. **The Hope box and the safety plan are reading and typing first**: 162 words on screen before the first field,
   and four small controls (radio buttons under 44 px). For a child with ADHD, a picture-first or one-question-at-a-
   time version may work better.

### The man, 48, struggling

7. **The privacy screen is honest but long**: its longest sentence is 97 words. A short summary at the top, before
   the full list, would help someone deciding whether to trust the app.
8. **Fixed: the share panel opened with its heading behind the pinned crisis strip.** It is the same panel every
   Share button opens, and it used the website's smooth scroll, which a touch stops part-way on a phone. It now
   moves at once to just below the strip (`openShare` in `app/src/app.js`), and `app/test/circle-log-test.mjs`
   checks the heading is in view. On a long panel, "Send to my circle" still starts under the tab bar until the
   person scrolls.
9. **Places that are hard for me explains itself in about 145 words before the switch.** The explanation is the
   consent, so it should stay, but it could come in two short steps.

### The person of 76, struggling (125% text)

10. Problem 3 above is worst here: Get Support Now moves to its own row, and Home's tools and the support card's
    buttons are below the first screen.
11. **Ten minutes at a time shows about 111 words before it starts.**

### The child, 12, helping a friend

12. **The learning door's Home tools are for adults.** "If it's a child or teen" is for parents and caregivers. The
    child's most useful path, telling a trusted adult and the For teens section "If you're worried about a friend",
    isn't offered. The tools for this door could follow the age group, as other parts of the app already do.
13. **Helping someone says "stay with them … until help comes"**: right for an adult, heavy for a child. The page is
    the website's Help Someone page; a question for the reviewer.

### The man, 48, helping his son

14. The parents' section and the reminder worked well. The helping screen is long (it is the website's page) and has
    no short "what to do tonight" at the top.

### The person of 76, helping someone (125% text)

15. **"If you've lost someone to suicide" is one of three tools on the helping door's Home.** For someone helping a
    living person it may be distressing to see first. A question for the reviewer.

## Not the app's fault

- The walkthrough script first tapped "Great" instead of "Very low", because it read the colour swatch's number
  (`data-mood`) instead of the mood (`data-value`). Fixed in the script before the results above.

## Second run, after the places work (December 7, 2026, later the same morning)

At a founder's scheduled request: join the trust circle to Places that are hard for me, finish how the phone
identifies those places and alerts the circle, then run the same six people again.

**What was built.** In Places that are hard for me, a new button, "Add the people in My circle", copies the
circle's people into the people a place alert goes to, in one tap. My circle already had the mirror button. Each
list stays the person's own, and nothing is sent. `app/test/circle-log-test.mjs` checks it in both languages.

**How the phone identifies a place and alerts the circle, as built (iPhone only, never run on a phone):**

1. The person chooses each place on a map; the app suggests none and keeps no list of places of its own.
2. iOS region monitoring watches up to 20 of them (`PlaceWatcher.swift`). The app doesn't read the location
   continuously; the phone reports entering and leaving.
3. On entering, `DwellTracker` schedules a notification for the dwell time (10, 20 or 30 minutes). Leaving
   cancels it. It keeps no history of visits.
4. The notification says only the app's discreet words unless the person chose to show the place on the Lock
   Screen. It offers "I'm okay", send my message, Call 988 and Call 911.
5. Opening it shows the alert screen with Call 988 and Call 911. After a 30-second countdown, or at once on
   "send", Messages opens with the person's message, a map link to the place, and their people filled in.
   **The person still taps Send in Messages**; iOS doesn't let an app send a text on its own. Without Messages,
   the share sheet opens instead.
6. "I'm okay" or sending stops a second alert until the phone leaves the place.

**Not built, for both founders:**
- **Android.** No part of places runs on Android yet. It would use Android's geofencing in the same way, and
  needs a decision and a real Android phone to test. Until then the Android app should say places aren't
  available there.
- **Sending without a tap.** An automatic text would need a server and accounts (open decision 8). Not built,
  as the founders' rules say.

**Results.** All six journeys ran with no script errors. Call 988 and Call 911 were in view at every step.
Fixes on pull request 5's branch since the first run (commit `05d6f84`): the support panel's colours under
signage, the share panel's placement, the iPad column, the website's welcome screen kept out of the app, and the
meditation player in place at once. New for the places step:

16. **Turning on Places that are hard for me shows about 210 words before the first choice** (218 for the man,
    206 at 125% text). Same as problem 9: the explanation is the consent, but it could come in two short steps.
17. **The man and the person of 76 both reached the new button, and it worked**: one tap and their circle's
    person was the alert's person too. Without the button, they would have chosen the same person twice from
    their contacts.
18. The other problems from the first run (1 to 15) are unchanged: setup is still 11 or 12 taps before Home,
    and the privacy screen's longest sentence is still 97 words.

## Finished later the same day

- **Android now says places can't be watched.** The Android app has no places support, so the phone's status
  call failed and the screen showed nothing, which could let someone think their places were watched. It now
  shows the existing line "This phone can't watch places, so nothing can be noticed here." No new words. The
  browser tests can't pretend to be a phone, so this has not run anywhere yet; try it on an Android phone.
- **At the largest text size (331%) nothing scrolls sideways.** One long Spanish word had widened the Support
  grid and My circle's list (pull request 5's branch, commit `460d0dc`).
- **My circle's "Learn more" folds the how-to again,** not the note after it: the new "Send my check-ins"
  section had moved it.
- **Checks:** on GitHub, the website check and the phone app's build and tests pass on both branches. The
  browser test fails only on the known signage problem: on a 250 by 500 screen with text at 75%, Quick exit
  covers a crisis link on the Spanish homepage and the Spanish Help Someone page. That needs the founders'
  choice of where Quick exit goes, so it was not changed.

- **"What happens to what you share here" now has its own screen,** at a founder's request after seeing the
  app on their phone. A row with its heading stands where the card was, under every tab. Words unchanged. A
  proposal in [[DECISIONS]], because it moves privacy words one tap away.

- **Home's highlight** was low and lopsided on a phone; it is now an even band from just under the baseline, checked
  by `app/test/highlight-test.mjs`. A sweep of every screen at three text sizes found nothing else spilling, cut
  off, or off centre. Desktop Chromium, not a phone.

- **The tab bar on the website's pages inside the app** was see-through under signage; now solid (also on pull
  request 5's branch, commit `26d290c`). **The meditation suggestion** now says what the session is and why it was
  picked, in new words for the reviewer.

## Next step

Both founders read this list and choose which to change; the reviewer answers the wording questions (2, 4, 13, 15).
The rest (1, 3, 5, 6, 7, 9 to 12, 14) are design changes for the founders to choose; none was made here.
