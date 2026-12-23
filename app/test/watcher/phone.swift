// Stand-ins for the parts of the phone that PlaceWatcher.swift talks to, so that file runs on a Mac just as it is
// (test/watcher-test.mjs). Nothing here watches a place, shows a notification, or saves anything.
import Foundation
import CoreLocation
import UserNotifications

enum Phone {
    static var saved: [String: Data] = [:]
    static var unlockedOnce = true // before that, nothing that was saved can be read
    static var watched: Set<String> = []
    static var did: [String] = []
    static func happened(_ start: String) -> [String] { did.filter { $0.hasPrefix(start) } }
}

final class UserDefaults {
    static let standard = UserDefaults()
    func data(forKey key: String) -> Data? { Phone.unlockedOnce ? Phone.saved[key] : nil }
    func set(_ value: Any?, forKey key: String) { Phone.did.append("save " + key); Phone.saved[key] = value as? Data }
}

enum CLAuthorizationStatus: Int32 { case notDetermined, restricted, denied, authorizedAlways, authorizedWhenInUse }
protocol CLLocationManagerDelegate: AnyObject {}
final class CLLocationManager {
    weak var delegate: CLLocationManagerDelegate?
    var desiredAccuracy = 0.0
    var pausesLocationUpdatesAutomatically = false
    let authorizationStatus = CLAuthorizationStatus.authorizedAlways
    let maximumRegionMonitoringDistance = 400_000.0
    static func isMonitoringAvailable(for type: AnyClass) -> Bool { true }
    var monitoredRegions: Set<CLRegion> { Set(Phone.watched.map(region)) }
    func startMonitoring(for region: CLRegion) { Phone.watched.insert(region.identifier) }
    func stopMonitoring(for region: CLRegion) { Phone.watched.remove(region.identifier) }
    func requestState(for region: CLRegion) { Phone.did.append("where " + region.identifier) }
    func requestLocation() {}
    func requestWhenInUseAuthorization() {}
    func requestAlwaysAuthorization() {}
}
func region(_ id: String) -> CLRegion { CLCircularRegion(center: CLLocationCoordinate2D(latitude: 40, longitude: -100), radius: 150, identifier: id) }

final class UNUserNotificationCenter {
    private static let one = UNUserNotificationCenter()
    static func current() -> UNUserNotificationCenter { one }
    func setNotificationCategories(_ categories: Set<UNNotificationCategory>) { Phone.did.append("buttons") }
    func removePendingNotificationRequests(withIdentifiers ids: [String]) {}
    func removeDeliveredNotifications(withIdentifiers ids: [String]) { ids.forEach { Phone.did.append("take back " + $0) } }
    func add(_ request: UNNotificationRequest) {
        let seconds = (request.trigger as? UNTimeIntervalNotificationTrigger)?.timeInterval ?? -1
        Phone.did.append("ring \(request.identifier) in \(Int((seconds / 60).rounded(.up))) min: \(request.content.body)")
    }
}
