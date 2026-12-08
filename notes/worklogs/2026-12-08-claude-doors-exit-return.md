# Doors first, Exit to the doors, and a gentle return (app), December 8, 2026

- **Owner:** Claude, at one founder's request.
- **Branch:** `app/circle-log` (pull request 36). Not on `main`. Publishes nothing: the app isn't on any store.
- **Status:** a draft. No reviewer, fluent Spanish reader, or second founder has seen it. Not tried on a phone.

## What was asked

Exit takes you to the two doors. The doors are the first thing you see, bigger, and more welcoming: something a
person steps into by choice, not a therapy session. Reminders that aren't overbearing. After a missed day, a
gentle prompt to come back, with the choice to log the day before or leave it blank. The priority is that the
person is alive.

## Decision asked of the founder

Exit exists so someone watching sees nothing about suicide. Claude asked before changing it, offering three
choices. The founder chose "straight to the doors", knowing a watcher would still see Tidelight. Recorded as a
proposal in `notes/DECISIONS.md`, with a question for the reviewer. The public website is unchanged.

## What changed

All in `app/`. Details in `app/CHANGELOG.md`.

- Welcome page and Home: the two doors first, as large cards, with new lines: "We can make a plan with people you
  trust, at your own pace" and "Learn the signs and ways to help, whenever you're ready". "Nothing here is
  required. Choose one, or neither."
- Exit (and Escape twice) in the app: straight to Home's doors; it stops a meditation and closes the menu. The
  app's About, For Teens and check-in privacy note say what Exit does in the app, and that it doesn't hide it.
- Welcome back on Home after a day with no check-in: "Add yesterday" (kept at midday yesterday, counts toward no
  streak) or "Leave it blank". Never says "missed". Support after a very low mood is unchanged.
- Reminders thin out while the app goes unopened, with softer words from day 2.

## Checks

- `node tools/lint.mjs`, unit tests (338 passing, including the new `test/unit/missed.test.mjs`).
- `test/welcome-back-test.mjs` (new, 30 checks) and `test/door-test.mjs` (78) pass.
- `test/crisis-test.mjs`: its Exit checks rewritten for the new Exit; its inventory re-recorded, with the
  only change Exit's link and label. The full app suite's result is in the commit message.
- Desktop Chromium at phone size only. Not a phone.

## Open

- The other founder and the reviewer: keep Exit going to the doors, or keep a way to hide the app?
- A fluent Spanish reader: the new Spanish lines.
- Whether a check-in added for yesterday should count toward a streak. It doesn't now.
