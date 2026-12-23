# A night of checking: press everything, attack it, fix it

[[00 START HERE|Back to Start Here]]

- **Date:** the night of December 22 to 23, 2026
- **Owner:** Claude, at one founder's request
- **Branch:** `app/sim-walk-fixes`, on one computer. **Not pushed**, no pull request, nothing published.
- **What was asked:** challenge the deletion and saving work, press every button and fix what doesn't work, and have a team of
  AI agents attack the founders' own app on this computer, fix what they find, and send them back until they find nothing.

## Found and fixed

Each was reproduced first. "Attack" means the AI attackers found it and a second, separate agent confirmed it.

| What could happen | How it was found | Now |
| --- | --- | --- |
| Two quick taps on Remove took two things: the next one moved up under the finger | Test | The second tap in the same spot is let go |
| A backup file with one bad number made the iPhone app close itself at every opening, for good | Attack | Numbers are checked on the page and again in the iPhone code |
| A backup file could freeze the app at every opening, turn the lock off, or change the age group | Attack | What a file holds is cleaned; the lock, the age group and whether places are watched stay as this phone has them |
| With the lock on, a map, share sheet or picker left open stayed in front of the lock screen | Attack | Closed when the app is left. A message about a hard place is left open on purpose |
| Exit did nothing visible while the map was open | Attack | Exit closes the map |
| If the newer screens couldn't start, the older layout opened with no lock | Attack | The older layout has the lock too |
| Turning the lock off didn't ask who was holding the phone | Attack | It asks the phone first |
| An answered place alert kept the place and the names on screen after Exit, the lock, and Delete everything | Attack | Put away by all three |
| Removing a Daily check-in left its feeling and needs saved and on screen | Attack | Both go |
| After Delete everything, words typed but not added stayed on screen | Attack | Every such field is emptied |
| The under-13 page could be walked round with Back and "Skip the rest" | Attack | Every way on ends at that page while the date says under 13 |
| A copy of someone's data could stay in the phone's temporary files | Attack | One folder, emptied at opening, before each file, and by Delete everything |
| The iPhone app wrote each arrival at a hard place in the phone's system log | Attack | Only in test builds |
| **On the public website's draft:** after Quick exit, Back could show a journal entry again | Attack | The page comes back empty. A look at Get Help and Back still keeps it |
| The homepage left a mark naming Tidelight that the next website could read | Attack | The mark says nothing |
| A long word ran off the side of the journal and the lists | Test | It breaks |

### Second attack, on the version with those fixed

24 findings, 4 of them serious, each confirmed by a separate agent.

| What could happen | Now |
| --- | --- |
| **Serious.** Answering a hard-place alert after leaving the place switched off the alert for the next visit | An answer counts only during a visit. Back in the app, an alert that no longer holds is put away |
| The backup file chosen for Restore left an unlocked copy in the phone's temporary files | Removed as soon as it is read, at opening, when locked, and by Delete everything |
| "Here's where I am" always sent the saved place, not where the phone was | The phone is asked once, when the alert opens. The saved place is used if it doesn't answer within two seconds |
| A tap on the widget, or an alert, loaded the check-in page again and wiped what was being typed (English) | The page stays as it is |
| Reminders already on the lock screen, with the person's own words, stayed after Delete everything | Taken back |
| The block on web requests in the iPhone app could be walked round | The class itself is closed before any page opens |
| **Serious.** A small saved file, packed to unfold to hundreds of millions of letters, stopped the app at every opening | Its size is worked out before it is unfolded. What fits is kept; such a backup file is refused |
| **Serious.** Restore accepted a file with nothing usable in it, and so erased everything | Refused, and nothing on the phone changes. So is a file where a part, such as the plan, can't be read |
| Someone in a plan or circle could be named "988", with another number behind the button | The number shows beside the name, and the button says the number |
| A number with letters or an extension was dialled as a different number | One rule works out what is dialled, everywhere |
| A backup file could switch on showing a place's name on the lock screen, or attach a question to the next journal entry | Neither comes from a file |
| Words a reminder must not show got through with invisible or look-alike letters | Seen through |
| **Serious, on the public website's draft.** After Quick exit, Back could show what was typed in the Daily check-in | The fields are emptied before leaving, and a page loaded again comes back empty |
| "Reset onboarding", in the hidden Developer section, took the app lock off | The lock depends on its own setting alone |
| Opened at the journal, the page drew an entry for a moment before the lock | Nothing private is drawn before the lock is up |
| Removed reflections, names, plan lines and check-in notes stayed in hidden parts of the page | Emptied when the screen is left or the thing is removed |
| Read aloud went on speaking words that had just been deleted | The voice stops on that tap |
| "Let them know" garbled a name with a dollar sign in it | Shown as it is |


