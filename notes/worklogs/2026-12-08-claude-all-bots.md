# Every test person on the app, December 8, 2026

Owner: Claude, at one founder's request. Branch: `app/growth`, for pull request 36 (`app/circle-log`).
These are scripted test people in desktop Chrome at phone size, not real users and not a phone
test. They placed no calls, texts or chats on any crisis service. Nobody here is a clinician.

## Who ran

| Person | What they tried | Script errors | Requests outside the app |
| --- | --- | --- | --- |
| Child, 11, ADHD, struggling | Setup, check-in, Hope box, help | 0 | 0 |
| Man, 48, struggling | Setup, plan, journal, meditation | 0 | 0 |
| Older person, 76, struggling | Setup with large text, check-in | 0 | 0 |
| Child, 12, helping a friend | Help someone, what to say | 0 | 0 |
| Man, 48, helping his son | Help someone, My circle | 0 | 0 |
| Older person, 76, helping | Help someone, large text | 0 | 0 |
| Bug hunter, 52, nitpicky | Every screen, odd input, storage | 0 | 0 |
| Riley, severely depressed and sensitive | Setup, very low check-in, reflections, growth | 0 | 0 |
| **New:** Dana, a mother who wants to monitor her teen Jamie (15) | My circle, People I support, My growth, parents' help, Settings, Location | 0 | 0 |
| **New:** Walt, 58, not good with technology, text at 125% | Setup as a supporter, menu, reminders, Exit by mistake | 0 | 0 |
| **New:** a therapist using a client's shared summary | 30-day summary, My growth message | 0 | 0 |

The first eight still pass after the gentle fixes in `13651e5`: none got stuck or went sideways.

## Dana, the mother

Pros
- Jamie's privacy holds. Nothing Jamie writes, feels or saves reaches Dana's phone, and no screen
  offers monitoring, location tracking or a family account.
- What Jamie chose to send arrived as counts only: "My week in Tidelight (how often, not what):
  3 check-ins on 1 day".
- The parents' help is relevant and plain: take it seriously, stay close, 988 and 911.
- People I support let her keep what helps Jamie, in Jamie's words.

Cons
1. **Nothing explains why she can't see Jamie's check-ins, or how to ask.** She searched My circle,
   Settings and Location. A worried parent who finds nothing may think the app is broken or hiding
   something, or press the teen in a way that does harm.
2. **My growth on her phone shows her own numbers,** under People I support, where she expected
   Jamie's. Confusing for a supporter.
3. Location's "Places that are hard for me" reads, to her, like it might be about Jamie. It's about
   the phone's owner only.

Worth fixing: 1 (high: a short, kind note for supporters on what they will and won't see, and how
to ask), 2 (medium: label or move My growth for someone who set up as a supporter). 3 is minor.

## Walt, the father who isn't good with technology

Pros
- People I support was simple: type a name, Save.
- The reminder confirmation is plain: what will happen and when.
- Large text (125%) held: nothing cut off or overlapping in his screens.

Cons
1. **He was walked through all seven self check-in setup pages,** though his son set it up for
   him as a helper. Long and confusing for a supporter.
2. **He tapped Exit by mistake** and landed on the two doors, losing his place. Exit has to be
   instant for safety, so it can't ask first; but coming back could.
3. **The three-line menu means nothing to him.** He didn't know it opens more pages.
4. The date-and-time box for a reminder was fiddly.

Worth fixing: 1 (high), 3 (medium: a word under or beside the icon). 2 only in a way that keeps
Exit instant: never add a step before leaving. 4 is the phone's own control; low.

## The therapist

Pros
- The shared summary is clear, dated, includes the client's own question for the session, and
  says it isn't a medical record.
- Counts in My growth show steady use without exposing what was written.

Cons
1. **30 day-by-day lines and no overview** at the top: hard to read in a 50-minute session.
2. My growth's counts carry no mood, so it can't show whether things are getting better. That's
   by design (moods stay private unless shared), but the summary could offer the mood trend only
   when the client ticks it.

Worth fixing: 1 (high: a few lines at the top, such as days checked in and mood range, built from
what the client already chose to include). 2 only as an opt-in the client controls.

## Not worth fixing now

- Dana's wish to monitor: by design. The app is the struggling person's, and Option A keeps every
  share in their hands. The fix is to explain, not to add monitoring.
- Anything that would slow Quick exit.

## Next

At 3:30 AM Eastern a scheduled message asks Claude to weigh these against the pros, draft five
approaches for each one worth fixing, test each with every test person, and build the best.
