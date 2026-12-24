# Draft privacy policy and app support pages

- **Owner:** Claude, at a founder's request. **Date:** December 24, 2026.
- **Branch:** `app/privacy-support`, on top of `app/calm-widget`. No pull request. Publishes nothing.

## What changed

- New pages: `privacy/`, `support/`, `es/privacidad/`, `es/soporte/`. Written from [[PRIVACY-INVENTORY]] and the app's screens.
- Every page's footer links to both. The About pages list them. They are in the review packets, the offline list, the
  publish list, and the app, because Apple asks for the policy inside the app too.
- `tools/launch_gate.py` refuses to publish while any page still says "[To be added: ...]" or "[Por agregar: ...]".
- The app's size limit went from 2,384 to 2,468 KB for these pages.

## Sources read, December 24, 2026

- Apple's App Review Guidelines, 1.5 in full; 5.1.1(i), 5.1.3 and 5.1.4 through a summary, so check their exact words:
  https://developer.apple.com/app-store/review/guidelines/
- App Store Connect help: the support address is required
  (https://developer.apple.com/help/app-store-connect/reference/app-information/platform-version-information), and so is the
  privacy policy address (https://developer.apple.com/help/app-store-connect/reference/app-information/app-information).
- Apple on app usage data: https://developer.apple.com/help/app-store-connect-analytics/engagement/app-usage/
- GitHub Pages logging visitors' IP addresses, from the source of GitHub's own help page.
- The FTC's COPPA material was seen only in search results, not read in full. A lawyer should work from the rule itself.

## Checked

- `tools/check_site.py`, lint, 374 unit tests, and `tools/launch_gate.py --self-test`.
- `tools/test_browser.py`, desktop Chromium with phone-size emulation: every group passes except `matrix` and `jumps`. Those
  report six problems with the pinned crisis strip on the homepage and the Spanish About page, at unusual sizes such as 321 by
  419: the strip is about 6 px taller than the page allows for. **They were there before this branch:** `app/calm-widget`
  gives the same findings for the Spanish About page. Not fixed here. Worth its own task, on a real phone too.
- The app's crisis, tab bar, site, network and size tests, in desktop Chromium. No phone.

## Left

- Only the founders can fill: the publisher's name and mailing address, how soon someone answers, how long
  emails are kept, and the effective date.
- A lawyer reads both pages. New questions are in [[LEGAL-PACKET]], including one about iCloud backups.
- A founder made a support email address on December 24, and it is on the pages. **Before they go live:** an automatic reply
  with 988 and 911, and a plan for a crisis message arriving there. See [[CONTENT-REVIEW]].
- When the policy is final: the app's "Your privacy in Tidelight" screen still says there is no policy yet. Change it to link
  to the policy. The site's footer and page title drop the word draft, and the pages can be listed by search engines.
- The About pages used to say there is no way to send a message. They now point to the support page.
- Nobody has tried the support steps on a real phone.
