---
aliases: [iPhone and VoiceOver test]
status: ready to use. Nobody has done it yet
---

# Trying the app on a real iPhone, with and without VoiceOver

[[00 START HERE|Back to Start Here]]

Two versions. **Short on time? Do the 15-minute test.** The longer one takes 45 to 60 minutes and can be done another day.
The full engineering list is in `app/TESTING_CHECKLIST.md`. **Nothing in the app has ever run on a real phone:** everything
so far was seen in the iPhone Simulator on a Mac, or in a desktop browser. ★ means only a real phone can show it.

## Rules for both tests

- **Never call, text, or chat with a crisis service.** No step asks you to tap a Call, Text or Chat button. If one opens by
  mistake, tap **Cancel**. Airplane Mode doesn't protect you: a phone may still place a 911 call with it on.
- **Never send a message to a real person.** Where a step opens Messages, look at it and close it without tapping Send.
- **Make everything up:** name, birth date, notes, people. Use the number 555-0100. Nothing real about you or anyone else.
- Don't pay for anything. If Xcode asks for a paid account, stop and write down its message.

**Writing down a problem:** the step number, what you did, what you saw, and English or Spanish. Add a screenshot (side
button and volume up together) if what's on screen is made up. iPhone model and iOS version: ______________________

## Preparation (10 minutes, once)

1. Connect the iPhone to the Mac with a cable. On the phone, tap **Trust**.
2. In `app/`, run `LANG=en_US.UTF-8 npm run sync`, then open `ios/App/App.xcworkspace` in Xcode.
3. At the top of Xcode, choose your iPhone. Under **App**, **Signing & Capabilities**, choose your own team. Don't save
   that change to the project's history.
4. Press **Run**. The phone may ask you to allow yourself under Settings, General, VPN & Device Management, and to turn on
   Developer Mode under Settings, Privacy & Security.
5. Write down how your phone is set now, so you can put it back: text size, VoiceOver, Reduce Motion, language.

# The 15-minute test: the most important things first

