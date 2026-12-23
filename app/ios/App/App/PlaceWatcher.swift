import Foundation
import CoreLocation
import UserNotifications

// "Places that are hard for me" (idea E1), native side. Draft, not reviewed, never run on a phone.
//
// The person chooses their own places in the app. This object asks iOS to watch those places
// (region monitoring, at most 20) and, when the phone has stayed inside one for the dwell time,
// shows a notification from the phone itself. Nothing here reads a location continuously, keeps a
// history of visits, or sends anything anywhere. Everything is stored on the phone, in the app's
// own defaults. The words it shows all come from the app's text files, through the plugin.

// The settings themselves, and the limits every number in them is held to, are in PlacesConfig.swift
// (app/ios/TidelightLogic), where `npm run test:ios` tests them.

/// What the app shows when an alert is due.
struct DueAlertInfo {
    let placeId: String
    let placeName: String
    let since: Date
    let minutes: Int
    var asDictionary: [String: Any] {
        ["placeId": placeId, "placeName": placeName, "since": since.timeIntervalSince1970 * 1000, "minutes": minutes]
    }
}

final class PlaceWatcher: NSObject, CLLocationManagerDelegate {
    static let shared = PlaceWatcher()
    static let placeCategory = "TIDELIGHT_PLACE"
    static let notificationPrefix = "tidelight.place."
    static let regionPrefix = "tidelight.place."

    private let manager = CLLocationManager()
    private let defaults = UserDefaults.standard
    private let configKey = "tidelight.places.config.v1"
    private let trackerKey = "tidelight.places.tracker.v1"

    private(set) var config = PlacesConfig()
    private(set) var tracker = DwellTracker(dwell: PlacesConfig().dwellSeconds)
    // Where the phone said it was, for the message about a hard place. In memory only, for two minutes.
    private(set) var lastLocation: PhoneLocation?
    private var locating = false
    private var afterLocating: [() -> Void] = []
    private(set) var monitoringFailures: [String: String] = [:]
    private var started = false
    private var settingsFound = false
    private var answeredUnread: [String] = [] // "I'm okay", tapped before what was saved could be read

    /// The plugin sets this to tell the page when an alert comes due while the app is open.
    var onAlertDue: ((DueAlertInfo) -> Void)?
    /// And this, to have the page look again at the alert on screen: a visit has ended, or was answered outside the page.
    var onAlertOver: (() -> Void)?
    /// The plugin sets this to learn when location permission changes.
    var onAuthorizationChange: (() -> Void)?

    private override init() {
        super.init()
        readSaved()
    }

    // MARK: - What was saved

    private func readSaved() {
        guard let data = defaults.data(forKey: configKey) else { return }
        settingsFound = true
        // Reading mends a damaged number (PlacesConfig.swift): one that was saved before it was checked
        // must not end the app here, at every opening.
        if let saved = try? JSONDecoder().decode(PlacesConfig.self, from: data) { config = saved }
        if let data = defaults.data(forKey: trackerKey), let saved = try? JSONDecoder().decode(DwellTracker.self, from: data) {
            tracker = saved
        } else {
            tracker = DwellTracker(dwell: config.dwellSeconds)
        }
        answeredUnread.forEach { _ = tracker.acknowledge($0) }
        answeredUnread = []
    }

    /// The phone has restarted and hasn't been unlocked yet (SavedSettings): the settings only look empty. Until they have
    /// been read, nothing is saved over them and no place is given up, or no alert could ever come again.
    private var unreadable: Bool {
        SavedSettings.cannotBeReadYet(found: settingsFound, watching: manager.monitoredRegions.contains { $0.identifier.hasPrefix(PlaceWatcher.regionPrefix) })
    }

    /// Asked when the phone has been unlocked, at each place event, and when the app opens. Reads the settings if they
    /// couldn't be read before, and carries on from there. Then the phone says again which places it is in.
    func readAgain() {
        guard started, !settingsFound else { return }
        readSaved()
        guard settingsFound else { return }
        saveTracker()
        carryOn()
    }

    // MARK: - Starting

    /// Called from the app delegate at every launch, including a launch in the background caused by
    /// a region event, so the location manager exists before iOS delivers the event.
    func start() {
        guard !started else { readAgain(); return }
        started = true
        manager.delegate = self
        manager.desiredAccuracy = kCLLocationAccuracyHundredMeters
        manager.pausesLocationUpdatesAutomatically = true
        if !unreadable { carryOn() }
    }

