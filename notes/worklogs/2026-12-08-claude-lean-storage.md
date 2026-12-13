---
type: handoff
owner: Claude Code, at one founder's request
branch: app/circle-log
---

# Lean storage on the phone

Date: December 8, 2026. Asked by one founder: "Find a way to store all the data on a person's phone and make it minimal
but still functioning so that it's not a burden on their phone. Don't immediately push this because it might not work."
Built on a local branch, checked with seven personas on both versions, then added to pull request 36 at the founder's
request once nothing differed but size.

## What changed (`app/src/core/compact.js`, `app/src/core/storage.js`)

- The three stores that grow every day are kept in a compact form on the phone: the check-ins (short field names,
  times as base-36 numbers, no empty fields, the app's repeated labels stored once), the calendar (no repeated date,
  no zeros), and the Daily check-in's list of times. Every other store is unchanged.
- Everything above the storage layer, backups included, sees the ordinary form. A value is stored compact only if it
  comes back exactly; otherwise it is stored as it was. Older, full values are read as they are, and are rewritten
  compact once when the app starts.
- **Nothing a person wrote is deleted, cut, or changed.** Notes, journal entries and the rest are kept character for
  character.
- Hope box photos are saved at 1080 pixels on the long edge, down from 1280 (JPEG quality 0.8, from 0.82).
- Why it matters: an iPhone keeps this kind of storage (UserDefaults, through Capacitor Preferences) in memory from
  every launch and is meant for small values.

## Checked

- A heavy simulated year (five check-ins a day for 365 days): 383 KB down to 143 KB, 63% smaller, round-tripping exactly.
- An upgrade from a phone holding a year of older, full data: 220 KB down to 79 KB; the same 365-day streak, journal and
  Your journey; a backup made afterwards holds all 1,095 check-ins in the ordinary form; no errors.
- Unit tests (344, six new in `app/test/unit/compact.test.mjs`: a thousand random check-ins round-trip, odd values are
  kept as they are, a person's words are kept exactly). All 62 browser test files pass.
- Seven personas on the version without and with it (the six, plus a nitpicky man of 52 hunting for bugs): zero
  differing lines in what they saw or did; only the stored sizes differ.
- Tests that read saved values directly now use `readStored()` in `app/test/helpers.mjs`, which understands the form.

## What to know

- An older build of the app couldn't read the compact data. That matters only once the app is released: from then
  on, a change to the form needs a migration that keeps older data readable.
- Desktop Chromium only; not a phone.
