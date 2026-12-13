# Fixes chosen from the proposal, December 10, 2026

Owner: Claude, at one founder's request. Branch: `app/growth`, pushed to `app/circle-log` (pull request 36). Not on
`main`; publishes nothing. The proposal, with five options per issue and each scored by the 35 personas, is the
founder's Claude Doc "Tidelight fixes proposal: 5 options per issue". The founder marked a choice in each row.

## Built

| # | Issue | Built | Where |
| --- | --- | --- | --- |
| 1 | Helping assumed you're with the person | Under the 911 step: "Under 18? Tell an adult near you right now. Not with them? Call 911 where they are, or campus police. You can call or text 988 for advice yourself." The app's Helping screen now puts this urgent box before its other steps | `help-someone/`, `es/ayudar-a-alguien/` (the app copies them) |
| 2 | Veterans card needed a scroll | Both cards moved right under the 988 buttons, and a short row of two links ("Veterans", "LGBTQ+ young people") right under the buttons jumps to them, so small phones see them without scrolling | Get Support Now, all 29 pages |
| 4 | When emergency services get involved | "988 reports that emergency services are involved in fewer than 2% of calls", with a link to What to expect, renamed "What happens when you contact 988" (was "reach out to") | Get Support Now, all 29 pages |
| 5 | Long sentences and idioms | `tools/check_plain.py`, run by `tools/check_site.py`: fails on any new sentence over 25 words or listed idiom, on the pages and in the app's words. The 185 already there are in `tools/plain-known.txt`, which may only shrink. Fixed now: Home's "everything figured out", the doors' "at your own pace", "carry it alone" after a hard check-in, and Privacy's 92-word sentence | website and app |
| 6 | Under-18s didn't know who might be told | A short note under For teens' opening, linking to What stays private | `teens/`, `es/adolescentes/`, and the app's For teens |
| 7 | Privacy didn't say what Tidelight isn't | In "In short", in the founder's words: "Tidelight is a suicide prevention tool, not a crisis service. For help now, call or text 988, or call 911." | app Privacy screen |
| 8 | No steps for teachers and coaches | A section, "If you're a teacher or coach" | Help Someone, and the app's Helping |
| 9 | No caregiver section | A paragraph in "Look after yourself too" for supporting someone for months | Help Someone, and the app's Helping |
| 10 | Nothing on grief years later | "Grief can come back years later, too. That's normal, and help is there then as well." | After a loss, both languages |
| 11 | Website slow on 3G | No change: measured 2.5 to 2.9 s to the Call 988 link on throttled 3G | none |
| 12 | "Find your calm, anywhere." | Removed (option B): the welcome page shows "Tidelight" only | app setup |

## Not built

- **3, the domestic-violence card:** waits for a person, or a later session, to read the hotline's own page. The
  founder allowed `www.thehotline.org` in the network settings, but this session's page reader can't reach it until
  a new container starts.
- **13 and 14:** "Not now", with questions answered in the proposal doc. **15:** both founders still need to decide.

## Wording

All new crisis and health wording is a draft for the licensed reviewer, and all Spanish is an unreviewed AI
translation. The replaced reviewed lines are kept unused, and the word lock still holds them. The emergency-services
sentence says "fewer than 2%" for 988's "fewer than 2 in 100", because the wallet card and safety plan may print only
numbers recorded in `notes/SAFETY.md`.

## Checked

All in desktop Chromium, at phone sizes where stated. Nothing was tried on a real phone, and no call, text or chat
was started.

- `tools/check_site.py` with the new plain-English check, the app's lint, 353 unit tests, the word lock, and the
  review packets rebuilt: all pass.
- The full app suite: 5595 passed, 0 failed, in 65 test files.
- `tools/test_browser.py`: the same 6 failures as before these changes (jump links and the crisis strip's height on
  very small or short screens, on the homepage and Spanish About). None is new.
- Each fix from the point of view of the persona it was for: 19 of 23 checks pass. The four that don't:
  - **Aaliyah, 14, on an iPhone SE-sized screen:** her first screen of Helping already says "If a friend might be in
    danger, tell an adult you trust right away". The new "Not with them? Call 911" box starts at 590 px, just above
    the tab bar, so it needs one short scroll.
  - **Rob, at 200% text:** the same box starts about 1,500 px down. At that text size every screen is long.
  - **Marisol (Spanish, 360 by 740) and Ava (375 by 667):** the "fewer than 2%" line sits below the three 988
    buttons, which fill a small phone's first screen. Moving it above them would push 988 down, so it stays.
- Website on throttled 3G: Call 988 shows in 2.5 to 2.9 s, so issue 11 needed no change.