### Third attack, on the version with those fixed

28 findings, about 20 of them different, 1 serious. A separate agent confirmed all but one, which was wrong. All but one are fixed.

| What could happen | Now |
| --- | --- |
| **Serious.** After "Send my message" on a hard-place notification, the page could say "Nothing was sent" about a message that was sent, and open Messages again by itself | One visit is one alert. What was sent stays said, and Messages opens once |
| With the app closed, "I'm okay" on that notification could be lost, and the other buttons too | Taken from the moment the app starts |
| Each opening of the app during an alert made the phone ring again | It rings once a visit |
| An alert about a place already left still counted down and opened Messages | The phone is asked first, and says so when the person leaves |
| An old tap on "Send" could open Messages at a later visit | The tap counts once, for its own visit |
| Started by the phone after a restart and before the first unlock, the app stopped watching every place | It waits until what was saved can be read |
| "Save 988 to your contacts" did nothing in the app | It opens the phone's share sheet with the card |
| Hidden marks in a name or number could make a button read "Call 988" and call someone else, or show one number and dial another | The marks are taken off, and the number shown is the number dialled |
| Ordinary numbers from abroad, or with a slash, a bracket or *67, were cut short, changed or refused | Dialled as written |
| A very long journal's backup was made and then refused when given back | The app reads its own file before it says it is ready, and the limit has room for the longest journal it keeps |
| One very long line in a backup file froze the Hope box and Your journey | Long words break as they are drawn, and each field has a limit |
| After years of check-ins, each letter typed in the appointment summary froze the page | Only the days asked for are put into words |
| A long name without spaces pushed the page sideways | It wraps |
| The iPhone's Undo, or a shake, could bring back words after Remove, Exit, the lock or Delete everything | The phone is told to forget the typing |
| A Hope box photo added while the phone's clock was ahead survived Delete everything | Deletion no longer goes by the clock |
| On the website, a browser's online writing help could be given what was typed in the Daily check-in | Turned off there, and checked for |
| Once the app is on `main`, the publish step would have stopped every time, a corrected crisis number included | The app is left out of that step, and each pull request now tries it |
| A test tool on a founder's computer took orders from any web page open on it | It takes them only from the person running it |

**Not fixed: getting through Focus.** The hard-place notification asks the phone to show it during Focus or Do Not Disturb, but the
app doesn't have Apple's permission for that, so it may stay silent then. Adding it changes the app's signing, which a founder does in
Xcode, and "Good to know" needs a line about it. In [[CONTENT-REVIEW]] and [[DECISIONS]].

### Fourth attack, on the version with those fixed

13 findings, 12 of them different, none serious. A separate agent confirmed them. All are fixed but one, which is written down below.

