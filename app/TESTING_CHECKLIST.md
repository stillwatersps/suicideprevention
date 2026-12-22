# Tidelight app: what to check on a real phone

The redesign has been tried in desktop Chromium with stand-ins for everything a phone does, and
in the iOS Simulator where `PROGRESS.md` says so. **Nothing here has run on a real phone.**
Haptics, sound and the silent switch, speech, notifications, location, and keeping the screen
awake only really work on one. Tick each box on a real iPhone and, if you can, a real Android
phone. Write down the phone and its system version.

**Sound during automated runs:** the browser tests and Simulator checks are muted on purpose (see
`PROGRESS.md`), so no automated run has ever confirmed how the voice guide or the sounds actually
sound. Section 6 on a real phone is the only check of that.

**Safety rule for every step:** never place a call, send a text, start a chat, or submit a form on
a crisis service. Tap a Call or Text link only as far as the phone's dial or message screen, check
the number, and cancel.

To put the app on an iPhone: on a Mac with Xcode, in `app/` run `npm ci`, then
`LANG=en_US.UTF-8 npm run sync`, open `ios/App/App.xcworkspace`, choose your phone, and press Run.

## 1. The safety frame, on every screen

- [ ] On Home, Check-in, Meditate, Location, Friends, Settings, the streak screen, History, the
  builder, and each onboarding page: Call 988, Text 988, Call 911, and Exit are at the top, and
  Get Support Now, the Spanish link, and both "Draft for review" notices are on the screen without
  opening anything.
  *Expected:* all of them, every time. *If not:* note the screen; this blocks everything else.
- [ ] Tap Call 988, Text 988, and Call 911 once each. *Expected:* the dial screen shows 988 or 911,
  the message screen is addressed to 988. Cancel each. *If not:* note what opened.
- [ ] Tap Get Support Now from Home and from the middle of a meditation. *Expected:* the 988 panel
  comes into view; the meditation pauses first.
- [ ] Tap "Leer en español". *Expected:* the same app in Spanish, with the same data. In a Spanish
  crisis line: "llamar al 988 y marcar 2", "enviar AYUDA al 988".
- [ ] Turn the phone's text size to its largest (Settings, Display, Text Size) and reopen the app.
  *Expected:* text grows, nothing is cut off, no sideways scrolling, the crisis strip still shows.
- [ ] Dark mode on, then off. *Expected:* every screen is readable in both.

## 1b. Crisis paths on a real iPhone (added by the launch readiness work)

The automated crisis test (`npm run test:crisis`) reads and measures every crisis control on every
screen, but it can't place a call, open Messages, or leave the app. Only a real iPhone can check
these. **Never let a call connect or a message send: cancel at the phone's own screen.**

- [ ] On Home, tap **Call 988** in the strip. *Expected:* the phone's own call sheet appears,
  showing 988. Tap Cancel. Nothing dials by itself.
- [ ] Tap **text 988** in the strip. *Expected:* Messages opens on a new message to 988, empty.
  Don't type or send. Go back to Tidelight.
- [ ] Tap **call 911** in the strip. *Expected:* the call sheet shows 911. Cancel.
- [ ] Repeat the three taps once in Spanish (the strip reads "Llama al 988", "envía AYUDA al 988",
  "llama al 911"). *Expected:* the same three phone screens.
- [ ] Tap **Get Support Now**, then **Call 988** and **Text 988** in the panel, and the Call 988
  button on the support screen after a very low check-in. *Expected:* the same phone screens.
  Cancel each.
- [ ] Tap **Chat Online** in the panel. *Expected:* Safari opens 988's chat page. Don't start a
  chat. Go back to Tidelight.
- [ ] Turn on Airplane Mode and tap Call 988. *Expected:* the phone still shows its call sheet (the
  phone, not the app, decides what happens next). Cancel, and turn Airplane Mode off.
- [ ] Tap **Exit**. *Expected:* the screen goes blank at once and Safari opens weather.gov. Now
  come back to Tidelight from the app switcher. *Expected:* the app is back, with the crisis strip.
  **It must never stay blank.** Write down which screen it shows.
