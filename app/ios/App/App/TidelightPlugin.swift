import Foundation
import Capacitor
import Contacts
import ContactsUI
import MessageUI
import PhotosUI
import UIKit
import UserNotifications
import CoreLocation
import AVFoundation
import LocalAuthentication
import WebKit

// The bridge between the app's pages and the phone for "Places that are hard for me" (idea E1).
// Draft, not reviewed, never run on a phone. Every word shown to the person arrives from
// app/src/text/*.html; this file has none of its own. The check-in reminders (pull request 19)
// use Capacitor's LocalNotifications plugin; notifications that aren't ours are passed on to it.
@objc(TidelightPlugin)
public class TidelightPlugin: CAPPlugin, CAPBridgedPlugin, NotificationHandlerProtocol {
    public let identifier = "TidelightPlugin"
    public let jsName = "Tidelight"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "getStatus", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "requestLocationPermission", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "requestNotificationPermission", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "pickPlace", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "pickContact", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "pickPhoto", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "setPlaces", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "getPendingAlert", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "acknowledgeAlert", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "alertOpened", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "composeMessage", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "takeLaunchTarget", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "debugEnterPlace", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "getCurrentLocation", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "haptic", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "setKeepAwake", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "getAudioRoute", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "lockStatus", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "unlock", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "setLock", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "lockDrawn", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "shareFile", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "shareContactCard", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "closeScreens", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "forgetTyping", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "healthStatus", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "healthAsk", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "healthWrite", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "healthRemoveAll", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "startBreathingActivity", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "endBreathingActivity", returnType: CAPPluginReturnPromise),
    ]

    private var launchTarget: String?
    private var sendAbout: DueAlertInfo? // the visit "Send my message" was tapped for
    private var composeDelegate: ComposeDelegate?
    private var contactDelegate: ContactPickDelegate?
    private var photoDelegates: [PhotoPickDelegate] = [] // each stays until its photo has come, or the second would lose the first
    // The one screen of the phone's own that the app has open over the page, if any, and the map's
    // view while it is laid below the crisis strip.
    private var openScreen: OpenScreen?
    private weak var mapView: UIView?
    // The app lock: whether the person turned it on, whether the phone has confirmed them since
    // the app was last in the background, and the plain cover shown in the app switcher.
    private var lockEnabled = false
    private var unlocked = false
    private var privacyCover: UIView?
    private var privacyCoverTop: NSLayoutConstraint?
    private var coverTop: CGFloat = 0
    private var coverRound = 0
    private var activeAgain = true
    private var drawnCall: CAPPluginCall?
    private var oneLocation: OneLocationRequest?
    private let lightImpact = UIImpactFeedbackGenerator(style: .light)
    private let mediumImpact = UIImpactFeedbackGenerator(style: .medium)
    private let softImpact = UIImpactFeedbackGenerator(style: .soft)
    private let selection = UISelectionFeedbackGenerator()
    private let notice = UINotificationFeedbackGenerator()

    override public func load() {
        // A breathing session that was cut short (the app was closed) leaves nothing on the Lock Screen.
        if #available(iOS 16.2, *) { TidelightBreathing.end {} }
        // Nor does a copy of the person's data, if the app was closed while its share sheet was open.
        TidelightPlugin.emptyShareFolder()
        #if DEBUG && targetEnvironment(simulator)
        quietForAutomatedRuns()
        #endif
        // The reminders plugin registered its own handler before this plugin loaded. Keep hold of it,
        // so a check-in reminder still shows while the app is open and its taps still reach the page.
        if let earlier = bridge?.notificationRouter.localNotificationHandler, earlier !== self { reminders = earlier }
        bridge?.notificationRouter.localNotificationHandler = self
        let center = NotificationCenter.default
        for name in [UIApplication.didEnterBackgroundNotification, UIScene.didEnterBackgroundNotification] {
            center.addObserver(self, selector: #selector(appWentToBackground), name: name, object: nil)
        }
        for name in [UIApplication.willEnterForegroundNotification, UIScene.willEnterForegroundNotification] {
            center.addObserver(self, selector: #selector(appComingBack), name: name, object: nil)
        }
        center.addObserver(self, selector: #selector(appActiveAgain), name: UIApplication.didBecomeActiveNotification, object: nil)
        let watcher = PlaceWatcher.shared
        watcher.start()
        watcher.onAlertDue = { [weak self] info in
            self?.notifyListeners("placeAlert", data: info.asDictionary, retainUntilConsumed: true)
        }
        watcher.onAlertOver = { [weak self] in self?.notifyListeners("placeAlertOver", data: [:]) }
        watcher.onAuthorizationChange = { [weak self] in
            self?.notifyListeners("statusChange", data: watcher.status())
        }
        // Opened with an alert already due (for example after a tap the page missed): go to it.
        if watcher.pendingAlert() != nil { goToCheckIn(hash: "#app-place-alert") }
        // Opened from the widget, through the app's own address (tidelight://open/...).
        center.addObserver(self, selector: #selector(openedByAddress(_:)), name: .capacitorOpenURL, object: nil)
        if let url = ApplicationDelegateProxy.shared.lastURL { open(address: url) }
        // Opened by a shortcut (the Shortcuts app or Siri), which names the same two places.
        center.addObserver(self, selector: #selector(openedByShortcut(_:)), name: .tidelightShortcut, object: nil)
        if let word = TidelightShortcuts.pending { open(place: word) }
        // Last: a tap on a notification that was waiting for the page is the newest word on where to go.
        if let router = bridge?.notificationRouter { NotificationTaps.shared.pageIsThere(router) }
    }

    // MARK: - Opened from the widget

    // A widget names a place in the app: the plan, a minute of breathing, grounding, the journal, or
    // the Hope box (the last three only from the calm scene's button). Anything else, and
    // any address this doesn't know, just opens the app. The page decides what to show, and the
    // app lock, if it is on, still covers it. Nothing is read from the address but that one word.
    private static let openTargets = ["plan": "#tl-plan", "breathe": "#tl-breathe", "ground": "#tl-ground", "journal": "#ci-journal", "hope": "#app-hope"]

    @objc private func openedByAddress(_ notification: Notification) {
        guard let info = notification.object as? [String: Any], let url = info["url"] as? URL else { return }
        open(address: url)
    }

    private func open(address url: URL) {
        guard url.scheme == "tidelight", url.host == "open" else { return }
        open(place: url.lastPathComponent)
    }

    @objc private func openedByShortcut(_ notification: Notification) {
        guard let word = notification.object as? String else { return }
        open(place: word)
    }

    // One word, from the widget's address or from a shortcut. A word this doesn't know does nothing.
    private func open(place word: String) {
        TidelightShortcuts.pending = nil
        guard let hash = TidelightPlugin.openTargets[word] else { return }
        goToCheckIn(hash: hash)
    }

    // MARK: - Automated Simulator runs make no sound

    #if DEBUG && targetEnvironment(simulator)
    // Only in a debug build, only in the Simulator, and only when launched with the argument
    // "-TidelightQuiet YES": each page gets a script that silences text-to-speech, recordings, and
    // generated sound, so a test run never plays the voice guide out loud. The app's own audio
    // code is untouched and still runs in full. The script is the same text as QUIET_SOURCE in
    // test/quiet.mjs; a unit test keeps the two identical.
    private func quietForAutomatedRuns() {
        guard UserDefaults.standard.bool(forKey: "TidelightQuiet") else { return }
        let script = WKUserScript(source: TidelightPlugin.quietScript, injectionTime: .atDocumentStart, forMainFrameOnly: false)
        bridge?.webView?.configuration.userContentController.addUserScript(script)
        print("Tidelight: quiet test run, audio muted")
    }

    private static let quietScript = #"""
    (function () {
      if (window.__tidelightQuiet) return;
      window.__tidelightQuiet = true;
      var current = null;
      var fire = function (line, type) { try { line.dispatchEvent(new Event(type)); } catch (e) { if (typeof line['on' + type] === 'function') line['on' + type]({ type: type }); } };
      var speech = {
        speaking: false, pending: false, paused: false, onvoiceschanged: null,
        getVoices: function () { return []; },
        speak: function (line) {
          speech.cancel();
          current = line; speech.speaking = true; fire(line, 'start');
          var ms = Math.min(4000, 400 + String((line && line.text) || '').length * 40);
          line.__quietTimer = setTimeout(function () { if (current !== line) return; current = null; speech.speaking = false; fire(line, 'end'); }, ms);
        },
        cancel: function () { if (!current) return; var line = current; current = null; speech.speaking = false; clearTimeout(line.__quietTimer); fire(line, 'error'); },
        pause: function () { speech.paused = true; },
        resume: function () { speech.paused = false; },
        addEventListener: function () {}, removeEventListener: function () {}
      };
      try { Object.defineProperty(window, 'speechSynthesis', { configurable: true, get: function () { return speech; } }); } catch (e) { /* stays as it was */ }
      var Media = window.HTMLMediaElement;
      if (Media && Media.prototype.play) {
        var play = Media.prototype.play;
        Media.prototype.play = function () { this.muted = true; return play.apply(this, arguments); };
      }
      var Real = window.AudioContext || window.webkitAudioContext;
      var Base = window.BaseAudioContext || Real;
      var out = Real && Base && Object.getOwnPropertyDescriptor(Base.prototype, 'destination');
      if (Real && out && out.get) {
        var Quiet = class extends Real {
          get destination() {
            if (!this.__quietOut) { this.__quietOut = this.createGain(); this.__quietOut.gain.value = 0; this.__quietOut.connect(out.get.call(this)); }
            return this.__quietOut;
          }
        };
        if (window.AudioContext) window.AudioContext = Quiet;
        if (window.webkitAudioContext) window.webkitAudioContext = Quiet;
      }
    })();
    """#
    #endif

    // MARK: - Status and permissions

    // Everything that reads or changes PlaceWatcher does it on the main thread, where the phone tells it about places.
    // The page's calls arrive on a thread of Capacitor's own.
    @objc func getStatus(_ call: CAPPluginCall) {
        UNUserNotificationCenter.current().getNotificationSettings { settings in
            DispatchQueue.main.async {
                var status = PlaceWatcher.shared.status()
                switch settings.authorizationStatus {
                case .notDetermined: status["notificationAuthorization"] = "notDetermined"
                case .denied: status["notificationAuthorization"] = "denied"
                default: status["notificationAuthorization"] = "authorized"
                }
                status["canSendText"] = MFMessageComposeViewController.canSendText()
                #if DEBUG
                status["debugBuild"] = true
                #else
                status["debugBuild"] = false
                #endif
                call.resolve(status)
            }
        }
    }

    /// iOS asks in two steps: "while using" first, then "always". The second question may be shown
    /// by iOS later, on its own schedule. The page shows what was granted.
    @objc func requestLocationPermission(_ call: CAPPluginCall) {
        DispatchQueue.main.async {
            let watcher = PlaceWatcher.shared
            let current = watcher.status()["locationAuthorization"] as? String ?? ""
            if current == "notDetermined" { watcher.requestWhenInUse() } else { watcher.requestAlways() }
            call.resolve(watcher.status())
        }
    }

    @objc func requestNotificationPermission(_ call: CAPPluginCall) {
        UNUserNotificationCenter.current().requestAuthorization(options: [.alert, .sound, .badge]) { granted, _ in
            call.resolve(["granted": granted])
        }
    }

    // MARK: - The phone's own screens, opened over the page

    // The map, the pickers, the share sheet, and Messages are the phone's screens, in front of the
    // page. The page's lock screen can't cover them, and going Home with Exit changes only the page
    // underneath, so the app has to be able to end them itself (closeScreens).

    /// The place for one screen, or nil with the call already answered as cancelled: another one is
    /// open (a second quick tap), or the app is locked and this one would open in front of the lock.
    /// Only the message about a hard place may open while the app is locked: like the alert it
    /// belongs to, it is never behind the lock.
    private func startScreen(_ call: CAPPluginCall, cancelled: [String: Any], evenLocked: Bool = false) -> OpenScreen? {
        // Gone without an answer (some are swiped away without a word to the app): that was a cancel, and
        // it must never keep the next one, least of all the message about a hard place, from opening.
        if let earlier = openScreen, earlier.isShowing?() == false { finish(earlier, earlier.cancelled) }
        guard openScreen == nil, evenLocked || !isLocked else { call.resolve(cancelled); return nil }
        let screen = OpenScreen(call, cancelled: cancelled)
        openScreen = screen
        return screen
    }

    /// The person is done with a screen: its call is answered, and another may open.
    private func finish(_ screen: OpenScreen, _ answer: [String: Any]) {
        if openScreen === screen { openScreen = nil }
        screen.answer(answer)
    }
    private func finish(_ screen: OpenScreen, error: String) {
        if openScreen === screen { openScreen = nil }
        screen.refuse(error)
    }

    /// Shows a screen in front of whatever is in front, once anything still sliding in or out is done
    /// (the phone ignores a screen shown during that, and the page would wait for its answer for good).
    private func show(_ controller: UIViewController, for screen: OpenScreen, tries: Int = 20) {
        guard openScreen === screen else { return } // ended while it waited
        guard var front = bridge?.viewController else { finish(screen, screen.cancelled); return }
        while let next = front.presentedViewController { front = next }
        if tries > 0, front.isBeingDismissed || front.isBeingPresented {
            DispatchQueue.main.asyncAfter(deadline: .now() + 0.1) { [weak self] in self?.show(controller, for: screen, tries: tries - 1) }
            return
        }
        screen.takeAway = { [weak controller] in TidelightPlugin.takeAway(controller) }
        front.present(controller, animated: true)
        screen.isShowing = { [weak controller] in controller?.presentingViewController != nil }
    }

    /// Takes a screen away at once. The phone can ignore that while the screen is still sliding in, so
    /// it is looked at again until it has gone.
    private static func takeAway(_ controller: UIViewController?, tries: Int = 20) {
        guard let shown = controller, let from = shown.presentingViewController else { return }
        if !shown.isBeingDismissed { from.dismiss(animated: false) }
        guard tries > 0 else { return }
        DispatchQueue.main.asyncAfter(deadline: .now() + 0.1) { [weak shown] in takeAway(shown, tries: tries - 1) }
    }

    /// Ends the screen that is open, at once and as cancelled. All but one: the message about a hard
    /// place. It opens from the place alert, which works while the app is locked, and someone who
    /// left the app for a moment must find it still there to send. The share sheet that the Share plugin
    /// opens ("Share this reflection") is the app's too, so it is ended the same way. So is what the phone
    /// opens for words chosen on the page, Look Up and Translate: it shows those words, in front of the lock.
    /// Left alone: the phone's question about who is holding it, which isn't one of the app's screens;
    /// the phone's choosers for a file or a photo, which show its own and which the web view would never
    /// open again if they were taken away; and a question in the middle of being asked.
    private func endScreens() {
        if let message = openScreen, message.isMessage, message.isShowing?() != false { return }
        if let screen = openScreen {
            openScreen = nil
            screen.end()
        }
        guard let shown = bridge?.viewController?.presentedViewController else { return }
        guard let sheet = shown as? UIActivityViewController, let handler = sheet.completionWithItemsHandler else {
            if !(shown is UIDocumentPickerViewController || shown is PHPickerViewController || shown is UIImagePickerController || shown is UIAlertController) {
                TidelightPlugin.takeAway(shown)
            }
            return
        }
        // The phone doesn't tell a sheet's owner that the app took it away.
        sheet.completionWithItemsHandler = nil
        TidelightPlugin.takeAway(sheet)
        handler(nil, false, nil, nil)
    }

    /// Asked by the page when its lock screen goes up, after Exit, once it has read a backup file, and by Delete
    /// everything. Says whether every file that could hold what the person saved is gone.
    @objc func closeScreens(_ call: CAPPluginCall) {
        DispatchQueue.main.async { [weak self] in
            self?.endScreens()
            call.resolve(["shareFolderEmpty": TidelightPlugin.emptyShareFolder()])
        }
    }

    /// The phone's list of what was typed, for its own Undo and Redo (a shake, or three fingers). The page can't
    /// empty it, so words the app took away would come back. The page asks (src/ui/forget-typing.js) once they are gone.
    @objc func forgetTyping(_ call: CAPPluginCall) {
        DispatchQueue.main.async { [weak self] in
            self?.bridge?.webView?.undoManager?.removeAllActions()
            call.resolve()
        }
    }

    // MARK: - Choosing a place and people

    @objc func pickPlace(_ call: CAPPluginCall) {
        let words = call.getObject("words") ?? [:]
        var initial: PlacePickerViewController.Place?
        if let lat = call.getDouble("latitude"), let lng = call.getDouble("longitude") {
            initial = PlacePickerViewController.Place(name: call.getString("name") ?? "", latitude: lat, longitude: lng, radius: call.getDouble("radius") ?? 200)
        }
        DispatchQueue.main.async { [weak self] in
            guard let self = self, let screen = self.startScreen(call, cancelled: ["cancelled": true]) else { return }
            let picker = PlacePickerViewController(words: words, initial: initial, defaultRadius: call.getDouble("radius") ?? 200)
            picker.completion = { [weak self] place in
                if let p = place {
                    self?.finish(screen, ["name": p.name, "latitude": p.latitude, "longitude": p.longitude, "radius": p.radius])
                } else {
                    self?.finish(screen, screen.cancelled)
                }
            }
            let nav = UINavigationController(rootViewController: picker)
            // The map is laid over the page from the bottom of the crisis strip down, so the strip
            // (Call 988, Text 988, Call 911, Quick exit) is never under it. Only if the page gave no
            // place for the strip does it take the whole screen. (It asked for 300 points once, and with the phone on its side that
            // covered the strip: seen in the Simulator, December 23, 2026.)
            let top = CGFloat(call.getDouble("top") ?? 0)
            self.bridge?.viewController?.view.endEditing(true) // the page is its full height again before the map is laid over it
            if let host = self.bridge?.viewController, top > 0, top < host.view.bounds.height - 160 {
                screen.takeAway = { [weak picker] in picker?.close() }
                screen.isShowing = { [weak nav] in nav?.parent != nil }
                self.mapView = nav.view
                host.addChild(nav)
                nav.view.frame = CGRect(x: 0, y: top, width: host.view.bounds.width, height: host.view.bounds.height - top)
                nav.view.autoresizingMask = [.flexibleWidth, .flexibleHeight]
                host.view.addSubview(nav.view)
                nav.didMove(toParent: host)
                UIAccessibility.post(notification: .screenChanged, argument: nav.view)
            } else {
                nav.modalPresentationStyle = .fullScreen
                self.show(nav, for: screen)
            }
        }
    }

    /// The phone's own contact picker. It needs no permission and the app receives only the one
    /// contact the person taps: a name and a phone number, kept on the phone.
    @objc func pickContact(_ call: CAPPluginCall) {
        DispatchQueue.main.async { [weak self] in
            guard let self = self, let screen = self.startScreen(call, cancelled: ["cancelled": true]) else { return }
            let picker = CNContactPickerViewController()
            picker.displayedPropertyKeys = [CNContactPhoneNumbersKey]
            picker.predicateForEnablingContact = NSPredicate(format: "phoneNumbers.@count > 0")
            picker.predicateForSelectionOfContact = NSPredicate(format: "phoneNumbers.@count == 1")
            let delegate = ContactPickDelegate { [weak self] result in
                self?.contactDelegate = nil
                self?.finish(screen, result.map { ["name": $0.name, "phone": $0.phone] } ?? screen.cancelled)
            }
            self.contactDelegate = delegate
            picker.delegate = delegate
            self.show(picker, for: screen)
        }
    }

    // MARK: - One photo for the Hope box

    // The system's photo picker runs outside the app and hands back only the photo the person
    // chooses. It shows the photo library, never the camera, and needs no permission. The web
    // page's own file chooser can offer "Take Photo", which this app states no reason to use.
    @objc func pickPhoto(_ call: CAPPluginCall) {
        DispatchQueue.main.async { [weak self] in
            guard let self = self, let screen = self.startScreen(call, cancelled: ["cancelled": true]) else { return }
            var config = PHPickerConfiguration()
            config.filter = .images
            config.selectionLimit = 1
            let picker = PHPickerViewController(configuration: config)
            let delegate = PhotoPickDelegate { [weak self] from, result in
                self?.photoDelegates.removeAll { $0 === from }
                switch result {
                case .cancelled: self?.finish(screen, screen.cancelled)
                case .problem: self?.finish(screen, ["problem": true])
                case .photo(let dataUrl): self?.finish(screen, ["dataUrl": dataUrl])
                }
            }
            // The picker is gone, but the photo may still be on its way (from iCloud): another screen may
            // open meanwhile, and a photo the person has already chosen isn't cancelled by the lock.
            delegate.closed = { [weak self] in if self?.openScreen === screen { self?.openScreen = nil } }
            self.photoDelegates.append(delegate)
            picker.delegate = delegate
            picker.presentationController?.delegate = delegate
            self.show(picker, for: screen)
        }
    }

    // MARK: - The app lock, and a copy of the person's data

    // The lock uses the phone's own check (Face ID, Touch ID, or the phone's passcode). The app
    // keeps no code of its own, and nothing about the check leaves the phone.
    @objc func lockStatus(_ call: CAPPluginCall) {
        var problem: NSError?
        let available = LAContext().canEvaluatePolicy(.deviceOwnerAuthentication, error: &problem)
        call.resolve(["available": available, "reason": available ? "" : "noPasscode", "unlocked": unlocked])
    }

    /// The lock is on and the phone hasn't confirmed the person since the app was last in the
    /// background. As in the page, a phone that can no longer check leaves the app open.
    private var isLocked: Bool {
        lockEnabled && !unlocked && LAContext().canEvaluatePolicy(.deviceOwnerAuthentication, error: nil)
    }

    // The page says it has drawn its lock screen (or, if the lock no longer applies, its own
    // screen). The cover goes a moment after that, and not before the app is fully in front
    // again: until then the phone still shows the page as it was when the app left the screen.
    // The call is answered once the cover is off, and the page asks for Face ID only then.
    @objc func lockDrawn(_ call: CAPPluginCall) {
        DispatchQueue.main.async { [weak self] in
            guard let self = self, self.privacyCover != nil else { call.resolve(); return }
            self.drawnCall?.resolve()
            self.drawnCall = call
            if self.activeAgain { self.finishDrawn() }
        }
    }

    @objc private func appActiveAgain() {
        activeAgain = true
        if drawnCall != nil { finishDrawn() }
    }

    private func finishDrawn() {
        let call = drawnCall
        drawnCall = nil
        liftPrivacyCover(after: 0.35) { call?.resolve() }
    }

    @objc func unlock(_ call: CAPPluginCall) {
        let context = LAContext()
        var problem: NSError?
        guard context.canEvaluatePolicy(.deviceOwnerAuthentication, error: &problem) else {
            call.resolve(["ok": false, "available": false])
            return
        }
        let reason = call.getString("reason") ?? "Tidelight"
        context.evaluatePolicy(.deviceOwnerAuthentication, localizedReason: reason) { [weak self] ok, _ in
            DispatchQueue.main.async {
                if ok { self?.unlocked = true }
                call.resolve(["ok": ok, "available": true])
            }
        }
    }

    // The page also says where the crisis strip ends, now and whenever that changes: when the phone
    // is turned, or the text gets larger. A cover or a map that is already up moves with it, so it
    // neither leaves a band of the app showing nor hides part of the strip.
    @objc func setLock(_ call: CAPPluginCall) {
        let enabled = call.getBool("enabled") ?? false
        let top = call.getDouble("top")
        DispatchQueue.main.async { [weak self] in
            defer { call.resolve() }
            guard let self = self else { return }
            self.lockEnabled = enabled
            if let top = top, top.isFinite {
                self.coverTop = CGFloat(min(max(0, top), 10_000))
                self.placeCover()
                self.moveMap()
            }
            if !enabled { self.removePrivacyCover() }
        }
    }

    // From the end of the strip down to the bottom of the window, whatever size the window is now.
    private func placeCover() { privacyCoverTop?.constant = coverTop }

    private func moveMap() {
        guard coverTop > 0, let map = mapView, let page = map.superview, coverTop < page.bounds.height else { return }
        map.frame = CGRect(x: 0, y: coverTop, width: page.bounds.width, height: page.bounds.height - coverTop)
    }

    // Leaving the app ends the unlocked time. While the lock is on, the phone's own screens that the
    // app opened are ended first: they are in front of the page, so its lock screen can't cover them,
    // and the next person to open the app would find the map or the file still there. Only when the
    // app has really left: Face ID and Notification Center make it inactive too, and end nothing.
    // Then a plain cover goes over the app, so the picture the phone keeps for the app switcher shows
    // nothing saved. The cover starts below the crisis strip (the page says where that ends), so the
    // strip, with Call 988, Text 988, Call 911, and Quick exit, is never under it.
    @objc private func appWentToBackground() {
        unlocked = false
        coverRound += 1
        activeAgain = false
        drawnCall?.resolve()
        drawnCall = nil
        if lockEnabled {
            endScreens()
            TidelightPlugin.emptyShareFolder()
        }
        guard lockEnabled, privacyCover == nil, let window = bridge?.viewController?.view.window else { return }
        let cover = UIView()
        cover.translatesAutoresizingMaskIntoConstraints = false
        cover.backgroundColor = .systemBackground
        window.addSubview(cover)
        // Held to the window's edges, so it still reaches them after the phone is turned. The top gives
        // way first: turned on its side, the window can be shorter than the strip was.
        let top = cover.topAnchor.constraint(equalTo: window.topAnchor, constant: coverTop)
        top.priority = .defaultHigh
        NSLayoutConstraint.activate([
            top,
            cover.leadingAnchor.constraint(equalTo: window.leadingAnchor),
            cover.trailingAnchor.constraint(equalTo: window.trailingAnchor),
            cover.bottomAnchor.constraint(equalTo: window.bottomAnchor),
        ])
        window.layoutIfNeeded() // the picture for the app switcher is taken as soon as this returns
        privacyCover = cover
        privacyCoverTop = top
    }

    // Coming back, the cover stays until the page says it has drawn its lock screen (lockDrawn),
    // so the screen the person left never shows for a moment. If the page never says so, the
    // cover goes anyway after a few seconds: the app must never stay covered.
    @objc private func appComingBack() { liftPrivacyCover(after: 3) }

    private func liftPrivacyCover(after seconds: TimeInterval, then done: (() -> Void)? = nil) {
        let round = coverRound
        DispatchQueue.main.asyncAfter(deadline: .now() + seconds) { [weak self] in
            defer { done?() }
            guard let self = self, self.coverRound == round, UIApplication.shared.applicationState != .background else { return }
            self.removePrivacyCover()
        }
    }

    private func removePrivacyCover() {
        privacyCover?.removeFromSuperview()
        privacyCover = nil
        privacyCoverTop = nil
    }

    // One text file, written to a folder of its own in the app's temporary files, handed to the
    // phone's share sheet, and deleted when the sheet closes. The person chooses where it goes; the
    // app sends it nowhere. It can hold everything the person has saved, unlocked, so there is never
    // more than one, and none is left behind: the folder is emptied before each file, when the app
    // starts (it may have been closed with the sheet open), and by Delete everything.
    private static let shareFolder = FileManager.default.temporaryDirectory.appendingPathComponent(LeftoverCopies.shareFolder, isDirectory: true)

    // The same goes for a backup file chosen to restore from: the web view keeps a copy of its own (LeftoverCopies).
    @discardableResult
    private static func emptyShareFolder() -> Bool {
        LeftoverCopies.remove(from: FileManager.default.temporaryDirectory, appId: Bundle.main.bundleIdentifier ?? "")
    }

    @objc func shareFile(_ call: CAPPluginCall) {
        guard let text = call.getString("text") else { call.reject("no text"); return }
        let wanted = (call.getString("name") ?? "tidelight.txt").replacingOccurrences(of: "/", with: "-")
        DispatchQueue.main.async { [weak self] in
            guard let self = self, let host = self.bridge?.viewController else { call.reject("no screen to show the share sheet on"); return }
            // Before anything is written: a second quick tap used to write a second file, whose sheet
            // never opened, and so was never deleted.
            guard let screen = self.startScreen(call, cancelled: ["completed": false]) else { return }
            screen.tidyUp = { TidelightPlugin.emptyShareFolder() }
            TidelightPlugin.emptyShareFolder()
            let file = TidelightPlugin.shareFolder.appendingPathComponent(wanted.isEmpty ? "tidelight.txt" : wanted)
            do {
                try FileManager.default.createDirectory(at: TidelightPlugin.shareFolder, withIntermediateDirectories: true)
                // Unreadable while the phone itself is locked.
                try Data(text.utf8).write(to: file, options: [.atomic, .completeFileProtection])
            } catch {
                self.finish(screen, error: "could not write the file")
                return
            }
            self.showShareSheet(file, for: screen, over: host)
        }
    }

    /// "Save 988 to your contacts": the contact card that came with the app, handed to the phone's share sheet, which can
    /// add it to the person's contacts. The app itself is never let into them. Rejected when the card isn't there, and the
    /// page then follows its link.
    @objc func shareContactCard(_ call: CAPPluginCall) {
        let name = ContactCard.name(spanish: call.getBool("spanish") ?? false)
        guard let card = Bundle.main.url(forResource: name, withExtension: "vcf", subdirectory: "public/assets") else { call.reject("no card"); return }
        DispatchQueue.main.async { [weak self] in
            guard let self = self, let host = self.bridge?.viewController else { call.reject("no screen to show the share sheet on"); return }
            guard let screen = self.startScreen(call, cancelled: ["completed": false]) else { return }
            self.showShareSheet(card, for: screen, over: host)
        }
    }

    private func showShareSheet(_ file: URL, for screen: OpenScreen, over host: UIViewController) {
        let sheet = UIActivityViewController(activityItems: [file], applicationActivities: nil)
        sheet.completionWithItemsHandler = { [weak self] _, completed, _, _ in
            self?.finish(screen, ["completed": completed])
        }
        if let popover = sheet.popoverPresentationController {
            popover.sourceView = host.view
            popover.sourceRect = CGRect(x: host.view.bounds.midX, y: host.view.bounds.midY, width: 0, height: 0)
            popover.permittedArrowDirections = []
        }
        show(sheet, for: screen)
    }

    // MARK: - A breathing session on the Lock Screen (only if the person turns it on)

    @objc func startBreathingActivity(_ call: CAPPluginCall) {
        let seconds = min(max(call.getDouble("seconds") ?? 60, 10), 3600)
        if #available(iOS 16.2, *) {
            TidelightBreathing.start(seconds: seconds) { started in call.resolve(["started": started]) }
        } else {
            call.resolve(["started": false])
        }
    }

    @objc func endBreathingActivity(_ call: CAPPluginCall) {
        if #available(iOS 16.2, *) {
            TidelightBreathing.end { call.resolve() }
        } else {
            call.resolve()
        }
    }

    // MARK: - Apple Health (only if the person turns it on)

    @objc func healthStatus(_ call: CAPPluginCall) {
        call.resolve(["status": TidelightHealth.shared.status()])
    }

    @objc func healthAsk(_ call: CAPPluginCall) {
        TidelightHealth.shared.ask { status in call.resolve(["status": status]) }
    }

    // One finished meditation: when it started and how many seconds it lasted. Nothing else.
    @objc func healthWrite(_ call: CAPPluginCall) {
        guard let started = call.getDouble("startedAt"), started.isFinite, let seconds = call.getDouble("seconds"), seconds > 0, seconds <= 4 * 60 * 60 else {
            call.resolve(["saved": false])
            return
        }
        let start = Date(timeIntervalSince1970: started / 1000)
        TidelightHealth.shared.write(start: start, end: start.addingTimeInterval(seconds)) { saved in
            call.resolve(["saved": saved])
        }
    }

    @objc func healthRemoveAll(_ call: CAPPluginCall) {
        TidelightHealth.shared.removeAll { removed, count in
            call.resolve(["removed": removed, "count": count])
        }
    }

    // MARK: - The feature's settings, kept on the phone

    @objc func setPlaces(_ call: CAPPluginCall) {
        // Every number is checked and brought into range here (PlacesConfig.swift).
        guard let object = call.getObject("config"), let config = PlacesConfig.fromPage(object) else {
            call.reject("config is missing or malformed")
            return
        }
        DispatchQueue.main.async {
            PlaceWatcher.shared.apply(config)
            call.resolve(PlaceWatcher.shared.status())
        }
    }

    /// The alert that is due, or `none`, said outright: the page puts an old alert away for that word and for nothing less.
    @objc func getPendingAlert(_ call: CAPPluginCall) {
        DispatchQueue.main.async { call.resolve(PlaceWatcher.shared.pendingAlert()?.asDictionary ?? ["none": true]) }
    }

    @objc func acknowledgeAlert(_ call: CAPPluginCall) {
        guard let id = call.getString("placeId") else { call.reject("placeId is missing"); return }
        let okay = call.getBool("okay") ?? false
        DispatchQueue.main.async { [weak self] in
            // "I'm okay", tapped while the message was still waiting to open: it doesn't open after that.
            if okay, let message = self?.openScreen, message.isMessage, message.isShowing == nil { self?.finish(message, message.cancelled) }
            PlaceWatcher.shared.acknowledge(placeId: id)
            call.resolve()
        }
    }

    /// The alert screen has just opened. The one time the phone is asked where it is for the message, and never while
    /// the app is in the background.
    @objc func alertOpened(_ call: CAPPluginCall) {
        DispatchQueue.main.async {
            if UIApplication.shared.applicationState != .background { PlaceWatcher.shared.requestOneLocation() }
            call.resolve()
        }
    }

    /// Opens the phone's own Messages composer with the chosen people and the message filled in.
    /// iOS never lets an app send a text by itself: the person taps Send, or cancels. When this phone
    /// can't send texts (for example the Simulator), the share sheet opens instead.
    @objc func composeMessage(_ call: CAPPluginCall) {
        let placeId = call.getString("placeId")
        let message = call.getString("message")
        let linkLabel = call.getString("linkLabel") ?? "Tidelight"
        DispatchQueue.main.async { [weak self] in
            guard let self = self, self.bridge?.viewController != nil else { call.reject("no view"); return }
            // The message comes before anything else that is open, such as the map. A second quick tap
            // on Send leaves the message that is already opening as it is.
            self.endScreens()
            // Messages is open already, or opening: "open" isn't an answer, so the page doesn't say that nothing was sent.
            let isOpen = self.openScreen.map { $0.isMessage && $0.isShowing?() != false } ?? false
            guard let screen = self.startScreen(call, cancelled: ["result": isOpen ? "open" : "cancelled"], evenLocked: true) else { return }
            screen.isMessage = true
            // The phone was asked where it is when the alert opened. If it is still working that out, Messages waits two
            // seconds at the most, and then opens with the place itself.
            let watcher = PlaceWatcher.shared
            watcher.whenLocated(atMost: MessageLocation.longestWait) { [weak self] in
                var text = message ?? watcher.config.message
                if let point = watcher.locationForMessage(placeId: placeId) {
                    text += "\n" + String(format: "https://maps.apple.com/?ll=%.5f,%.5f&q=%@", point.latitude, point.longitude,
                                          linkLabel.addingPercentEncoding(withAllowedCharacters: .urlQueryAllowed) ?? "")
                }
                self?.openMessage(text, to: watcher.config.contacts.map { $0.phone }.filter { !$0.isEmpty }, about: placeId, for: screen)
            }
        }
    }

    private func openMessage(_ text: String, to phones: [String], about placeId: String?, for screen: OpenScreen) {
        guard openScreen === screen else { return } // answered while it waited
        if MFMessageComposeViewController.canSendText() {
            let composer = MFMessageComposeViewController()
            composer.recipients = phones
            composer.body = text
            let delegate = ComposeDelegate { [weak self] result in
                self?.composeDelegate = nil
                self?.finish(screen, ["result": result])
                // The page says so too, but the phone may have had to load it again meanwhile, and that one knows of no message.
                if result == "sent", let id = placeId { PlaceWatcher.shared.answeredElsewhere(placeId: id) }
            }
            composeDelegate = delegate
            composer.messageComposeDelegate = delegate
            show(composer, for: screen)
        } else {
            let sheet = UIActivityViewController(activityItems: [text], applicationActivities: nil)
            sheet.completionWithItemsHandler = { [weak self] _, completed, _, _ in
                self?.finish(screen, ["result": completed ? "shared" : "cancelled", "fallback": true])
            }
            sheet.popoverPresentationController?.sourceView = bridge?.viewController?.view
            show(sheet, for: screen)
        }
    }

    /// Test builds only. In a release build this does nothing.
    @objc func debugEnterPlace(_ call: CAPPluginCall) {
        #if DEBUG
        DispatchQueue.main.async {
            if let id = call.getString("placeId") { PlaceWatcher.shared.debugEnter(placeId: id) }
            call.resolve(["done": true])
        }
        #else
        call.resolve(["done": false])
        #endif
    }

    // MARK: - The redesign: one location on request, haptics, keeping the screen awake, audio route

    /// Where the phone is right now, once, and only when the page asks (to save a home spot, or to
    /// check whether the person is near it). Nothing is watched, kept here, or sent anywhere.
    @objc func getCurrentLocation(_ call: CAPPluginCall) {
        DispatchQueue.main.async { [weak self] in
            let request = OneLocationRequest { location in
                self?.oneLocation = nil
                if let l = location {
                    call.resolve(["latitude": l.coordinate.latitude, "longitude": l.coordinate.longitude, "accuracy": l.horizontalAccuracy])
                } else {
                    call.resolve(["unavailable": true])
                }
            }
            self?.oneLocation = request
            request.start()
        }
    }

    /// One short, discrete haptic. The page chooses which and how often; nothing here repeats.
    @objc func haptic(_ call: CAPPluginCall) {
        let style = call.getString("style") ?? "light"
        DispatchQueue.main.async { [weak self] in
            guard let self = self else { return }
            switch style {
            case "selection": self.selection.selectionChanged()
            case "soft": self.softImpact.impactOccurred(intensity: CGFloat(call.getDouble("intensity") ?? 0.6))
            case "medium": self.mediumImpact.impactOccurred(intensity: CGFloat(call.getDouble("intensity") ?? 1.0))
            case "success": self.notice.notificationOccurred(.success)
            case "warning": self.notice.notificationOccurred(.warning)
            default: self.lightImpact.impactOccurred(intensity: CGFloat(call.getDouble("intensity") ?? 1.0))
            }
            call.resolve()
        }
    }

    /// Keeps the screen on during a meditation, and lets it sleep again afterwards.
    @objc func setKeepAwake(_ call: CAPPluginCall) {
        let on = call.getBool("on") ?? false
        DispatchQueue.main.async {
            UIApplication.shared.isIdleTimerDisabled = on
            call.resolve(["on": on])
        }
    }

    /// Whether sound would play through headphones (wired or Bluetooth). Read once, on request.
    /// iOS doesn't let an app read the silent switch, so "silent" is always unknown here.
    @objc func getAudioRoute(_ call: CAPPluginCall) {
        let outputs = AVAudioSession.sharedInstance().currentRoute.outputs
        let personal: [AVAudioSession.Port] = [.headphones, .bluetoothA2DP, .bluetoothLE, .bluetoothHFP]
        call.resolve(["headphones": outputs.contains { personal.contains($0.portType) }, "silentKnown": false])
    }

    // MARK: - Where to go when a notification opened the app

    @objc func takeLaunchTarget(_ call: CAPPluginCall) {
        DispatchQueue.main.async { [weak self] in
            var target = self?.launchTarget ?? ""
            // "Send my message" is about one visit. At any other, the alert counts down as usual.
            if target == "#app-place-alert-send", !PlaceWatcher.shared.isUnanswered(self?.sendAbout) { target = "#app-place-alert" }
            call.resolve(["target": target])
            self?.launchTarget = nil
        }
    }

    // The word is acted on once: a page that starts meanwhile takes it (takeLaunchTarget), and then there is nothing left to say.
    private func goToCheckIn(hash: String) {
        launchTarget = hash
        DispatchQueue.main.asyncAfter(deadline: .now() + 0.8) { [weak self] in
            guard let self = self, self.launchTarget == hash, let webView = self.bridge?.webView, let base = self.bridge?.config.localURL else { return }
            if CheckInPage.isOpen(path: webView.url?.path ?? "") {
                webView.evaluateJavaScript("window.dispatchEvent(new CustomEvent('tidelight-launch', {detail: '\(hash)'}))", completionHandler: nil)
            } else {
                // Without the word in the address, where a page loaded again would find it a second time. The page asks for it.
                webView.load(URLRequest(url: base.appendingPathComponent("check-in/index.html")))
            }
        }
    }

    // MARK: - NotificationHandlerProtocol

    // The reminders plugin's own handler (not the plugin itself, which doesn't handle notifications).
    // The plugin owns it for as long as the app runs.
    private weak var reminders: NotificationHandlerProtocol?
    private func otherHandler() -> NotificationHandlerProtocol? { reminders }

    public func willPresent(notification: UNNotification) -> UNNotificationPresentationOptions {
        let kind = notification.request.content.userInfo["kind"] as? String
        if kind == PlaceTap.kind {
            if let id = notification.request.content.userInfo["placeId"] as? String { PlaceWatcher.shared.alertFired(placeId: id) }
            goToCheckIn(hash: "#app-place-alert")
            return [.sound, .banner, .list]
        }
        return otherHandler()?.willPresent(notification: notification) ?? []
    }

    // Only what is for the page comes here: "I'm okay" and the two calls don't wait for it (NotificationTaps, AppDelegate.swift).
    public func didReceive(response: UNNotificationResponse) {
        let info = response.notification.request.content.userInfo
        if PlaceTap(kind: info["kind"] as? String, action: response.actionIdentifier) == .page {
            sendAbout = PlaceWatcher.shared.alertFired(placeId: info["placeId"] as? String ?? "")
            goToCheckIn(hash: response.actionIdentifier == PlaceTap.sendAction ? "#app-place-alert-send" : "#app-place-alert")
            return
        }
        otherHandler()?.didReceive(response: response)
    }
}

/// One of the phone's screens that the app opened over the page, and the call waiting for its answer.
/// The call is answered once, whichever comes first: the person, or the app ending the screen. The
/// phone doesn't tell a screen's owner that the app took it away, so the app answers for it. Used on
/// the main thread only.
private final class OpenScreen {
    let cancelled: [String: Any]
    var isMessage = false
    /// Takes the screen away at once, without an animation.
    var takeAway: (() -> Void)?
    /// Whether it is still in front of the page. Not set until it has been shown.
    var isShowing: (() -> Bool)?
    /// Runs once, before the answer.
    var tidyUp: (() -> Void)?
    private var call: CAPPluginCall?

    init(_ call: CAPPluginCall, cancelled: [String: Any]) {
        self.call = call
        self.cancelled = cancelled
    }
    func answer(_ data: [String: Any]) { waitingCall()?.resolve(data) }
    func refuse(_ problem: String) { waitingCall()?.reject(problem) }
    func end() {
        takeAway?()
        answer(cancelled)
    }
    private func waitingCall() -> CAPPluginCall? {
        guard let waiting = call else { return nil }
        call = nil
        tidyUp?()
        return waiting
    }
}

/// Asks the phone for its location once, then stops. Needs "while using the app" permission.
private final class OneLocationRequest: NSObject, CLLocationManagerDelegate {
    private let manager = CLLocationManager()
    private var completion: ((CLLocation?) -> Void)?
    init(completion: @escaping (CLLocation?) -> Void) {
        self.completion = completion
        super.init()
        manager.delegate = self
        manager.desiredAccuracy = kCLLocationAccuracyHundredMeters
    }
    func start() {
        let status = manager.authorizationStatus
        guard status == .authorizedWhenInUse || status == .authorizedAlways else { finish(nil); return }
        manager.requestLocation()
    }
    private func finish(_ location: CLLocation?) {
        completion?(location)
        completion = nil
    }
    func locationManager(_ manager: CLLocationManager, didUpdateLocations locations: [CLLocation]) { finish(locations.last) }
    func locationManager(_ manager: CLLocationManager, didFailWithError error: Error) { finish(nil) }
}

private final class ComposeDelegate: NSObject, MFMessageComposeViewControllerDelegate {
    let done: (String) -> Void
    init(done: @escaping (String) -> Void) { self.done = done }
    func messageComposeViewController(_ controller: MFMessageComposeViewController, didFinishWith result: MessageComposeResult) {
        controller.dismiss(animated: true)
        switch result {
        case .sent: done("sent")
        case .failed: done("failed")
        default: done("cancelled")
        }
    }
}

// One photo from the library, made smaller and handed to the page as a JPEG data URL. The page
// makes its own smaller copy and keeps that; nothing is written anywhere by this class.
private final class PhotoPickDelegate: NSObject, PHPickerViewControllerDelegate, UIAdaptivePresentationControllerDelegate {
    enum Result { case cancelled, problem, photo(String) }
    private static let longestEdge: CGFloat = 2048
    private let done: (PhotoPickDelegate, Result) -> Void
    var closed: (() -> Void)?
    private var answered = false
    init(done: @escaping (PhotoPickDelegate, Result) -> Void) { self.done = done }

    private func answer(_ result: Result) {
        if answered { return }
        answered = true
        done(self, result)
    }
    // Swiping the picker away is a cancel too.
    func presentationControllerDidDismiss(_ presentationController: UIPresentationController) { answer(.cancelled) }
    func picker(_ picker: PHPickerViewController, didFinishPicking results: [PHPickerResult]) {
        picker.dismiss(animated: true)
        closed?()
        guard let provider = results.first?.itemProvider else { answer(.cancelled); return }
        guard provider.canLoadObject(ofClass: UIImage.self) else { answer(.problem); return }
        provider.loadObject(ofClass: UIImage.self) { [weak self] object, _ in
            let data = (object as? UIImage).flatMap { PhotoPickDelegate.jpeg($0) }
            DispatchQueue.main.async {
                if let data = data { self?.answer(.photo("data:image/jpeg;base64," + data.base64EncodedString())) } else { self?.answer(.problem) }
            }
        }
    }
    private static func jpeg(_ image: UIImage) -> Data? {
        let longest = max(image.size.width, image.size.height)
        guard longest > 0 else { return nil }
        let scale = min(1, longestEdge / longest)
        let size = CGSize(width: max(1, (image.size.width * scale).rounded()), height: max(1, (image.size.height * scale).rounded()))
        let format = UIGraphicsImageRendererFormat.default()
        format.scale = 1
        format.opaque = true
        let small = UIGraphicsImageRenderer(size: size, format: format).image { _ in image.draw(in: CGRect(origin: .zero, size: size)) }
        return small.jpegData(compressionQuality: 0.9)
    }
}

private final class ContactPickDelegate: NSObject, CNContactPickerDelegate {
    struct Picked { let name: String; let phone: String }
    let done: (Picked?) -> Void
    init(done: @escaping (Picked?) -> Void) { self.done = done }
    func contactPickerDidCancel(_ picker: CNContactPickerViewController) { done(nil) }
    func contactPicker(_ picker: CNContactPickerViewController, didSelect contact: CNContact) {
        let name = CNContactFormatter.string(from: contact, style: .fullName) ?? ""
        let phone = contact.phoneNumbers.first?.value.stringValue ?? ""
        done(Picked(name: name, phone: phone))
    }
    func contactPicker(_ picker: CNContactPickerViewController, didSelect contactProperty: CNContactProperty) {
        let name = CNContactFormatter.string(from: contactProperty.contact, style: .fullName) ?? ""
        let phone = (contactProperty.value as? CNPhoneNumber)?.stringValue ?? ""
        done(Picked(name: name, phone: phone))
    }
}
