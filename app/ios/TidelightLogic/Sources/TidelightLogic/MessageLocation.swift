import Foundation

// Where the link in the message about a hard place points: to where the phone is, when it has just said so and is
// sure enough of it; otherwise to the place itself, as the person saved it on the map. Pure, so `swift test` can run it.

struct MapPoint: Equatable {
    let latitude: Double
    let longitude: Double
}

/// One answer from the phone about where it is.
struct PhoneLocation: Equatable {
    let latitude: Double
    let longitude: Double
    /// Meters either way. Below zero when the phone doesn't know.
    let accuracy: Double
    let takenAt: Date
}

enum MessageLocation {
    /// The alert counts down for 30 seconds before it opens the message. Someone walking for longer than this is somewhere else.
    static let freshFor: TimeInterval = 120
    /// Meters: the usual size of a place. Anything vaguer says less than the pin does.
    static let accurateTo = 200.0
    /// Messages opens after this long at the most, with or without an answer from the phone.
    static let longestWait: TimeInterval = 2

    static func isUsable(_ found: PhoneLocation?, at now: Date) -> Bool {
        guard let found = found, PlaceLimits.isOnTheMap(latitude: found.latitude, longitude: found.longitude) else { return false }
        // A little ahead of now is the two clocks disagreeing; further ahead, the phone's clock was changed.
        return (0...accurateTo).contains(found.accuracy) && (-5...freshFor).contains(now.timeIntervalSince(found.takenAt))
    }

    static func choose(phone: PhoneLocation?, place: MapPoint?, at now: Date) -> MapPoint? {
        if let phone = phone, isUsable(phone, at: now) { return MapPoint(latitude: phone.latitude, longitude: phone.longitude) }
        return place
    }
}
