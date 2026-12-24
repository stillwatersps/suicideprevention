# Live persona walks: a pilot with six people

- **Owner:** Claude, at a founder's request. **Date:** December 22, 2026.
- **Branch:** `app/live-personas`, on top of `app/dv-card`. No app or website change. Publishes nothing.

The earlier walks were scripts with a fixed route. Here the AI model chose each tap itself, as a made-up person from
`notes/PERSONAS.md` (branch `notes/test-personas`), seeing only what was on the screen, with pictures of some screens.
`app/tools/live-walk.mjs` is the driver. **These are not real people, not a phone, and not a reviewer.** The model has
also worked on this app, so it isn't a true first-time user. Desktop Chromium at phone and tablet sizes. The clock was
the computer's, not each person's. Call and text taps were caught, and nothing was called, texted or sent.

Walked: Bree (8), Grace (14), Jordan (16), Carmen (25, in Spanish), Danielle (34), and Ruth (5, 150% text).

## Findings, most serious first

1. **The domestic violence card is almost impossible to find in the app** (Danielle). Get Support Now lists "Support
   for some groups": veterans and LGBTQ+ young people only. The Check-in tab has no row for it. The routes are
   recording "Very low" and then "Other ways to reach someone", or Menu, Get Help, and a long page.
2. **The helper's route is slow in an emergency** (Jordan). "I'm struggling right now" shows a "Get help now" button
   at once. "I want to learn or help someone" doesn't. Jordan needed 6 taps and a birth date to reach "Not with them?
   Call 911 where they are", which was exactly what they needed.
3. **"Nothing here is required", then a required birth date** (Bree). The first screen says it; the second won't
   continue without a date.
4. **Setup says skipped steps wait "on Home, under Finish setting up". They're in Settings** since December 20. A
   mistake in that change. English and Spanish.
5. **After "Very low", no feeling word fits** (Bree, Grace, Ruth). The choices are Tired, Stressed, Happy, Focused,
   Anxious and Grateful. Nothing for sad, lonely, numb or grieving. New words need the reviewer.
6. **Setup tells under-13s to use Tidelight "with a parent, carer, or another adult"**, but the app stops them on the
   next screen, as both founders decided. The two contradict each other.
7. **After choosing a mood, nothing in view changes** (Bree, Ruth). The feelings and Done are below the screen.
8. **An empty gray bar** sits above the check-in question (`#tl-flow-horizon`).
9. **"Leer enespañol"**: the space is lost at large text on a wide screen (`.lang-switch a` is inline-flex).
10. **The step count changes** from "1 of 9" to "2 of 10" for the learn or help choice (Jordan, Carmen).
11. **The review notice still mentions "streak messages"**, which are set aside.
12. **A birth date error stays** on screen after a valid date is entered, until Continue.

## Fixed the same day, on `app/live-fixes`

At a founder's request, all 12, in English and Spanish. New words are drafts; replaced words are kept, unused, for the
reviewer.

- **1:** "If a partner is hurting you" on the Check-in tab and in the app's Get Support Now. The first is a screen with
  the Get Help card word for word; the second links to that card, so it works while the app is locked. The website's own
  Get Support Now panel is unchanged.
- **2:** "I want to learn or help someone" shows "Is someone in danger right now? See what to do now" at once. Jordan's
  route went from 6 taps to 2, with no birth date.
- **3, 4, 6, 11:** wording. The first screen says a birth date comes next and is never needed to get help. Setup points
  to Settings. The under-13 line is gone; the stop page says it. The review notice no longer mentions streaks.
- **5:** Sad, Lonely and Numb added. Choosing one is kept with the check-in and changes nothing else.
- **7:** the first mood tapped brings the words into view. On a very small screen, at least the first row.
- **8, 9, 10, 12:** the bar shows only on a finished check-in; the space is back; the step count stays the same; the
  date error clears when the date changes.
- Also: Continue under the birth date now looks like the main button, and "A box at the top of Today" is now "A box in
  the Daily check-in", since nobody in setup has met "Today".

Found and fixed on the way, never shared: trimming the page to stay under 300 KB dropped a closing tag, which hid the
support panel during setup. `test/budget-test.mjs` now checks that every tag on every page closes.
`test/livefix-test.mjs` keeps the fixes in place.

## What worked

- After "Very low": "That sounds really hard", with gentle choices first and 988 below (Bree, Grace, Ruth).
- "Not with them?" is on the first screen of Helping someone (Jordan).
- After a loss opens with "Lo siento mucho. Ve a tu ritmo.", with no crisis tools first (Carmen).
- 988 and 911 stayed in view on every screen walked. No script errors.

## Left

- The reviewer and a fluent Spanish reader check the new words ([[CONTENT-REVIEW]]).
- The other 29 people. Walks by separate agents, who haven't seen the code, would be closer to first-time users.
