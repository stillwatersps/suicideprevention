// One made-up morning at a time, each in a run of its own, because the app has one PlaceWatcher. See test/watcher-test.mjs.
import Foundation
import CoreLocation

let quay = "tidelight.place.quay", settingsKey = "tidelight.places.config.v1", visitsKey = "tidelight.places.tracker.v1"
func check(_ ok: Bool, _ what: String) { print((ok ? "  ok   " : "  FAIL ") + what) }
func settings(_ change: (inout PlacesConfig) -> Void = { _ in }) -> PlacesConfig {
    var config = PlacesConfig()
    config.enabled = true
    config.places = [WatchedPlace(id: "quay", name: "Made-up Quay", latitude: 40, longitude: -100, radius: 150)]
    config.contacts = [TrustedContact(name: "Made-up Sam", phone: "555-0100")]
    config.words.body = "Made-up words"
    config.words.bodyWithPlace = "At {place}"
    change(&config)
    return config
}
/// The phone as an earlier run of the app left it: watching the place, and in it for so many minutes.
func leftBehind(_ config: PlacesConfig, minutes: Double?) {
    Phone.saved[settingsKey] = try! JSONEncoder().encode(config)
    var visits = DwellTracker(dwell: config.dwellSeconds)
    if let minutes = minutes { _ = visits.entered("quay", at: Date().addingTimeInterval(-minutes * 60)) }
    Phone.saved[visitsKey] = try! JSONEncoder().encode(visits)
    Phone.watched = [quay]
}
var over = 0
func open() -> PlaceWatcher {
    PlaceWatcher.shared.onAlertOver = { over += 1 }
    PlaceWatcher.shared.start()
    return PlaceWatcher.shared
}
func savedVisits() -> DwellTracker? { Phone.saved[visitsKey].flatMap { try? JSONDecoder().decode(DwellTracker.self, from: $0) } }

switch CommandLine.arguments[1] {
case "due":
    leftBehind(settings(), minutes: 25)
    let watcher = open()
    for _ in 1...3 { watcher.apply(settings()) }
    check(watcher.pendingAlert()?.placeName == "Made-up Quay", "an alert is due when the app opens")
    check(Phone.happened("ring").isEmpty, "the page hands over its settings at every start, and the phone doesn't ring again for it")
case "ahead":
    leftBehind(settings(), minutes: 5)
    let watcher = open()
    watcher.apply(settings { $0.words.body = "Other words"; $0.dwellMinutes = 30 })
    check(Phone.happened("ring") == ["ring \(quay) in 25 min: Other words"], "changed words and a changed wait reach an alert that is still ahead")
    watcher.apply(settings { $0.dwellMinutes = 10; $0.words.body = "Other words" })
    watcher.locationManager(CLLocationManager(), didDetermineState: .inside, for: region(quay))
    check(Phone.happened("ring").count == 2 && Phone.happened("ring \(quay) in 5 min").count == 1, "and so does a shorter one, once")
case "names":
    leftBehind(settings { $0.showPlaceOnLockScreen = true }, minutes: 25)
    let watcher = open()
    watcher.apply(settings { $0.showPlaceOnLockScreen = true })
    check(Phone.happened("take back").isEmpty, "an alert on the lock screen stays there when the app opens")
    watcher.apply(settings())
    check(Phone.happened("take back") == ["take back " + quay] && Phone.happened("ring").isEmpty, "the person turns the place's name off: the one that shows it goes, without another ring")
    check(watcher.pendingAlert() != nil, "and the app still has the alert")
case "left":
    leftBehind(settings(), minutes: 25)
    let watcher = open()
    check(watcher.pendingAlert() != nil && over == 0, "an alert is due when the app opens, before the phone has said where it is")
    watcher.locationManager(CLLocationManager(), didDetermineState: .outside, for: region(quay))
    check(watcher.pendingAlert() == nil && over == 1, "they have left: the page is told at once")
    watcher.locationManager(CLLocationManager(), didExitRegion: region(quay))
    check(over == 1, "and once")
case "okay":
    leftBehind(settings(), minutes: 25)
    let watcher = open()
    watcher.answeredElsewhere(placeId: "quay")
    check(watcher.pendingAlert() == nil && savedVisits()?.acknowledged == ["quay"] && over == 1, "\"I'm okay\" on the notification: written down, with a page or without one, and a page is told")
    var told = 0
    watcher.onAlertDue = { _ in told += 1 }
    watcher.alertFired(placeId: "quay")
    check(told == 0, "and the page isn't given that visit's alert again")
case "send":
    leftBehind(settings(), minutes: 25)
    let watcher = open()
    let about = watcher.alertFired(placeId: "quay")
    check(about != nil && watcher.isUnanswered(about), "\"Send my message\" on the notification is about the visit under way")
    let here = CLLocationManager()
    watcher.locationManager(here, didExitRegion: region(quay))
    check(!watcher.isUnanswered(about), "they have left: it isn't about any visit now")
    watcher.locationManager(here, didEnterRegion: region(quay))
    check(watcher.isUnanswered(watcher.alertFired(placeId: "quay")) && !watcher.isUnanswered(about) && !watcher.isUnanswered(nil), "nor about the next one")
case "restarted":
    leftBehind(settings(), minutes: 25)
    let before = Phone.saved
    Phone.unlockedOnce = false
    let watcher = open()
    watcher.locationManagerDidChangeAuthorization(CLLocationManager())
    watcher.locationManager(CLLocationManager(), didEnterRegion: region(quay))
    watcher.readAgain()
    check(Phone.watched == [quay], "the phone restarted and hasn't been unlocked: it goes on watching the place")
    check(Phone.happened("save").isEmpty && Phone.happened("buttons").isEmpty && Phone.saved == before, "and nothing is written over what was saved")
    watcher.answeredElsewhere(placeId: "quay")
    check(Phone.happened("save").isEmpty && Phone.happened("take back") == ["take back " + quay], "\"I'm okay\" takes the notification away")
    Phone.unlockedOnce = true
    watcher.readAgain()
    check(watcher.config == settings() && Phone.watched == [quay] && Phone.happened("where").count == 1, "unlocked: the settings are read, the place is watched, and the phone is asked whether it is in it")
    check(savedVisits()?.acknowledged == ["quay"] && watcher.pendingAlert() == nil, "and the answer is written down")
    watcher.readAgain()
    check(Phone.happened("where").count == 1, "once")
case "unlocked-at-the-next-place":
    leftBehind(settings(), minutes: nil)
    Phone.unlockedOnce = false
    let watcher = open()
    Phone.unlockedOnce = true
    watcher.locationManager(CLLocationManager(), didEnterRegion: region(quay))
    check(Phone.happened("ring") == ["ring \(quay) in 20 min: Made-up words"], "nobody said it was unlocked, and the next place event reads the settings itself")
    check(savedVisits()?.inside.count == 1, "and that visit is written down")
case "off":
    leftBehind(settings { $0.enabled = false }, minutes: nil)
    let watcher = open()
    check(!watcher.config.enabled && Phone.watched.isEmpty, "turned off: a place still watched is given up")
case "never":
    let watcher = open()
    check(Phone.watched.isEmpty && Phone.happened("save").isEmpty && watcher.pendingAlert() == nil, "never set up: nothing is watched or saved")
    watcher.apply(settings())
    check(Phone.watched == [quay] && Phone.saved[settingsKey] != nil, "then turned on")
default: check(false, "no such morning")
}
