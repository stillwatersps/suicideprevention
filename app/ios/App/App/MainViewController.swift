import UIKit
import Capacitor
import WebKit

// The app's web view, with the Tidelight native plugin registered. Set in Main.storyboard.
class MainViewController: CAPBridgeViewController {
    private var firstPage: NSKeyValueObservation?
    private var keyboard: CGRect? // where the keyboard is on the phone's screen, while it is up
    private var typing = false

    override open func capacitorDidLoad() {
        bridge?.registerPluginInstance(TidelightPlugin())
        bridge?.registerPluginInstance(NoHttpPlugin())
        NoHttpPlugin.closeTheRealOne()
        // The same sand (night tide in dark mode) as the launch screen and the page, so nothing
        // flashes white between them. The value matches --sand in src/tokens.css.
        let sand = UIColor(named: "LaunchSand")
        view.backgroundColor = sand
        webView?.isOpaque = false
        webView?.backgroundColor = sand
        webView?.scrollView.backgroundColor = sand
        keepClearOfTheStatusBar()
        keepAboveTheKeyboard()
        // The crisis strip under the clock is always dark, so the clock and the battery are light from the moment the page is
        // there. Before that they stand on the launch screen's sand, where the phone's own choice is right.
        firstPage = webView?.observe(\.isLoading, options: [.new]) { [weak self] page, _ in
            guard let self = self, !page.isLoading else { return }
            self.firstPage = nil
            self.setStatusBarStyle(.lightContent)
        }
    }

    // The page is drawn once before the phone has told it how tall the status bar is, and on a slow start that lasts: the
    // clock then covers "Call 988". So the page is given the height with its very first line. It lets go of it as soon as
    // the phone is turned, because the page knows by then (`--tl-phone-top` in src/app-safe-area.css).
    private func keepClearOfTheStatusBar() {
        let scene = UIApplication.shared.connectedScenes.compactMap { $0 as? UIWindowScene }.first
        let height = Int((scene?.statusBarManager?.statusBarFrame.height ?? 0).rounded(.up))
        guard (1...100).contains(height) else { return }
        let source = """
        (function () {
          if (window.innerWidth > window.innerHeight) return;
          var page = document.documentElement;
          page.style.setProperty('--tl-phone-top', '\(height)px');
          window.addEventListener('resize', function () { page.style.removeProperty('--tl-phone-top'); }, { once: true });
        })();
        """
        webView?.configuration.userContentController.addUserScript(WKUserScript(source: source, injectionTime: .atDocumentStart, forMainFrameOnly: true))
    }