| What could happen | Now |
| --- | --- |
| A small backup file made to harm, with letters that turn direction again and again, froze the page on an iPhone for up to 69 seconds, Call 988 included (measured in Safari's engine on a Mac) | Such letters are made to go one way. The same file now holds a tap up for a tenth of a second |
| One very long letter in a name or a journal entry made the page wider than the screen, and one sideways drag took the whole crisis strip off it. Seen in the iPhone Simulator | The page can't slide sideways. Checked there again |
| Words opened to share stayed under every tab, even after the entry was deleted, and could still be sent | They go when the person moves on, or removes what they came from |
| Holding down a Hope box photo and choosing "Save to Photos" would close the app, and its Share could leave a copy of the photo behind | That menu is off, and any such copy is removed |
| Look Up or Translate, left open, stayed in front of the app lock with the chosen words | Taken away as the app is left |
| On the website, a browser's online spell check could be sent what was typed in the Daily check-in | Turned off there, and checked for. In the app the phone checks spelling by itself |
| An answered alert, left open, still named the place after it was removed | It goes with the place. One not yet answered always stays |
| Exit did nothing in the older layout that shows when the newer screens can't start | It starts the page afresh |
| In a long appointment summary the first tap on Share was lost | It counts |
| A file full of future dates made the app lose what was written today, and say it was saved | What is written today is kept |
| A name in a rare right-to-left alphabet could make a button read "Call 9 8 8" and call someone else | The number is shown instead |
| A line break in a contact's number ran two numbers together | The first is dialled |

**Not fixed: another app can ask the phone whether Tidelight is installed,** if it already knows Tidelight's own address. Nothing else is
told. Taking the address away may stop the widget from opening the app, which only a real iPhone can show. In [[LAUNCH-BACKLOG]].

### Fifth attack, on the version with those fixed

9 findings, 6 of them different, none serious. Separate agents confirmed every one. All are fixed. Two of them were made by the
fourth round's own fixes, which is why the attackers were sent back.

| What could happen | Now |
| --- | --- |
| **Made by a fix from the round before:** Hebrew or Arabic typed with dots or commas and no spaces was drawn backwards, saved that way and would have been sent that way | No saved word is changed any more. Only how such text wraps on the screen is |
| No-break spaces, or many short pieces, got round the cure for the frozen page: up to a minute without an answer from Call 988 | About a tenth of a second for each of the attackers' files, in Safari's engine on a Mac |
| With the iPhone's text set to Small, tapping a field could zoom the page and take Call 988 off the screen, with no way to pinch it back. Worked out from how iPhones zoom, not seen on one | Every field has words of 16 px or more, the size at which an iPhone doesn't zoom. No other size changed. In the Simulator with the smallest text, a tap on a field no longer zooms |
| A Hope box photo still coming from iCloud was lost, without a word, if the photo button was tapped again | Each photo is waited for |
| After a restore on a phone that hasn't allowed notifications, two screens said reminders were on when none was set | Both say what is true. The time chosen is kept, and comes back when notifications are allowed |
| On the website, a browser's page translator was handed the feeling chosen in the Daily check-in | Marked not to be translated, like the person's own words |

### Found by pressing with a keyboard, as VoiceOver would

- After Skip or Done in a quick check-in, after "I'm okay" on a place alert, and after changing a place, focus fell to nothing,
  so VoiceOver would start again at the top of the page. It now goes on from what came next.
- "What happens to what you share here" did nothing on the lock screen. It opens there now; it holds nothing the person saved.
- "Reduce animations" in Settings left Tidelight's lines sliding in and the breath before a check-in moving. Both stop now.

### Found by watching the iPhone Simulator, frame by frame

- The first time the app opened after being installed, the phone's clock covered "Call 988" until the app had started, and the
  website's own heading showed for a moment. "Call 988" is clear from the first moment now, and the heading waits out of sight.
- With the phone on its side, the crisis strip's green stopped short of both edges, and "Leer en español" read "Leer enespañol"
  ("Read in English" the same). Both are right now.
- **A hard-place alert, tried from start to finish with a made-up place and a made-up person,** the app closed: the notification came
  after the minute, opened the app on the alert, and "I'm okay" was written down. Tried again in Spanish with the app open, after the fixes below. Nothing was sent. The Simulator has no Messages, and
  its notification buttons couldn't be reached, so both wait for a real iPhone. Three faults in how the alert looked are fixed: its
  lines and boxes touched, an old answer stayed beside the new one, and the answer could land under the tab bar.
- Closing the alert left the person at the bottom of the page, under Support. They go back to where they were.
- A phone that can't watch places said so, and in the line above said places "can be noticed". Only the first shows now.
- A ticked box was the phone's own blue. It is Tidelight's green.
- The clock and battery are light on the dark strip on every iPhone. Before, that was left to the phone, and only the newest system
  does it by itself.

### Found in the Simulator with the phone's keyboard up

Every test runs in a desktop browser, which has no phone keyboard, so none of this showed there. All of it is older than tonight.

- **Typing anywhere pushed the crisis strip off the top of the screen** on an iPhone, until the keyboard went away: Call 988, Text 988,
  Call 911 and Exit were all out of sight. An iPhone moves a web page up by itself to show the field. Now the app gives the page the
  room above the keyboard instead (`MainViewController.swift`, `src/ui/typing.js`), so the strip stays, the tab bar steps aside, and the
  field is brought between the two. Seen upright, on its side and with the largest text. **On its side there is room for one row while
  typing:** the calls and the text show, and Exit is reached by sliding the strip, or by putting the keyboard away. On the two smallest
  iPhones (568 and 667 points wide on their side) Call 911 is on the second row with Exit, and is a slide away too. The website's one-row
  strip would show all of them, but it leaves out "Need help now?" and "In immediate danger,": a choice for the founders and the reviewer.
- **On its side, the map for a place opened over the crisis strip.** It asked for a little more height than there is. It now opens
  under the strip, with the map beside the controls.
- **On the map, the name of a place was squeezed out of sight while it was typed.** The map gives way now, not the field. Done on that
  keyboard did nothing; it puts the keyboard away.
- **When a saved place was changed, how far it reaches wasn't written** until the slider moved.

### Found by the long random walk

- **Read aloud could trip over itself when it was stopped.** A phone that says at once "I stopped" sent the app round in a circle, and
  the step stopped half-way: after changing tab while it read, the new tab wasn't marked, wasn't at its top, VoiceOver was left behind,
  and an open share panel stayed open. A second tap on Read aloud could also be stopped by the voice before it. Both are fixed, and one
  screen's fault can no longer stop a change of screen (`each` in `src/ui/shell.js`). Three of forty walks had met it.

### Sixth attack, on the version with those fixed

Seven findings, none serious. Each was tried again by a second AI agent before it was fixed.

- **Some mixed-direction writing could still freeze a page for half a minute** in Safari's engine: letters beside small raised numbers, or
  beside Arabic digits. The way such text is counted is right now. Ordinary Hebrew and Arabic, dates and times included, are drawn as before.
- **Words typed and not saved yet were lost when another button on the same screen was used:** what helps one person, when another was added
  or removed; today's good things, when an earlier day was removed; an appointment's time, when a note was added. They stay now.
- **After Delete everything, one setting still told which door had been chosen.** Streaks start off for "I'm struggling right now". The
  setting goes back to the usual one, unless the person had set it themselves.
- **A hard-place alert that came while someone was typing, on its side with large text, could end up below the screen.** It is brought back.
- **On the map, Save with no pin said nothing while the name was typed,** and on its side an empty search couldn't be left. Both seen right in
  the Simulator, and VoiceOver is given the message.
- **On the smallest iPhones on their side, Call 911 slides away while typing.** Not changed: see the keyboard part above.

### Seventh attack, two attackers, on the version with those fixed

Five findings, none serious, all fixed. Two were slips in the sixth round's own fixes.

- **A small backup file made on purpose could still freeze the journal,** Call 988 included: letters wrapped in invisible direction marks, or with
  an invisible mark after every letter. Ten such entries held the page for more than 50 seconds in Safari's engine on a Mac. Such writing is
  now laid out a little at a time, in a plainer font, and only near the screen: the same journal opens in 0.02 seconds. Not a letter is changed,
  and ordinary Hebrew, Arabic, Persian and Urdu are drawn as before. *Limit:* pasting 5,000 letters of it into a text box can still take about two
  seconds.
- **After restoring another backup, the earlier reminders stayed on the phone:** the two set for a time, which no screen showed any more, and any
  already on the lock screen. They go now.
- Three good things, left open past midnight, could store a removed day's words again. A person in a restored file kept under an odd name showed
  a line of code in place of what helps them.

**No eighth round was run.** The last round still found something, so another would probably find small things too.

## Checked and found sound

- **Crisis help on every screen**, in both languages and eight conditions (small phone, largest text, on its side, a short
  window, slow or refusing storage, offline): no crisis control missing, off screen, or covered. This was in a desktop browser, where a
  phone's own keyboard can't be tried: see the part just above.
- **Every control on every screen pressed, one at a time:** 3,763 in English and Spanish. Every one does something a person can
  notice.
- **A hundred random walks,** 30,000 steps, on the version with Read aloud fixed: nothing broke, and every check-in that went was one the walk
  had taken away. (The first walks blamed the app for one; the test had looked too soon. Its rule is exact now.)
- **Every screen at nine sizes and five text sizes:** 5,310 looks, nothing cut off or run together.
- **Three years of made-up history** opens in about a quarter of a second in a desktop browser.
- **An hour's worth of moving around** in one opening: memory and timers don't build up.

## Not changed, on purpose

- Where 988 sits after a very low check-in, the feeling words, what Exit does, "Location" and "Places", and all crisis,
  clinical and privacy wording. These wait for people.
- **Keyboards from other companies** can be used in the journal and the plan. Blocking them could shut out someone who needs
  one for a disability or a language. A decision for the founders.
- **What is typed in the map's search goes to Apple**, as in any app with Apple's map. The privacy screen doesn't say so yet. The
  words are for the reviewer: see [[CONTENT-REVIEW]].
