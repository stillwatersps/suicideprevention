# A calm scene widget for iPhone

- **Owner:** Claude, at a founder's request. **Date:** December 22, 2026.
- **Branch:** `app/calm-widget`, on top of `app/live-fixes`. Draft pull request 43. Publishes nothing.

## What changed

- `app/ios/App/TidelightWidget/TidelightScene.swift`: the widget. Small, medium and large; iOS 17 and later.
- Its words in both `Localizable.strings` files, and its place in the Xcode project (`app/tools/add-scene-widget.rb`).
- `TidelightPlugin.swift` and `src/redesign.js`: the app can now be opened at Grounding, the Journal and the Hope box.
- The first widget, "Start here" and "My plan", is unchanged. Both are in the widget picker.

## Checked

- Unit tests read the widget's files: words in both languages, nothing private, every button known to the app, contrast.
- `test/open-test.mjs`, desktop Chromium: each place opens with the crisis strip, and stays behind the app lock.
- The Swift files parse. **They have not been compiled:** that needs Xcode on a Mac. No phone, no Simulator.

## Left

- Build it on a Mac, then the steps in `app/TESTING_CHECKLIST.md`.
- Words for the reviewer and a fluent Spanish reader, in [[CONTENT-REVIEW]]. The other founder's agreement.
- Android has no widget, and Android has never been built.