- [ ] Tap Exit in the middle of a check-in, and again during a meditation. *Expected:* the same.
  Note whether the meditation's sound stops when Safari opens.
- [ ] If the phone has Screen Time or a parent's restrictions that block Safari: tap Exit.
  *Expected:* the screen goes blank. Press Home, then open Tidelight again: it must come back.
  Write down what happened.
- [ ] Lock the phone with Tidelight open, wait a minute, unlock. *Expected:* the strip is there
  and Call 988 works at the first tap.
- [ ] Start a meditation with sound, then tap Call 988. *Expected:* the call sheet appears over
  it. Cancel. Note whether the sound paused.
- [ ] Set the phone's text to its largest size (Settings, Accessibility, Display & Text Size,
  Larger Text, with Larger Accessibility Sizes on). *Expected:* the app's text grows with it, and
  the strip still shows all four controls without covering the whole screen. Write down what you
  see at the very largest size.
- [ ] With VoiceOver on, swipe from the top of Home. *Expected:* Quick exit, Call 988, Text 988,
  and Call 911 are the first things read.

## 1j. Forty features (added from November 16, 2026; none seen on a real phone)

The interactive widget, and the Lock Screen:
- [ ] Add the Tidelight widget (small, then medium) to the Home Screen. Tap "Start here": the widget shows "In
      for 4, out for 6" and a countdown from 1:00, the app does not open, and after a minute it goes back.
- [ ] Settings, "Show a breathing session on the Lock Screen" on. Home, 1-min reset, then lock the phone: the
      Lock Screen shows "Tidelight", "Breathing", and the time left. When the minute ends it goes away.
- [ ] Start it again, pause the session: it goes away. Start it again, close the app from the app switcher:
      note what the Lock Screen shows, then open the app: it goes away.
- [ ] On an iPhone with a Dynamic Island: a small wind picture and the time left, and nothing else.

Comfort settings:
- [ ] Settings, "Always use the dark colors" at midday with the phone in light mode: the app turns dark at
      once, and so does the Get Help page opened from it.
- [ ] "Read aloud button" on, then Grounding, "Read aloud", with the volume up: the phone reads the screen in
      the app's language. Tap again: it stops at once. Start it again and press the side button to lock the
      phone, then use Quick exit: it stops both times.

A backup file:
- [ ] Settings, "Make a backup file": the share sheet opens with a .json file; save it to Files.
- [ ] "Restore from a backup file": the phone's file picker opens; choose that file; the question appears;
      "Replace what is on this phone" restarts the app with the same things in it. Hope box photos are still
      there.
- [ ] On a second phone or simulator with the app freshly installed: restore the file there, and check the
      safety plan, journal, and settings came across.

After a loss:
- [ ] Friends tab, the loss row: the screen reads the same as the After a loss page on the website. It is long;
      scroll to the end and back, and check the crisis strip stays at the top the whole way.

After a crisis:
- [ ] Check-in tab, "After a crisis": read it through once, slowly, as someone just home from a hospital would.
      Write down anything that lands wrong. (This is for a founder, and then a clinician.)

For veterans, and for LGBTQ+ young people:
- [ ] Check-in tab, each of the two rows: the screen shows the same words as that service's entry on the Get
      Help page, and its buttons open the dial or message screen (do not call or send).

For parents and caregivers:
- [ ] Friends tab, "If it's a child or teen": the screen reads the same as that section of the Help Someone
      page, and Back returns to the Friends tab.

For teens:
- [ ] Check-in tab, the teens row: the screen reads the same as the For teens page on the website, and its
      Trevor Project and Crisis Text Line buttons open the dial or message screen (do not call or send).

Support over time:
- [ ] Check-in tab, "Support over time": the FindTreatment.gov link opens outside the app, and the two phone
      numbers open the dial screen (do not place the call).

For my next appointment:
- [ ] Check-in tab, "For my next appointment": add two lines with the phone's keyboard (Return adds one),
      remove one, set a reminder two minutes ahead, lock the phone: the notification says "A reminder you set."
      and nothing about an appointment.

