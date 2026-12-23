import UIKit
import Capacitor
import UserNotifications

@UIApplicationMain
class AppDelegate: UIResponder, UIApplicationDelegate {

    var window: UIWindow?

    func application(_ application: UIApplication, didFinishLaunchingWithOptions launchOptions: [UIApplication.LaunchOptionsKey: Any]?) -> Bool {
        // First, and before this returns: iOS gives a tap on a notification to whoever is there by then, and to nobody later.
        NotificationTaps.shared.start()
        // Watch the person's own places from the first moment, so a launch in the background caused by
        // entering one (with the app closed) is handled. Nothing is watched until the person turns it on.
        PlaceWatcher.shared.start()
        return true
    }

    /// The phone has been unlocked. If the app was started before that for the first time since a restart, what was saved can
    /// be read only now.
    func applicationProtectedDataDidBecomeAvailable(_ application: UIApplication) {
        PlaceWatcher.shared.readAgain()
    }

    func applicationWillResignActive(_ application: UIApplication) {
        // Sent when the application is about to move from active to inactive state. This can occur for certain types of temporary interruptions (such as an incoming phone call or SMS message) or when the user quits the application and it begins the transition to the background state.
        // Use this method to pause ongoing tasks, disable timers, and invalidate graphics rendering callbacks. Games should use this method to pause the game.
    }

    func applicationDidEnterBackground(_ application: UIApplication) {
        // Use this method to release shared resources, save user data, invalidate timers, and store enough application state information to restore your application to its current state in case it is terminated later.
        // If your application supports background execution, this method is called instead of applicationWillTerminate: when the user quits.
    }

    func applicationWillEnterForeground(_ application: UIApplication) {
        // Called as part of the transition from the background to the active state; here you can undo many of the changes made on entering the background.
    }

    func applicationDidBecomeActive(_ application: UIApplication) {
        // Restart any tasks that were paused (or not yet started) while the application was inactive. If the application was previously in the background, optionally refresh the user interface.
    }

    func applicationWillTerminate(_ application: UIApplication) {
        // Called when the application is about to terminate. Save data if appropriate. See also applicationDidEnterBackground:.
    }

    func application(_ app: UIApplication, open url: URL, options: [UIApplication.OpenURLOptionsKey: Any] = [:]) -> Bool {
        // Called when the app was launched with a url. Feel free to add additional processing here,
        // but if you want the App API to support tracking app url opens, make sure to keep this call
        return ApplicationDelegateProxy.shared.application(app, open: url, options: options)
    }

    func application(_ application: UIApplication, continue userActivity: NSUserActivity, restorationHandler: @escaping ([UIUserActivityRestoring]?) -> Void) -> Bool {
        // Called when the app was launched with an activity, including Universal Links.
        // Feel free to add additional processing here, but if you want the App API to support
        // tracking app url opens, make sure to keep this call
        return ApplicationDelegateProxy.shared.application(application, continue: userActivity, restorationHandler: restorationHandler)
    }

}

/// Takes every tap on a notification, from the moment the app starts. Capacitor has something of its own for this, but only once
/// the app's screen exists, and "I'm okay" on an alert about a hard place can start the app without any. What isn't about a hard
/// place, such as a check-in reminder, goes on to Capacitor as before. The rules are in AppShell.swift. Main thread only.
final class NotificationTaps: NSObject, UNUserNotificationCenterDelegate {
    static let shared = NotificationTaps()
    private weak var page: NotificationRouter?
    private var forThePage = WaitingWork()
    private var forTheFront = WaitingWork()
    private var seen = TapsSeen()

    func start() {
        UNUserNotificationCenter.current().delegate = self // the phone holds it weakly; `shared` keeps it
        NotificationCenter.default.addObserver(self, selector: #selector(inFront), name: UIApplication.didBecomeActiveNotification, object: nil)
    }

    /// The app's screen is there and its plugins are listening (TidelightPlugin.load).
    func pageIsThere(_ router: NotificationRouter) {
        page = router
        forThePage.take().forEach { $0() }
    }

    @objc private func inFront() { forTheFront.take().forEach { $0() } }

    func take(_ response: UNNotificationResponse) {
        let notification = response.notification
        let info = notification.request.content.userInfo
        guard seen.isNew("\(notification.request.identifier) \(notification.date.timeIntervalSince1970) \(response.actionIdentifier)") else { return }
        switch PlaceTap(kind: info["kind"] as? String, action: response.actionIdentifier) {
        case .okay:
            PlaceWatcher.shared.answeredElsewhere(placeId: info["placeId"] as? String ?? "")
        case .call(let number):
            forTheFront.add { if let url = URL(string: "tel:" + number) { UIApplication.shared.open(url) } }
            if UIApplication.shared.applicationState == .active { inFront() }
        case .page, nil:
            forThePage.add { [weak self] in self?.page?.userNotificationCenter(.current(), didReceive: response, withCompletionHandler: {}) }
            if let router = page { pageIsThere(router) }
        }
    }

    // MARK: - UNUserNotificationCenterDelegate

    func userNotificationCenter(_ center: UNUserNotificationCenter, didReceive response: UNNotificationResponse, withCompletionHandler completionHandler: @escaping () -> Void) {
        DispatchQueue.main.async {
            self.take(response)
            completionHandler()
        }
    }

    func userNotificationCenter(_ center: UNUserNotificationCenter, willPresent notification: UNNotification, withCompletionHandler completionHandler: @escaping (UNNotificationPresentationOptions) -> Void) {
        DispatchQueue.main.async {
            // With no page to ask yet, it is shown.
            guard let router = self.page else { completionHandler([.sound, .banner, .list]); return }
            router.userNotificationCenter(center, willPresent: notification, withCompletionHandler: completionHandler)
        }
    }
}
