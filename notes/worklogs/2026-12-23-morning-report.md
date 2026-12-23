---
aliases: [Morning report, December 23]
---

# Morning report: the night of December 22 to 23, 2026

[[00 START HERE|Back to Start Here]]

Written by Claude for the founders. Everything here is on `app/sim-walk-fixes`, on one computer. **Nothing was pushed, merged,
published, or sent to anyone. Nobody qualified has reviewed anything, and the app has still never run on a real phone.**

**Later that morning,** at one founder's request, all of it was shared as one combined commit on `app/overnight-hardening`, a draft pull request into `app/live-personas`. The commit numbers below are on the founder's computer only. Pull requests 42 and 43 grew from the same version and aren't in what was tested here.

## 1. In short

- **The app is much harder to break than last night.** A team of AI attackers went at a copy of it seven times. What they got
  into was fixed and they were sent back. The last three rounds found nothing serious. The seventh still found five small or medium things, now fixed, so an eighth would probably find something small too.
- **The worst things found, all fixed:**
  - On an iPhone, typing anywhere pushed Call 988, Text 988, Call 911 and Exit off the top of the screen until the keyboard went away.
  - One bad number in a backup file could stop the iPhone app from opening, for good.
  - Answering a hard-place alert after leaving could switch off the alert for the next visit, and after sending the message the app
    could say "Nothing was sent".
  - Restoring a file with nothing in it erased everything.
  - After Quick exit on the website's draft, Back could show what had been typed.
- **Every button on every screen was pressed,** one at a time, in English and Spanish: 3,763 presses, and every one did what it should.
- **What looks different:** little, on purpose. See section 4.
- **Still running this morning:** nothing.

## 2. The improvements that matter most

| Before | Now | Why it matters | Checked | See it |
| --- | --- | --- | --- | --- |
| Typing pushed the crisis strip off the top of an iPhone's screen; on its side, the map covered it | The strip stays put, and what is typed stays in sight | Someone writing about a hard moment is who needs it most | Simulator, upright, on its side, largest text | Settings, tap your name; Location, Add a place |
| With the lock on, a map or share sheet left open sat in front of the lock | It closes when the app is left | Someone else picking up the phone could read it | Simulator | Settings, App lock |
| Two quick taps on Remove took two things | The second tap is let go | A person could lose a journal entry they never chose | Desktop browser | My circle, Journal |
| Anyone holding the open app could turn the lock off | It asks the phone first | The lock was only as good as the moment | Simulator | Settings |
| The app opened, right after an install, with the clock over "Call 988" | Clear from the first moment | It is a new person's first sight of the app | Simulator, frame by frame | Reinstall and open |
| "Here's where I am" sent the saved place, not where the phone was | Asks the phone once, when the alert opens | A friend could have gone to the wrong spot | Desktop browser, code read; **needs a real iPhone** | Location |
| Numbers saved in some ordinary ways called someone else, or nobody | One rule works out what is dialled | A call for help has to reach the right person | Over 100 made-up numbers | My circle, My plan |
| With VoiceOver or a keyboard, some buttons left you at the top of the page again | You go on from what came next | Starting over each time is exhausting | Desktop browser; **needs VoiceOver** | Check in |

## 3. Safety and privacy

- **Delete everything:** "deleted" shows only once the phone's storage, read again, holds none of it. Attacked again tonight: words left on
  screen, reminders on the lock screen, and copies in temporary files were found and now go too.
- **If deleting fails:** the app says so, tries again, and finishes when it next opens. *Limit:* a phone that refuses every write and is
  then closed can't remember the request.
- **Check-ins:** a removed one stays removed; an older save can't undo a newer one; two quick taps make one entry.
- **Reaching help:** Call 988, Text 988, Call 911 and Get Support Now were on screen and usable on every screen, in both languages, on a small
  phone, with the largest text, on its side, offline, and with storage failing. The iPhone's keyboard was the exception, and is fixed (section 2).
  *Limit:* typing with the phone on its side leaves room for one row of the strip, so Exit is a slide of it away. On the two smallest iPhones Call 911 is too.
- **Reminders:** cancelling one can't be undone by an older request. None says anything about mood or crisis.
- **Privacy:** nothing typed leaves the phone unless the person sends it. Two things the privacy screen doesn't say yet: map searches go to
  Apple, and a keyboard from another company can read what is typed on it.
