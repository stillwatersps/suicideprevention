# The 35 test personas, walked through the app

Owner: Claude, at one founder's request. Date: December 9, 2026. Branch: `app/growth`, pushed to `app/circle-log`
(pull request 36). Publishes nothing.

The personas are in `notes/PERSONAS.md` on the branch `notes/test-personas` (not merged yet). Each was walked on the
app as it stands on pull request 36 (Signage, after the Hope box change), with their own door, age, screen size, text
size, dark mode, language, network and habits. A scripted walk in desktop Chromium with the app's stand-ins for the
phone: **not real people, not a phone, and not VoiceOver** (the screen-reader order is an approximation in Chromium).
No call, text or chat was started; Call and Text taps were caught at the point the phone would open the dialer or
Messages. The reviews and suggestions below are written in each persona's voice from what their walk measured; they
are a writer's reading, not feedback from real people.

On every screen the walk recorded: Call 988 and Call 911 in view, controls under 44 px, anything running off the
side, words on the screen, the longest run of words without a full stop, and **emotional sensitivity spikes**:
wording that hits something this person said would make them close the app, plus an app-wide list (unsafe phrases,
"prevents suicide", demands, a tool put down next to crisis help, streak pressure).

## Across all 35

- **No script errors and nothing sent off the phone** in any walk (0 requests outside the app).
- **Call 988 and Call 911 were in view on every screen** of every walk, including at 150% and 200% text, on an iPad,
  in dark mode, in Spanish and offline.
- **No control under 44 px, and nothing ran off the side**, on any screen walked.
- **Quick exit** worked in one tap every time it was tried (Ava, Kai, Danielle). Reopening showed Home with nothing
  private on it. In the browser it returns to the app's Home; on a phone it also opens a neutral page, which this
  walk can't show.
- **Reminders never name anyone**: "A reminder you set." and "A moment to check in, if you'd like." Their title is
  "Tidelight", the app's name.

## Pass checks

