---
type: handoff
owner: Claude Code, at one founder's request
branch: app/circle-log
---

# Trust circles on the phones only

Date: December 8, 2026. Asked by one founder: "Create a system to save trust circles and differentiate accounts from
people struggling with suicide to a person in a circle. First, generate a plan, and then tell me three different
options of how it could work, and then build the system."

## The plan

- **Roles, never diagnoses.** Two roles, and one phone can hold both: the person, who has a circle; and a supporter,
  who is in someone's circle. The app never labels anyone as struggling or suicidal.
- **What is saved:** for the person, their circle (names, numbers) and what they shared, as before; for a supporter,
  the people they support (a name only) and what helps each, in the supporter's own words.
- **Safety, in every option:** the circle is never a crisis service; supporters are told nobody is watching around
  the clock; 988 and 911 stay on every screen for both roles; nothing is sent automatically or judged from what a
  person writes; removing someone or leaving is immediate and never announced.

## The three options

| | A. Phones only | B. Encrypted relay | C. Tidelight accounts |
| --- | --- | --- | --- |
| How | Each phone keeps its own side; invites and updates travel as the person's own texts | Device keys, invites by QR or link; sealed messages through a relay that can't read them | Sign-up, roles and circles in Tidelight's database, push notifications |
| Reaches Tidelight | Nothing | Sealed messages, briefly | Everything, including who is at risk and who supports them |
| Messages inside the app | No | Yes, with replies | Yes |
| Needs | Nothing new | A server, a security review, a lawyer | A server, lawyers, COPPA, state health-data rules, a breach plan |
| Fits the November 9 decision | Yes | Needs both founders | Needs both founders |

**Chosen by the founder: A.** Recorded in [[DECISIONS]] as a proposal.

## What was built (app only; the public website is unchanged)

- `app/src/logic/supporting.js`: the list's rules (whole or empty, never broken; up to 10 people; names up to 40
  characters, notes up to 300), with unit tests in `app/test/unit/supporting.test.mjs`.
- `app/src/ui/supporting.js` and the "People I support" section on the My circle tab, in English and Spanish:
  "Someone added me to their circle" turns it on; add a name; "What helps {name}, in their words"; Remove; "Remove
  this list" with a confirm step. The supporter's line: not on call around the clock, with 911, 988 by call, and
  988 by text as links.
- "Let them know" beside each person in My circle (`app/src/extras.js`): Messages opens to that one person with a
  short note naming the app and saying where supporters find ideas. It says nothing about suicide, crisis or 988.
- Saved under `tidelight.supporting.v1`; backups include it; Delete everything clears it; the privacy screen says so.

## Checked

- Lint; unit tests (341); the word lock (no reviewed word changed; one Spanish word I had overwritten, "Conservarlo",
  restored); `app/test/supporting-test.mjs`, 40 checks in English and Spanish: off until turned on; empty names
  refused; names shown as text, never markup; notes saved and labelled with each name; still there after the app
  closes; Remove takes out one person only; stops at 10; a backup includes it; "Keep the list" and "Remove the list";
  Delete everything clears it; one Messages link to one person for "Let them know"; no request leaves the app.
- The full test suite and crisis inventory: see the commit.

## What remains

- Both founders and the reviewer agree to A, and read the note's and the supporter line's wording.
- Whether a teen's circle should ask for an adult; whether B is wanted later.
- Not tried on a real phone.

## Two people, two phones (same day, at the founder's request: "Run a test on the circle")

With the lean storage change included. Mark, 48, struggling, and his brother Dan, each on a separate phone profile.
Mark adds Dan from contacts and taps "Let them know": Messages would open to Dan's number only, with the note, which
says nothing about suicide or crisis; the screen says nothing is sent until Send. Dan turns on "People I support",
adds Mark, writes what helps him, and it is still there after closing the app; "A reminder to check in" and "How to
support someone" open. Neither phone holds anything of the other's. No script errors, nothing requested outside the
app. Two things to smooth later: someone who only supports others scrolls past the person's own circle sections to
reach theirs; and the reminder doesn't carry the name over.
Also: 40 checks in `app/test/supporting-test.mjs`, 60 in `circle-log-test.mjs`, 22 in `share-privacy-test.mjs`, and
347 unit tests pass.
