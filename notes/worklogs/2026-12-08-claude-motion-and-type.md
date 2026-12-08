---
type: handoff
owner: Claude Code, at one founder's request
branch: site/motion-and-type
---

# The website: motion and the tide line, from a design review

Date: December 8, 2026. One founder asked for a review of the website "as a professional animator/designer" for
simplicity and uniqueness, then: "Run the design changes in a new pull request." This branch holds the changes that
leave every word, link, crisis panel and page address as it was. It goes into `claude/jolly-mayer-2m6eno` (pull
request 5's branch), so merging it publishes nothing. **Neither founder has agreed to it, and no reviewer has seen it.**

## What changed

- **The welcome screen no longer covers the homepage.** It showed for 1.4 to 2.6 seconds on the first visit. Now the
  page is there at once; on the first page of a visit the eyebrow, headline and opening line settle into place and the
  tide line draws in under the headline. The Call, Text and Chat buttons never move or dim. Nothing plays with reduced
  motion, or on the next page (`assets/loader.js`).
- **Signage's type stays.** The review suggested serif headings; a founder confirmed signage as the design the same
  day, so headings keep signage's bold system type, and the pages' security rules are unchanged.
- **A signature, the tide line:** a short hand-drawn wave under each page's headline and each section's heading
  (`assets/tide.svg`), drawn once as a section comes into view. It replaces the cards' drift while scrolling.
- **No fade between pages, on purpose.** A fade was tried and taken out: while the browser runs one, a tap on Quick
  exit lands on the fade instead of the button, which `tools/test_browser.py` caught. Before that, holding the crisis
  strip still during a fade put the homepage photo on top of Quick exit on wide screens. Quick exit must work at every
  moment, so pages change instantly, as before.
- **Rows answer a touch:** the arrow moves a little and an edge in the tide color fills in.
- **A fold's + turns as it opens.** The fold itself opens at once: an eased height was tried and taken out, because its links sat on top of the next ones while it moved, and Quick exit covered the last of them (511 new layout failures in `tools/test_browser.py`, none after).
- Offline copy (`sw.js`) gains the tide line; its version is now v10.

## Left for the reviewer and both founders (from the same review)

- One help area per page instead of three: the full 988 panel on the homepage and Get Help only, one line elsewhere.
- One way in on the homepage, instead of two lists of paths.
- Folding the 988 small print, a smaller draft label, an "On this page" button on long pages, and replacing the
  photo with a drawn horizon. With signage chosen, the phone app's own look (paper and ink) differs from the website's;
  whether the app moves to signage is for both founders.

## Checked

- `python3 tools/check_site.py`: all checks passed.
- `python3 tools/test_browser.py`: 6 failures, the same 6 as on the branch before this change (the full crisis
  strip on a few small sizes of the homepage and the Spanish About page, and two jump links stopping behind it).
  Its welcome test was rewritten for the arrival. Card motion is inside the reduced-motion guard, so the
  reduced-motion test passes.
- Review packets rebuilt. Desktop Chromium and phone-size emulation only; not a real phone, and not WebKit.
