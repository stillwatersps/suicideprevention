import WidgetKit
import SwiftUI
import AppIntents

// A quiet picture for the Home Screen: a sky over still water that changes four times a day, and
// at most one button, which the person chooses.
//
// The same rule as the first widget (TidelightWidget.swift): it is discreet. It says nothing about
// the person, a mood, or a crisis, and it reads nothing they saved. The picture follows only the
// phone's clock, at the same times for everyone; it doesn't use a location or the real sunset.
//
// The choice is made on the phone's own "Edit Widget" screen and kept by the phone with the
// widget. The app never sees it. A tap opens the app at that place, through the app's own address
// (tidelight://open/...), and the app lock, if it is on, still applies.
// A draft: these words have not been reviewed, and the widget has never been built or run.

// What the one button opens. "Just the picture" is a choice like any other: then there are no words
// at all, and a tap opens the app on its Home.
enum ScenePlace: String, AppEnum {
    case picture, breathe, ground, journal, hope, plan

    static var typeDisplayRepresentation: TypeDisplayRepresentation = "scene.button"
    static var caseDisplayRepresentations: [ScenePlace: DisplayRepresentation] = [
        .picture: "scene.picture",
        .breathe: "widget.breathe",
        .ground: "scene.ground",
        .journal: "scene.journal",
        .hope: "scene.hope",
        .plan: "widget.plan",
    ]

    var words: LocalizedStringKey? {
        switch self {
        case .picture: return nil
        case .breathe: return "widget.breathe"
        case .ground: return "scene.ground"
        case .journal: return "scene.journal"
        case .hope: return "scene.hope"
        case .plan: return "widget.plan"
        }
    }

    var address: URL {
        switch self {
        case .picture: return URL(string: "tidelight://open/home")!
        case .breathe: return URL(string: "tidelight://open/breathe")!
        case .ground: return URL(string: "tidelight://open/ground")!
        case .journal: return URL(string: "tidelight://open/journal")!
        case .hope: return URL(string: "tidelight://open/hope")!
        case .plan: return URL(string: "tidelight://open/plan")!
        }
    }
}

struct SceneChoice: WidgetConfigurationIntent {
    static var title: LocalizedStringResource = "scene.name"

    @Parameter(title: "scene.button", default: .breathe)
    var place: ScenePlace
}

// The four skies. Night is dim, never black, with a moon.
enum SceneSky: Int, CaseIterable {
    case morning = 5
    case day = 9
    case evening = 17
    case night = 21

    // The sky showing at an hour of the day. Before morning it is still last night's.
    static func at(hour: Int) -> SceneSky {
        return allCases.last(where: { $0.rawValue <= hour }) ?? .night
    }

    var colors: [Color] {
        switch self {
        case .morning: return [Color(hex: 0xBFD3DA), Color(hex: 0xF3DFC1)]
        case .day: return [Color(hex: 0x9CC3D1), Color(hex: 0xE3EEEA)]
        case .evening: return [Color(hex: 0x8C8FB0), Color(hex: 0xEBC3A4)]
        case .night: return [Color(hex: 0x1D2F40), Color(hex: 0x45607A)]
        }
    }
    var water: [Color] {
        switch self {
        case .morning: return [Color(hex: 0xC9D3CC), Color(hex: 0x8FB0AE)]
        case .day: return [Color(hex: 0x9FC7C4), Color(hex: 0x5F9A9B)]
        case .evening: return [Color(hex: 0xC0A5A6), Color(hex: 0x5F6C8A)]
        case .night: return [Color(hex: 0x3B566C), Color(hex: 0x182836)]
        }
    }
    var light: Color {
        switch self {
        case .morning: return Color(hex: 0xFBF1D7)
        case .day: return Color(hex: 0xFFF8E2)
        case .evening: return Color(hex: 0xF9DDA5)
        case .night: return Color(hex: 0xE6EBEE)
        }
    }
    // Where the sun or moon is, as parts of the picture's width and height.
    var place: CGPoint {
        switch self {
        case .morning: return CGPoint(x: 0.76, y: 0.48)
        case .day: return CGPoint(x: 0.76, y: 0.22)
        case .evening: return CGPoint(x: 0.76, y: 0.56)
        case .night: return CGPoint(x: 0.76, y: 0.24)
        }
    }
}

private extension Color {
    init(hex: UInt32) {
        self.init(red: Double((hex >> 16) & 0xFF) / 255, green: Double((hex >> 8) & 0xFF) / 255, blue: Double(hex & 0xFF) / 255)
    }
}

