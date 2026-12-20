# Fewer features: a simpler app, December 20, 2026

Owner: Claude, at one founder's request. Branch: `app/fewer-features`, from `app/hard-moment-simplify` (pull request
40). Not merged; publishes nothing. **A proposal: the other founder and the licensed reviewer haven't agreed.**

The founder agreed with Claude's list of features to cut, except "Places that are hard for me", which they called a
major feature. It stays. They left how to do it to Claude.

## How

Each feature is **set aside, not deleted.** It is hidden everywhere and does nothing, but its code and words stay. One
line in `app/src/core/config.js` brings it back (`shelved: { ... }`, read by `app/src/core/shelf.js`). Nothing a person
saved is removed, and no wording changed. The word lock shows only new lines added.

## What changed

| Change | What a person sees now |
| --- | --- |
| Streaks and streak freezes set aside | No streak card, streak screen, milestones or Streaks switch, even for someone who had streaks on |
| Meditation builder and saved presets set aside | Meditate has no "Your presets" or "Build your own", and no "Save as favorite" after a session. The ready-made sessions and History stay |
| Apple Health set aside | Settings never offers it, and nothing is written to Health |
| Lock Screen breathing session set aside | Settings never offers it |
| One small thing for today set aside | Gone from Home. Its list stays in Reflections (Rediscover) on the Check-in tab |
| One recommendation on Home | Once Make Tidelight yours has picks, they replace "Suggested for you" on Home. The suggestion stays on the Meditate tab |
| "Finish setting up" moved into Settings | Home no longer shows the setup list; Settings does, at the top |
| No double Check in on Simple Home | While the check-in is the one next step, the Check in quick button is hidden |
| Looking back | One row on the Check-in tab, in place of What tends to help, My week in words, and Your journey. The screen gathers those three and My growth, which also stays in My circle beside sharing your week. All tools still finds each one |

**Not done here: Shortcuts and the Apple Watch app.** They live only in the iPhone app's Swift code
(`app/ios/App/App/TidelightShortcuts.swift`, the `TidelightWatch` target), which can't be built or tested in this
container. To set them aside, on a Mac in Xcode: remove the Watch target from the app's build, and stop registering the
app's shortcuts. Then test on a real iPhone.

## Checked

- Unit tests, including the shelf. A new app test, `app/test/fewer-test.mjs`, covers English and Spanish: nothing set
  aside shows even where it was on before, Looking back opens all four, and there is one recommendation.
- Tests that check a shelved feature's own code (streaks, the builder, One small thing, Health, the Lock Screen session)
  bring it back for themselves, so the code stays working while it's set aside.
- Tests that started a check-in from the Check in quick button now use whichever of it and the step card is shown.
- Tests that reached Delete everything through Your journey now go through Looking back.
- Screen-walking tests leave out the two shelved screens.
- The full app suite: 5,848 passed, 0 failed, in 68 files. The style budget rose to 234 KB, with the reason in
  `notes/LAUNCH-READINESS.md`.
- Both 35-persona walks pass: My plan step by step with Is this helping?, and Make Tidelight yours.
- One real bug found and fixed on the way. With "Finish setting up" in Settings, starting the first check-in from it,
  then tapping "Back to Home", landed on Settings. It now starts from Home's first screen.
- One accessibility check failed once under load and passed on its own and in every later full run. It's noted here
  in case it comes back.

## Open

- Both founders: is each cut right, and should any come back before a first release?
- The reviewer: the one new line, "Four ways to look back at what you've recorded. Nothing here is a score, and nothing
  is sent anywhere."
