---
aliases: [Code map, Where things are]
status: kept current by whoever changes the layout
---

# Code map: where everything is, and what to run

[[00 START HERE|Back to Start Here]]

Written November 9, 2026, so a person or a Claude session can find their way without reading the
whole project. **Start here before changing code.** Keep it short. When you add, move, or remove a
file or a check, update this page in the same change.

Checked on branch `app/first-build`, which holds everything else plus the phone app.

## The three parts

| Part | Where | Who sees it | Published by |
| --- | --- | --- | --- |
| The website | Page folders at the top level, `es/`, `assets/` | The public, once merged into `main` | GitHub Pages, from `main` |
| The phone app | `app/` | Nobody yet; never run on a phone | Nothing. Built by hand with `npm run build` |
| The shared notes | `notes/` (the Obsidian vault), `design/` | Both founders. Public too, while Pages serves `main` | Not meant to be published: see open decision 2 in [[DECISIONS]] |

## The website

Plain HTML, CSS, and two small scripts. No build step, no framework, no outside scripts or fonts.

| Page | English | Spanish twin |
| --- | --- | --- |
| Home | `index.html` | `es/index.html` |
| Get help | `get-help/` | `es/obtener-ayuda/` |
| Help someone | `help-someone/` | `es/ayudar-a-alguien/` |
| For teens | `teens/` | `es/adolescentes/` |
| Research | `research/` | `es/investigacion/` |
| Wallet card | `card/` | `es/tarjeta/` |
| Not sure what you're feeling? | `not-sure/` | `es/que-siento/` |
| After a loss | `after-a-loss/` | `es/despues-de-una-perdida/` |
| About and privacy | `about/` | `es/acerca-de/` |
| Daily check-in | `check-in/` | `es/registro-diario/` |
| Page not found | `404.html` | (one page, with Spanish lines inside) |

Every page repeats the same crisis strip, Quick exit, header, menu, and footer as plain HTML.
There are no shared templates, so **a change to a shared part means editing all 21 pages**, in
both languages. `tools/check_site.py` catches pages that drift apart.

### Assets

| File | What it does |
| --- | --- |
| `assets/styles.css` | All the styles, in marked sections, in this order: base layout (crisis strip, header, home, inner pages, footer) to about line 790; the compact crisis strip from about 791; wallet cards and print from about 972; **Shoreline**, the current look, from about 1009; the Daily check-in from about 1229 to the end. Later sections override earlier ones, so look at the end first |
| `assets/menu.js` | The phone menu, folded sections, and offline support. Every page loads it. Quick exit's click handler is a small script in each page's head, so it works before this file loads |
| `assets/check-in.js` | The Daily check-in only: steps, suggestions, journal, Your journey, Delete everything. It sends and stores nothing. At its end, `window.TidelightCheckIn` lets the app save |
| `assets/*.vcf` | "Save 988 to contacts" cards, English and Spanish |
| `assets/images/`, icons | The home photo and app icons |
| `sw.js` | Offline copies. Change `VERSION` when the list of core files changes or a crisis detail is corrected |
| `manifest.webmanifest`, `es/manifest.webmanifest` | Home-screen app name and icons |

### Each page has a Content Security Policy

Pages allow only their own scripts and styles. An inline script needs its hash added to the page's
`Content-Security-Policy` meta tag. Prefer a file in `assets/`.

## The phone app

All in `app/`. See `app/README.md` for how to build and run it.

