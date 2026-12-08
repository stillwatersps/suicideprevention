---
type: handoff
owner: Claude Code, at one founder's request
branch: app/circle-log
---

# My growth, reflections with starter ideas, and a walkthrough as someone severely depressed

Date: December 8, 2026. Asked by one founder: a dashboard for members of the circle on tracking growth, counting only
what isn't sensitive ("how often hope box is logged is NOT the same as what is logged"), with the person able to share
exact words if they choose; where the reflections are; starter prompts so reflections don't feel heavy; and a test as
someone severely depressed and sensitive, noting anything that might make them uncomfortable.

## What was built (app only)

**My growth** (`app/src/logic/growth.js`, `app/src/ui/growth.js`, a screen from the My circle tab). With no accounts
or server (Option A), circle members can't look into someone's phone, so the dashboard lives on the person's phone and
they choose to share it:

- Counts for this week and bars for the last four weeks: check-ins (and the days with one), meditations finished (and
  minutes), things added to the Hope box, reflections kept, journal entries, and days with good things noted.
- **Never counted:** moods, feelings, needs, tags, notes, words, places, or the safety plan.
- Most counts come from what was already saved with a date. The Hope box (words and photos) and kept reflections had
  no usable date, so the app now keeps a small tally (`tidelight.activity.v1`): a number per kind per day, for 120 days,
  never the words. An empty reflection isn't counted. Backups include it; Delete everything clears it; the privacy
  screen says so.
- "Share this week with my circle": tick what to include, see the exact message, and Messages opens to the circle; the
  person taps Send. Only kinds with something in them are listed; a quiet week says "A quiet week, and that's okay."
- Calm by design: "There's no goal here and nothing to keep up. A quiet week is fine." No red, no arrows, and an empty
  week reads "Not this week", not a bold zero.
- **Sharing exact words:** journal entries and check-ins can already be shared one at a time with Share. **The Hope box
  can't:** its reviewed wording promises "Share never includes it". Adding Share there needs the reviewer to approve
  new wording first.

**Reflections.** They were in the Check-in tab's "Rediscover" card ("Find your way back"), six questions with a box
each; a founder couldn't find them. The card now says **Reflections, "Gentle questions, with ideas to start"**. Under
each question are three starter ideas, such as "Weekends, because…" or "People have told me I'm…"; tapping one puts its
first words in the box, ready to finish. A line says "Only if you'd like. A few words is plenty, and you can skip any
question." The reviewed words "Rediscover" and "Find your way back" stay in the word file, unused, until the reviewer
approves the new name.

English and Spanish. `app/test/growth-test.mjs` (28 checks) and `app/test/unit/growth.test.mjs`.

## Riley, 34, severely depressed and sensitive: what might hurt

A walkthrough in desktop Chromium at phone size, recording every word on each screen. Not a real person, a phone, or a
screen reader. Ordered by how much it could hurt:

1. **"Good morning" right after "Very low".** Home greets cheerfully moments after the person said they are very low.
   Suggestion: after a very low check-in that day, a plain "Hi. I'm glad you're here."
2. **"0 day streak" on Home**, and a streak screen with "Now 0", a "Best" and a calendar, and "A day counts when you
   finish your check-ins". A zero reads as failing. Suggestion: streaks off by default for the "I'm struggling right now"
   door, or no zero shown.
3. **The date of birth leads with "Please enter your real date of birth. It matters."**, and its fold warns a wrong
   date gives ideas that "may not fit you or be safe for you". A demanding, fear-tinged first ask. Reviewed wording.
4. **After "Very low": "Nobody at Tidelight sees it, so it isn't a way to ask for help."** Honest, but "nobody sees it"
   can sting someone who feels alone. Suggestion: add a way to tell someone in My circle.
5. **Hope box: "why you keep going", with "A reason I keep going" already chosen**, can confront someone who feels they
   have none; the sudden "If you're thinking about suicide" line is needed but abrupt. Suggestion: nothing chosen at
   first. Reviewed wording.
6. **Reflections:** "What's one thing you appreciate about yourself?" and "When was the last time you felt genuinely at
   peace?" can highlight what's lost. Inside the section, its tab still says "Rediscover" and its heading "Finding your
   way back" (the website's words), which doesn't match the new card name.
7. Smaller: "Let's go" on the welcome page is upbeat; Home after a very low check-in shows the same two doors again.

**Fixed during the walkthrough (in the new work):** My growth said "1 check-ins on 1 days"; it now says "1 check-in on
1 day". Zero counts looked like a blank report card; an empty week now reads "Not this week" in a softer weight.

## Checked

- Lint; unit tests (351); the word lock (no reviewed word changed or removed); `app/test/growth-test.mjs`, 28 checks in
  English and Spanish: the starter ideas; the tally holds only counts; this week's numbers and the four-week bars, read
  out; the message has counts and no notes, moods or words; unticking a kind; one tap opens Messages to the circle;
  Delete everything clears the tally; with nobody in the circle the button waits.
- Desktop Chromium only; not a phone.
