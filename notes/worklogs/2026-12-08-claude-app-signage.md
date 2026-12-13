# The app in Signage, December 8, 2026

Owner: Claude, at a founder's request ("make sure the entire UI system looks the same; when I'm clicking through,
sometimes the UI switches colors/theme"). Branch: `app/growth`, pushed to `app/circle-log` (pull request 36). Not on
`main`; publishes nothing.

## What was wrong

A script clicked through every tab, every screen reachable from each tab, and every website page the app opens
(the menu and in-screen links), in light and dark, and recorded each one's background, text, headings, app bar,
crisis strip and main button. There were two designs:

| | The app's own screens | Website pages inside the app (Get help, For teens, About…) |
| --- | --- | --- |
| Background | warm sand `#F5EFE5` (dark: blue-teal `#0E1C22`) | off-white `#FAF9F6` (dark: green-black `#0F1612`) |
| Headlines | Literata serif, 520 | the phone's font, 800 |
| Crisis strip | `#10272F` (dark `#081318`) | `#13261D` (dark `#08100C`) |
| Main button | coral, rounded | square; forest green, and yellow for Call 988 |

The founder chose Signage everywhere.

## What changed

- `src/tokens.css`: Signage's colors in light and dark, `--radius-*` 0 (square), a new `--radius-round` for the only
  round things (dots, radio marks, round icons), headings in the phone's font at 800 with Signage's tight tracking,
  `--ink-body` for running text as on the website, no grain or shadow.
- `src/redesign-identity.css`, `src/redesign.css`: no paper grain; round things use `--radius-round`; the greeting
  and titles use the heading weight and tracking.
- `src/app-tabbar.css`: "Menu" under the three lines on the website pages inside the app.
- Tests: the token test and one redesign check described the old look (rounded radii, Literata headlines). They now
  check Signage's square corners and heavy headings in the phone's own font. The contrast checks on every text and
  background pair are unchanged and pass.

## Checked

- After: every screen and page has the same background, crisis strip, app bar and heading font and weight, in light
  and dark. What still differs between screens is which button they have (forest green, or Call 988's crisis
  colors) and, on the app's own screens, paragraph text a shade darker than on the website's pages.
- The app bar with "Menu" on website pages: the same height at the default text size, 1 px taller at 125%, 12 px at 200%.
  Nothing runs off the side.
- Lint, 353 unit tests, and the whole app suite (65 files, 5,554 checks) pass on this build.
- Desktop Chromium only. Not a real phone.

## Persona tests on the Signage build (December 9, 2026)

All eleven test people ran again: the six personas, the bug hunter (all 15 checks pass, focus rings still
visible), Riley, and Dana, Walt and the therapist. No script errors, nothing sent outside the app, nothing
running off the side, no small targets. The screenshots showed one problem: the breathing dot ("One slow breath
first") had become a large flat square, because round shapes shared the button corner setting. The breathing
dot, icon circles, progress dots, calendar days, the guide circle and slider handles now use `--radius-round`;
buttons, chips and cards stay square. The six personas, the redesign test (940) and the breathing test (35) pass
after the fix.

## Open

- The other founder's agreement. The earlier look's brief, `app/DESIGN-BRIEF.md`, now describes the past.
- Literata is bundled but unused. Remove it, with its license entry, once both founders agree.

## December 9, 2026: the Hope box line

At a founder's request, the Hope box no longer says "A hope box is not a way to get help." before 988 and 911. Lines
like it that were not changed, for the founders to decide:

- The privacy note: "Nobody at Tidelight sees what you write, so it isn't a way to ask for help." It is about the app
  not watching, but it reads like the same put-down.
- My circle, three places: a message "isn't a way to get urgent help" because the person may not see it for hours.
  These are about a text arriving late, not about the strategy's worth.
