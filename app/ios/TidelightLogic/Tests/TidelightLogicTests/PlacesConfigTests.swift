import XCTest
@testable import TidelightLogic

/// A backup file with one bad number in it used to end the app at every opening. Each case here is
/// a value such a file can hold.
final class PlacesConfigTests: XCTestCase {
    private func page(_ changes: [String: Any] = [:], place: [String: Any] = [:]) -> [String: Any] {
        let bridge: [String: Any] = ["id": "a1", "name": "Made-up bridge", "latitude": 40.5, "longitude": -100.25, "radius": 200]
        let config: [String: Any] = [
            "enabled": true, "dwellMinutes": 30, "countdownSeconds": 30, "message": "Made-up message", "showPlaceOnLockScreen": true,
            "places": [bridge.merging(place) { $1 }],
            "contacts": [["name": "Made-up friend", "phone": "555 0100"]],
            "words": ["title": "Tidelight", "body": "b", "bodyWithPlace": "{place}", "okay": "o", "send": "s", "call988": "988", "call911": "911"],
        ]
        return config.merging(changes) { $1 }
    }
    private func read(_ json: String) throws -> PlacesConfig { try JSONDecoder().decode(PlacesConfig.self, from: Data(json.utf8)) }

    func testOrdinarySettingsAreKeptExactly() throws {
        let config = try XCTUnwrap(PlacesConfig.fromPage(page()))
        XCTAssertTrue(config.enabled)
        XCTAssertTrue(config.showPlaceOnLockScreen)
        XCTAssertEqual(config.dwellMinutes, 30)
        XCTAssertEqual(config.dwellSeconds, 1800)
        XCTAssertEqual(config.countdownSeconds, 30)
        XCTAssertEqual(config.message, "Made-up message")
        XCTAssertEqual(config.places, [WatchedPlace(id: "a1", name: "Made-up bridge", latitude: 40.5, longitude: -100.25, radius: 200)])
        XCTAssertEqual(config.contacts, [TrustedContact(name: "Made-up friend", phone: "555 0100")])
        XCTAssertEqual(config.words.call988, "988")
        XCTAssertEqual(try JSONDecoder().decode(PlacesConfig.self, from: JSONEncoder().encode(config)), config, "saved and read again, it is the same")
    }

    func testEveryWaitThePageOffersIsLeftAlone() {
        for minutes in [1, 10, 20, 30] { XCTAssertEqual(PlacesConfig.fromPage(page(["dwellMinutes": minutes]))?.dwellMinutes, minutes) }
    }

    func testAWaitTooLongToCountInSecondsIsBroughtIntoRange() {
        for (sent, kept) in [(200_000_000_000_000_000, 120), (Int.max, 120), (Int.min, 1), (0, 1), (-5, 1)] {
            XCTAssertEqual(PlacesConfig.fromPage(page(["dwellMinutes": sent]))?.dwellMinutes, kept, "\(sent)")
        }
        XCTAssertEqual(PlacesConfig.fromPage(page(["dwellMinutes": 1e300]))?.dwellSeconds, 7200)
        XCTAssertEqual(PlacesConfig.fromPage(page(["dwellMinutes": 20.4]))?.dwellMinutes, 20)
    }

    func testANumberJSONCannotHoldGetsTheUsualOne() {
        for bad in [Double.infinity, -Double.infinity, Double.nan] {
            // Switched off, too: the settings are sent to the phone at every start either way.
            let config = PlacesConfig.fromPage(page(["enabled": false, "dwellMinutes": bad, "countdownSeconds": bad], place: ["radius": bad]))
            XCTAssertEqual(config?.enabled, false, "what the person switched off stays off")
            XCTAssertEqual(config?.dwellMinutes, 20)
            XCTAssertEqual(config?.countdownSeconds, 30)
            XCTAssertEqual(config?.places.first?.radius, 200)
        }
    }

    func testTheCountdownAndTheRadiusStayInRange() {
        XCTAssertEqual(PlacesConfig.fromPage(page(["countdownSeconds": 0]))?.countdownSeconds, 5)
        XCTAssertEqual(PlacesConfig.fromPage(page(["countdownSeconds": 1e18]))?.countdownSeconds, 120)
        XCTAssertEqual(PlacesConfig.fromPage(page(place: ["radius": 1e18]))?.places.first?.radius, 500)
        XCTAssertEqual(PlacesConfig.fromPage(page(place: ["radius": -1]))?.places.first?.radius, 100)
    }

