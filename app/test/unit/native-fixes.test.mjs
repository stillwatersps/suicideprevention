// Faults found in the iPhone code on November 16, 2026, each held fixed here by reading the Swift.
// No phone: what these do on screen was looked at once in the iPhone Simulator, and is in
// TESTING_CHECKLIST.md for a person to try.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const read = (path) => readFileSync(fileURLToPath(new URL('../../' + path, import.meta.url)), 'utf8');
const code = (path) => read(path).replace(/^\s*\/\/.*$/gm, '');
const plugin = code('ios/App/App/TidelightPlugin.swift');
const picker = code('ios/App/App/PlacePickerViewController.swift');
const watcher = code('ios/App/App/PlaceWatcher.swift');
const settings = code('ios/TidelightLogic/Sources/TidelightLogic/PlacesConfig.swift');
const LOGIC = readdirSync(fileURLToPath(new URL('../../ios/TidelightLogic/Sources/TidelightLogic/', import.meta.url))).map((name) => 'ios/TidelightLogic/Sources/TidelightLogic/' + name);
// One function of the Swift, from its first line to the next one at the same depth.
function method(source, start) {
  const from = source.indexOf(start);
  assert.notEqual(from, -1, 'no ' + start);
  const rest = source.slice(from);
  const end = rest.search(/\n {4}\}\n/);
  return end < 0 ? rest : rest.slice(0, end);
}

test('a check-in reminder still shows while the app is open', () => {
  // The reminders plugin's handler is a separate object; asking the plugin itself gave nothing,
  // so every reminder that fired with the app in front was swallowed.
  assert.ok(!/plugin\(withName: "LocalNotifications"\) as\? NotificationHandlerProtocol/.test(plugin), 'the reminders plugin is asked to handle notifications, which it cannot');
  const load = plugin.slice(plugin.indexOf('override public func load()'), plugin.indexOf('notificationRouter.localNotificationHandler = self'));
  assert.match(load, /reminders = earlier/, 'the handler that was registered first is not kept');
  assert.match(plugin, /return otherHandler\(\)\?\.willPresent\(notification: notification\) \?\? \[\]/);
  assert.match(plugin, /otherHandler\(\)\?\.didReceive\(response: response\)/);
});