| Path | What it is |
| --- | --- |
| `app/tools/build.mjs` | Copies the website into `app/www/`, then adds the app's blocks to the two check-in pages and the two About pages. Fails loudly if the website changed so a block no longer fits |
| `app/src/text/en.html`, `es.html` | **Every word the app adds**, as named blocks. Change words here, never in `app.js` |
| `app/src/app.js` | Saving on the phone, age setup and accommodations, larger text, sharing, today's check-ins, and reminders |
| `app/src/app.css` | Styles for the app's blocks |
| `app/test/app-test.mjs` | 68 checks per language in desktop Chromium. GitHub runs them on every pull request (the `app` job) |
| `app/src/extras.js`, `extras-logic.js`, `extras.css`, `app/src/text/extras.*.html`, `app/tools/build-extras.mjs` | The Hope box and My circle, kept in their own files. `app.js` and `build.mjs` each pull them in with one line |
| `app/src/redesign.js`, `app/src/ui/`, `app/src/logic/`, `app/src/core/`, `app/src/tokens.css`, `app/src/redesign.css` | The redesign (a draft from one founder's build spec): tabs, onboarding, quick check-in, streaks, meditation, haptics. `core/` is storage and tunable numbers, `logic/` is pure and unit tested, `ui/` is screens. `app/CLAUDE.md` explains each; `app/PROGRESS.md` says where it stands |
| `app/src/text/redesign.en.html`, `redesign.es.json`, `redesign.es.html` | Every word the redesign adds. Change Spanish in the `.json`, then `npm run words:es` makes the `.html` |
| `app/tools/build-redesign.mjs`, `make-redesign-es.mjs`, `lint.mjs`, `word-count.mjs` | The redesign's build step, the Spanish maker, the lint, and the words-on-screen count |
| `app/test/unit/`, `app/test/redesign-test.mjs`, `app/test/helpers.mjs` | Unit tests for the pure logic, and the redesign's browser tests |
| `app/src/core/ordered.js`, `app/src/ui/big-text.js`, `app/test/order-test.mjs`, `late-test.mjs`, `people-test.mjs`, `bigtext-test.mjs` | On `app/sim-walk-fixes`: saves in order, large text, and the tests for both. People-test takes four made-up people through the whole app |
| `app/src/core/erase-keys.js`, `app/src/core/erase.js`, `app/src/ui/erase.js`, `app/test/erase-test.mjs`, `app/test/unit/erase.test.mjs` | On `app/sim-walk-fixes`: Delete everything. What goes and what stays, how the app knows it is true, what the page says, and the tests. A new stored thing goes in one of the two lists in `erase-keys.js` |
| `app/src/logic/phone.js`, `app/test/unit/phone.test.mjs` | The one rule for what is dialled or texted, and what a button for a saved person says |
| `app/src/logic/clean.js`, `app/test/fixtures/stored.mjs`, `app/test/unit/clean.test.mjs` | On `app/sim-walk-fixes`: everything read back from the phone or a backup file, made safe. A new stored key, or a new field on one, needs its rule here |
| `app/src/core/dom.js`, `app/src/ui/forget-typing.js`, `app/test/undo-test.mjs`, `app/test/undo.swift` | The two lookups every screen shares; the phone's Undo emptied when words are taken away. A new Remove or Clear button joins the list in `forget-typing.js` |
| `app/ios/App/App/MainViewController.swift`, `app/src/ui/typing.js`, `app/ios/App/App/PlacePickerViewController.swift` | Typing on an iPhone: the page gets the room above the keyboard, so the crisis strip stays (class `tl-typing`, styles in `app-safe-area.css`); the map for a place, under the strip, also on its side. Look in the Simulator: a desktop browser has no phone keyboard. Checked by `app/test/faults-test.mjs` and `app/test/unit/native-fixes.test.mjs` |
| `app/test/watcher-test.mjs`, `app/test/watcher/` | Runs the iPhone's place watcher on a Mac with a pretend phone. Part of `npm run test:ios` |
| `app/src/older-lock.js`, `app/src/ui/repeat-tap.js`, `app/ios/TidelightLogic/Sources/TidelightLogic/PlacesConfig.swift` | The lock on the older layout; one tap, one removal; the iPhone's own check of the numbers for places |
| `app/test/press-test.mjs`, `wander-test.mjs`, `lock-screens-test.mjs`, `traces-test.mjs`, `write-test.mjs`, `clock-test.mjs`, `back-test.mjs`, `focus-test.mjs`, `leftovers-test.mjs`, `other-screens-test.mjs`, `iphone-test.mjs`, `made-up-life.mjs` | Every control pressed; where focus is after each button; a seeded random walk; the phone's screens and the lock; what is left behind; writing; midnight and clock changes; the website's Back after Quick exit; and the made-up life they share |
| `app/src/redesign-identity.css`, `app/src/fonts/`, `app/src/grain.svg`, `app/design/` | The app's visual identity (a draft from one founder's design brief): the look on top of the redesign, the two bundled fonts, the paper grain, and the design notes (`TOKENS.md`, `AUDIT.md`, `COMPARISON.md`) |
| `app/test/app-screens.mjs` | The one list of every screen and state of the app and how to reach each. Add a new screen here and the crisis, accessibility, damaged-data, and network tests all cover it |
| `app/test/crisis-test.mjs`, `safety-test.mjs`, `a11y-test.mjs`, `budget-test.mjs`, `resilience-test.mjs`, `network-test.mjs`, `pages-test.mjs` | The launch readiness tests: crisis paths, safety rules, accessibility, the performance budget, damaged data and failures, "nothing leaves the phone", and the tab bar on the website's pages. All in `npm test`; `npm run test:safety` runs the first two |
| `app/test/fixtures/` | The crisis inventory, the locked wording, the "Learn more" allow-list, and the lines that are rightly the same in Spanish. Never rewrite one to make a test pass |
| `app/src/ui/lock.js`, `app/src/ui/export.js`, `app/src/logic/export.js`, `app/test/privacy-test.mjs` | On `app/privacy-package`: the app lock (it covers the app's own screens and never the crisis strip, Get Support Now, Support, or a place alert), "Make a copy of my data", and their test. The licenses screen is written by `app/tools/build-redesign.mjs` from the installed packages' license files. The phone's side of the lock and of file sharing is in `app/ios/App/App/TidelightPlugin.swift` |
| `app/src/logic/safety.js`, `app/src/app-return.js`, `app/src/app-tabbar.css`, `app/src/ui/icons.js` | The one implementation of the low-mood and quiet-day rules; the script that shows the page again after Quick exit; and the tab bar for the website's pages inside the app |
| `app/tools/strings.mjs`, `launch-time.mjs`, `reviewer-walkthrough.mjs`, `serve.mjs` | Compare wording between versions; time a cold launch in the Simulator; refill the reviewer packet's walkthrough; `npm start`, a look at the app in a browser |
| `app/LAUNCH-BRIEF.md` | One founder's launch readiness brief. Its record is `notes/LAUNCH-READINESS.md` |
| `app/test/quiet.mjs`, `app/tools/screens.mjs` | The muted browser every test and tool must use, and the tool that pictures every screen |
| `app/BUILD-SPEC.md`, `app/CLAUDE.md`, `app/PROGRESS.md`, `app/TESTING_CHECKLIST.md`, `app/CHANGELOG.md` | The spec, the app's instructions and safety rules, the build record, the real-phone checklist, and what changed |
| `app/tools/make-words-packet.mjs` | Writes `notes/review-packet/tidelight-app-words.html`, every word the app adds, numbered for reviewers. Run it after changing `app/src/text/` |
| `app/test/screens.mjs` | Phone-size screenshots of the age screens |
| `app/android/`, `app/ios/` | Native projects made by Capacitor. Don't edit by hand except settings |
| `app/www/`, `app/node_modules/` | Made by the build and `npm install`. Never committed |

## Tools (`tools/`, Python 3)

| Tool | When to run it |
| --- | --- |
| `check_site.py` | **Before every website change.** Links, crisis numbers and markup, page structure, Spanish twins, places to type, notes' links, review packets up to date |
| `test_browser.py` | Before sharing a page change. About 5,700 checks in Chrome at many screen sizes, text sizes, both themes. `--only GROUP` and `--pages TEXT` run part of it |
| `make_review_packet.py` | After changing any page or `notes/CONTENT-REVIEW.md`. Rebuilds the PDFs in `notes/review-packet/` |
| `test_the_tests.py` | After changing a check. Plants bugs and expects the checks to catch them. Slow; `--only TEXT` runs part |
| `try_publish_copy.py` | Runs the publish step's own copy commands in a temporary folder and checks the result. Publishes nothing. Pull requests run it |
| `test_webkit.py` | On a Mac only, for Safari's engine |
| `launch_gate.py` | Says what still blocks going public |
| `check_live.py`, `check_crisis_sources.py` | Run by the scheduled workflow; check the live site and providers' pages |
| `check_readability.py` | Long-sentence report for the reviewer |
| `preview_server.py` | Serves the site locally, as GitHub Pages would |
| `set_checked_date.py` | After a real re-check of crisis numbers |
| `browser.py` | Shared Chrome helper for the other tools |

GitHub runs `check_site.py`, `test_browser.py`, and the app's `npm test` on every pull request (`.github/workflows/site.yml`),
and the live checks daily and monthly (`monitor.yml`).

## What to change, and what to run

| To change | Edit | Then run |
| --- | --- | --- |
| Words on a page | That page **and its Spanish twin** | `check_site.py`, `make_review_packet.py` |
| Something every page shares (strip, menu, footer) | All 21 pages | `check_site.py`, `test_browser.py`, packets |
| A crisis number or keyword | The pages, then the table in [[SAFETY]] with the provider page and date | `check_site.py`, packets, and change `VERSION` in `sw.js` |
| The look | `assets/styles.css`, usually the Shoreline section | `test_browser.py` |
| A new page | The page and its twin, `sw.js` (list and `VERSION`), `.github/workflows/site.yml` copy list, the About pages' review list, `tools/make_review_packet.py` | Everything above |
| The Daily check-in | `check-in/`, `es/registro-diario/`, `assets/check-in.js` | `check_site.py`, `test_browser.py --pages check-in`, then `cd app && npm test` |
| The app's words or behavior | `app/src/` | `cd app && npm test` |

## Checks in this cloud environment

Chrome-based tools need the pre-installed browser:

```bash
PATH=/path/to/a/folder/with/a/chromium/link:$PATH TIDELIGHT_CHROME_NO_SANDBOX=1 python3 tools/test_browser.py
```

where that folder holds a link named `chromium` to `/opt/pw-browsers/chromium`. On the founders' own
computers, the tools find Chrome by themselves.

## Branches, as of November 9, 2026

The newest work sits at the end of a chain. Each branch contains the one above it.

```text
main  (public)
 └─ claude/jolly-mayer-2m6eno   pull request 5, the whole first version + Shoreline + check-in
     └─ app/first-build          pull request 16, the phone app and age research
         └─ app/daily-check-ins  reminders, shared check-ins, the app's tests on GitHub
```

Also open: 8 and 12 into `main` (they publish), and 11, signage, which conflicts with Shoreline.
[[STATUS]] has the full table.

## Notes, by purpose

| Need | Note |
| --- | --- |
| What's true now | [[STATUS]], [[TASKS]] |
| What was decided or proposed | [[DECISIONS]], [[IDEAS]] |
| Safety rules and crisis numbers | [[SAFETY]] |
| What the reviewer must check | [[CONTENT-REVIEW]] |
| Research | [[RESEARCH-BRIEF]], [[AGE-STRATEGIES]] |
| Saving and the app plan | [[CHECK-IN-BACKEND]] |
| Reminders, shared check-ins, location alerts, and the idea list | [[CHECK-IN-SCHEDULE]], [[LOCATION-ALERT]], [[IDEAS-ROUND-3]] |
| One task's story | `worklogs/`, one file per task |
