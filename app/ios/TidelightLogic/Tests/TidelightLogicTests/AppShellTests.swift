import XCTest
@testable import TidelightLogic

final class CheckInPageTests: XCTestCase {
    // The addresses the app's own links and the phone lead to, through the same URL.path the app reads.
    func path(_ address: String) -> String { URL(string: "capacitor://localhost" + address)!.path }

    func testTheCheckInPageIsKnownHoweverItWasReached() {
        for page in ["/check-in", "/es/registro-diario"] {
            for address in [page + "/index.html", page + "/", page, page + "/#tl-checkin", page + "/index.html#tl-plan", page + "/?x=1#ci-journal"] {
                XCTAssertTrue(CheckInPage.isOpen(path: path(address)), address + " is loaded again, and what is being typed is lost")
            }
        }
    }

    func testOtherPagesAreNot() {
        for address in ["/", "/index.html", "/about/", "/get-help/index.html", "/es/", "/es/acerca-de/", "/about/#check-in", "/not-check-in/", "/check-in/other/"] {
            XCTAssertFalse(CheckInPage.isOpen(path: path(address)), address)
        }
        XCTAssertFalse(CheckInPage.isOpen(path: ""))
    }
}

final class LeftoverCopiesTests: XCTestCase {
    let files = FileManager.default
    let appId = "org.example.app"
    var folder: URL!

    override func setUpWithError() throws {
        folder = files.temporaryDirectory.appendingPathComponent("leftover-copies-" + UUID().uuidString, isDirectory: true)
        try files.createDirectory(at: folder, withIntermediateDirectories: true)
    }
    override func tearDownWithError() throws { try files.removeItem(at: folder) }

    @discardableResult
    func put(_ name: String, in sub: String) throws -> URL {
        let place = folder.appendingPathComponent(sub, isDirectory: true)
        try files.createDirectory(at: place, withIntermediateDirectories: true)
        let file = place.appendingPathComponent(name)
        try Data("made-up words".utf8).write(to: file)
        return file
    }

    func testAChosenBackupFileIsRemovedWithTheOnesTheAppWrote() throws {
        let copies = [try put("my backup.json", in: "WKFileUploadPanel-a1b2c3d4"), try put("x", in: "WKFileUploadPanel"), try put("Image.png", in: "WKFileShare-a1b2c3d4"),
                      try put("tidelight-backup.json", in: "tidelight-share"), try put("tidelight-backup.json", in: UUID().uuidString),
                      try put("my backup.json", in: appId + "-Inbox")]
        let others = [try put("tidelight-x", in: "WebKit"), try put("something", in: UUID().uuidString), try put("y", in: "org.example.other-Inbox")]
        XCTAssertTrue(LeftoverCopies.remove(from: folder, appId: appId))
        for copy in copies { XCTAssertFalse(files.fileExists(atPath: copy.path), copy.path) }
        for other in others { XCTAssertTrue(files.fileExists(atPath: other.path), "not the app's to remove: " + other.path) }
        XCTAssertTrue(files.fileExists(atPath: folder.appendingPathComponent(appId + "-Inbox").path), "the phone's own folder stays")
        XCTAssertTrue(LeftoverCopies.remove(from: folder, appId: appId), "nothing left to remove is an empty folder too")
    }

    func testItSaysSoWhenOneCouldNotBeRemoved() throws {
        let kept = try put("my backup.json", in: "WKFileUploadPanel-a1b2c3d4").deletingLastPathComponent()
        try files.setAttributes([.posixPermissions: 0o500], ofItemAtPath: kept.path)
        XCTAssertFalse(LeftoverCopies.remove(from: folder, appId: appId), "Delete everything would say it was done")
        try files.setAttributes([.posixPermissions: 0o700], ofItemAtPath: kept.path)
        XCTAssertTrue(LeftoverCopies.remove(from: folder, appId: appId))
    }

    func testAFolderThatIsNotThereIsEmpty() {
        XCTAssertTrue(LeftoverCopies.remove(from: folder.appendingPathComponent("none"), appId: appId))
    }
}