- **Still needed:** the licensed reviewer (first question: where 988 sits after a very low check-in), a lawyer (under-13s, a privacy
  policy, terms), and a fluent Spanish reader (all of it). One page for each is in [[REVIEW-FIRST-PAGE]].

## 4. What looks different

Open these first: **Home** in Spanish on a small phone, **a daily check-in's results**, **My safety plan**, and the app **on its side**.
Before-and-after pictures are on this computer only, in `app/design/after/2026-12-23-overnight/index.html`.

## 5. Test results

All on the final code, `04a2c8c`, unless it says otherwise. No check was weakened, skipped, or given more time to pass.

| What | Passed | Failed | Skipped | Where | Limits |
| --- | --- | --- | --- | --- | --- |
| The app's whole suite (`npm test`), every step | 90 steps | 0 | 0 | Desktop Chromium, with stand-ins for the phone | Not a phone |
| ... of which, small tests of the rules | 476 | 0 | 0 | This Mac | |
| Every control on every screen, pressed one at a time, two languages | 3,763 | 0 | 0 | Desktop Chromium | Calls and texts are read, never opened |
| Random walks, 300 steps each | 180 | 0 | 0 | Desktop Chromium: 40 on the final code, 140 just before the last fixes | |
| The iPhone code for places and alerts | 68 | 0 | 0 | This Mac, with a pretend phone, on `514a14e`; not changed since | |
| The website in Safari's engine | 788 | 0 | 0 | WebKit on this Mac | Not an iPhone |
| The website in Chrome | All but one group | 4, one cause | 0 | Desktop Chrome | The strip takes a little over a third of the height at a few split-screen sizes. Known before tonight |
| Website rules (`check_site.py`) | All | 0 | 0 | This Mac | |

- **iPhone Simulator** (iPhone 17, iOS 27.3): the final build opens on Home in English and Spanish. On builds from earlier in the night: typing, the map, the
  lock, an alert from start to finish, dark mode, on its side, the largest text.
- **Read, not run:** the iPhone's reminders, share sheet and Messages code.
- **Real iPhone: nothing. VoiceOver: nothing. Human review: nothing.** The attackers and checkers were AI agents.

## 6. Faults found

| Severity | What could happen to a person | Cause | Status | Risk left |
| --- | --- | --- | --- | --- |
| Critical | A damaged backup file stops the iPhone app from opening, for good | A number that isn't a number reached the iPhone code | Fixed, `a138fa0` and `910c347` | None known |
| High | Typing anywhere on an iPhone pushes Call 988, Text 988, Call 911 and Exit off the screen; with the phone on its side, the map covers them | An iPhone moves a whole web page up for its keyboard; no desktop test can show it | Fixed, `0da47ef` | Needs a real iPhone, and an iPad's floating keyboard |
| High | An answer to a hard-place alert, given late, silences the next visit's alert | The answer wasn't tied to a visit | Fixed, `ca41ea1` | Needs a real iPhone |
| High | Restore accepts an empty file and erases everything | The file wasn't checked before replacing | Fixed, `820d1fa` | None known |
| High | A small packed file stops the app at every opening | It was unpacked before its size was known | Fixed, `820d1fa` | None known |
| High | On the website's draft, Back after Quick exit shows what was typed | The browser keeps the page | Fixed, `820d1fa` | Safari can still undo one deleted entry |
| High | After sending the alert's message, the page says nothing was sent, and offers to send again | One visit was treated as two alerts | Fixed, `e55efb8` | Needs a real iPhone |
| Medium | A saved number calls another number, or nobody | Extensions, letters and foreign forms were cut or joined | Fixed, `e55efb8` | None known |
| Medium | Deleted words come back with Undo, on lock-screen reminders, or in temporary files | Copies outside the app's own storage | Fixed, `820d1fa` and `e55efb8` | Shake to undo needs a real iPhone |
| Medium | The clock covers "Call 988" the first time the app opens | The page was drawn before the phone gave its measurements | Fixed, `37d2f88` | None known |
| Medium | One very long saved word lets a finger drag the crisis strip off the screen, or freezes the page for a minute | Nothing held the page still sideways; Safari's engine is slow with text that keeps changing direction | Fixed, `952e913` and `4ceda41` | None known |
| Medium | A backup file made on purpose freezes the journal, Call 988 included, for 50 seconds or more | Invisible marks after every letter are slow in Safari's engine | Fixed, `04a2c8c` | Seen on a Mac, not an iPhone |
| Medium | Words typed and not saved are lost when another button on the same screen is used | The screen was drawn again from what was saved | Fixed, `514a14e` | None known |
| Medium | Tapping a small field zooms the page, and the strip can leave the screen | Text under 16 points in a field | Fixed, `4ceda41` | None known |
| Medium | With Read aloud on, changing tab while it reads leaves the tab half changed, and VoiceOver behind | The voice, told to stop, came back into the same step | Fixed, `514a14e` | None known |
| Medium | The hard-place alert may stay silent in Focus or Do Not Disturb | Apple's permission is missing | **Open: a founder adds it** | Stays until then |