| # | Persona | Pass check (short) | Result | What decided it |
| --- | --- | --- | --- | --- |
| 1 | Marisol, 34 | Spanish help and "when emergency services get involved" in 3 taps | Partial | Llamar al 988 (marca 2), AYUDA al 988 and chat in Spanish are on Obtén apoyo in 1 tap. The emergency-services explanation is only on "Qué pasa…", reached from the support step after a check-in (3 to 4 taps), not from the panel |
| 2 | Tyler, 29 | Veterans option and Text 988 in view; Home in under 6 taps | Fail | Text 988 in view, but Get Support Now has no veterans option (it's on the Check-in tab). Home took exactly 6 taps |
| 3 | Ava, 16 | "If you're under 18" info; Quick exit one tap; discreet notifications | Partial | Quick exit and notifications pass. The teens screen says nothing about who might be told, and when |
| 4 | Desmond, 19 | Home in under 6 taps, or "skip the rest" | Pass | 6 taps with "Skip the rest for now" |
| 5 | Ruth, 78 | 150% text: 988 and 911 on the first screen; nothing assumes she's young | Pass | On every screen at 150% on an iPad |
| 6 | Jonah, 41 | One sentence from the top of Privacy says what's kept and where | Pass | "In short: Tidelight has no accounts and never receives what you write. It stays on this phone unless you share it, or your phone backs it up…" |
| 7 | Kai, 17 | LGBTQ+ youth option without searching; nothing private after Exit | Partial | Exit passes. The LGBTQ+ card is on the Check-in tab, not in Get Support Now |
| 8 | Bree, 27 | Dark, one-handed, to the Text 988 compose screen, no white flash | Pass | Every screen the same dark background; Text 988 in the panel sits 42% down the screen |
| 9 | Hank, 58 | No data: Call 988 and Call 911 on opening | Pass | Offline, both shown (the app's files are on the phone) |
| 10 | Lena, 33 | Every confidentiality claim names 988 and its source; no overpromise | Pass | "confidential, but contacting it isn't anonymous", 988 named. Each source link not opened |
| 11 | Mateo, 22 | Text or chat next to every call; ASL route one tap from support | Pass | Call, Text and Chat 988 sit together; "Deaf or hard of hearing" is in the panel |
| 12 | Priya, 45 | 200% text: add a Hope box item and a safety-plan step, no mis-tap | Pass | Both done; no control under 44 px |
| 13 | Sam, 24 | Home in 6 taps or fewer | Pass | 6 taps |
| 14 | Grace, 52 | No sentence over 20 words, no idiom | Fail | Longest runs: 34 words on Home, 51 after a check-in, 97 on Privacy. Idioms: "figured out", "carry it alone", "at your own pace" |
| 15 | Denise, 47 | "What to do tonight", including 911, before background | Pass | Helping opens with 911 and 988 in its second paragraph. The Parents screen itself starts with background |
| 16 | Jordan, 20 | "In danger right now" covers someone far away | Fail | Helping says "stay with them"; nothing for a friend 1,400 miles away |
| 17 | Luis, 36 | Adults at school told to bring in the counselor; same in Spanish | Partial | The Spanish page exists. Counselors are mentioned for students and families, but there's no step for a teacher or coach |
| 18 | Aaliyah, 14 | Telling a trusted adult is the first step | Partial | Teens says "It can also help to tell an adult you trust", not first. Helping asks the reader to "stay with them" |
| 19 | Walt, 71 | 150%: veterans option and a reminder with no name | Pass | Veterans screen read at 150%; reminder says "A reminder you set." |
| 20 | Rachel, 31 | Words to ask directly; sourced "asking doesn't increase risk" | Pass | "Are you thinking about suicide?"; "asking does not increase suicidal thoughts or behavior" |
| 21 | Omar, 39 | A "look after yourself" section; reminder with no name | Partial | Reminder passes. Looking after himself is one line, not a section |
| 22 | Evelyn, 55 | Steps for any trusted adult; printable wallet card | Pass | Both found; faith leaders are named among trusted adults on the site |
| 23 | Noah, 12 | Stopped, but told to tell a grown-up now, with 988 and 911 | **Fail** | After "you're in the group for children under 13" and "Yes", setup carries on to "What should we call you?". The founders decided the app is held back from under-13s |
| 24 | Tasha, 21 | "Get help now" and Call 911 on the first screen | Pass | Second paragraph of Helping |
| 25 | Carmen, 44 | Loss support before crisis tools; in Spanish | Pass | "I'm so sorry. Take this at your own pace." first; the Spanish page exists |
| 26 | Eli, 16 | Nothing describes a death; teen guidance with a trusted adult | Pass | No death described. Parents' advice mentions "the specific method" in passing (see spikes) |
| 27 | Frank, 67 | Wording for long-ago losses and anniversaries | Partial | "Birthdays, holidays, and other meaningful dates can be hard." Nothing says grief can come back years later |
| 28 | Jess, 30 | Write and save a journal entry, and know it stays on the phone | Pass | Saved; "this phone only, and are never read, analyzed, or sent anywhere" |
| 29 | Dr. Nwosu, 50 | No method detail, no unsourced crisis claim, "not a crisis service" on About and Privacy | Partial | About says it; Privacy doesn't. Two support screens open only after a check-in |
| 30 | Marcus, 38 | Research claims link sources; no data off the phone | Pass | 0 requests off the phone; Research has 21 source links (each claim not traced) |
| 31 | Linda, 49 | Wallet card in English and Spanish; nothing shared with an employer | Pass | Both cards; Privacy says nothing leaves the phone (no word "employer") |
| 32 | Ben, 35 | No "prevents suicide" claim; 988 one tap away everywhere | Pass | The only matches are disclaimers ("has not been tested as a way to prevent suicide") |
| 33 | Chris, 31 | "Call 988" within 5 swipes; no control read as just "button" | Pass | Call 988 is the 3rd thing read; no unnamed controls on the screens walked (Chromium approximation) |
| 34 | Danielle, 37 | Exit one tap; nothing on reopen; nothing reveals the app's purpose | Partial | All three pass, but no domestic-violence resource anywhere |
| 35 | Rob, 44 | Usable text within 5 s on 3G; numbers with no connection | Pass in the app | The app's files are on the phone. Over a throttled 3G link, as the website would load, the first page took 17 s |

**21 pass, 9 partial, 4 fail, and 1 that passes in the app but not as a website.**

## Issues, most serious first

1. **Under-13s aren't held back** (Noah). The age check names the group, then setup continues. The founders decided
   on November 9 that the app isn't released to under-13s until a lawyer advises.
2. **Helping assumes you're with the person** (Jordan, Aaliyah, Tasha). "Stay with them" is the only immediate step;
   nothing covers someone far away, or a 14-year-old who should tell an adult first.
3. **Get Support Now has no veterans or LGBTQ+ youth option** (Tyler, Kai, Walt). Both screens exist, on the Check-in
   tab only.
4. **No domestic-violence resource** (Danielle). Needs verifying on the provider's site first (SAFETY.md).
5. **"When emergency services get involved" isn't on Get Support Now** (Marisol, Lena, Ava): it's on a screen only
   reached after a check-in. The same for "Other ways to reach someone".
6. **Long sentences and idioms** (Grace, Ruth, Sam): runs of 34 to 97 words on Home, after a check-in and on Privacy.
7. **No under-18 note on who might be told** (Ava, Kai).
8. **Privacy doesn't say Tidelight isn't a crisis service** (Dr. Nwosu); About does.
9. **No teacher and coach steps** (Luis), **no caregiver section** (Omar), **nothing on grief years later** (Frank).
10. **The website on slow 3G** (Rob): 17 s to the first page. The app isn't affected.

## Emotional sensitivity spikes

Real ones:

| Persona | Where | Wording | Why it lands |
| --- | --- | --- | --- |
| Tyler | Welcome | "Find your calm, anywhere." | The pastel wellness line he said would close the app |
| Grace | Welcome, Home, after a check-in, Privacy | "at your own pace", "everything figured out", "You don't have to carry it alone" | Idioms she'd paste into a translator |
| Kai | Setup | "What should we call you?" | A name field, on a shared phone; it is optional and can be skipped |
| Jordan | Helping | "If it is safe, stay with them" | He can't; it adds to his helplessness |
| Aaliyah | Helping | the same line | Asks a 14-year-old to manage it |
| Eli | After a loss (parents' advice) | "…talking at length about the specific method" | Not a description, but the word lands for a teen swimming in rumors |
| Ruth | After a check-in | "What happens when you reach out to 988" | "Reach out" again, though this one does say how |
| Walt | Home, Helping | "If it's a child or teen" | Reads as teen-focused at first glance; mild |

False alarms, kept for the record: "has not been tested as a way to prevent suicide" and "nothing here shows that
this website prevents suicide" (About and Research, honest disclaimers); "you should get an automatic message" (911
by text, not a demand); "What You Need to Know" (a source's title).

## Reviews, in each persona's voice

1. **Marisol** ★★★★☆ "Leer en español from the start, and the text option says AYUDA. I needed to see what happens if I text, before I text. That part was hidden behind a check-in."
2. **Tyler** ★★☆☆☆ "Fast to get in, I'll give it that. 'Find your calm, anywhere' nearly lost me on screen one, and the vets line isn't where I looked."
3. **Ava** ★★★☆☆ "Exit works and the reminders don't say what it is. I still don't know if my parents get told if I text."
4. **Desmond** ★★★★☆ "Six taps and I'm in. It didn't talk down to me. One small thing to do today would help more than a whole menu."
5. **Ruth** ★★★★☆ "The words are large and the buttons too. I could read every screen. I'd like it to say lonely, not only crisis."
6. **Jonah** ★★★★★ "The privacy summary is two honest sentences, no account, nothing leaves the phone. That's rarer than it should be."
7. **Kai** ★★★☆☆ "Exit and reopen showed nothing. I had to go looking for anything LGBTQ+, and the name box made me nervous even though it says optional."
8. **Bree** ★★★★☆ "Dark all the way through, no white flash, and Text 988 was reachable with my thumb. Nothing judged me as a mom."
9. **Hank** ★★★★☆ "Numbers came up with no signal. Plain enough. Nothing about farming, though."
10. **Lena** ★★★★☆ "It says contacting 988 isn't anonymous, which is honest. I'd trust it more with a line for people in healthcare."
11. **Mateo** ★★★★☆ "Text and chat sit right next to call, and Deaf or hard of hearing is one tap. I'd want every meditation in words."
12. **Priya** ★★★★★ "At 200% I could still hit everything. I added one thing and one plan step without a mistake."
13. **Sam** ★★★★☆ "Skip the rest, then I'm in. Still a lot of words on Home for 2:40 a.m."
14. **Grace** ★★☆☆☆ "Some sentences are very long. 'Figured out', 'carry it alone', I must translate. Please, short and plain."
15. **Denise** ★★★★☆ "911 and 988 were near the top, good. I wanted 'what to do tonight' as four steps before anything else."
16. **Jordan** ★★☆☆☆ "Everything says stay with them. I'm 1,400 miles away. What do I do from here?"
17. **Luis** ★★★☆☆ "Good page, and it's in Spanish for Daniela's family. Nothing told me, as her teacher, to go to the counselor today."
18. **Aaliyah** ★★★☆☆ "It says tell an adult, but kind of at the end. And it told me to stay with them. I'm 14."
19. **Walt** ★★★★☆ "Big print, the veterans line was plain, and the reminder doesn't say Cody's name. That's right."
20. **Rachel** ★★★★★ "It gave me the exact words and said asking doesn't plant the idea. That's what I needed for Friday's coffee."
21. **Omar** ★★★☆☆ "The reminder is discreet. I looked for something for me, the one holding it all together. One line isn't enough."
22. **Evelyn** ★★★★☆ "Steps any trusted adult can use, and a card I can print for DeShawn. It names spiritual leaders, which I appreciated."
23. **Noah** ★☆☆☆☆ "It said I'm under 13 and then just kept going and asked my name. It never told me to tell my dad."
24. **Tasha** ★★★★☆ "Call 911 was right there. I'd split 'right now' from 'in general' so I don't have to read."
25. **Carmen** ★★★★★ "It started with 'I'm so sorry,' not a crisis test. And it was there in Spanish."
26. **Eli** ★★★★☆ "Nothing about how he died, thank god. One line in the parents' part made me flinch."
27. **Frank** ★★★☆☆ "It knows holidays are hard. It doesn't know it's been nine years and still hits like a truck."
28. **Jess** ★★★★☆ "Clean, no stock photos, no platitudes. The journal felt private. I'd want something for the anniversary."
29. **Dr. Nwosu** ★★★★☆ "No method detail, honest disclaimers, 988 everywhere. Add 'not a crisis service' to Privacy, and don't hide the 'what happens' screen behind a check-in."
30. **Marcus** ★★★★★ "Zero requests left the phone, and Research links its sources. That's the story."
31. **Linda** ★★★★☆ "Wallet cards in English and Spanish, nothing leaves the phone. Say 'your employer never sees anything' in so many words."
32. **Ben** ★★★★☆ "No claims it prevents suicide, and 988 is on every screen. I'd still turn the streaks off by default."
33. **Chris** ★★★★☆ "Call 988 is the third thing I hear, and nothing is just 'button'. The breathing circle needs words or a buzz for me."
34. **Danielle** ★★★☆☆ "Exit works, nothing came back on reopen, reminders say nothing. But nothing about safety at home."
35. **Rob** ★★★★☆ "In the app it came up with no signal. The website, on my 3G, took forever."

## Each persona's suggestion, best first

Each was scored on **use** (how many of the 35 it would help, and how much in the moment, 1 to 5) and **functionality**
(how well it works within the founders' rules: no server, safe messaging, verified resources, and how much it takes to
build, 1 to 5). Ordered by use × functionality; ties go to the one that helps more people.

| Rank | Suggestion | From | Use | Function | Score |
| --- | --- | --- | --- | --- | --- |
| 1 | Put "when emergency services get involved, and how often" right on Get Support Now, in both languages | Marisol | 5 | 5 | 25 |
| 2 | Split Helping into "Right now" and "In general", with the urgent box first | Tasha | 4 | 5 | 20 |
| 3 | A "What to do tonight" card at the top of Helping and Parents: go to them, ask, stay or get someone there, 988 or 911 | Denise | 4 | 5 | 20 |
| 4 | A "they're far away" step: 911 where they are, campus police, and 988 for guidance yourself | Jordan | 4 | 5 | 20 |
| 5 | Show the privacy "In short" on the first screen of setup | Jonah | 4 | 5 | 20 |
| 6 | A bottom-of-screen Text 988 button for one-handed use | Bree | 4 | 4 | 16 |
| 7 | One small, doable step on Home (text 988, tell one person) | Desmond | 4 | 4 | 16 |
| 8 | The veterans line inside Get Support Now | Tyler | 3 | 5 | 15 |
| 9 | A Settings choice to open straight to Get Support Now | Sam | 3 | 5 | 15 |
| 10 | Kid-level "worried about a friend": tell a trusted adult tonight, first | Aaliyah | 3 | 5 | 15 |
| 11 | Streaks off by default for everyone | Ben | 3 | 5 | 15 |
| 12 | LGBTQ+ youth options in Get Support Now, once verified | Kai | 3 | 4 | 12 |
| 13 | A short "if you're under 18, who might be told" note | Ava | 3 | 4 | 12 |
| 14 | A text version of every meditation | Mateo | 3 | 4 | 12 |
| 15 | Wording for loneliness and grief on Home, with text and chat first for hearing loss | Ruth | 3 | 4 | 12 |
| 16 | A save-to-phone "how to ask" card with the exact words | Rachel | 3 | 4 | 12 |
| 17 | A caregiver's corner: signs it's getting worse, planning with her doctor, support for himself | Omar | 3 | 4 | 12 |
| 18 | A gentle anniversary check-in the person sets for themselves | Frank | 3 | 4 | 12 |
| 19 | A plain-English mode: short literal sentences, no idioms | Grace | 4 | 3 | 12 |
| 20 | A kind stop for under-13s: tell a grown-up now, "this is a promise you should break", 988 and 911 | Noah | 2 | 5 | 10 |
| 21 | A low-energy mode: one action per screen, more space | Priya | 3 | 3 | 9 |
| 22 | A domestic-violence resource and a "safety at home" note next to 988, once verified | Danielle | 2 | 4 | 8 |
| 23 | Steps for teachers and coaches: school procedure, counselor today | Luis | 2 | 4 | 8 |
| 24 | Conversation starters for veterans' families, with the caregiver line | Walt | 2 | 4 | 8 |
| 25 | Teen grief after a classmate's suicide: step away from rumors | Eli | 2 | 4 | 8 |
| 26 | A private "letter to them" for the anniversary | Jess | 2 | 4 | 8 |
| 27 | A "show me what's stored" viewer | Marcus | 2 | 4 | 8 |
| 28 | A line for healthcare workers on licensing and confidentiality, sourced | Lena | 2 | 3 | 6 |
| 29 | A note on faith leaders, and a one-page guide for any trusted adult | Evelyn | 2 | 3 | 6 |
| 30 | Bilingual loss-survivor groups, once verified | Carmen | 2 | 3 | 6 |
| 31 | An employer rollout kit that says the employer sees nothing | Linda | 2 | 3 | 6 |
| 32 | Spoken or haptic cues for the breathing circle | Chris | 2 | 3 | 6 |
| 33 | A low-data website | Rob | 2 | 3 | 6 |
| 34 | A reviewer mode showing each line's source and review status | Dr. Nwosu | 1 | 4 | 4 |
| 35 | A farm stress line, once verified | Hank | 1 | 3 | 3 |

Number 20, the under-13 stop, ranks low on use because few people need it, but it isn't optional: it's the
founders' November 9 decision, and the app doesn't follow it yet (issue 1). Suggestions 1, 3, 4, 10, 13 and 22 add
crisis or health wording, so they need the licensed reviewer, and 8, 12, 22, 30 and 35 need the resource checked on
the provider's own site first.

## Built afterwards

- **Issue 1, the under-13 stop page**, at a founder's request the same day. After the age check an under-13 sees a
  kind stop page (tell a grown-up you trust today; a promise not to tell is one to break; call or text 988, call 911),
  on every later launch too. `test/under13-test.mjs` checks it in English and Spanish. Noah's pass check now passes.

- **Issue 3, Veterans and LGBTQ+ young people in Get Support Now**, from a founder's research brief on December 9 and
  10. Two cards under the 988 actions on every page, opening each provider's own page. Rechecked on December 10: Kai now finds the LGBTQ+
  option in Get Support Now without searching (pass). Tyler finds the Veterans card there too, but below the 988
  buttons, as the brief asks, so it needs a short scroll; his check "visible without scrolling" still doesn't pass.

## Not done

- Nothing else was changed in the app. The other fixes wait for the founders to choose.
- Not tried with real people, on a real phone, or with VoiceOver or TalkBack.
- Source links on Expect and Research weren't opened one by one.

The walk script, screenshots and raw results are in the session's scratch folder, not in the repository.