| # | Do this | It should | It fails if |
| --- | --- | --- | --- |
| 1 ★ | Open Tidelight and count the seconds until you can read "Call 988". ____ s | Show it in a second or two | It takes more than about 3 seconds, or the screen stays blank |
| 2 | Go through setup with a made-up birth date (13 or older), then **Skip the rest for now** | Land on Home. The line under the button says what you skipped waits in Settings | You get stuck, or something you skipped is asked again at once |
| 3 ★ | Check-in, **Very low**, a short made-up note, then tap **Done** twice, fast | Open the support screen at once, with one new entry under Today | Support is late, two entries appear, or the second tap opens something else |
| 4 ★ | In Settings, turn on the app lock. Open a place's map (Location, add a place). Press the side button, wait a few seconds, and unlock the phone | Show Tidelight's lock screen, with the map gone and the crisis strip on screen | The map, or anything you wrote, can be seen before you unlock Tidelight |
| 5 ★ | Settings, **Delete everything**, and confirm. Then swipe the app away and open it again | Say it's deleted only once it is, and still be empty after opening again | Anything comes back, or "deleted" shows and something is still there |
| 6 ★ | Turn on VoiceOver and swipe right from the top of Home (don't double-tap the first three) | Say Call 988, Text 988, Call 911 and Exit first, each by name | One is silent, is only "button", or can't be reached |

Take a screenshot of steps 3 and 4. **If step 1, 3, 4, 5 or 6 fails, that is worth stopping for.** Send it before testing
anything else.

# The longer test (45 to 60 minutes)

## A. English, ordinary use (10 minutes)

7. [ ] Check in with **Good**. As soon as you pick it, **Done** is on screen without scrolling.
8. [ ] Tap the note field. The keyboard opens, you can see what you type, and the crisis strip stays on screen. Dismiss
   the keyboard: nothing jumps or is lost. Do the same with the phone on its side: Call 988, Text 988 and Call 911 stay at the top.
9. [ ] Do the five-question **Daily check-in**. Skip one question. The end shows a few ideas.
10. [ ] Write a journal entry with two paragraphs and an emoji. Leave, come back, and it is there exactly.
11. [ ] Under Today, tap **Remove** on one check-in twice, fast. Only that one goes.
12. [ ] ★ Press the side button, wait a minute, and come back. Then swipe the app away and open it. Everything you saved is
    there.
13. [ ] Tap **Exit** from the journal. You are back at the two doors. (It doesn't hide Tidelight. That is known, and a
    decision for both founders.)

## B. Your plan and your people (8 minutes)

14. [ ] My safety plan: add a line to two parts, and a made-up person with 555-0100. Open it again: everything is there, and
    Call 988, Text 988 and Call 911 are in part 5.
15. [ ] ★ My circle: add someone with the phone's own contact picker, or cancel it. Cancelling changes nothing.
16. [ ] ★ **Reach someone I trust**, choose the made-up person. Messages opens to that person only, with the words filled
    in. **Don't send it.** Close it, and you are back where you were. The made-up number shows beside the name, just as typed.
17. [ ] ★ Settings, **Make a copy of my data**, tapped twice, fast. One share sheet opens. Close it.

## C. Airplane Mode, and saying no (7 minutes) ★

18. [ ] Turn on Airplane Mode. Close and open Tidelight. Check in, open the plan, start a breathing session. All work.
    Turn Airplane Mode off.
19. [ ] When Tidelight asks for notifications or location, choose **Don't Allow**. It says so once, and doesn't keep asking.
20. [ ] In the phone's own Settings, allow notifications for Tidelight. Set one reminder a few minutes ahead and lock the
    phone. The notification says only "Tidelight" and a plain line, with nothing about mood or crisis.
    Leave it on the lock screen; after part E, look again: it is gone.

## D. The largest text, and less motion (7 minutes)

21. On the phone: Settings, Accessibility, Display & Text Size, **Larger Text**. Turn on Larger Accessibility Sizes and move
    the slider all the way right.
22. [ ] Titles are whole words ("Check in", "Registrarme"), the crisis strip leaves room to read, and **Done** is whole after
    you pick a mood. Get Help is large too, and **Menu** opens a list you can see.
23. [ ] Delete everything: the question and both buttons can be read. Tap the one that keeps everything.
24. Put the text size back. Turn on Settings, Accessibility, Motion, **Reduce Motion**.
25. [ ] Open a few screens and a breathing session. Nothing slides or grows across the screen. Turn it off again.

## E. Delete everything, closed half-way (5 minutes) ★

26. [ ] Add two check-ins, a photo in the Hope box and a line in the plan. Delete everything, and **swipe the app away the
    moment you confirm**. Open it. Either everything is gone within a minute, or everything is still there and the app never
    said it was deleted. Anything in between is a failure: write down exactly what stayed.
27. [ ] If you ever see "Not everything has been deleted yet", take a screenshot. An iPhone isn't expected to show it.

## F. VoiceOver (15 minutes) ★

Settings, Accessibility, Accessibility Shortcut, **VoiceOver**: three quick presses of the side button turn it on and off.
**Swipe right** moves to the next thing, **double-tap** opens it, **three fingers** scroll. Reach the crisis links by swiping
only. **Don't double-tap them.**

28. [ ] Every button on Home says what it does. Write down any that says only "button", or reads a code or a file name.
29. [ ] Check-in: you hear the question, then each mood by name, and "selected" after you choose. Done is easy to reach.
    After **Okay** and Done, it goes on to the thank-you, not to the top of the page.
30. [ ] After **Very low** and Done, VoiceOver lands on the support screen by itself, not at the top of the page.
31. [ ] Delete everything: you hear that it is deleted **once, and only after it is done.**
32. [ ] Open Menu, then a tab. VoiceOver never gets stuck or reads what isn't on screen.
33. [ ] In Spanish, repeat 28 and 31. The voice changes to Spanish. Write down words read with English sounds.

## G. Spanish (5 minutes)

34. [ ] Tap **español**. What you saved is still there. Check in, open the plan and Settings. Write down any English you see.
35. [ ] No button's words are cut off or run together.

# When you finish

- Put the phone back: text size, Reduce Motion, VoiceOver, Airplane Mode, language, and the notification setting.
- Delete the app from the phone.
- Send the step numbers that failed. Steps 1, 3, 4, 5, 6, 26, 30 and 31 matter most.
- Ask someone who uses VoiceOver every day to do part F too. They will notice what we can't.
