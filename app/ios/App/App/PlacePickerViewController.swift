import UIKit
import MapKit
import CoreLocation

// A map for choosing one of the person's own places: a pin, a radius, and a name. It opens below
// the page's crisis strip (the page says where the strip ends), so Call 988, Text 988, Call 911,
// and Quick exit stay on screen and can be tapped while the map is open.
// The app suggests no places. Searching an address uses Apple's map search, which needs a signal.
// Every label comes from the page's text files through `words`; nothing here is wording of its own.
final class PlacePickerViewController: UIViewController, MKMapViewDelegate, UISearchBarDelegate, CLLocationManagerDelegate {
    struct Place { var name: String; var latitude: Double; var longitude: Double; var radius: Double }

    var completion: ((Place?) -> Void)?

    private let words: [String: Any]
    private var place: Place?
    private let defaultRadius: Double
    private let map = MKMapView()
    private let search = UISearchBar()
    private let nameField = UITextField()
    private let radiusSlider = UISlider()
    private let radiusLabel = UILabel()
    private let hint = UILabel()
    private let hereButton = UIButton(type: .system)
    private let finding = UIStackView() // the search and the map
    private let controls = UIStackView()
    private let below = UIView() // the empty rest under the controls, with the phone on its side
    private let stack = UIStackView()
    private var circle: MKCircle?
    private var pin: MKPointAnnotation?
    private let locator = CLLocationManager()

    init(words: [String: Any], initial: Place?, defaultRadius: Double) {
        self.words = words
        // The map ends the app when it is asked to show somewhere that isn't on it, so a place with a
        // damaged position opens as a new one: the person puts the pin where it belongs.
        self.place = initial.flatMap { p in
            PlaceLimits.isOnTheMap(latitude: p.latitude, longitude: p.longitude)
                ? Place(name: p.name, latitude: p.latitude, longitude: p.longitude, radius: PlaceLimits.radius(p.radius)) : nil
        }
        self.defaultRadius = PlaceLimits.radius(defaultRadius)
        super.init(nibName: nil, bundle: nil)
    }
    required init?(coder: NSCoder) { fatalError("not used") }

    private func word(_ key: String) -> String { words[key] as? String ?? key }

