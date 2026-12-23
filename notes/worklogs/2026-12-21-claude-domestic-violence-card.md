# Domestic violence card (issue 3)

- **Owner:** Claude, at a founder's request.
- **Branch:** `app/dv-card`, on top of `app/fewer-features` (pull request 41). Publishes nothing.
- **Date:** December 21, 2026.

## What changed

- `get-help/index.html` and `es/obtener-ayuda/index.html`: a National Domestic Violence Hotline card in
  "Other ways to reach someone", between Crisis Text Line and 911. Call 1-800-799-7233 and Text START to
  88788, a short "If someone may check your phone" note, and "In an emergency, call 911". No chat link.
- The app shows that section word for word, so its "Other ways to reach someone" screen has the card too.
- `notes/SAFETY.md`: a row for the Hotline, with the six pages read.
- `app/tools/build-redesign.mjs`: the card pushed the Spanish app page 42 bytes past its 300 KB limit. The
  build now leaves the source's notes for editors (`<!-- ... -->`, about 2.5 KB) out of the app's two big pages.
  They stay in `app/src/text/` and on the website. The Spanish page is now 297.5 KB.
- `notes/CONTENT-REVIEW.md`: six questions for the reviewer, under the November 7 audit's questions.

## Decisions (a founder's, December 21)

- Call and Text buttons, not only a link.
- espanol.thehotline.org allowed in this project's network settings, so the Spanish card is from the
  Hotline's Spanish pages.
- The teen dating abuse helpline waits for the reviewer.
- A short safety note, from the Hotline's Internet Safety and What to Expect pages.

## Sources, read December 21, 2026

- https://www.thehotline.org/get-help/ and the home page: the number, START to 88788, "Msg & data rates may
  apply", "Free. Confidential. 24/7."
- https://www.thehotline.org/what-to-expect-when-you-contact-us/: contact when the partner isn't around,
  delete the number afterward, more than 290 languages through an interpreter.
- https://www.thehotline.org/plan-for-safety/internet-safety/: phone use can be monitored; call and text
  history can be retrieved.
- https://espanol.thehotline.org/, /que-esperar/, /plan-de-seguridad/internet/: the same in Spanish, with
  the same number and START.

Nothing was called, texted, or chatted.

## Checked

- `python3 tools/check_site.py` passes. Four long sentences were split to pass the plain-language check.
- The app's lint, unit tests, and word lock pass. Full app suite: 5,848 passed, 0 failed. The crisis-link
  inventory was re-recorded, so the new Call and Text links are in it, and its check that both languages
  offer the same links passes.
- The first full run failed three checks: the page-size limit (fixed above), the language comparison (the
  card had a different id in each language, now removed), and one accessibility check in "Make Tidelight
  yours" that has failed under load before and passed on the rerun.
- Desktop browser only. Not tried on a phone.

## Open

- A person confirms the Hotline row in [[SAFETY]], and asks whether Spanish texts are answered in Spanish.
- The reviewer answers the six questions, including whether the card should be easier to find.
- The Spanish card is an unreviewed AI translation.
