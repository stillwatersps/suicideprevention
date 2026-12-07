---
type: handoff
owner: Claude Code, at one founder's request
branch: site/two-doors and app/two-doors
---

# Two doors: one for someone struggling now, one for learning or helping

Date: December 7, 2026.

**State when written: pushed to two task branches, each with a draft pull request.** Nothing is merged,
nothing is on the public website, no qualified person has reviewed the wording, no fluent reader has
checked the Spanish, and nothing was tried on a real phone.

## What was asked

A clear way, at the start, to tell apart someone trying to learn about suicide prevention and someone
actively fighting thoughts of suicide, with the strategies, circles, location features, and the rest in
the second; two very different pages; and a one-time login. Asked first, the founder chose: both the
website and the app; "one-time login" as a one-time setup kept on the phone, with no account; and the app
remembering the answer with a neutral look. See [[DECISIONS]], December 7, 2026.

## Completed

**Website, `site/two-doors`, from `claude/jolly-mayer-2m6eno` (pull request 5's branch):**

- The homepage keeps 988 and 911 first, then shows two doors, built from the homepage's own cards:
  "I'm struggling right now" and "I want to learn or help someone". The hero's "Not sure what you need?"
  link now jumps to them. Spanish homepage the same.
- `right-now/` and `es/ahora-mismo/`: the 988 panel, then Get Help's own Right now steps and safety plan
  paragraph (word for word), Pathway B's opening, three ideas for the next few minutes from Pathway B's
  list, a link to Not sure, a description of the app's own tools (plan, circle, places, hope box) that says
  the app isn't available, and a link to the other door.
- `learn/` and `es/aprender/`: the 988 panel, a line pointing anyone struggling to the other door, Pathway
  C's heading and opening, and links to existing sections on Research, Help Someone, After a loss, For
  Teens, and the wallet card.
- Every footer links both pages. Added to `sw.js` (VERSION `tidelight-v9`), the publish list in
  `.github/workflows/site.yml`, `tools/make_review_packet.py`, and both About review lists. Review packets
  rebuilt. Notes: [[DECISIONS]], [[CONTENT-REVIEW]] (page rows and "Questions about the two doors"), the
  research brief's tracker (Pathways B and C), [[STATUS]], [[TASKS]].

**App, `app/two-doors`, from `app/forty-features` (pull request 33's branch):**

- The welcome page asks "What brings you here?" with the same two choices, optional: "Let's go" with
  nothing chosen keeps nothing. Choosing "struggling right now" says at once that help is at the top of
  every screen, with a link to the Support panel. No new screen, so the crisis inventory is unchanged.
- The answer is kept as `door` in `tidelight.profile` ("now" or "learn"), read through `cleanDoor` in
  `src/logic/door.js`: anything else stored counts as no door.
- Home shows one card right under the greeting. "Now": My safety plan, My circle, Places that are hard for
  me, Hope box, Ten minutes at a time. "Learn": Helping someone you're worried about, If it's a child or
  teen, If you've lost someone to suicide. The card's title ("Your plan and your people", "Ways to
  understand and help") never names the door.
- Settings, under You: "What Home shows first", with the two choices and Neither. Delete everything clears
  it, because it clears the profile.
- The privacy screen gains one new line about the answer; its reviewed sentence is unchanged.
  `notes/PRIVACY-INVENTORY.md` and `app/CLAUDE.md` updated.
- New words in `src/text/redesign.en.html` and `redesign.es.json`, recorded in
  `test/fixtures/reviewed-strings.json` as added since the reviewed version, waiting for review (no
  reviewed line changed). New tests: `test/unit/door.test.mjs` and `test/door-test.mjs`.

## Checked

Desktop Chromium on Linux only, with the app's stand-ins for the phone. Not a phone, not a screen reader.

- Website: `python3 tools/check_site.py` passed on 25 pages. `tools/test_browser.py` passed every group,
  covering the four new pages. `tools/launch_gate.py` counts all four as needing a clinician's and a fluent
  reader's approval.
- App: lint, 327 unit tests, and `test/door-test.mjs` (78 checks: both languages, dark, largest text,
  damaged stored values, nothing sent) passed. The full `npm test` result is in the pull request.

## Decisions and open questions

- Crisis help never waits for the door: on the website the doors are links under the crisis buttons; in
  the app the crisis strip is above the question and the question can be skipped.
- The website still asks nothing and saves nothing.
- Open, for the reviewer: should a crisis site ask people to choose at all? The door words, the order of
  the struggling page, describing app tools that aren't available, and remembering the answer on a shared
  phone. All listed in [[CONTENT-REVIEW]].
- `app/two-doors` builds on pull request 33, and `site/two-doors` on pull request 5's branch; neither
  includes pull requests 22, 23, or 24, which may conflict on the homepage and the stylesheet.

## Next step

Both founders read the two pages and try the app's welcome page, then the licensed reviewer answers the
questions in [[CONTENT-REVIEW]] before any of it is merged.