@objc(MadeUpWebRequests) private final class MadeUpWebRequests: NSObject {
    static var sent = 0
    @objc func get(_ call: AnyObject?) { MadeUpWebRequests.sent += 1 }
    @objc func post(_ call: AnyObject?) { MadeUpWebRequests.sent += 1 }
}

final class ClosedMethodsTests: XCTestCase {
    func testAClassClosedOnceIsClosedByEveryNameItHas() throws {
        var refused: [String] = []
        XCTAssertTrue(ClosedMethods.close(["get", "post"], of: MadeUpWebRequests.self) { call in refused.append(call as? String ?? "?") })
        // As Capacitor does it: the class looked up by a name from the page, an object made, and the method called by its name.
        let names = ["MadeUpWebRequests", NSStringFromClass(MadeUpWebRequests.self)]
        for name in names {
            let found = try XCTUnwrap(NSClassFromString(name) as? NSObject.Type, name)
            for method in ["get:", "post:"] { _ = found.init().perform(NSSelectorFromString(method), with: "call" as NSString) }
        }
        XCTAssertEqual(MadeUpWebRequests.sent, 0, "a request was sent")
        XCTAssertEqual(refused, Array(repeating: "call", count: names.count * 2))
    }

    func testItSaysWhenAMethodIsNotThere() {
        XCTAssertFalse(ClosedMethods.close(["patch"], of: MadeUpWebRequests.self) { _ in })
    }

    // Third round, December 23, 2026: a tap on the alert about a hard place, with the app closed.
    func testEachButtonOnTheAlertWaitsForWhatItNeeds() {
        func tap(_ action: String) -> PlaceTap? { PlaceTap(kind: "tidelightPlace", action: action) }
        XCTAssertEqual(tap("TIDELIGHT_OKAY"), .okay)
        XCTAssertEqual(tap("TIDELIGHT_988"), .call("988"))
        XCTAssertEqual(tap("TIDELIGHT_911"), .call("911"))
        XCTAssertEqual(tap("TIDELIGHT_SEND"), .page)
        XCTAssertEqual(tap("com.apple.UNNotificationDefaultActionIdentifier"), .page, "the notification itself")
        XCTAssertNil(PlaceTap(kind: nil, action: "TIDELIGHT_988"), "a check-in reminder goes to the reminders")
        XCTAssertNil(PlaceTap(kind: "something else", action: "TIDELIGHT_OKAY"))
    }

    func testWorkThatWaitsIsDoneOnceAndInOrder() {
        var waiting = WaitingWork(), done: [String] = []
        XCTAssertTrue(waiting.take().isEmpty)
        waiting.add { done.append("call 988") }
        waiting.add { done.append("go to the alert") }
        waiting.take().forEach { $0() }
        waiting.take().forEach { $0() }
        XCTAssertEqual(done, ["call 988", "go to the alert"])
        waiting.add { done.append("later") }
        waiting.take().forEach { $0() }
        XCTAssertEqual(done.last, "later")
    }

    func testTheSameTapGivenTwiceCountsOnce() {
        var taps = TapsSeen()
        XCTAssertTrue(taps.isNew("quay 1000 TIDELIGHT_988"))
        XCTAssertFalse(taps.isNew("quay 1000 TIDELIGHT_988"))
        XCTAssertTrue(taps.isNew("quay 2000 TIDELIGHT_988"), "the next visit's notification is another one")
        for other in 0..<100 { XCTAssertTrue(taps.isNew("\(other)")) }
        XCTAssertFalse(taps.isNew("99"))
    }

    func testSettingsThatCannotBeReadYetAreNotTakenForNone() {
        XCTAssertTrue(SavedSettings.cannotBeReadYet(found: false, watching: true), "the phone was told to watch, so they exist")
        XCTAssertFalse(SavedSettings.cannotBeReadYet(found: true, watching: true))
        XCTAssertFalse(SavedSettings.cannotBeReadYet(found: true, watching: false), "turned off, and saved so")
        XCTAssertFalse(SavedSettings.cannotBeReadYet(found: false, watching: false), "never set up")
    }

    func testTheContactCardIsOneOfTwo() {
        XCTAssertEqual(ContactCard.name(spanish: false), "988-lifeline")
        XCTAssertEqual(ContactCard.name(spanish: true), "988-linea-es")
    }
}