A reminder to check in on someone:
- [ ] Friends tab, the reminder row: set a time two minutes ahead with a made-up name, lock the phone. The
      notification says "Tidelight" and "A reminder you set." and no name. The date and time picker is usable.

The safety plan as a page:
- [ ] Safety plan with a few lines in it, "Make the page": the share sheet opens with a text file. Choose
      Print: the preview shows the whole plan and the 988 and 911 lines. Cancel without printing.
- [ ] Choose "Save to Files" instead, then open the file in Files: it reads the same.

Words for telling someone:
- [ ] Friends tab, "Words for telling someone": tap Copy on a line, open Messages, paste: the words are there
      and nothing was sent. Press and hold a line: the phone offers to copy it.

All tools:
- [ ] Home, "All tools": type "sleep" with the phone's keyboard: one row is left, and the keyboard's Search key
      closes the keyboard. Type "help": Call 988 shows above the results and is not under the keyboard.

My week, in words:
- [ ] Check-in tab, "My week, in words", after a few days of real use: the sentences fit what happened, the
      days are in an order that makes sense, and nothing on it reads as a grade.

Reminders in my own words:
- [ ] Settings, Notifications: turn reminders on, write "Blue door", Save, then "Send a test notification" and
      lock the phone. The notification says "Tidelight" and "Blue door" and nothing else.
- [ ] Write "How is your mood?" and Save: it is refused and the test notification still says "Blue door".

My toolkit:
- [ ] Home, "Choose tools": pin Grounding and Hope box. Back on Home both are buttons; each opens its tool. At
      the phone's largest text size the buttons wrap and none is cut off.

Breathe in a pattern:
- [ ] Meditate tab, "Breathe in a pattern", Box, 1 minute: the circle holds after the breath in and after the
      breath out, and the taps (if on) follow it. Then 4-7-8: the hold is seven counts.

