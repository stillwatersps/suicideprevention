# Delete everything, and saying so only when it is true

[[00 START HERE|Back to Start Here]]

- **Date:** December 22, 2026
- **Owner:** Claude, at one founder's request
- **Branch:** `app/sim-walk-fixes`, on one computer. **Not pushed**, no pull request, nothing published.
- **Code:** `app/src/core/erase-keys.js`, `erase.js`, `ordered.js`, `device-storage.js`; `app/src/ui/erase.js`; the parts in
  `app.js`, `extras.js`, `redesign.js`, `ui/health.js`. Words in `app/src/text/`, both languages.

## What was wrong

Reproduced first, in both languages, in desktop Chromium with a stand-in for a phone that refuses:

| | Before | After |
| --- | --- | --- |
| The phone refuses to delete | It said "deleted"; the check-in was back after reopening | It says it isn't finished, tries again, and offers a button. "Deleted" was never on screen, checked at every frame |
| An older save still on its way | It said "deleted" before that save had finished | It waits for that save, and nothing comes back |
| The app is closed half-way | What was left came back, with nothing said | It finishes on the next opening, before anything saved is read |
| The day of a very low check-in | Stayed until midnight | Goes with everything else |
| Hope box photos, reminders, the phone's own copy of the places | A failure was ignored | Each has to be gone before it says "deleted" |

Found on the way and fixed: a backup put back while a deletion was unfinished was wiped at the next opening (a test failed
on the build before the fix, and passes now); the general "can't save" notice lay over the deletion message; at large text the message could
be out of sight; at the largest Spanish text on the smallest phone, the calendar's numbers and one link made the page move
sideways (both older than this work).

## Calm afterward, without a trace of why

After any deletion the rest of the day has the quieter greeting and nothing celebrates. To hold that after reopening, the
app keeps that day's date until the next day. It is written after every deletion, so it is the same after a very low day
and a good one; a test compares what is left on the phone after each. **One founder confirmed keeping it on December 22,
2026; the other founder hasn't agreed yet.**

## Checked

- **Every step of `npm test` on the final code: 77 steps, 0 failed,** six at a time rather than in one chain. In it: 396 unit
  tests, crisis 584 checks, accessibility 341, people 192, safety 174, deletion 134, large text 124, saves in order 90,
  privacy 41, network 14. The website check passes. The run before it had 3 failed steps: this work had stopped three screens
  from cancelling their own reminders. The code was fixed; no existing test was changed.
- `test/erase-test.mjs`: a phone that works, refuses, deletes only some, is slow, or never answers; an older save under way;
  deleting again and again; closed half-way; something new written since; photos; reminders; calm afterward; the four age
  groups from 13 up; five sizes of screen and text. Each in English and Spanish, with made-up data.
- **iPhone 17 Simulator (iOS 27.3), in Spanish, then in English on the final build:** a made-up person with a very low
  check-in deleted everything. The answer came up in sight. The phone's storage file, read from outside the app, held no check-in, no note, and no quiet day. A deletion
  set up as cut short finished on opening (Spanish, on a build a few small fixes before the last). A refusing phone can't be staged there.
- **Never on a real phone.** VoiceOver has not been tried. [[IPHONE-VOICEOVER-TEST]] covers both.

## What it can't do

- iPhone storage doesn't report a refused write in every case; reading it back is the best check an app has.
- If the phone refuses every write, and the app is then closed, nothing can remember that a deletion was asked for. The
  person was told it wasn't finished.
- Earlier phone backups keep a copy until the next backup, as the page says.

## Decisions waiting

1. The four new lines, in both languages: [[CONTENT-REVIEW]], "Questions about Delete everything in the app".
2. Keeping the date of a deletion until the next day: one founder said keep it. The other founder and the reviewer still to
   agree.
3. Still open from before, unchanged: where 988 sits after a very low check-in, the feeling words for "Very low",
   "Location" or "Places", and Exit, which opens the doors and doesn't hide the app.

## Next step

One founder does [[IPHONE-VOICEOVER-TEST]] on a real iPhone. Nothing is pushed until a founder says so.