test('a tapped reminder reaches the page, which opens the Check-in tab', () => {
  assert.match(code('src/ui/device.js'), /LocalNotifications\.addListener\('localNotificationActionPerformed'/);
  const redesign = code('src/redesign.js');
  assert.match(redesign, /onReminderTap\(\(\) => \{ if \(!state\.onboarding\.completed \|\| heldBack\(\)\) return;/, 'first-time setup, or the under-13 stop page, could be skipped by a reminder');
  assert.match(code('src/ui/shell.js'), /event\.detail === '#ci-today'\) shell\.go\('checkin'\)/);
});

test('the map for choosing a place opens below the crisis strip', () => {
  const pick = plugin.slice(plugin.indexOf('@objc func pickPlace'), plugin.indexOf('@objc func pickContact'));
  assert.match(pick, /call\.getDouble\("top"\)/);
  assert.match(pick, /nav\.view\.frame = CGRect\(x: 0, y: top,/);
  assert.match(code('src/app.js'), /pickPlace\(options\)/);
  assert.match(code('src/app.js'), /top: stripBottom\(\)/, 'the page does not say where the crisis strip ends');
  // Closing it works whichever way it was opened.
  assert.match(picker, /holder\.view\.removeFromSuperview\(\)/);
  assert.equal((picker.match(/dismiss\(animated/g) || []).length, 1, 'the map is dismissed somewhere other than finish()');
});

test('the map reads the phone\'s location only after "Use where I am"', () => {
  // The phone reports the permission as soon as the map opens. Without the guard, that moved the
  // pin of a place being renamed to wherever the phone was.
  const changed = picker.slice(picker.indexOf('func locationManagerDidChangeAuthorization'));
  assert.match(changed, /guard askedForHere else \{ return \}/);
  const updated = picker.slice(picker.indexOf('didUpdateLocations'), picker.indexOf('didFailWithError'));
  assert.match(updated, /guard askedForHere else \{ return \}/);
  assert.equal((picker.match(/requestLocation\(\)/g) || []).length, 2, 'the location is asked for somewhere new');
});

test('every word the map shows is one the page sends', () => {
  const sent = [...read('src/text/en.html').matchAll(/data-word="map([A-Z]\w*)"/g)].map((m) => m[1][0].toLowerCase() + m[1].slice(1));
  assert.ok(sent.length >= 10, 'found ' + sent.length);
  const asked = [...picker.matchAll(/(?:word|say)\("(\w+)"\)/g)].map((m) => m[1]);
  for (const key of asked) assert.ok(sent.includes(key), `the map asks for "${key}", which the page never sends (VoiceOver would read the key itself)`);
});

// Faults a security check found on December 22, 2026: a backup file with one bad number ended the app at every opening,
// and the phone's own screens stayed in front of the app lock. PlacesConfigTests.swift (`npm run test:ios`) runs the
// numbers themselves; here, that nothing goes round them.

test('a number from the page, or one already saved, can\'t end the app', () => {
  const set = method(plugin, '@objc func setPlaces');
  assert.match(set, /PlacesConfig\.fromPage\(object\)/);
  assert.ok(!/JSONSerialization/.test(plugin + watcher), 'settings are turned into JSON somewhere that doesn\'t check them first (NaN and Infinity end the app, and try? can\'t catch it)');
  const page = method(settings, 'static func fromPage');
  assert.ok(page.indexOf('isValidJSONObject') > 0 && page.indexOf('isValidJSONObject') < page.indexOf('data(withJSONObject'), 'JSON is written before it is known to be possible');
  // What is saved is read through the same checks, so a number saved before they existed is mended.
  assert.match(settings, /extension PlacesConfig \{\s*init\(from decoder: Decoder\)/);
  assert.match(watcher, /JSONDecoder\(\)\.decode\(PlacesConfig\.self, from: data\)/);
  // No Int is multiplied, and no Double is made an Int, before it is in range.
  assert.ok(!/dwellMinutes \*/.test(watcher), 'the wait is multiplied as an Int, which overflows');
  assert.equal((settings.match(/dwellMinutes\) \* 60/g) || []).length, 1);
  assert.match(settings, /Double\(dwellMinutes\) \* 60/);
  assert.ok(!/\bInt\(/.test(watcher), 'a Double is made an Int without a check');
  assert.equal((settings.match(/\bInt\(/g) || []).length, 1, 'a Double is made an Int outside PlaceLimits.whole');
  assert.match(settings, /dwellMinutes = 1\.\.\.120/);
  assert.match(settings, /radius = 100\.0\.\.\.500\.0/);
});

test('the wait the page counts down, and those it offers, are inside what the phone accepts', async () => {
  const { DWELL_CHOICES, defaultPlacesConfig } = await import('../../src/logic.js');
  const range = (name) => settings.match(new RegExp(name + ' = (\\d+)\\.\\.\\.(\\d+)')).slice(1).map(Number);
  const [shortest, longest] = range('dwellMinutes');
  for (const minutes of [1, ...DWELL_CHOICES]) assert.ok(minutes >= shortest && minutes <= longest, minutes + ' minutes would be changed by the phone');
  const usual = defaultPlacesConfig('');
  const [fewest, most] = range('countdownSeconds');
  assert.ok(usual.countdownSeconds >= fewest && usual.countdownSeconds <= most);
  assert.match(settings, new RegExp('usualDwellMinutes = ' + usual.dwellMinutes + '\\b'));
  assert.match(settings, new RegExp('usualCountdownSeconds = ' + usual.countdownSeconds + '\\b'));
});

test('the map never opens on a place that isn\'t on it', () => {
  // The map ends the app when it is asked to show latitude 200, or more than the whole way round at a pole.
  assert.match(method(picker, 'init(words:'), /PlaceLimits\.isOnTheMap/);
  assert.match(method(picker, 'private func setPin'), /guard PlaceLimits\.isOnTheMap[^\n]*else \{ return \}/);
  assert.match(method(picker, 'private func setPin'), /longitudeDelta = min\(region\.span\.longitudeDelta, 360\)/);
});

test('leaving the app with the lock on ends the phone\'s own screens before the cover goes up', () => {
  const left = method(plugin, '@objc private func appWentToBackground');
  const ends = left.search(/if lockEnabled \{\s*endScreens\(\)/);
  assert.ok(ends > 0, 'nothing ends them, and they are in front of the page\'s lock screen');
  assert.ok(ends < left.indexOf('privacyCover == nil'), 'they are ended only when the cover isn\'t already up');
  assert.match(plugin, /CAPPluginMethod\(name: "closeScreens", returnType: CAPPluginReturnPromise\)/, 'the page can\'t ask for it');
  assert.match(method(plugin, '@objc func closeScreens'), /self\?\.endScreens\(\)/);
  // Face ID is the phone's question, not one of the app's screens.
  const end = method(plugin, 'private func endScreens');
  assert.ok(!/LAContext|invalidate/.test(end + left), 'the phone\'s own question is touched');
  assert.match(end, /completionWithItemsHandler = nil[\s\S]*handler\(nil, false, nil, nil\)/, 'the Share plugin\'s sheet is taken away without its call being answered');
  // Look Up or Translate, for words chosen on the page, shows them in front of the lock. The phone's own choosers stay.
  assert.match(end, /if !\(shown is UIDocumentPickerViewController \|\| shown is PHPickerViewController \|\| shown is UIImagePickerController \|\| shown is UIAlertController\) \{\s*TidelightPlugin\.takeAway\(shown\)/);
});

test('every screen the app opens can be ended, and answers once', () => {
  // Each goes through the one place that remembers it. present() anywhere else would open a screen nothing can end.
  assert.equal((plugin.match(/\.present\(/g) || []).length, 1, 'a screen is opened outside show()');
  assert.equal((plugin.match(/\.addChild\(/g) || []).length, 1);
  for (const name of ['pickPlace', 'pickContact', 'pickPhoto', 'shareFile', 'shareContactCard', 'composeMessage']) {
    const body = method(plugin, '@objc func ' + name);
    assert.match(body, /self\.startScreen\(call, cancelled:/, name + ' is not remembered');
    assert.ok(!/call\.resolve/.test(body), name + ' answers its call directly, so it could be answered twice');
  }
  assert.match(method(plugin, 'private func waitingCall'), /call = nil/);
  // Behind the lock, only the message about a hard place may open: it belongs to the alert, which the lock never covers.
  assert.match(method(plugin, 'private func startScreen'), /evenLocked \|\| !isLocked/);
  assert.equal((plugin.match(/evenLocked: true/g) || []).length, 1);
  assert.match(method(plugin, '@objc func composeMessage'), /evenLocked: true/);
  // Opening one of the phone's own share sheets stays with the two that are known to be ended.
  const app = ['src/app.js', 'src/extras.js', 'src/ui/export.js', 'src/ui/lock.js', 'src/ui/plan.js'].map(code).join('\n');
  assert.match(app, /cover\(\) \{[\s\S]{0,300}closeScreens\(\);/, 'the page\'s lock screen goes up without asking');
});

test('while the keyboard is up the page gets the room above it, so the crisis strip is never pushed off the top', () => {
  const main = code('ios/App/App/MainViewController.swift');
  // Left to itself the phone's web view moves the whole page up, strip included.
  assert.match(main, /for name in moves \+ leaves \{ center\.removeObserver\(page, name: name, object: nil\) \}/);
  for (const name of ['WillShow', 'DidShow', 'WillChangeFrame', 'DidChangeFrame', 'WillHide', 'DidHide']) assert.ok(main.includes('UIResponder.keyboard' + name + 'Notification'), name);
  assert.match(main, /keepClearOfTheStatusBar\(\)\s*keepAboveTheKeyboard\(\)/);
  assert.match(main, /presentedViewController == nil, children\.isEmpty/, 'the map and the phone\'s own screens make room for themselves');
  assert.match(code('src/ui/shell.js'), /watchTyping\(\);/);
});

test('on the map screen the field being typed in is never squeezed out of sight, and Done puts the keyboard away', () => {
  assert.match(picker, /roomForMap\.priority = \.defaultHigh - 50/, 'the map gives way first');
  assert.match(picker, /for field in \[search, nameField\] \{ field\.setContentCompressionResistancePriority\(\.required, for: \.vertical\) \}/);
  assert.match(picker, /nameField\.returnKeyType = \.done/);
  // With the phone on its side (402 points tall, a strip of about 100) the map still opens under the crisis strip.
  assert.match(code('ios/App/App/TidelightPlugin.swift'), /top > 0, top < host\.view\.bounds\.height - 160 \{/);
  assert.match(picker, /stack\.axis = low \? \.horizontal : \.vertical/);
  assert.match(picker, /nameField\.text = place\?\.name.*\n\s+radiusChanged\(\)/, 'the name, then the distance, are there for a saved place too');
  const say = method(picker, 'private func say');
  assert.ok(say.indexOf('hint.text = word(key)') < say.indexOf('makeRoom()') && /post\(notification: \.announcement/.test(say), 'a message shows while typing, and is spoken');
  assert.equal((picker.match(/hint\.text = word\(/g) || []).length, 2, 'every message but the first hint goes through say()');
  assert.match(picker, /else \{ view\.endEditing\(true\); say\("needPin"\); return \}/, 'Save with no pin puts the keyboard away and says what is missing');
  assert.match(method(picker, 'func searchBarSearchButtonClicked'), /\{\s*searchBar\.resignFirstResponder\(\)/, 'the search key puts the keyboard away with nothing typed too');
  assert.match(picker, /search\.enablesReturnKeyAutomatically = false/);
});

test('a photo still on its way is not lost when the picker is opened again', () => {
  // The picker lets go of what listens to it as it closes, so the app holds each until its own photo has come.
  const pick = method(plugin, '@objc func pickPhoto');
  assert.match(pick, /self\.photoDelegates\.append\(delegate\)/);
  assert.match(pick, /photoDelegates\.removeAll \{ \$0 === from \}/, 'one photo\'s answer lets go of another\'s');
  assert.ok(!/photoDelegate\b/.test(plugin));
});

test('a file being shared is the only one, and none is left behind', () => {
  const share = method(plugin, '@objc func shareFile');
  assert.ok(share.indexOf('self.startScreen(') < share.indexOf('.write(to: file'), 'a second quick tap writes a file before it is refused');
  assert.match(share, /screen\.tidyUp = \{ TidelightPlugin\.emptyShareFolder\(\) \}/);
  assert.match(share, /\.completeFileProtection/);
  assert.equal((plugin.match(/temporaryDirectory/g) || []).length, 2, 'files are written somewhere emptyShareFolder doesn\'t look');
  assert.match(method(plugin, 'override public func load'), /emptyShareFolder\(\)/, 'one left by an app that was closed stays');
  assert.match(method(plugin, '@objc func closeScreens'), /"shareFolderEmpty": TidelightPlugin\.emptyShareFolder\(\)/);
  assert.match(code('src/ui/export.js'), /erasing\.part\('files'/, 'Delete everything leaves it');
  // Every file the app shares has a name the clean-up of older folders knows.
  for (const lang of ['en', 'es']) {
    for (const [, name] of read(`src/text/redesign.${lang}.html`).matchAll(/data-word="[\w.]*fileName">([^<]+)</g)) assert.ok(name.startsWith('tidelight'), name);
  }
});

test('the cover for the app switcher reaches every edge after the phone is turned, and moves with the crisis strip', () => {
  const left = method(plugin, '@objc private func appWentToBackground');
  for (const edge of ['leading', 'trailing', 'bottom']) assert.match(left, new RegExp(`cover\\.${edge}Anchor\\.constraint\\(equalTo: window\\.${edge}Anchor\\)`));
  assert.match(method(plugin, '@objc func setLock'), /self\.placeCover\(\)\s*self\.moveMap\(\)/);
  assert.match(code('src/ui/lock.js'), /new ResizeObserver\(\(\) => tellPhone\(/, 'the page doesn\'t say where the strip ends once the phone is turned');
});

test('the message about a hard place stays open when the app is left or locked', () => {
  // It opens from the place alert, which the lock never covers.
  assert.match(method(plugin, 'private func endScreens'), /^[^\n]*\{\s*if let message = openScreen, message\.isMessage, message\.isShowing\?\(\) != false \{ return \}/);
  assert.match(method(plugin, '@objc func composeMessage'), /screen\.isMessage = true/);
  assert.equal((plugin.match(/isMessage = true/g) || []).length, 1, 'something else is left open too');
  // Face ID and Notification Center only make the app inactive. Nothing is ended for those.
  assert.ok(!/willResignActive/.test(plugin));
});

test('a build people use writes nothing to the phone\'s log', () => {
  const folder = fileURLToPath(new URL('../../ios/App/App/', import.meta.url));
  const files = readdirSync(folder).filter((name) => name.endsWith('.swift')).map((name) => 'ios/App/App/' + name)
    .concat(LOGIC);
  assert.ok(LOGIC.length >= 4 && files.length >= 12, 'found ' + files.length);
  for (const file of files) {
    const released = code(file).replace(/^\s*#if DEBUG[\s\S]*?^\s*#endif/gm, '');
    assert.ok(!/\b(NSLog|print|debugPrint|dump|os_log|Logger)\s*\(/.test(released), file + ' logs outside #if DEBUG');
  }
  assert.match(watcher, /note\("entered/, 'found the lines it is about');
});

test('the phone side has no way to contact a website', () => {
  // Capacitor registers a plugin named CapacitorHttp by itself. Ours is registered after it, under the same name.
  const main = code('ios/App/App/MainViewController.swift');
  assert.match(method(main, 'override open func capacitorDidLoad'), /registerPluginInstance\(NoHttpPlugin\(\)\)/);
  const none = main.slice(main.indexOf('class NoHttpPlugin'), main.indexOf('struct TidelightRouter'));
  assert.match(none, /jsName = "CapacitorHttp"/);
  assert.match(none, /func refuse\(_ call: CAPPluginCall\) \{ call\.reject\(/);
  const theirs = read('node_modules/@capacitor/ios/Capacitor/Capacitor/Plugins/CapacitorHttp.swift');
  const names = [...theirs.matchAll(/CAPPluginMethod\(name: "(\w+)"/g)].map((m) => m[1]);
  assert.ok(names.length >= 6, 'found ' + names.length);
  for (const name of names) assert.ok(none.includes(`CAPPluginMethod(name: "${name}"`) && none.includes(`@objc func ${name}(_ call: CAPPluginCall) { refuse(call) }`), name + ' is not refused');
  // A page can also ask for the class itself, which has several names, so the class is closed before any page loads.
  assert.match(method(main, 'override open func capacitorDidLoad'), /NoHttpPlugin\.closeTheRealOne\(\)/);
  assert.match(none, /ClosedMethods\.close\(CAPHttpPlugin\(\)\.pluginMethods\.map \{ \$0\.name \}, of: CAPHttpPlugin\.self\)/);
  assert.match(theirs, /public class CAPHttpPlugin: CAPPlugin/);
  const opening = read('node_modules/@capacitor/ios/Capacitor/Capacitor/CAPBridgeViewController.swift');
  assert.match(method(opening, 'override public final func loadView'), /capacitorDidLoad\(\)/);
  assert.ok(!/loadWebView\(\)/.test(method(opening, 'override public final func loadView')), 'a page may load before the class is closed');
  // The same requests can also go through a page address, which Capacitor answers only when this is switched on.
  assert.ok(!/CapacitorHttp/.test(read('capacitor.config.json')), 'the built-in web requests are switched on');
});

// Faults the second attack found on December 23, 2026. DwellTrackerTests, MessageLocationTests and AppShellTests
// (`npm run test:ios`) run the rules themselves, and test/iphone-test.mjs the page; here, that the app uses them.

test('every Swift file of the shared logic is in the app', () => {
  const project = read('ios/App/App.xcodeproj/project.pbxproj');
  for (const file of LOGIC) assert.equal(project.split(`/* ${file.split('/').pop()} in Sources */`).length - 1, 2, file);
});

test('what the page asks about places runs where the phone reports them', () => {
  // The phone tells PlaceWatcher about places on the main thread. The page's calls arrive on another, and both changed the same visit.
  for (const name of ['getStatus', 'requestLocationPermission', 'setPlaces', 'getPendingAlert', 'acknowledgeAlert', 'alertOpened', 'composeMessage', 'debugEnterPlace']) {
    const body = method(plugin, `@objc func ${name}(`);
    const main = body.indexOf('DispatchQueue.main.async');
    assert.ok(main > 0 && main < body.indexOf('PlaceWatcher.shared'), name + ' reads the places on Capacitor\'s thread');
  }
});

test('an old alert is put away only when the phone says outright that there is none', () => {
  assert.match(method(plugin, '@objc func getPendingAlert('), /pendingAlert\(\)\?\.asDictionary \?\? \["none": true\]/);
  assert.match(code('src/app.js'), /if \(due\.none\) \{ if \(shown && !alertAnswered\(\)\) backToPage\(\); \}/);
  assert.match(code('src/app.js'), /function backToPage\(\) \{\s*putAlertAway\(\);/);
});

test('the message about a hard place asks where the phone is, once, and opens within three seconds whatever comes', () => {
  // Nothing ever called requestOneLocation, so "where I am" was always the pin.
  const opened = method(plugin, '@objc func alertOpened(');
  assert.match(opened, /if UIApplication\.shared\.applicationState != \.background \{ PlaceWatcher\.shared\.requestOneLocation\(\) \}/);
  assert.equal((plugin.match(/requestOneLocation\(\)/g) || []).length, 1, 'the location is asked for somewhere else too');
  assert.match(plugin, /CAPPluginMethod\(name: "alertOpened"/);
  const ask = method(watcher, 'func requestOneLocation');
  assert.match(ask, /guard allowed, !locating,/);
  assert.equal((watcher.match(/\.requestLocation\(\)/g) || []).length, 1);
  assert.ok(!/startUpdatingLocation|defaults\.set\([^)]*[lL]ocation/.test(watcher), 'the location is followed, or saved');
  // Each way it can end lets Messages open: an answer, a failure, and no answer at all.
  for (const end of ['didUpdateLocations locations', 'didFailWithError error']) assert.match(watcher.slice(watcher.indexOf(end)).split('\n    }\n')[0], /doneLocating\(\)/, end);
  assert.match(method(watcher, 'func whenLocated'), /guard locating else \{ then\(\); return \}[\s\S]*asyncAfter\(deadline: \.now\(\) \+ seconds\) \{ self\.doneLocating\(\) \}/);
  assert.match(method(plugin, '@objc func composeMessage'), /whenLocated\(atMost: MessageLocation\.longestWait\)/);
});

test('the phone\'s own menu on a picture stays off for as long as the app has no reason written for saving to Photos', () => {
  // "Save to Photos" in that menu closes an app that hasn't one.
  if (/NSPhotoLibraryAddUsageDescription/.test(read('ios/App/App/Info.plist'))) return;
  assert.match(code('src/app-safe-area.css'), /(^|\n)img \{ -webkit-touch-callout: none; \}/);
});

test('a chosen backup file is cleared with the files the app shares, and Delete everything counts it', () => {
  assert.match(method(plugin, 'private static func emptyShareFolder'), /LeftoverCopies\.remove\(from: FileManager\.default\.temporaryDirectory/);
  const restore = code('src/ui/backup.js');
  const reading = restore.slice(restore.indexOf('picked.text()'), restore.indexOf('readBackup(text'));
  assert.match(reading, /closeScreens\(\);/, 'the web view\'s copy of the file stays once it has been read');
});

test('opening at a named place never loads the check-in page again', () => {
  const go = method(plugin, 'private func goToCheckIn');
  assert.match(go, /if CheckInPage\.isOpen\(path: webView\.url\?\.path \?\? ""\) \{\s*webView\.evaluateJavaScript/);
  assert.equal((plugin.match(/webView\.load\(/g) || []).length, 1);
});

test('the page is told how tall the status bar is with its first line, and forgets it once the phone is turned', () => {
  const main = readFileSync(new URL('../../ios/App/App/MainViewController.swift', import.meta.url), 'utf8');
  const given = method(main, 'private func keepClearOfTheStatusBar');
  assert.match(given, /injectionTime: \.atDocumentStart/);
  assert.match(given, /setProperty\('--tl-phone-top'/);
  assert.match(given, /addEventListener\('resize', function \(\) \{ page\.style\.removeProperty\('--tl-phone-top'\)/);
  assert.match(method(main, 'override open func capacitorDidLoad'), /keepClearOfTheStatusBar\(\)/);
  const css = readFileSync(new URL('../../src/app-safe-area.css', import.meta.url), 'utf8');
  assert.match(css, /\.crisis-bar \{ padding-top: calc\(2px \+ max\(env\(safe-area-inset-top, 0px\), var\(--tl-phone-top, 0px\)\)\); \}/);
});

test('the clock and the battery are light on the dark crisis strip, once the page is there', () => {
  const main = readFileSync(new URL('../../ios/App/App/MainViewController.swift', import.meta.url), 'utf8');
  assert.match(method(main, 'override open func capacitorDidLoad'), /observe\(\\\.isLoading[\s\S]*!page\.isLoading[\s\S]*setStatusBarStyle\(\.lightContent\)/);
});

// Faults the third attack found on December 23, 2026. AppShellTests and DwellTrackerTests run the rules, test/watcher-test.mjs
// runs PlaceWatcher.swift itself (`npm run test:ios`), and test/iphone-test.mjs the page; here, that the app uses them.

test('a tap on a notification is taken from the moment the app starts, with or without a page', () => {
  const app = code('ios/App/App/AppDelegate.swift');
  const launch = method(app, 'func application(_ application: UIApplication, didFinishLaunchingWithOptions');
  const first = launch.indexOf('NotificationTaps.shared.start()');
  assert.ok(first > 0 && first < launch.indexOf('return true'), 'iOS gives a tap only to who is there when the app has finished launching');
  assert.match(app, /static let shared = NotificationTaps\(\)/, 'the phone holds it weakly, so the app must keep it');
  // One place holds it: Capacitor would take it over, once there is a screen.
  const swift = ['AppDelegate', 'MainViewController', 'PlaceWatcher', 'SceneDelegate', 'TidelightPlugin'].map((name) => code(`ios/App/App/${name}.swift`)).join('\n');
  assert.equal((swift.match(/UNUserNotificationCenter\.current\(\)\.delegate = /g) || []).length, 1);
  assert.match(method(code('ios/App/App/MainViewController.swift'), 'override open func instanceDescriptor'), /handleApplicationNotifications = false/);
  assert.match(read('node_modules/@capacitor/ios/Capacitor/Capacitor/CapacitorBridge.swift'), /notificationRouter\.handleApplicationNotifications = configuration\.handleApplicationNotifications/, 'Capacitor no longer reads that setting');
  // "I'm okay" waits for nothing. A call waits for the app to be in front, and is opened in one place.
  const take = method(app, 'func take(');
  assert.match(take, /guard seen\.isNew\(/, 'the same tap could count twice');
  assert.match(take, /case \.okay:\s*PlaceWatcher\.shared\.answeredElsewhere\(/);
  assert.match(take, /case \.call\(let number\):\s*forTheFront\.add \{ if let url = URL\(string: "tel:" \+ number\) \{ UIApplication\.shared\.open\(url\) \} \}\s*if UIApplication\.shared\.applicationState == \.active \{ inFront\(\) \}/);
  assert.match(app, /selector: #selector\(inFront\), name: UIApplication\.didBecomeActiveNotification/);
  assert.equal((swift.match(/"tel:/g) || []).length, 1, 'a call could be opened twice');
  assert.match(code('ios/App/App/SceneDelegate.swift'), /connectionOptions\.notificationResponse \{ NotificationTaps\.shared\.take\(/);
});

test('everything else about notifications still goes through Capacitor, the check-in reminders above all', () => {
  const app = code('ios/App/App/AppDelegate.swift');
  assert.match(method(app, 'func take('), /case \.page, nil:\s*forThePage\.add \{ \[weak self\] in self\?\.page\?\.userNotificationCenter\(\.current\(\), didReceive: response/);
  assert.match(app, /router\.userNotificationCenter\(center, willPresent: notification, withCompletionHandler: completionHandler\)/, 'a reminder no longer shows as a banner while the app is open');
  // Handed over once the plugin is listening, and after the word it may have set itself.
  const load = method(plugin, 'override public func load');
  const there = load.indexOf('NotificationTaps.shared.pageIsThere(router)');
  assert.ok(there > load.indexOf('localNotificationHandler = self') && there > load.indexOf('goToCheckIn(hash: "#app-place-alert")') && there > load.indexOf('watcher.onAlertDue'));
});

test('one word leads to one action, and an open message is never taken for one that wasn\'t sent', () => {
  assert.match(method(plugin, 'private func goToCheckIn'), /guard let self = self, self\.launchTarget == hash,/, 'a word the page has already taken is given to it again');
  assert.ok(!/\.fragment = /.test(plugin), 'the word is in the address too, where a page loaded again finds it');
  assert.match(method(plugin, 'public func didReceive'), /sendAbout = PlaceWatcher\.shared\.alertFired\(/);
  assert.match(method(plugin, '@objc func takeLaunchTarget'), /if target == "#app-place-alert-send", !PlaceWatcher\.shared\.isUnanswered\(self\?\.sendAbout\) \{ target = "#app-place-alert" \}/, 'Send, tapped at one visit, opens Messages at another');
  assert.match(method(plugin, '@objc func composeMessage'), /cancelled: \["result": isOpen \? "open" : "cancelled"\]/);
  assert.match(method(plugin, 'private func openMessage'), /if result == "sent", let id = placeId \{ PlaceWatcher\.shared\.answeredElsewhere\(placeId: id\) \}/);
  assert.match(method(plugin, 'override public func load'), /onAlertOver = \{ \[weak self\] in self\?\.notifyListeners\("placeAlertOver"/);
  assert.match(code('src/app.js'), /addListener\('placeAlertOver', lookAgain\)/);
});

test('settings that can\'t be read yet after a restart are read once the phone is unlocked', () => {
  assert.match(method(code('ios/App/App/AppDelegate.swift'), 'func applicationProtectedDataDidBecomeAvailable'), /PlaceWatcher\.shared\.readAgain\(\)/);
  // That one is false whenever the phone is locked, and a phone in a pocket is: no alert would ever come.
  assert.ok(!/isProtectedDataAvailable/.test(watcher + code('ios/App/App/AppDelegate.swift')));
});

test('"Save 988 to your contacts" hands the phone one of the two cards in the app, and asks for nothing', () => {
  const share = method(plugin, '@objc func shareContactCard');
  assert.match(share, /ContactCard\.name\(spanish: call\.getBool\("spanish"\) \?\? false\)/, 'the page could name a file');
  assert.match(share, /subdirectory: "public\/assets"/);
  const names = [...method(code('ios/TidelightLogic/Sources/TidelightLogic/AppShell.swift'), 'static func name(spanish').matchAll(/"([\w-]+)"/g)].map((m) => m[1]);
  assert.deepEqual(names, ['988-linea-es', '988-lifeline']);
  for (const name of names) assert.match(read(`../assets/${name}.vcf`), /TEL;TYPE=VOICE:988\r?\n/);
  // The share sheet can add a card to Contacts by itself. An app that did it would need the person's permission.
  assert.ok(!/NSContactsUsageDescription/.test(read('ios/App/App/Info.plist')) && !/CNContactStore|CNContactViewController/.test(plugin));
});