    func testAPlaceThatIsNowhereIsLeftOutAndTheOthersStay() {
        let good: [String: Any] = ["id": "b2", "name": "Made-up station", "latitude": -90, "longitude": 180, "radius": 300]
        let bad: [Any] = [
            ["id": "c1", "name": "x", "latitude": 90.1, "longitude": 0, "radius": 200],
            ["id": "c2", "name": "x", "latitude": 0, "longitude": -181, "radius": 200],
            ["id": "c3", "name": "x", "latitude": Double.nan, "longitude": 0, "radius": 200],
            ["id": "c4", "name": "x", "latitude": 0, "longitude": Double.infinity, "radius": 200],
            ["id": "c5", "name": "x", "latitude": "40", "longitude": 0, "radius": 200],
            ["id": "", "name": "x", "latitude": 0, "longitude": 0, "radius": 200],
            ["name": "x", "latitude": 0, "longitude": 0], "not a place", 7, NSNull(), [Any](),
        ]
        let config = PlacesConfig.fromPage(page(["places": bad + [good]]))
        XCTAssertEqual(config?.places.map { $0.id }, ["b2"])
        XCTAssertEqual(config?.contacts.count, 1, "and the people stay")
    }

    func testNeverMorePlacesThanThePhoneCanWatch() {
        let many = (0..<50).map { ["id": "p\($0)", "name": "x", "latitude": 1, "longitude": 1, "radius": 200] as [String: Any] }
        XCTAssertEqual(PlacesConfig.fromPage(page(["places": many]))?.places.count, DwellTracker.maxMonitoredPlaces)
    }

    func testAMissingOrWrongKindOfValueGetsTheUsualOne() throws {
        XCTAssertEqual(try read("{}"), PlacesConfig())
        let odd = try read(#"{"enabled":"yes","dwellMinutes":"20","countdownSeconds":null,"message":5,"places":{},"contacts":[null,{"name":1,"phone":"2"},{"name":"n","phone":"3"}],"words":{"title":4,"okay":"o"}}"#)
        XCTAssertFalse(odd.enabled)
        XCTAssertEqual(odd.dwellMinutes, 20)
        XCTAssertEqual(odd.contacts, [TrustedContact(name: "n", phone: "3")])
        XCTAssertEqual(odd.words.title, "Tidelight")
        XCTAssertEqual(odd.words.okay, "o")
    }

    /// The bad number was already saved on the phone by the time the app closed, so reading it back
    /// at the next opening has to mend it as well.
    func testABadNumberAlreadySavedIsMendedWhenRead() throws {
        let saved = #"{"enabled":true,"dwellMinutes":200000000000000000,"countdownSeconds":-1,"message":"m","showPlaceOnLockScreen":false,"places":[null,{"id":"a","name":"n","latitude":1e999,"longitude":0,"radius":200},{"id":"b","name":"n","latitude":1,"longitude":2,"radius":1e30}],"contacts":[],"words":{"title":"t","body":"b","bodyWithPlace":"p","okay":"o","send":"s","call988":"9","call911":"1"}}"#
        let config = try read(saved)
        XCTAssertTrue(config.enabled)
        XCTAssertEqual(config.dwellMinutes, 120)
        XCTAssertEqual(config.countdownSeconds, 5)
        XCTAssertEqual(config.places, [WatchedPlace(id: "b", name: "n", latitude: 1, longitude: 2, radius: 500)])
        var tracker = DwellTracker(dwell: config.dwellSeconds)
        let now = Date(timeIntervalSince1970: 1_800_000_000)
        XCTAssertEqual(tracker.entered("b", at: now), .schedule(placeId: "b", fireAt: now.addingTimeInterval(7200)))
    }

    func testMinutesSinceAVisitBeganNeverOverflow() {
        let now = Date(timeIntervalSince1970: 1_800_000_000)
        XCTAssertEqual(PlaceLimits.minutes(from: now.addingTimeInterval(-20 * 60 - 59), to: now), 20, "whole minutes, rounded down as before")
        XCTAssertEqual(PlaceLimits.minutes(from: now.addingTimeInterval(600), to: now), 0, "the clock was moved back")
        XCTAssertEqual(PlaceLimits.minutes(from: Date(timeIntervalSince1970: -1e300), to: now), 525_600)
        XCTAssertEqual(PlaceLimits.minutes(from: Date(timeIntervalSince1970: .nan), to: now), 0)
    }
}