struct SceneEntry: TimelineEntry {
    let date: Date
    let sky: SceneSky
    let place: ScenePlace
}

struct SceneProvider: AppIntentTimelineProvider {
    private func entry(at date: Date, _ choice: SceneChoice) -> SceneEntry {
        SceneEntry(date: date, sky: SceneSky.at(hour: Calendar.current.component(.hour, from: date)), place: choice.place)
    }

    func placeholder(in context: Context) -> SceneEntry { SceneEntry(date: Date(), sky: .day, place: .picture) }
    func snapshot(for configuration: SceneChoice, in context: Context) async -> SceneEntry { entry(at: Date(), configuration) }

    // Now, then each change of sky in the next two days. The phone asks again after the last one.
    func timeline(for configuration: SceneChoice, in context: Context) async -> Timeline<SceneEntry> {
        let now = Date()
        let calendar = Calendar.current
        var entries = [entry(at: now, configuration)]
        for sky in SceneSky.allCases {
            var after = now
            for _ in 0..<2 {
                guard let next = calendar.nextDate(after: after, matching: DateComponents(hour: sky.rawValue, minute: 0), matchingPolicy: .nextTime) else { break }
                entries.append(SceneEntry(date: next, sky: sky, place: configuration.place))
                after = next
            }
        }
        return Timeline(entries: entries.sorted { $0.date < $1.date }, policy: .atEnd)
    }
}

// The picture. Decoration only: hidden from VoiceOver, and nothing in it moves.
struct ScenePicture: View {
    let sky: SceneSky

    var body: some View {
        GeometryReader { box in
            let width = box.size.width
            let height = box.size.height
            let line = height * 0.62
            let size = min(width, height) * 0.24
            ZStack(alignment: .topLeading) {
                LinearGradient(colors: sky.colors, startPoint: .top, endPoint: .bottom)
                Circle()
                    .fill(sky.light)
                    .frame(width: size, height: size)
                    .position(x: width * sky.place.x, y: height * sky.place.y)
                LinearGradient(colors: sky.water, startPoint: .top, endPoint: .bottom)
                    .frame(width: width, height: height - line)
                    .offset(y: line)
                // Light on the water, under the sun or moon.
                ForEach(0..<3, id: \.self) { row in
                    let long = size * (1.1 - 0.25 * CGFloat(row))
                    Capsule()
                        .fill(sky.light.opacity(0.55 - 0.13 * Double(row)))
                        .frame(width: long, height: max(2, height * 0.014))
                        .position(x: width * sky.place.x, y: line + height * (0.05 + 0.06 * CGFloat(row)))
                }
            }
        }
        .accessibilityHidden(true)
    }
}

struct TidelightSceneView: View {
    let entry: SceneEntry
    @Environment(\.widgetFamily) private var family

    var body: some View {
        VStack(alignment: .leading) {
            Spacer(minLength: 0)
            if let words = entry.place.words {
                // A small widget is one tap target, so there the whole picture opens the place. On
                // a wider one the button does, and the picture around it opens Home.
                if family == .systemSmall {
                    button(words)
                } else {
                    Link(destination: entry.place.address) { button(words) }
                }
            }
        }
        .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .leading)
        .accessibilityElement(children: entry.place == .picture ? .ignore : .contain)
        .accessibilityLabel(Text("scene.name"))
        .widgetURL(family == .systemSmall ? entry.place.address : ScenePlace.picture.address)
        .containerBackground(for: .widget) { ScenePicture(sky: entry.sky) }
    }

    // White on dark green, on every sky, so the word reads the same all day.
    private func button(_ words: LocalizedStringKey) -> some View {
        Text(words)
            .font(.subheadline.weight(.semibold))
            .lineLimit(2)
            .minimumScaleFactor(0.8)
            .foregroundStyle(.white)
            .padding(.horizontal, 14)
            .frame(minHeight: 44)
            .background(Color(hex: 0x1F4B37), in: Capsule())
    }
}

struct TidelightSceneWidget: Widget {
    var body: some WidgetConfiguration {
        AppIntentConfiguration(kind: "TidelightScene", intent: SceneChoice.self, provider: SceneProvider()) { entry in
            TidelightSceneView(entry: entry)
        }
        .configurationDisplayName(Text("scene.name"))
        .description(Text("scene.description"))
        .supportedFamilies([.systemSmall, .systemMedium, .systemLarge])
    }
}