A first week:
- [ ] Meditate tab, "A first week": tick day 1, close the app from the app switcher, open it again: the tick is
      still there. Day 5's button starts the walk; day 7's opens the safety plan, and Back from it goes to the
      Check-in tab (the plan's own tab), not back to the week.

A mindful walk:
- [ ] Meditate tab, "A mindful walk", 5 minutes, sound on, phone in a pocket, walking: four lines are heard, at
      the start, after about 30 seconds, about half way, and at the end. The screen can be locked without the
      session stopping (if it stops, write that down: it has not been tried on a phone).

Being kind to yourself:
- [ ] Check-in tab, "Being kind to yourself": the three exercises read well at the phone's largest text, and
      Call 988 at the end is full size.

Body scan:
- [ ] Meditate tab, "Body scan", 5 minutes, with sound on: three lines are spoken (settle, the scan, come
      back) and the long quiet between them does not feel like the app has stopped.

Another way to see it:
- [ ] Check-in tab, "Another way to see it": type in two fields with the phone's keyboard; the keyboard does
      not cover the field being typed in. Go to another tab and back: the fields are empty.

One small thing for today:
- [ ] Add three things under Rediscover, "Things you'd like to try". Home shows one; "Another one" goes
      through all three; tomorrow it may start on a different one.

Three good things:
- [ ] Check-in tab, "Three good things": write two lines with the phone's keyboard, save, close the app, open
      it. They are there. The next day they are under "Earlier days" and today is empty.

Wind down for sleep:
- [ ] Meditate tab, "Wind down for sleep": tick two steps, start the Sleep session, end it. The app is back
      on the Meditate tab; open the screen again, and nothing is ticked.

Just sound:
- [ ] Each of the four sounds plays through the speaker and through headphones, loops without a click, and
      stops when the session ends or the sound switch is turned off.
- [ ] It keeps playing with the screen locked, and a phone call or another app's audio interrupts it cleanly.

Care near me:
- [ ] The button opens the Maps app (not a web page) with emergency rooms near you, on an iPhone and on an
      Android phone. Coming back, the app is where you left it.
- [ ] A phone set to Spanish searches in Spanish and still finds emergency rooms.

Darker at night:
- [ ] Phone set to light, "Darker at night" on, bed time set to a minute from now: within a minute the app
      turns dark, the crisis strip is easy to read, and Get help (from the menu) is dark too.
- [ ] Set the wake time to a minute from now: the app turns light again.

Ten minutes at a time:
- [ ] Start it and leave the phone alone for two minutes: the step changes by itself, with one soft tap, and
      the screen stays awake.
- [ ] Lock the phone for a minute during a step and unlock it: the clock has moved on by that minute.
- [ ] VoiceOver reads each new step once and does not read the clock every second.

Reach someone I trust (stop at the compose screen; never send):
- [ ] Friends tab, with one person in My circle: "Message (name)" opens Messages addressed to that one person,
      with the words filled in, and nothing is sent until Send. Cancel there returns to the app.
- [ ] On an iPhone and on an Android phone: the recipient and the words are both filled in.
- [ ] A very low quick check-in: "Message someone I trust" is under the crisis buttons.

A letter to myself:
- [ ] Check-in tab, "A letter to myself": write a few lines with the phone's keyboard, with line breaks. Save.
      It reads back the same, and is still there after the app is closed and opened.
- [ ] A very low quick check-in: "Read my letter" is under the crisis buttons, and Back returns to them.
- [ ] VoiceOver reads the letter, and says when it was saved or removed.

## 1i. Faults fixed on November 16, 2026 (seen in the Simulator only)

- [ ] Reminders on, app open: "Send a test notification" shows a banner within a few seconds.
- [ ] Tap a check-in reminder with the app closed, and again with it open: the Check-in tab opens.
- [ ] Places: open a saved place, change only its name, save. Its pin has not moved.
- [ ] The map for a place opens below the crisis strip; Call 988, Text 988, Call 911, and Quick exit can be
      tapped while it is open (stop at the dial or compose screen). Cancel and Save both close it.
- [ ] VoiceOver names the map with words, not "mapLabel".
- [ ] App lock on: leave the app from Get help and come back. The page shows at once.
- [ ] Settings: three check-in times fit inside their panel, and each can be changed with the phone's picker.
- [ ] Phone set to Spanish: the Face ID, Health, and location questions are in Spanish.
- [ ] Phone set to Spanish, app language Spanish: the widget's "My plan" opens the plan.
- [ ] A small phone at the largest text, in Spanish: the whole crisis strip is on screen without scrolling.

## 1h. The iPad layout and the Apple Watch app (added November 15, 2026; neither seen on a real device)

iPad:
- [ ] Upright and on its side: the app's column is in the middle, in line with the tab bar, on every tab.
- [ ] On its side: Quick exit is in a corner of the screen and covers no tab; it still leaves at once.
- [ ] The share sheet and "a copy of my data" open as a popover and can be closed.

Apple Watch (the app has never run; check everything):
- [ ] The app installs with the iPhone app and is named only "Tidelight".
- [ ] Its first screen shows "A minute to breathe" and, under "Need help now?", Call 988, Text 988, and
      "In immediate danger, call 911", without scrolling far, and "Draft for review".
- [ ] **Tap "Call 988" and read the screen. Does the watch ask before dialing, or dial at once? Stop before
      the call connects.** The same for 911. Write down what happens: it decides whether this can ship.
- [ ] Text 988: the watch's Messages opens with 988 as the recipient. In Spanish, AYUDA is filled in. Do not send.
- [ ] A watch away from its iPhone and without its own plan: what does a tap on Call 988 do?
- [ ] The breathing minute: silent, a soft tap at each turn, six breaths, then "Done". Nothing is kept.
- [ ] With Reduce Motion on, the circle fades instead of growing.
- [ ] In Spanish, every word is Spanish.

## 1g. Shortcuts and Apple Health (iPhone only; not seen on a real phone)

Seen in the Simulator on November 15, 2026: the Health sheet, one entry written and removed, and both
shortcuts in the Shortcuts app. Everything below still needs a real phone.

- [ ] Shortcuts app: Tidelight shows "A minute to breathe" and "My plan". Each opens the app at that place.
      With the app lock on, the plan is behind the lock, and a breathing minute does not start behind it.
- [ ] Siri: "Breathe with Tidelight" and "Open my plan in Tidelight" do the same. In Spanish too.
- [ ] Settings in the app: "Add meditations to Apple Health" is off. Turning it on shows the phone's own
      Health sheet, asking only to write Mindful Minutes, with nothing to read.
- [ ] Finish a meditation: the Health app shows it under Mindfulness, from Tidelight, with the right start
      and length. A check-in adds nothing to Health.
- [ ] "Remove Tidelight's entries from Health" empties them; so does Delete everything.
- [ ] Say no on the Health sheet: the switch goes back off and the app says why.
- [ ] An iPad without the Health app: the setting isn't shown.

## 1f. The widget (added November 15, 2026; iPhone, iOS 17 or later)

Never seen on a Home Screen: in the Simulator the app's addresses were tried, but the widget could not be
placed by the automated taps. Please do this by hand.

- [ ] Touch and hold the Home Screen, tap Edit, Add Widget, and find Tidelight. *Expected:* a small widget
  (a leaf, "Tidelight", "A minute to breathe") and a wider one ("Breathe" and "My plan"). Nothing on
  either says anything about you.
- [ ] Add the small one and tap it. *Expected:* Tidelight opens on the one-minute breathing circle, with
  the crisis strip above it.
- [ ] Add the wider one and tap "My plan". *Expected:* Tidelight opens on the safety plan.
- [ ] Turn on the app lock (Settings), leave the app, tap each widget. *Expected:* the lock screen first;
  no breathing starts behind it, and the plan shows only after Face ID.
- [ ] Add the Lock Screen widget (touch and hold the Lock Screen, Customize). *Expected:* a leaf, or
  "Tidelight / A minute to breathe". Decide whether you want the app's name on a Lock Screen at all.
- [ ] Set the phone to Spanish. *Expected:* "Un minuto para respirar", "Respirar", "Mi plan".

### The calm scene (added December 22, 2026; never built or run)

- [ ] Build the app in Xcode. *Expected:* the TidelightWidget target compiles. It was written without Xcode.
- [ ] Add "Calm scene" in small, medium and large. *Expected:* a sky over water, and a "Breathe" button.
- [ ] Touch and hold it, Edit Widget, and try each choice. *Expected:* each opens that place in the app; "Just the
  picture" shows no words and opens Home. With the app lock on, the lock screen comes first.
- [ ] Look at it after 5 AM, 9 AM, 5 PM and 9 PM. *Expected:* four different skies.
- [ ] Turn on VoiceOver, larger text, Spanish, and a tinted Home Screen. *Expected:* the button is read and stays readable.

## 1e. Texting 988 in Spanish (added November 15, 2026). Do this on an iPhone AND an Android phone

- [ ] In Spanish, tap "envía AYUDA al 988" in the strip. *Expected:* Messages opens on a new message,
  **To: 988**, with **AYUDA** typed and not sent. **Do not tap Send.** Close the message.
- [ ] The same from "Texto al 988" in the Support panel and "Enviar AYUDA al 988" on a support screen.
- [ ] In English, tap "text 988". *Expected:* a new message to 988 with nothing typed.
- [ ] If the recipient is anything other than 988 on either phone, tell Claude: the filled-in word must
  come out (`fillInAyuda` in `app/tools/build-redesign.mjs`) before anyone uses the app.

## 1d. The crisis strip at the largest text (added November 15, 2026)

- [ ] Settings, Accessibility, Display & Text Size, Larger Text: turn on Larger Accessibility Sizes and
  drag to the largest. Open Tidelight. *Expected:* the strip shows every word ("Need help now? Call 988
  or text 988. In immediate danger, call 911." and Exit), takes about a third of the screen, and Get
  Support Now is on screen under it. The strip's words are smaller than the rest of the screen's.
- [ ] Tap Call 988, text 988, and call 911 there, as far as the dial or compose screen, then cancel.

## 1c. The tab bar on the website's pages (added November 12, 2026)

- [ ] Open the menu and choose Get Help. *Expected:* the page opens with the same five tabs at the
  bottom, above the phone's home bar, and the crisis strip at the top as before.
- [ ] Scroll to the end of the page. *Expected:* the last line is not hidden behind the tabs.
- [ ] Tap Meditate. *Expected:* the app's Meditate screen, at the top, with Meditate marked.
- [ ] Do the same from Not sure, For teens, and one Spanish page. *Expected:* the tabs are in the
  page's language and open the app in that language.

## 2. First launch and onboarding

- [ ] Delete the app, install it again, open it. *Expected:* the welcome page, in under 2 seconds.
  *If not:* note what opened first (it should not be the website's Home page).
- [ ] Go through: date of birth (can't be skipped), name, check-ins per day, wake and bedtime,
  style, location, notifications, done. *Expected:* Back and a swipe right go back on every page;
  Skip is on every page but welcome, date of birth, and done.
- [ ] On the location page tap "Allow location". *Expected:* the phone's own question, with a
  sentence about a home spot and "Places that are hard for me". Choose "While using". Then "Set
  your home spot" appears and saves.
- [ ] On the notifications page tap "Turn on reminders". *Expected:* the phone's own question.
- [ ] Close the app fully and open it. *Expected:* Home, not onboarding.
- [ ] Do it all again on a fresh install, refusing both permissions. *Expected:* nothing is blocked;
  Home's "Finish setting up" lists what's left.

## 3. Quick check-in

- [ ] Style Straightforward: Home, Check in, tap a face, Done. *Expected:* under 10 seconds, "Logged.
  Nice.", back to Home after 2 seconds, a light tap under your finger at each step.
- [ ] Style Calm (Settings): Check in. *Expected:* one slow breath first (it can be skipped), the
  longer question, slower fades.
- [ ] Choose "Very low". *Expected:* no thanks line. "That sounds really hard." with Call 988, Text
  988, and Call 911, and the screen stays until you leave it. No streak or celebration anywhere.
- [ ] Do the five-question Daily check-in and choose "Sad". *Expected:* a support block with 988 and
  911 at the top of the results.
- [ ] Check-in tab: today's check-ins are listed. Your journey: the calendar marks today.

## 4. Reminders (needs a real phone)

- [ ] Settings, Check-in reminders on, 3 a day. Developer section (tap the version 7 times) lists
  the reminders set. *Expected:* three a day for two weeks, none in the past.
- [ ] "Send a test notification", then lock the phone. *Expected:* within about 5 seconds, a
  notification titled "Tidelight" that says only "A moment to check in, if you'd like." or "Time for
  your check-in." Nothing about mood, crisis, or you. *If nothing shows:* check the phone's
  Settings, Notifications, Tidelight.
- [ ] Wait for a real reminder with the app closed. *Expected:* it arrives near its time (Android
  may be a few minutes late). Tapping it opens the app.
- [ ] Check in, then look at the Developer list. *Expected:* today's next reminder is gone.
- [ ] If you used the older four reminders before this version: *Expected:* the ones that were on
  are now your check-in times.

## 5. Streaks

- [ ] Finish today's check-ins. *Expected:* the streak card on Home goes up at once.
- [ ] Settings, Developer, "Seed fake history", then open the streak screen. *Expected:* a month
  with done days (a filled dot), frozen days (a soft dot with a ring), and rest days (a dashed ring).
  Nothing is red.
- [ ] Settings, Streaks off. *Expected:* no streak card, no milestone, no "new start" card anywhere.
- [ ] Read every streak line. *Expected:* nothing that blames or pressures. Tell the reviewer what
  you felt.
- [ ] Reach a 3-day streak. *Expected:* a quiet card on Home after "Back to home". Nothing bursts.
- [ ] After a very low check-in. *Expected:* support first, with no horizon, no dawn, and no
  celebration; a meditation finished later that day also ends without the dawn.

## 5b. Layout follow-ups

- [ ] Location, with Places turned on. *Expected:* short sections under headings. One "Learn
  more" row, under "Your places", holding only how to add a place. Everything about what is kept,
  who is told, and what is sent is on the page without a tap.
- [ ] Friends. *Expected:* all five My circle points in view, including the one about urgent
  help with 988 and 911. One "Learn more" row, holding only how to share.
- [ ] Tap Get Support Now from any tab. *Expected:* the page stops with "Need to talk to someone
  now?" just below the crisis strip, not hidden under it.
- [ ] Daily check-in, first question. *Expected:* nine feelings as tiles, two across, in the same
  order as before.
- [ ] Set the phone to its largest text. *Expected:* the tab bar shows five icons with no words,
  each easy to tap, and VoiceOver still reads each name.

## 6. Meditation (sound, speech, haptics, and screen need a real phone)

- [ ] Meditate, 1-minute reset, Start. *Expected:* the forest fills the screen under the crisis
  strip; the circle grows for 4, holds 4, shrinks 4, holds 4; a voice speaks the first and last
  line; the phone pulses with the breath.
- [ ] Tap the screen. *Expected:* Pause in the middle, End top left, three switches top right, for
  3 seconds. Each switch turns its own layer off and on mid-session.
- [ ] Pause for a minute, Resume. *Expected:* it carries on from where it stopped.
- [ ] Lock the phone mid-session for 20 seconds, unlock. *Expected:* the session is 20 seconds
  further on, not frozen and not restarted. Note whether sound kept playing while locked.
- [ ] Leave the phone alone during a 3-minute Silent session. *Expected:* the screen stays on.
- [ ] Silent session with the ringer ON and volume up. *Expected:* no sound at all.
- [ ] Deep session with the silent switch ON. *Expected:* no sound (the phone's switch wins).
  With it OFF: ocean sound fades in over 3 seconds, dips while the voice speaks, fades out at the end.
- [ ] Listen to each sound in the builder for a full minute. *Expected:* no click or gap where the
  loop joins. Rain and ocean are stand-ins made in code until real recordings are added.
- [ ] Listen to the voice. *Expected:* the phone's own text-to-speech, slow and calm, in the app's
  language. Note if it sounds wrong or robotic: recordings would replace it.
- [ ] Haptic breathing: a rising pulse on the inhale, one light tick on a hold, a fading pulse and a
  soft tap on the exhale. *If you feel one long buzz:* note the phone; Android can't vary strength.
- [ ] Sleep, 10 minutes. *Expected:* the screen dims, the sound fades over the last 3 minutes, and
  it ends dark with no completion screen. The crisis strip stays lit. A tap shows End.
- [ ] After a session choose "Very low" on "How do you feel now?". *Expected:* 988 and 911 at once.
- [ ] End a session before 60%. *Expected:* no completion screen, and it doesn't count toward today.
- [ ] Reduce Motion on (phone setting or the app's). *Expected:* worlds stop moving and only light
  changes; no sliding, no burst.
- [ ] Watch for stutter during a 10-minute session, and check the battery before and after.

## 7. Suggestions and location

- [ ] At home with a home spot saved, in the afternoon. *Expected:* "Deep session: You're home, take
  your time". Away from home with headphones: "1-minute reset". After 9:30 pm: "Sleep".
- [ ] With location refused. *Expected:* a suggestion still shows; nothing asks again or complains.
- [ ] Phone Settings, Privacy, Location Services, Tidelight. *Expected:* "While Using" unless you
  turned on "Places that are hard for me". The location arrow should not stay on when the app is
  closed, unless that feature is on.

## 8. Builder and presets

- [ ] Build your own: drag the slider end to end. *Expected:* a tick at each minute, a stronger one
  at 5, 10, 15, 20, 25, 30. The big number follows your thumb.
- [ ] Change the world and the situation. *Expected:* the preview changes at once.
- [ ] Save preset. *Expected:* the keyboard opens with a name already filled in.
- [ ] Close the app fully and open it. *Expected:* the preset is on the Meditate tab.
- [ ] Rename, edit, duplicate, delete (it asks first).

## 9. Everything that existed before

- [ ] Journal, Rediscover, Hope box (add words and a photo), Your journey, and Delete everything
  still work from the Check-in tab.
- [ ] Hope box, "Choose a photo from this phone". *Expected on iPhone:* the phone's photo picker
  opens, with a note that Tidelight can only access what you select. No "Take Photo" and no
  permission question. Choosing a photo adds it; closing the picker adds nothing and shows no error.
- [ ] Open the Journal, tap Exit, then open Tidelight again. *Expected:* Home, not the Journal.
  Do the same during a meditation. *Expected:* Home, and the meditation has ended.
- [ ] Location tab: "Places that are hard for me" works as in `notes/LOCATION-ALERT.md`.
- [ ] Friends tab: My circle, and "Send to my circle" from Share (stop at the message screen).
- [ ] Settings: your age group, larger text, and "Enter my date of birth again".
- [ ] Share a journal entry and today's check-ins. *Expected:* the notice first, then the share
  sheet. A check-in's note is never in the shared text.
- [ ] If you had data from the version before: your journal, kept lists, calendar, places, circle,
  and hope box are all still there.

## 9b. Privacy features (added November 14, 2026; the lock needs a real iPhone)

- [ ] Settings, Your data: turn on "Lock the app". *Expected:* the phone asks for Face ID, Touch
  ID, or the passcode once, and the switch stays on. Say no the first time: the switch goes back
  off and a line says why.
- [ ] With the lock on, go to the Home Screen and open the app switcher. *Expected:* Tidelight's
  picture shows nothing you saved. Write down what it does show.
- [ ] Come back to the app. *Expected:* "Tidelight is locked", the phone asks by itself, and the
  crisis strip, Quick exit, and Get Support Now are on screen the whole time. Cancel the phone's
  question, tap Get Support Now, then Call 988 (cancel at the dial screen). *Expected:* each works
  without unlocking.
- [ ] Close the app fully and open it again. *Expected:* locked from the first moment; nothing
  saved flashes on screen first.
- [ ] With the lock on, share something, add a Hope box photo, and pick a contact. *Expected:*
  none of these locks the app while you are still in it.
- [ ] Turn the phone's passcode off in the phone's Settings, then open Tidelight. *Expected:* the
  app opens. Turn the passcode back on afterward.
- [ ] Settings, "Make a copy of my data", then "Save to Files". Open the file. *Expected:* a text
  file with your check-ins, journal, and the rest, readable, with no photos. Then do it again and
  close the share sheet. *Expected:* nothing is said and nothing is saved.
- [ ] Check-in tab, Today: tap Remove on one check-in. *Expected:* that line goes, the others
  stay, and the streak does not change.
- [ ] Settings, About, "Open-source licenses". *Expected:* the notices are readable and nothing
  scrolls sideways at the largest text size.

## 10. With a screen reader

- [ ] VoiceOver (iPhone) or TalkBack (Android) on. Do a check-in, start and end a meditation, and
  change a setting. *Expected:* every control says what it does ("Start 5-minute Silent"), the
  crisis links are reachable first, and nothing traps you.
- [ ] VoiceOver on Your streak: swipe through the calendar. *Expected:* each day says its date,
  and "Done", "Frozen", "Rest day", or "Today" where it applies.
- [ ] VoiceOver on Home: the next check-in card. *Expected:* it reads the words on the card
  ("Next check-in, at …, Start") and then "Start a check-in".
- [ ] Voice Control (Settings, Accessibility, Voice Control): say "Tap Start" on Home, "Tap
  Check-in", and "Tap Call 988" (then cancel). *Expected:* each works by the words on screen.
- [ ] Larger Accessibility Sizes at the middle and the largest setting, in English and Spanish.
  *Expected:* nothing scrolls sideways; the tab bar stays a bar and shows icons only; the crisis
  strip is whole. Write down how much of the page is left under the strip.
- [ ] Reduce Motion, Increase Contrast, Bold Text, and Smart Invert, one at a time. *Expected:*
  nothing unreadable, nothing that moves under Reduce Motion.
- [ ] A hardware keyboard: press Tab from the top of Home. *Expected:* Quick exit, Call 988, Text
  988, Call 911 first; focus never gets stuck.
- [ ] Start a meditation with the voice guide while VoiceOver is on. *Expected:* write down
  whether the two voices talk over each other.