    private func carryOn() {
        // A wait that was saved before it was checked can differ from the mended one in the settings.
        if tracker.dwell != config.dwellSeconds {
            perform(tracker.setDwell(config.dwellSeconds, at: Date()))
            saveTracker()
        }
        syncRegions()
        registerCategories()
    }

    // MARK: - Configuration from the page

    func apply(_ newConfig: PlacesConfig) {
        var next = newConfig
        if next.places.count > DwellTracker.maxMonitoredPlaces {
            next.places = Array(next.places.prefix(DwellTracker.maxMonitoredPlaces))
        }
        let now = Date()
        if !settingsFound { readSaved() }
        settingsFound = true // the page has read them
        let hidesNames = config.showPlaceOnLockScreen && !next.showPlaceOnLockScreen
        config = next
        saveConfig()
        var actions: [DwellTracker.Action] = []
        if !config.enabled {
            actions += tracker.reset()
            forgetLocation()
        } else {
            actions += tracker.keepOnly(Set(config.places.map { $0.id }), at: now)
            actions += tracker.setDwell(config.dwellSeconds, at: now)
        }
        saveTracker()
        // One that came up with the place's name on it isn't shown again without it, so it goes. The page has the alert.
        if hidesNames { UNUserNotificationCenter.current().removeDeliveredNotifications(withIdentifiers: tracker.inside.keys.map { PlaceWatcher.notificationPrefix + $0 }) }
        perform(actions)
        registerCategories()
        syncRegions()
    }

    func status() -> [String: Any] {
        let auth: String
        switch manager.authorizationStatus {
        case .notDetermined: auth = "notDetermined"
        case .restricted: auth = "restricted"
        case .denied: auth = "denied"
        case .authorizedAlways: auth = "always"
        case .authorizedWhenInUse: auth = "whenInUse"
        @unknown default: auth = "unknown"
        }
        return [
            "locationAuthorization": auth,
            "monitoringAvailable": CLLocationManager.isMonitoringAvailable(for: CLCircularRegion.self),
            "monitoredCount": manager.monitoredRegions.filter { $0.identifier.hasPrefix(PlaceWatcher.regionPrefix) }.count,
            "maxPlaces": DwellTracker.maxMonitoredPlaces,
            "enabled": config.enabled,
            "monitoringProblems": monitoringFailures,
        ]
    }

    func requestWhenInUse() { manager.requestWhenInUseAuthorization() }
    func requestAlways() { manager.requestAlwaysAuthorization() }

    // MARK: - Where the phone is, once, for the message

    /// Asked when the alert screen opens, with the app in front, and at no other time (TidelightPlugin.alertOpened).
    /// Only with the permission already given: nothing here ever brings up the phone's question.
    func requestOneLocation() {
        let allowed = manager.authorizationStatus == .authorizedAlways || manager.authorizationStatus == .authorizedWhenInUse
        guard allowed, !locating, !MessageLocation.isUsable(lastLocation, at: Date()) else { return }
        locating = true
        manager.requestLocation()
    }

    /// Runs `then` once the phone has answered, or after `seconds` whether or not it has. At once when nothing was asked.
    func whenLocated(atMost seconds: TimeInterval, _ then: @escaping () -> Void) {
        guard locating else { then(); return }
        afterLocating.append(then)
        DispatchQueue.main.asyncAfter(deadline: .now() + seconds) { self.doneLocating() }
    }

    private func doneLocating() {
        locating = false
        let waiting = afterLocating
        afterLocating = []
        waiting.forEach { $0() }
    }

    private func forgetLocation() {
        lastLocation = nil
        doneLocating()
    }

    // MARK: - Alerts

    func pendingAlert(at now: Date = Date()) -> DueAlertInfo? {
        guard config.enabled, let due = tracker.dueAlert(at: now) else { return nil }
        return info(for: due.placeId, since: due.since, now: now)
    }

    /// "I'm okay", or the message was sent: nothing more until the phone leaves the place.
    func acknowledge(placeId: String) {
        if unreadable { answeredUnread.append(placeId) }
        perform([tracker.acknowledge(placeId)])
        saveTracker()
    }

    /// The same, when it wasn't the page that was answered: on the notification, or in Messages. There may be no page.
    func answeredElsewhere(placeId: String) {
        acknowledge(placeId: placeId)
        onAlertOver?()
    }

    func place(withId id: String) -> WatchedPlace? { config.places.first { $0.id == id } }

