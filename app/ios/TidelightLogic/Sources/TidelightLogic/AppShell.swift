import Foundation
import ObjectiveC

// Small rules for the part of the app around the web page, kept here so `swift test` can run them without a phone.

/// Whether an address is the Daily check-in page, which can be told where to go. Loading it again would wipe
/// whatever the person is typing on it.
enum CheckInPage {
    /// `path` as iOS gives it: URL.path leaves off the last slash, so the page is "/check-in" after a tab was tapped on
    /// another page, and "/check-in/index.html" when the app opened on it.
    static func isOpen(path: String) -> Bool {
        var folder = path
        if folder.hasSuffix("/index.html") { folder.removeLast("/index.html".count) }
        while folder.hasSuffix("/") { folder.removeLast() }
        return folder.hasSuffix("/check-in") || folder.hasSuffix("/es/registro-diario")
    }
}

/// Files in the app's temporary folder that can hold everything the person has saved.
enum LeftoverCopies {
    /// The one folder the app writes a file to before the phone's share sheet opens.
    static let shareFolder = "tidelight-share"

    /// Removes them all. True only when a second look finds none.
    static func remove(from folder: URL, appId: String) -> Bool {
        guard FileManager.default.fileExists(atPath: folder.path) else { return true }
        ((try? find(in: folder, appId: appId)) ?? []).forEach { try? FileManager.default.removeItem(at: $0) }
        return (try? find(in: folder, appId: appId))?.isEmpty ?? false
    }

    private static func find(in folder: URL, appId: String) throws -> [URL] {
        let files = FileManager.default
        return try files.contentsOfDirectory(at: folder, includingPropertiesForKeys: nil).flatMap { item -> [URL] in
            let name = item.lastPathComponent
            // The web view moves a file chosen under "Restore from a backup file" into a folder with this name, and
            // removes it only when the web view itself goes, which here is when the app does.
            // And a picture shared from its own menu, into the second, if the app is ended with the share sheet open.
            if name == shareFolder || name.hasPrefix("WKFileUploadPanel") || name.hasPrefix("WKFileShare") { return [item] }
            let inside = (try? files.contentsOfDirectory(at: item, includingPropertiesForKeys: nil)) ?? []
            // Where the phone first puts a file it hands to the app. The folder is the phone's, so it stays.
            if name == appId + "-Inbox" { return inside }
            // Until December 2026 each shared file had a folder with a random name, and could be left in it.
            let isOurs = UUID(uuidString: name) != nil && !inside.isEmpty && inside.allSatisfy { $0.lastPathComponent.hasPrefix("tidelight") }
            return isOurs ? [item] : []
        }
    }
}

/// Makes methods of a class do nothing but call `refuse`, for as long as the app runs. The class itself is changed, so
/// it makes no difference which of its names it is found by, or that another object stands in its place.
enum ClosedMethods {
    /// False when one of them wasn't there to close.
    @discardableResult
    static func close(_ names: [String], of type: AnyClass, refuse: @escaping (AnyObject?) -> Void) -> Bool {
        let instead: @convention(block) (AnyObject, AnyObject?) -> Void = { _, call in refuse(call) }
        let refusal = imp_implementationWithBlock(instead)
        return names.reduce(true) { all, name in
            let selector = NSSelectorFromString(name + ":")
            guard let method = class_getInstanceMethod(type, selector) else { return false }
            class_replaceMethod(type, selector, refusal, method_getTypeEncoding(method))
            return all
        }
    }
}

/// What a tap on a notification about a hard place asks for, and so what it has to wait for.
enum PlaceTap: Equatable {
    static let kind = "tidelightPlace"
    static let okayAction = "TIDELIGHT_OKAY"
    static let sendAction = "TIDELIGHT_SEND"
    static let action988 = "TIDELIGHT_988"
    static let action911 = "TIDELIGHT_911"

    /// "I'm okay": written down at once. The phone may have started the app for this alone, with no page and no screen.
    case okay
    /// A call: once the app is in front, because the phone opens its dialer for no other.
    case call(String)
    /// "Send my message", or the notification itself: the page's to do, once there is one.
    case page

    /// nil for any other notification, such as a check-in reminder.
    init?(kind: String?, action: String) {
        guard kind == PlaceTap.kind else { return nil }
        switch action {
        case PlaceTap.okayAction: self = .okay
        case PlaceTap.action988: self = .call("988")
        case PlaceTap.action911: self = .call("911")
        default: self = .page
        }
    }
}

/// Things to do that have to wait for something, such as the page: each is done once, in the order they came.
struct WaitingWork {
    private var waiting: [() -> Void] = []
    mutating func add(_ work: @escaping () -> Void) { waiting.append(work) }
    /// Hands over what waits, and forgets it, so nothing can be done twice.
    mutating func take() -> [() -> Void] {
        defer { waiting = [] }
        return waiting
    }
}

/// iOS can hand the app the same tap twice, once by each of two ways. Remembers the last few, so each counts once.
struct TapsSeen {
    private var seen: [String] = []
    mutating func isNew(_ tap: String) -> Bool {
        guard !seen.contains(tap) else { return false }
        seen = seen.suffix(19) + [tap]
        return true
    }
}

/// After the phone restarts, nothing the app saved can be read until the phone has been unlocked once. That looks like
/// settings that were never made. But a feature that was turned off is still saved, as off, and a phone that is watching
/// places for the app was told to: with places watched and nothing saved, the settings are there and can't be read yet.
enum SavedSettings {
    static func cannotBeReadYet(found: Bool, watching: @autoclosure () -> Bool) -> Bool { !found && watching() }
}

/// The contact cards the app can hand to the phone. The page says which language, never which file.
enum ContactCard {
    static func name(spanish: Bool) -> String { spanish ? "988-linea-es" : "988-lifeline" }
}