All of them, one line each, are in [[worklogs/2026-12-23-claude-overnight|the night's worklog]].

## 7. Commits, all local

| Commit | Time | What |
| --- | --- | --- |
| `b4bf103` | 23:54 | App: nothing private is left on screen or readable after removing, locking, exiting or deleting |
| `a138fa0` | 00:09 | App: with the lock on, nothing the phone opened stays in front of it |
| `1acec32` | 00:09 | Website tools: the WebKit check starts past the welcome screen, like the Chrome one |
| `910c347` | 00:18 | App: what was saved, or comes from a backup file, can't stop or change the app |
| `0059353` | 00:20 | Notes: one page saying who has to review what |
| `aaf43b6` | 00:21 | Notes: two lines about under-13s disagree, a question for the reviewer |
| `34dac07` | 00:36 | App tests: whatever the app saves must be read back just as it was written |
| `5a34f49` | 01:31 | App: focus is never left on nothing, and Reduce animations stops everything that moves |
| `ca41ea1` | 01:50 | App, iPhone side: a late answer can't silence the next alert, and no copy of a chosen backup stays behind |
| `820d1fa` | 02:25 | App and website: the rest of the second attack fixed, and five screens the tests had missed |
| `438a27d` | 02:25 | Notes: the second attack in full, the choices it needed, and one more question about Delete everything |
| `37d2f88` | 02:48 | App: 988 is clear of the clock from the first moment after an install, and the strip reaches both edges on its side |
| `e55efb8` | 03:35 | App and website: the third attack fixed. One visit is one alert, numbers are dialled as written, and Undo can't bring back what was removed |
| `c5853f0` | 03:35 | Notes: the third attack in full, three more decisions for the founders, and where the new pieces are |
| `952e913` | 04:39 | App and website: the fourth attack fixed. The crisis strip can't be dragged off the screen, and no saved text can freeze it |
| `92a3908` | 04:39 | Notes: the fourth attack in full, and one more thing only a real iPhone can settle |
| `4ceda41` | 05:11 | App and website: the fifth attack fixed. No saved word is ever changed, and what looks slow to draw may break anywhere instead |
| `0da47ef` | 05:47 | App: typing on an iPhone no longer pushes the crisis strip off the screen, and the map for a place stays under it |
| `514a14e` | 06:56 | App and website: the sixth attack fixed. Words being typed stay, and nothing left after a deletion tells which door was chosen |
| `860baf2` | 06:56 | Notes: the sixth attack in full, and two more questions for the founders |
| `04a2c8c` | 07:28 | App and website: the seventh attack fixed. No saved writing can freeze the journal, and a restore takes back the old reminders |
| `4fcb4d0` | 07:28 | Notes: the seventh attack, and why there was no eighth |

Each was made after its tests passed. The report itself is one more commit. Left out on purpose: `.claude/`, this computer's own settings.

## 8. What needs you or your partner

**Decide first**

| The question | Choices | Claude's suggestion | Who else |
| --- | --- | --- | --- |
| After a very low check-in, the big Call 988 button is one swipe down (two on a small phone). The strip at the top always has it | Leave it, or move it up | Ask the reviewer this before anything else | Licensed reviewer |
| Should a hard-place alert get through Focus and Do Not Disturb? | Add Apple's "Time Sensitive Notifications" in Xcode (target App, Signing & Capabilities), or leave alerts silent then | Add it: an alert nobody hears does nothing | You, on the Mac |
| The app's icon is the blue placeholder that came with the tools, on the home screen and every notification | Choose one, or have one made | Choose one before anyone else sees the app | Both founders |
| Typing on the two smallest iPhones held sideways hides Call 911 and Exit until the strip is slid | Leave every word, or use a one-row strip there that drops "Need help now?" and "In immediate danger," | Ask the reviewer: it is crisis wording, so Claude left it | Licensed reviewer |
| Two lines about under-13s say different things | Pick one | Wait for the lawyer | Lawyer, reviewer |
| The privacy screen doesn't say that map searches go to Apple, or that another company's keyboard can read what is typed | Add a line for each, and maybe refuse such keyboards | Add both lines | Lawyer |

**Choices Claude made tonight. Tell it if you want any of them changed**

- Turning the app lock off now asks the phone first.
- A backup file never brings back the lock, the age group, watching places, or showing a place's name on the lock screen. Nothing on screen
  says so yet: that needs a new line.
- Undo can't bring back what was removed, so it can't rescue a mistake either.
- Holding down a Hope box photo no longer offers Copy, Share or Save. Photos aren't in the backup file, so the app has no way to get one out.
- The website's Daily check-in asks browsers not to check spelling, because some send the words away to do it.
- When a hard-place alert can only link to the saved place, the message says the same words as when it links to where the phone is.
- Someone with no number the phone can call shows no button and no reason. A line is proposed in [[CONTENT-REVIEW]].

- **Never push `app/sim-walk-fixes` itself:** a test file in its earlier commits held the position of a real place in a city, as made-up data. It is
  open farmland now. The combined commit that was shared leaves the old one out.

**Small things that can wait**

- A letter to myself goes back to what was saved if you leave the screen without tapping Save. The journal keeps what was typed.
- "Save 988 to your contacts" does nothing while the app is locked.
- "Delete everything you shared during this visit?" is the website's line, and reads oddly in the app.
- On the website, Safari's Undo can bring back one deleted entry.
- A message about a hard place stays open over the lock, so the person isn't cut off. It can be read there.
- Another app that knows Tidelight's address can ask the phone whether it is installed ([[LAUNCH-BACKLOG]]).
- On a few split-screen sizes the website's crisis strip takes a little over a third of the height.
- Still open from before: the feeling words, "Location" or "Places", and Exit, which opens the doors and hides nothing.

## 9. What to try yourself on a real iPhone

The steps are in [[IPHONE-VOICEOVER-TEST]]. The five that matter most, about 15 minutes. **Never tap a crisis button.**

1. Open the app and count the seconds until you can read "Call 988" (should be one or two).
2. Pick "Very low" and tap Done: help appears at once.
3. Set the phone to its largest text and look at Home and Check in: everything readable, nothing cut off.
4. Turn on the app lock, leave, come back: nothing you wrote shows before Face ID.
5. Delete everything, close the app, open it: nothing is left.

## 10. What to do next, in order

**Needs people:** 1. The 15-minute iPhone test. 2. The licensed reviewer, starting with 988 after a very low check-in and "After a crisis".
3. Settle section 8 with your partner, before the reviewer reads. 4. A lawyer: under-13s, a privacy policy, who publishes the app.
5. A fluent Spanish reader.

**Engineering:** 6. Try "Places that are hard for me" on a real iPhone with the app closed: only a phone can show whether it works. 7. The
VoiceOver test, and fixing what it finds. 8. Set aside Shortcuts and the Watch app in Xcode, as planned. 9. Put this branch into a pull request so
your partner can see it. 10. Decide about Android: drop it for now, or plan it as its own project.

## 11. The night itself

- **Started** about 10:55 PM, December 22. **Finished** about 7:45 AM, December 23.
- **Usage** could be read all night. The highest was 87% of the five-hour limit, at 5:47 AM. It reset at 6:00 AM, and was at 17% when last read. No paid extra usage
  was on.
- **No automatic restart was needed, set or tried,** so it is still unproven. The session kept running across the reset. The app shortened this long
  conversation as it went, which isn't a restart.
- **Interruptions:** two file edits were stopped by a safety check that couldn't read the command. Nothing was deleted, and the same edits were made another way.
- **Checkpoints** are in the autosave tool's own folder on this Mac. Nothing of Tidelight's is running or scheduled.
- **The Simulator** holds only made-up data.