    /// The coordinates to put in the message (MessageLocation.swift).
    func locationForMessage(placeId: String?) -> MapPoint? {
        let pin = placeId.flatMap(place(withId:)).map { MapPoint(latitude: $0.latitude, longitude: $0.longitude) }
        return MessageLocation.choose(phone: lastLocation, place: pin, at: Date())
    }

    private func info(for placeId: String, since: Date, now: Date) -> DueAlertInfo {
        let name = place(withId: placeId)?.name ?? ""
        return DueAlertInfo(placeId: placeId, placeName: name, since: since, minutes: PlaceLimits.minutes(from: since, to: now))
    }

    // MARK: - Region events

    // Test builds only. The phone's own log keeps a time with every line, so a line for each arrival
    // would be the history of visits this app promises not to keep, and Delete everything can't reach
    // it. In a build people use, nothing is written there, and the text isn't even put together.
    private func note(_ line: @autoclosure () -> String) {
        #if DEBUG
        NSLog("%@", "Tidelight places: " + line())
        #endif
    }

    private func syncRegions() {
        guard !unreadable else { return }
        let wanted = config.enabled ? config.places : []
        let wantedIds = Set(wanted.map { PlaceWatcher.regionPrefix + $0.id })
        for region in manager.monitoredRegions where region.identifier.hasPrefix(PlaceWatcher.regionPrefix) {
            if !wantedIds.contains(region.identifier) { manager.stopMonitoring(for: region) }
        }
        note("sync, enabled=\(config.enabled) wanted=\(wanted.count) available=\(CLLocationManager.isMonitoringAvailable(for: CLCircularRegion.self)) auth=\(manager.authorizationStatus.rawValue)")
        guard config.enabled, CLLocationManager.isMonitoringAvailable(for: CLCircularRegion.self) else { return }
        let existing = Set(manager.monitoredRegions.map { $0.identifier })
        for place in wanted {
            let id = PlaceWatcher.regionPrefix + place.id
            let center = CLLocationCoordinate2D(latitude: place.latitude, longitude: place.longitude)
            let region = CLCircularRegion(center: center, radius: max(50, min(place.radius, manager.maximumRegionMonitoringDistance)), identifier: id)
            region.notifyOnEntry = true
            region.notifyOnExit = true
            if existing.contains(id) {
                // Replace it in case the pin or radius changed.
                if let old = manager.monitoredRegions.first(where: { $0.identifier == id }) { manager.stopMonitoring(for: old) }
            }
            manager.startMonitoring(for: region)
            manager.requestState(for: region)
        }
    }

    private func placeId(from region: CLRegion) -> String? {
        guard region.identifier.hasPrefix(PlaceWatcher.regionPrefix) else { return nil }
        return String(region.identifier.dropFirst(PlaceWatcher.regionPrefix.count))
    }

    func locationManager(_ manager: CLLocationManager, didStartMonitoringFor region: CLRegion) {
        note("now watching \(region.identifier)")
    }

    func locationManager(_ manager: CLLocationManager, didEnterRegion region: CLRegion) {
        note("entered \(region.identifier)")
        readAgain()
        guard config.enabled, let id = placeId(from: region) else { return }
        if let action = tracker.entered(id, at: Date()) { perform([action]) }
        saveTracker()
    }

    func locationManager(_ manager: CLLocationManager, didExitRegion region: CLRegion) {
        readAgain()
        guard let id = placeId(from: region) else { return }
        let ended = tracker.exited(id, at: Date())
        if let action = ended { perform([action]) }
        saveTracker()
        if ended != nil { onAlertOver?() }
    }

    func locationManager(_ manager: CLLocationManager, didDetermineState state: CLRegionState, for region: CLRegion) {
        note("state \(state.rawValue) for \(region.identifier)")
        guard let id = placeId(from: region) else { return }
        switch state {
        case .inside: locationManager(manager, didEnterRegion: region)
        case .outside: locationManager(manager, didExitRegion: region)
        case .unknown: break
        @unknown default: break
        }
        _ = id
    }

    func locationManager(_ manager: CLLocationManager, monitoringDidFailFor region: CLRegion?, withError error: Error) {
        note("monitoring failed for \(region?.identifier ?? "?"): \(error.localizedDescription)")
        if let id = region.flatMap(placeId(from:)) { monitoringFailures[id] = error.localizedDescription }
    }