    override func viewDidLoad() {
        super.viewDidLoad()
        view.backgroundColor = .systemBackground
        title = word("title")
        navigationItem.leftBarButtonItem = UIBarButtonItem(title: word("cancel"), style: .plain, target: self, action: #selector(cancelTapped))
        navigationItem.rightBarButtonItem = UIBarButtonItem(title: word("save"), style: .done, target: self, action: #selector(saveTapped))

        search.placeholder = word("searchPlaceholder")
        search.delegate = self
        search.enablesReturnKeyAutomatically = false // the key puts the keyboard away with nothing typed too
        search.searchBarStyle = .minimal

        map.delegate = self
        map.showsUserLocation = true
        map.addGestureRecognizer(UILongPressGestureRecognizer(target: self, action: #selector(longPressed(_:))))
        map.accessibilityLabel = word("label") // the page sends its map words without the "map" prefix

        hint.text = word("hint")
        hint.font = .preferredFont(forTextStyle: .footnote)
        hint.numberOfLines = 0
        hint.textColor = .secondaryLabel

        hereButton.setTitle(word("useHere"), for: .normal)
        hereButton.addTarget(self, action: #selector(useHere), for: .touchUpInside)

        nameField.placeholder = word("namePlaceholder")
        nameField.borderStyle = .roundedRect
        nameField.autocorrectionType = .default
        nameField.accessibilityLabel = word("nameLabel")
        nameField.returnKeyType = .done // and Done puts the keyboard away
        nameField.addTarget(self, action: #selector(nameDone), for: .editingDidEndOnExit)
        for change in [UIControl.Event.editingDidBegin, .editingDidEnd] { nameField.addTarget(self, action: #selector(makeRoom), for: change) }

        radiusSlider.minimumValue = 100
        radiusSlider.maximumValue = 500
        radiusSlider.value = Float(place?.radius ?? defaultRadius)
        radiusSlider.addTarget(self, action: #selector(radiusChanged), for: .valueChanged)
        radiusSlider.accessibilityLabel = word("radiusLabel")
        radiusLabel.font = .preferredFont(forTextStyle: .body)
        radiusLabel.adjustsFontForContentSizeCategory = true

        for part in [search, map] { finding.addArrangedSubview(part) }
        finding.axis = .vertical
        for part in [hint, hereButton, nameField, radiusLabel, radiusSlider, below] { controls.addArrangedSubview(part) }
        controls.axis = .vertical
        controls.spacing = 8
        controls.isLayoutMarginsRelativeArrangement = true
        controls.layoutMargins = UIEdgeInsets(top: 8, left: 16, bottom: 8, right: 16)

        for part in [finding, controls] { stack.addArrangedSubview(part) }
        stack.translatesAutoresizingMaskIntoConstraints = false
        view.addSubview(stack)
        // Where there isn't room for everything the map gives way, never the fields: with the keyboard up the name was squeezed out
        // of sight while it was being typed (seen in the Simulator, December 23, 2026).
        let roomForMap = map.heightAnchor.constraint(greaterThanOrEqualToConstant: 220)
        roomForMap.priority = .defaultHigh - 50
        for field in [search, nameField] { field.setContentCompressionResistancePriority(.required, for: .vertical) }
        NSLayoutConstraint.activate([
            stack.topAnchor.constraint(equalTo: view.safeAreaLayoutGuide.topAnchor),
            stack.leadingAnchor.constraint(equalTo: view.safeAreaLayoutGuide.leadingAnchor),
            stack.trailingAnchor.constraint(equalTo: view.safeAreaLayoutGuide.trailingAnchor),
            stack.bottomAnchor.constraint(equalTo: view.keyboardLayoutGuide.topAnchor),
            roomForMap,
        ])
        makeRoom()

        locator.delegate = self
        nameField.text = place?.name // before the pin, which takes the name from here
        radiusChanged() // says how far counts, for a saved place too
        if let p = place { setPin(CLLocationCoordinate2D(latitude: p.latitude, longitude: p.longitude), zoom: true) }
    }

    // A message in place of the hint: on screen, whatever makeRoom had put away, and spoken with VoiceOver on.
    private func say(_ key: String) {
        hint.text = word(key)
        makeRoom()
        UIAccessibility.post(notification: .announcement, argument: hint.text)
    }

    @objc private func nameDone() { nameField.resignFirstResponder() }

    // While something is typed, only what is needed for it stays: the map, the field, and a message if there is one. With the phone
    // on its side the map stands beside the rest, so all of it fits under the crisis strip, and while typing there is room for one field.
    @objc private func makeRoom() {
        let naming = nameField.isEditing
        let searching = search.searchTextField.isEditing
        let typing = naming || searching
        let low = traitCollection.verticalSizeClass == .compact
        for part in [hereButton, radiusLabel, radiusSlider] { part.isHidden = typing }
        hint.isHidden = typing && (low || hint.text == word("hint"))
        stack.axis = low ? .horizontal : .vertical
        stack.distribution = low ? .fillEqually : .fill
        below.isHidden = !low
        finding.isHidden = naming && low
        controls.isHidden = searching && low
        navigationController?.setNavigationBarHidden(typing && low, animated: false) // Done on the keyboard brings Cancel and Save back
    }
    func searchBarTextDidBeginEditing(_ searchBar: UISearchBar) { makeRoom() }
    func searchBarTextDidEndEditing(_ searchBar: UISearchBar) { makeRoom() }
    override func traitCollectionDidChange(_ previous: UITraitCollection?) {
        super.traitCollectionDidChange(previous)
        makeRoom()
    }

    private var radius: Double { Double(Int(radiusSlider.value / 10) * 10) }

    @objc private func radiusChanged() {
        radiusLabel.text = word("radiusText").replacingOccurrences(of: "{meters}", with: String(Int(radius)))
        if let p = place { place?.radius = radius; setPin(CLLocationCoordinate2D(latitude: p.latitude, longitude: p.longitude), zoom: false) }
    }

    @objc private func longPressed(_ gesture: UILongPressGestureRecognizer) {
        guard gesture.state == .began else { return }
        let point = gesture.location(in: map)
        setPin(map.convert(point, toCoordinateFrom: map), zoom: false)
    }

    // The phone's location is read only after "Use where I am" is tapped. (The phone reports the
    // permission as soon as the picker opens; without this, that moved a saved place's pin to
    // wherever the phone was.)
    private var askedForHere = false

    @objc private func useHere() {
        askedForHere = true
        if locator.authorizationStatus == .notDetermined { locator.requestWhenInUseAuthorization(); return }
        locator.requestLocation()
    }

    private func setPin(_ coordinate: CLLocationCoordinate2D, zoom: Bool) {
        guard PlaceLimits.isOnTheMap(latitude: coordinate.latitude, longitude: coordinate.longitude) else { return }
        let name = nameField.text ?? ""
        place = Place(name: name, latitude: coordinate.latitude, longitude: coordinate.longitude, radius: radius)
        if let old = pin { map.removeAnnotation(old) }
        if let old = circle { map.removeOverlay(old) }
        let annotation = MKPointAnnotation()
        annotation.coordinate = coordinate
        map.addAnnotation(annotation)
        pin = annotation
        let overlay = MKCircle(center: coordinate, radius: radius)
        map.addOverlay(overlay)
        circle = overlay
        guard zoom else { return }
        // At a pole a few hundred meters is more than once around the world, and the map refuses that.
        var region = MKCoordinateRegion(center: coordinate, latitudinalMeters: radius * 6, longitudinalMeters: radius * 6)
        region.span.longitudeDelta = min(region.span.longitudeDelta, 360)
        map.setRegion(region, animated: true)
    }

    func mapView(_ mapView: MKMapView, rendererFor overlay: MKOverlay) -> MKOverlayRenderer {
        guard let c = overlay as? MKCircle else { return MKOverlayRenderer(overlay: overlay) }
        let r = MKCircleRenderer(circle: c)
        r.fillColor = UIColor.systemBlue.withAlphaComponent(0.15)
        r.strokeColor = UIColor.systemBlue
        r.lineWidth = 2
        return r
    }

    func searchBarSearchButtonClicked(_ searchBar: UISearchBar) {
        searchBar.resignFirstResponder() // with nothing typed too: on its side it is the way back to Cancel and Save
        guard let text = searchBar.text, !text.isEmpty else { return }
        let request = MKLocalSearch.Request()
        request.naturalLanguageQuery = text
        request.region = map.region
        MKLocalSearch(request: request).start { [weak self] response, _ in
            guard let self = self else { return }
            if let item = response?.mapItems.first {
                if (self.nameField.text ?? "").isEmpty { self.nameField.text = item.name }
                self.setPin(item.placemark.coordinate, zoom: true)
            } else {
                self.say("notFound")
            }
        }
    }

    func locationManager(_ manager: CLLocationManager, didUpdateLocations locations: [CLLocation]) {
        guard askedForHere else { return }
        askedForHere = false
        if let here = locations.last { setPin(here.coordinate, zoom: true) }
    }
    func locationManager(_ manager: CLLocationManager, didFailWithError error: Error) {
        say("noLocation")
    }
    func locationManagerDidChangeAuthorization(_ manager: CLLocationManager) {
        guard askedForHere else { return }
        if manager.authorizationStatus == .authorizedWhenInUse || manager.authorizationStatus == .authorizedAlways { manager.requestLocation() }
    }

    @objc private func cancelTapped() { finish(nil) }

    /// The app ends the map itself (the app lock, or Exit): the same as Cancel, at once.
    func close() { finish(nil, animated: false) }

    // Closes the map whichever way it was opened: laid over the page below the crisis strip, or
    // (when the page gave no place for the strip) presented over the whole screen.
    private func finish(_ result: Place?, animated: Bool = true) {
        view.endEditing(true)
        if let holder = navigationController, holder.parent != nil, holder.presentingViewController == nil {
            holder.willMove(toParent: nil)
            holder.view.removeFromSuperview()
            holder.removeFromParent()
            completion?(result)
        } else {
            dismiss(animated: animated) { [weak self] in self?.completion?(result) }
        }
    }

    @objc private func saveTapped() {
        guard var p = place else { view.endEditing(true); say("needPin"); return }
        let name = (nameField.text ?? "").trimmingCharacters(in: .whitespacesAndNewlines)
        guard !name.isEmpty else {
            // On its side there is no room for the message and the keyboard: the message stays, and the field is a tap away.
            if traitCollection.verticalSizeClass == .compact { view.endEditing(true) } else { nameField.becomeFirstResponder() }
            say("needName")
            return
        }
        p.name = name
        p.radius = radius
        finish(p)
    }
}
