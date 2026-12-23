import Foundation

// The settings for "Places that are hard for me" as the phone keeps them: the person's own places,
// the people they chose, and the wait. No UIKit and no CoreLocation, so `swift test` can run it.
//
// These settings come from the page, which reads them from its own storage, and that can have been
// filled from a backup file. A file with one bad number in it used to end the app at every opening,
// with 988, 911 and the person's plan in it: a wait of 200000000000000000 minutes overflowed, and
// 1e999 (read as Infinity) can't be written as JSON at all. So there is one way in, `init(from:)`,
// used both for what the page sends and for what is already saved, and it never fails as a whole:
// a number out of range is brought into range, a damaged value gets the usual one, and only a place
// that can't be put on a map is left out.

/// What every number is held to. A number is compared as a Double and made an Int only once it is
/// in range: `Int(1e300)` ends the app.
enum PlaceLimits {
    /// The page offers 10, 20 and 30 (and 1 in test builds).
    static let dwellMinutes = 1...120
    /// The page counts these down before it opens Messages. Never so few that "I'm okay" can't be tapped.
    static let countdownSeconds = 5...120
    /// Meters. The same as the slider on the map.
    static let radius = 100.0...500.0
    static let usualDwellMinutes = 20
    static let usualCountdownSeconds = 30
    static let usualRadius = 200.0

    static func whole(_ value: Double?, in range: ClosedRange<Int>, usual: Int) -> Int {
        guard let value = value, value.isFinite else { return usual }
        return Int(min(max(value.rounded(), Double(range.lowerBound)), Double(range.upperBound)))
    }

    static func radius(_ value: Double?) -> Double {
        guard let value = value, value.isFinite else { return usualRadius }
        return min(max(value, radius.lowerBound), radius.upperBound)
    }

    static func isOnTheMap(latitude: Double, longitude: Double) -> Bool {
        // False for NaN and Infinity too.
        (-90.0...90.0).contains(latitude) && (-180.0...180.0).contains(longitude)
    }

    /// Whole minutes since a visit began, for the words on the alert: never below 0, never above a year.
    static func minutes(from since: Date, to now: Date) -> Int {
        whole((now.timeIntervalSince(since) / 60).rounded(.down), in: 0...525_600, usual: 0)
    }
}

struct WatchedPlace: Codable, Equatable {
    var id: String
    var name: String
    var latitude: Double
    var longitude: Double
    var radius: Double
}

struct TrustedContact: Codable, Equatable {
    var name: String
    var phone: String
}

/// Every word the notification can show. Filled from app/src/text/*.html, never from here.
struct PlaceWords: Codable, Equatable {
    var title = "Tidelight"
    var body = ""              // neutral, for the lock screen
    var bodyWithPlace = ""     // "{place}" and "{minutes}" are filled in
    var okay = ""
    var send = ""
    var call988 = ""
    var call911 = ""
}

struct PlacesConfig: Codable, Equatable {
    var enabled = false
    var dwellMinutes = PlaceLimits.usualDwellMinutes
    var countdownSeconds = PlaceLimits.usualCountdownSeconds
    var message = ""
    var showPlaceOnLockScreen = false
    var places: [WatchedPlace] = []
    var contacts: [TrustedContact] = []
    var words = PlaceWords()

    /// The wait in seconds, worked out as a Double, which can't overflow.
    var dwellSeconds: TimeInterval { Double(dwellMinutes) * 60 }

    /// What the page sent, made safe. JSONSerialization ends the app on a number JSON has no way to
    /// write (NaN, Infinity), and `try?` can't catch that, so those are taken out before it is asked.
    static func fromPage(_ object: [String: Any]) -> PlacesConfig? {
        guard let clean = writable(object), JSONSerialization.isValidJSONObject(clean),
              let data = try? JSONSerialization.data(withJSONObject: clean) else { return nil }
        return try? JSONDecoder().decode(PlacesConfig.self, from: data)
    }

    private static func writable(_ value: Any) -> Any? {
        switch value {
        case let text as String: return text
        case let number as NSNumber: return number.doubleValue.isFinite ? number : nil
        case let list as [Any]: return list.compactMap(writable)
        case let object as [String: Any]: return object.compactMapValues(writable)
        default: return nil
        }
    }
}

// MARK: - Reading what may be damaged

extension PlacesConfig {
    init(from decoder: Decoder) throws {
        let saved = try decoder.container(keyedBy: CodingKeys.self)
        self.init()
        enabled = saved.flag(.enabled)
        dwellMinutes = PlaceLimits.whole(saved.number(.dwellMinutes), in: PlaceLimits.dwellMinutes, usual: PlaceLimits.usualDwellMinutes)
        countdownSeconds = PlaceLimits.whole(saved.number(.countdownSeconds), in: PlaceLimits.countdownSeconds, usual: PlaceLimits.usualCountdownSeconds)
        message = saved.text(.message) ?? ""
        showPlaceOnLockScreen = saved.flag(.showPlaceOnLockScreen)
        places = Array(saved.readable(.places).prefix(DwellTracker.maxMonitoredPlaces))
        contacts = saved.readable(.contacts)
        words = (try? saved.decode(PlaceWords.self, forKey: .words)) ?? PlaceWords()
    }
}

extension WatchedPlace {
    /// Throws, and so is left out of the list, when there is no telling where it is or which one it is.
    init(from decoder: Decoder) throws {
        let saved = try decoder.container(keyedBy: CodingKeys.self)
        let id = try saved.decode(String.self, forKey: .id)
        let latitude = try saved.decode(Double.self, forKey: .latitude)
        let longitude = try saved.decode(Double.self, forKey: .longitude)
        guard !id.isEmpty, PlaceLimits.isOnTheMap(latitude: latitude, longitude: longitude) else {
            throw DecodingError.dataCorrupted(.init(codingPath: decoder.codingPath, debugDescription: "not a place on the map"))
        }
        self.init(id: id, name: saved.text(.name) ?? "", latitude: latitude, longitude: longitude, radius: PlaceLimits.radius(saved.number(.radius)))
    }
}

extension PlaceWords {
    init(from decoder: Decoder) throws {
        let saved = try decoder.container(keyedBy: CodingKeys.self)
        self.init()
        title = saved.text(.title) ?? title
        body = saved.text(.body) ?? ""
        bodyWithPlace = saved.text(.bodyWithPlace) ?? ""
        okay = saved.text(.okay) ?? ""
        send = saved.text(.send) ?? ""
        call988 = saved.text(.call988) ?? ""
        call911 = saved.text(.call911) ?? ""
    }
}

/// One item of a list, or nothing if it can't be read, so one bad item doesn't cost the whole list.
private struct Readable<Item: Decodable>: Decodable {
    let item: Item?
    init(from decoder: Decoder) throws { item = try? Item(from: decoder) }
}

private extension KeyedDecodingContainer {
    func flag(_ key: Key) -> Bool { (try? decode(Bool.self, forKey: key)) ?? false }
    func number(_ key: Key) -> Double? { try? decode(Double.self, forKey: key) }
    func text(_ key: Key) -> String? { try? decode(String.self, forKey: key) }
    func readable<Item: Decodable>(_ key: Key) -> [Item] {
        ((try? decode([Readable<Item>].self, forKey: key)) ?? []).compactMap { $0.item }
    }
}