    // With the keyboard up, an iPhone pushes a web page up by itself, and the crisis strip went off the top with it for as long as
    // the person was typing (seen in the Simulator, December 23, 2026). So the page isn't told about the keyboard, and is given the
    // room above it instead: the strip stays where it is, and the page brings what is being typed into under it (src/ui/typing.js).
    private func keepAboveTheKeyboard() {
        guard let page = webView else { return }
        let center = NotificationCenter.default
        let moves = [UIResponder.keyboardWillShowNotification, UIResponder.keyboardDidShowNotification, UIResponder.keyboardWillChangeFrameNotification, UIResponder.keyboardDidChangeFrameNotification]
        let leaves = [UIResponder.keyboardWillHideNotification, UIResponder.keyboardDidHideNotification]
        for name in moves + leaves { center.removeObserver(page, name: name, object: nil) }
        for name in moves { center.addObserver(self, selector: #selector(keyboardMoved(_:)), name: name, object: nil) }
        for name in leaves { center.addObserver(self, selector: #selector(keyboardLeft), name: name, object: nil) }
    }
    @objc private func keyboardMoved(_ note: Notification) {
        keyboard = (note.userInfo?[UIResponder.keyboardFrameEndUserInfoKey] as? NSValue)?.cgRectValue
        fitAboveTheKeyboard()
    }
    @objc private func keyboardLeft() {
        keyboard = nil
        fitAboveTheKeyboard()
    }
    private func fitAboveTheKeyboard() {
        guard let window = view.window else { return }
        var height = window.bounds.height
        // Only for the page's own fields: the map and the phone's own screens make room for themselves. A keyboard that floats, or
        // is split in two, on an iPad covers no edge and is left alone.
        if let keyboard = keyboard, presentedViewController == nil, children.isEmpty {
            let covered = window.convert(keyboard, from: window.screen.coordinateSpace)
            if covered.maxY >= height - 1, covered.width >= window.bounds.width - 1, covered.minY > 100 { height = min(height, covered.minY) }
        }
        let up = height < window.bounds.height - 1
        window.backgroundColor = UIColor(named: "LaunchSand") // what shows below the page while the keyboard comes and goes
        let frame = CGRect(x: 0, y: 0, width: window.bounds.width, height: height)
        if view.frame != frame { view.frame = frame }
        if up != typing {
            typing = up
            webView?.evaluateJavaScript("window.dispatchEvent(new CustomEvent('tidelight-keyboard', { detail: \(up) }))")
        }
    }
    // Turned while typing: the phone gives the page the whole window again.
    override open func viewWillTransition(to size: CGSize, with coordinator: UIViewControllerTransitionCoordinator) {
        super.viewWillTransition(to: size, with: coordinator)
        coordinator.animate(alongsideTransition: nil) { [weak self] _ in self?.fitAboveTheKeyboard() }
    }

    // Capacitor would take the place of the app's own answer to a tap on a notification (NotificationTaps, AppDelegate.swift),
    // and it is there only once this screen is.
    override open func instanceDescriptor() -> InstanceDescriptor {
        let descriptor = super.instanceDescriptor()
        descriptor.handleApplicationNotifications = false
        return descriptor
    }

    // The website is many pages in folders (check-in/, es/, about/), not a single-page app.
    // Capacitor's own router sends every folder address to the root index.html, so links between
    // pages would all open Home. This one opens the folder's own index.html when it exists.
    override open func router() -> Router {
        return TidelightRouter()
    }
}

// Capacitor always brings a plugin that fetches any web address from the phone itself, outside the
// page and its rules about what it may contact. Nothing in Tidelight uses it, and nothing the person
// writes may leave the phone, so this one takes its name and its place, and refuses every call.
@objc(NoHttpPlugin)
public class NoHttpPlugin: CAPPlugin, CAPBridgedPlugin {
    public let identifier = "NoHttpPlugin"
    public let jsName = "CapacitorHttp"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "request", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "get", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "post", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "put", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "patch", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "delete", returnType: CAPPluginReturnPromise),
    ]
    @objc func request(_ call: CAPPluginCall) { refuse(call) }
    @objc func get(_ call: CAPPluginCall) { refuse(call) }
    @objc func post(_ call: CAPPluginCall) { refuse(call) }
    @objc func put(_ call: CAPPluginCall) { refuse(call) }
    @objc func patch(_ call: CAPPluginCall) { refuse(call) }
    @objc func delete(_ call: CAPPluginCall) { refuse(call) }
    private func refuse(_ call: CAPPluginCall) { call.reject("not available") }

    // Taking its name isn't enough: a page can also ask for a plugin by its class, which has several names, and the real
    // one would then load and take its place back. So the class itself is closed, before any page is loaded.
    static func closeTheRealOne() {
        ClosedMethods.close(CAPHttpPlugin().pluginMethods.map { $0.name }, of: CAPHttpPlugin.self) { call in
            (call as? CAPPluginCall)?.reject("not available")
        }
    }
}

struct TidelightRouter: Router {
    var basePath: String = ""
    func route(for path: String) -> String {
        let url = URL(fileURLWithPath: path)
        if url.pathExtension.isEmpty {
            let folder = path.hasSuffix("/") ? path : path + "/"
            let candidate = basePath + folder + "index.html"
            if FileManager.default.fileExists(atPath: candidate) { return candidate }
            return basePath + "/index.html"
        }
        return basePath + path
    }
}
