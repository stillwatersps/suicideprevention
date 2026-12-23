// WebKit, the engine under the iPhone app, in a window on a Mac, for test/undo-test.mjs. Each scene opens the app's own built
// page, types words the way a keyboard does, lets the app take them away, and then uses the system's own Undo and Redo (on an
// iPhone a shake, or three fingers) as often as there is anything to undo. Prints one line of JSON per scene.
// `asked`: the page's stand-in for the plugin's forgetTyping reaches this view's undo list, by the same call as in
// TidelightPlugin.swift. Only the test's own address may open.
import AppKit
import WebKit

let base = CommandLine.arguments[1]
let scenes = try! JSONSerialization.jsonObject(with: Data(contentsOf: URL(fileURLWithPath: CommandLine.arguments[2]))) as! [[String: Any]]
let helpers = "const q=(s)=>document.querySelector(s);const wait=(m)=>new Promise(r=>setTimeout(r,m));"
    + "const open=async(to,by='data-tl-push')=>{const b=document.createElement('button');b.setAttribute(by,to);q('#tl-app').append(b);b.click();b.remove();await wait(60);};"
    + "const tap=async(s)=>{const e=[...document.querySelectorAll(s)].find(e=>e.getClientRects().length);if(!e)throw new Error('not on screen: '+s);e.click();await wait(120);};"

final class Runner: NSObject, WKNavigationDelegate, WKScriptMessageHandler {
    var web: WKWebView!
    var window: NSWindow!
    var loaded: CheckedContinuation<Void, Never>?

    func userContentController(_ c: WKUserContentController, didReceive m: WKScriptMessage) { web.undoManager?.removeAllActions() }
    func webView(_ w: WKWebView, decidePolicyFor a: WKNavigationAction, decisionHandler: @escaping (WKNavigationActionPolicy) -> Void) {
        decisionHandler((a.request.url?.absoluteString ?? "").hasPrefix(base) ? .allow : .cancel)
    }
    func webView(_ w: WKWebView, didFinish n: WKNavigation!) { loaded?.resume(); loaded = nil }

    @MainActor func open(_ scene: [String: Any]) async {
        let config = WKWebViewConfiguration()
        config.websiteDataStore = .nonPersistent()
        let asks = scene["asked"] as? Bool == true ? "window.__tidelight.onForgetTyping=()=>window.webkit.messageHandlers.forget.postMessage('');" : ""
        let source = "window.__tidelight={lock:{unlocked:true}};" + asks + (scene["before"] as? String ?? "")
        config.userContentController.addUserScript(WKUserScript(source: source, injectionTime: .atDocumentStart, forMainFrameOnly: true))
        config.userContentController.add(self, name: "forget")
        web = WKWebView(frame: NSRect(x: 0, y: 0, width: 390, height: 844), configuration: config)
        window = NSWindow(contentRect: NSRect(x: -4000, y: -4000, width: 390, height: 844), styleMask: [.titled], backing: .buffered, defer: false)
        window.isReleasedWhenClosed = false
        window.contentView = web
        window.makeFirstResponder(web)
        web.navigationDelegate = self
        await withCheckedContinuation { c in loaded = c; web.load(URLRequest(url: URL(string: base + (scene["path"] as! String))!)) }
        for _ in 0..<60 where await js("return document.documentElement.classList.contains('app-ready')") != "1" { await pause(100) }
        await pause(150)
    }
    @MainActor func js(_ script: String) async -> String {
        do { return String(describing: try await web.callAsyncJavaScript(helpers + script, contentWorld: .page) ?? "nothing") } catch {
            return "ERROR " + String(describing: (error as NSError).userInfo["WKJavaScriptExceptionMessage"] ?? error)
        }
    }
    func pause(_ ms: UInt64) async { try? await Task.sleep(nanoseconds: ms * 1_000_000) }

    @MainActor func run(_ scene: [String: Any]) async {
        await open(scene)
        var out: [String: Any] = ["name": scene["name"]!]
        var problems: [String] = []
        func step(_ key: String) async { if let script = scene[key] as? String { let said = await js(script); if said.hasPrefix("ERROR") { problems.append(key + ": " + said) } } }
        let field = scene["field"] as! String
        let value = "return q(`\(field)`).value"
        for (go, words, away) in [("go", "words", "away"), ("goAgain", "wordsAgain", "awayAgain")] {
            guard let typed = scene[words] as? String else { continue }
            await step(go)
            _ = await js("q(`\(field)`).focus()")
            for letter in typed { ((web as AnyObject) as? NSTextInputClient)?.insertText(String(letter), replacementRange: NSRange(location: NSNotFound, length: 0)); await pause(4) }
            await pause(120)
            out["typed"] = await js(value)
            await step(away)
        }
        await step("back")
        _ = await js("q(`\(field)`).focus()")
        await pause(60)
        out["before"] = await js(value)
        let list = web.undoManager
        var undone: [String] = [], redone: [String] = []
        for _ in 0..<12 where list?.canUndo == true { list!.undo(); await pause(40); undone.append(await js(value)) }
        for _ in 0..<12 where list?.canRedo == true { list!.redo(); await pause(40); redone.append(await js(value)) }
        out["undone"] = undone; out["redone"] = redone; out["problems"] = problems
        print(String(data: try! JSONSerialization.data(withJSONObject: out), encoding: .utf8)!)
        fflush(stdout)
        window.close()
    }
}

let app = NSApplication.shared
app.setActivationPolicy(.prohibited)
let runner = Runner()
Task { @MainActor in for scene in scenes { await runner.run(scene) }; exit(0) }
DispatchQueue.main.asyncAfter(deadline: .now() + 240) { print("{\"name\":\"timed out\"}"); exit(3) }
app.run()
