import SwiftUI

/**
 A named set of the game's colours: the paper, the ink, and the two sides.

 The same schemes as the website's, by the same names
 (web/src/lib/colorSchemes.ts), so a viewer who picks Midnight on one
 sees Midnight on the other. Add one here and it appears in the
 settings; nothing else needs to know.
 */
struct Scheme: Identifiable, Equatable {
    let name: String
    let bg: Color
    let fg: Color
    let humans: Color
    let demons: Color
    let card: Color
    /// Whether the paper is dark, for the parts of the screen the system
    /// draws: the status bar, a sheet's own chrome.
    let isDark: Bool

    var id: String { name }

    /// Today's values: the paper-and-ink look.
    static let classic = Scheme(
        name: "Classic",
        bg: Color(hex: 0xffffff),
        fg: Color(hex: 0x000000),
        humans: Color(hex: 0x72a3ff),
        demons: Color(hex: 0xff5454),
        card: Color(hex: 0xe6e6e6),
        isDark: false
    )

    /// Near-black paper and near-white ink, the sides a touch brighter
    /// to hold against it.
    static let midnight = Scheme(
        name: "Midnight",
        bg: Color(hex: 0x121212),
        fg: Color(hex: 0xf2f2f2),
        humans: Color(hex: 0x84aeff),
        demons: Color(hex: 0xff5c5c),
        card: Color(hex: 0x1e1e24),
        isDark: true
    )

    /// The sky at first light, top to bottom: plum ink, purple Humans,
    /// a pink-peach card, orange Demons, on pale morning yellow.
    static let sunrise = Scheme(
        name: "Sunrise",
        bg: Color(hex: 0xfff2d9),
        fg: Color(hex: 0x2e1440),
        humans: Color(hex: 0x9a5cf2),
        demons: Color(hex: 0xf46a12),
        card: Color(hex: 0xffcdb8),
        isDark: false
    )

    static let all = [classic, midnight, sunrise]
}

private extension Color {
    init(hex: UInt32) {
        self.init(
            red: Double((hex >> 16) & 0xff) / 255,
            green: Double((hex >> 8) & 0xff) / 255,
            blue: Double(hex & 0xff) / 255
        )
    }
}

/**
 The colours everything is drawn in, read from the scheme in use.

 A viewer's own choice, like light or dark mode, and so kept on the
 phone and never sent to the channel. The website makes the same call.

 The scheme is held here and not passed down through the views, because
 every Sheet, mark and hand reads these by name, a few hundred places in
 all, some of them inside drawing code with no view to read from. What
 that costs is that a change is not noticed by a view on its own: whoever
 switches the scheme has to redraw what is on screen, which ContentView
 does by keying its content to the scheme's name.

 The widgets read this too and always get Classic: they run in their own
 process, where the choice was never stored.
 */
enum Palette {
    /// Where the choice is kept. Also a launch argument:
    /// `-ttl.scheme Midnight`.
    static let key = "ttl.scheme"

    private(set) static var scheme = stored()

    /// Switch schemes, and remember the choice.
    static func use(_ next: Scheme) {
        scheme = next
        UserDefaults.standard.set(next.name, forKey: key)
    }

    private static func stored() -> Scheme {
        let name = UserDefaults.standard.string(forKey: key)
        return Scheme.all.first { $0.name == name } ?? .classic
    }

    static var bg: Color { scheme.bg }
    static var fg: Color { scheme.fg }
    static var humans: Color { scheme.humans }
    static var demons: Color { scheme.demons }
    static var card: Color { scheme.card }

    /// Unit art is drawn from a fill/line pair rather than one picture, so
    /// each layer gets its own colour: a figure of paper with ink
    /// linework, whichever side it is on. The side colours above are for
    /// the marks, not the figures.
    static var unitFill: Color { scheme.bg }
    static var unitLine: Color { scheme.fg }

    static func side(_ side: Side) -> Color {
        side == .humans ? humans : demons
    }
}
