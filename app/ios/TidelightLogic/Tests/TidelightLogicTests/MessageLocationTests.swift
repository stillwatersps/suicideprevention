import XCTest
@testable import TidelightLogic

final class MessageLocationTests: XCTestCase {
    let now = Date(timeIntervalSince1970: 1_800_000_000)
    let pin = MapPoint(latitude: 40, longitude: -100)
    func phone(_ accuracy: Double = 30, secondsAgo: TimeInterval = 5, latitude: Double = 40.004) -> PhoneLocation {
        PhoneLocation(latitude: latitude, longitude: -100, accuracy: accuracy, takenAt: now.addingTimeInterval(-secondsAgo))
    }

    func testWhereThePhoneIsComesFirst() {
        XCTAssertEqual(MessageLocation.choose(phone: phone(), place: pin, at: now), MapPoint(latitude: 40.004, longitude: -100))
        XCTAssertEqual(MessageLocation.choose(phone: phone(), place: nil, at: now), MapPoint(latitude: 40.004, longitude: -100))
    }

    func testThePinWhenThePhoneHasNotAnswered() {
        XCTAssertEqual(MessageLocation.choose(phone: nil, place: pin, at: now), pin)
        XCTAssertNil(MessageLocation.choose(phone: nil, place: nil, at: now))
    }

    func testAnOldOrVagueAnswerIsNotWhereTheyAre() {
        for unusable in [phone(secondsAgo: 121), phone(secondsAgo: 86_400), phone(secondsAgo: -3600), phone(201), phone(5000), phone(-1),
                         phone(.nan), phone(.infinity), phone(latitude: .nan), phone(latitude: 200)] {
            XCTAssertFalse(MessageLocation.isUsable(unusable, at: now), "\(unusable)")
            XCTAssertEqual(MessageLocation.choose(phone: unusable, place: pin, at: now), pin)
        }
        XCTAssertTrue(MessageLocation.isUsable(phone(200, secondsAgo: 120), at: now))
        XCTAssertTrue(MessageLocation.isUsable(phone(0, secondsAgo: -1), at: now), "the location's clock a moment ahead")
    }

    func testMessagesNeverWaitsThreeSeconds() {
        XCTAssertLessThan(MessageLocation.longestWait, 3)
        XCTAssertGreaterThan(MessageLocation.freshFor, 30 + MessageLocation.longestWait, "asked for when the alert opens, used when its countdown ends")
    }
}