    func locationManager(_ manager: CLLocationManager, didUpdateLocations locations: [CLLocation]) {
        // Too late to be used: the message has opened without it, or everything was turned off.
        guard locating else { return }
        lastLocation = locations.last.map {
            PhoneLocation(latitude: $0.coordinate.latitude, longitude: $0.coordinate.longitude, accuracy: $0.horizontalAccuracy, takenAt: $0.timestamp)
        }
        doneLocating()
        let found = lastLocation
        DispatchQueue.main.asyncAfter(deadline: .now() + MessageLocation.freshFor) { if self.lastLocation == found { self.lastLocation = nil } }
    }

    func locationManager(_ manager: CLLocationManager, didFailWithError error: Error) {
        // The message falls back to the place itself.
        doneLocating()
    }

    func locationManagerDidChangeAuthorization(_ manager: CLLocationManager) {
        syncRegions()
        onAuthorizationChange?()
    }

    // MARK: - Notifications from the phone itself

    private func registerCategories() {
        let w = config.words
        let actions = [
            UNNotificationAction(identifier: PlaceTap.okayAction, title: w.okay.isEmpty ? "OK" : w.okay, options: []),
            UNNotificationAction(identifier: PlaceTap.sendAction, title: w.send.isEmpty ? "Send" : w.send, options: [.foreground]),
            UNNotificationAction(identifier: PlaceTap.action988, title: w.call988.isEmpty ? "988" : w.call988, options: [.foreground]),
            UNNotificationAction(identifier: PlaceTap.action911, title: w.call911.isEmpty ? "911" : w.call911, options: [.foreground, .destructive]),
        ]
        let category = UNNotificationCategory(identifier: PlaceWatcher.placeCategory, actions: actions, intentIdentifiers: [], options: [])
        // Only our own category: the reminders plugin registers nothing, and categories replace each other.
        UNUserNotificationCenter.current().setNotificationCategories([category])
    }

    private func perform(_ actions: [DwellTracker.Action]) {
        let center = UNUserNotificationCenter.current()
        for action in actions {
            switch action {
            case .cancel(let placeId):
                center.removePendingNotificationRequests(withIdentifiers: [PlaceWatcher.notificationPrefix + placeId])
                center.removeDeliveredNotifications(withIdentifiers: [PlaceWatcher.notificationPrefix + placeId])
            case .schedule(let placeId, let fireAt):
                let content = UNMutableNotificationContent()
                let w = config.words
                let name = place(withId: placeId)?.name ?? ""
                content.title = w.title
                content.body = config.showPlaceOnLockScreen
                    ? w.bodyWithPlace.replacingOccurrences(of: "{place}", with: name).replacingOccurrences(of: "{minutes}", with: String(config.dwellMinutes))
                    : w.body
                content.sound = .default
                content.categoryIdentifier = PlaceWatcher.placeCategory
                content.userInfo = ["kind": PlaceTap.kind, "placeId": placeId]
                if #available(iOS 15.0, *) { content.interruptionLevel = .timeSensitive }
                let seconds = max(1, fireAt.timeIntervalSinceNow)
                let trigger = UNTimeIntervalNotificationTrigger(timeInterval: seconds, repeats: false)
                let request = UNNotificationRequest(identifier: PlaceWatcher.notificationPrefix + placeId, content: content, trigger: trigger)
                center.removePendingNotificationRequests(withIdentifiers: [request.identifier])
                center.add(request)
            }
        }
    }

    #if DEBUG
    /// Test builds only: pretend the phone just entered this place, so the dwell notification and
    /// the alert screen can be tried in the Simulator, where region monitoring isn't available.
    func debugEnter(placeId: String) {
        guard config.enabled, place(withId: placeId) != nil else { return }
        if let action = tracker.entered(placeId, at: Date()) { perform([action]) }
        saveTracker()
    }
    #endif

    /// The dwell notification fired while the app was open, or the person tapped it. Answers the visit it is about.
    @discardableResult
    func alertFired(placeId: String) -> DueAlertInfo? {
        guard config.enabled, let since = tracker.unanswered(placeId) else { return nil }
        let due = info(for: placeId, since: since, now: Date())
        onAlertDue?(due)
        return due
    }

    /// Whether that visit is still under way and hasn't been answered.
    func isUnanswered(_ visit: DueAlertInfo?) -> Bool { visit.map { tracker.unanswered($0.placeId) == $0.since } ?? false }

    private func saveConfig() {
        if !unreadable, let data = try? JSONEncoder().encode(config) { defaults.set(data, forKey: configKey) }
    }
    private func saveTracker() {
        if !unreadable, let data = try? JSONEncoder().encode(tracker) { defaults.set(data, forKey: trackerKey) }
    }
}
