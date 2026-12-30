import SwiftUI

/**
 The round's coins as they are tossed: a hand flicks each one up, catches
 it, and leaves it standing with its face showing.

 A port of the website's coin display (web/src/components/CoinDisplay.tsx),
 which takes its keyframes from Joshua's CoinDisplayFigmaMotion frame. The
 numbers below are that file's, in the same units: a slot is 80 by 144, and
 every position is measured in that box. The layout scales the whole row,
 so nothing here knows how large it is drawn.

 Two things differ from the web, both on purpose:

 - The toss is read off the channel's clock and not run as an animation
   from when the flip was heard of. A phone that joins mid-flip, or hears
   of it late, shows the frame the flip is really at.
 - The face is not known until the flip lands, so the coin comes down
   blank and gets its letter when the result arrives. The web does the
   same, for the same reason.
 */

/// When the flip in the air began, and when it lands.
struct FlipClock: Equatable {
    let start: Date
    let end: Date

    func progress(at now: Date) -> Double {
        let total = end.timeIntervalSince(start)
        guard total > 0 else { return 1 }
        return min(1, max(0, now.timeIntervalSince(start) / total))
    }
}

private struct FlipClockKey: EnvironmentKey {
    static let defaultValue: FlipClock? = nil
}

extension EnvironmentValues {
    /// Set while a coin is in the air. The coins read it to know that the
    /// next empty slot is the one being tossed, and how far along it is.
    var flipClock: FlipClock? {
        get { self[FlipClockKey.self] }
        set { self[FlipClockKey.self] = newValue }
    }
}

extension ChannelSnapshot {
    /// The flip in the air, if one is.
    var flipClock: FlipClock? {
        phase == .flipping ? FlipClock(start: phaseStart, end: phaseEnd) : nil
    }
}

// MARK: - The rows

/// A round's coins side by side, the next one to fall in the hand.
struct TossRow: View {
    let flips: [Flip]
    let slots: Int
    /// A slot to name below its coin -- Maze's bonus flip.
    var caption: (slot: Int, text: String)?

    @Environment(\.flipClock) private var clock

    var body: some View {
        HStack(spacing: 0) {
            ForEach(0..<slots, id: \.self) { i in
                TossSlot(flips: flips, index: i, clock: clock)
                    .overlay(alignment: .bottom) {
                        if let caption, caption.slot == i {
                            Text(caption.text.uppercased())
                                .font(.system(size: 12, design: .rounded).weight(.black))
                                .fixedSize()
                                .padding(.bottom, 4)
                        }
                    }
            }
        }
    }
}

/// One slot of a row: an unflipped coin lying flat, the toss, or the coin
/// standing with its face up.
struct TossSlot: View {
    let flips: [Flip]
    let index: Int
    let clock: FlipClock?

    static let size = CGSize(width: 80, height: 144)

    var body: some View {
        Group {
            if index < flips.count {
                StandingCoin(face: flips[index].face)
            } else if let clock, index == flips.count {
                TimelineView(.animation) { context in
                    TossFrame(progress: clock.progress(at: context.date))
                }
            } else {
                CoinOval()
                    .frame(width: Coin.width, height: Coin.height)
                    .offset(x: Coin.left, y: Coin.idleTop)
            }
        }
        .frame(width: Self.size.width, height: Self.size.height, alignment: .topLeading)
        .clipped()
    }
}

// MARK: - The coin

private enum Coin {
    static let width: CGFloat = 41
    /// Lying flat. Standing, it is drawn at twice this.
    static let height: CGFloat = 23
    static let left: CGFloat = 19
    static let idleTop: CGFloat = 94
    /// Where the toss leaves it, before it is stood up about its middle.
    static let caughtTop: CGFloat = 66
}

/// The coin once it has landed. It sits exactly where the toss leaves it,
/// so the letter is the only thing that changes when the result arrives.
private struct StandingCoin: View {
    let face: CoinFace?

    var body: some View {
        ZStack {
            CoinOval()
                .frame(width: Coin.width, height: Coin.height)
                .scaleEffect(x: 1, y: 2)
            if let face {
                Text(face.letter)
                    .font(.system(size: 17, design: .rounded).weight(.black))
                    .foregroundStyle(Palette.fg)
            }
        }
        .frame(width: Coin.width, height: Coin.height)
        .offset(x: Coin.left, y: Coin.caughtTop)
        .accessibilityLabel(face.map { $0 == .heads ? "Heads" : "Tails" } ?? "")
    }
}

/// The coin seen at a slant. Joshua's outline (coin-oval.svg), which is a
/// little squarer at the ends than an ellipse.
private struct CoinOval: View {
    var body: some View {
        GeometryReader { geo in
            let outline = CoinOutline().path(in: CGRect(origin: .zero, size: geo.size))
            ZStack {
                outline.fill(Palette.card)
                outline.stroke(Palette.fg, lineWidth: 3 * geo.size.width / 41)
            }
        }
    }
}

private struct CoinOutline: Shape {
    func path(in rect: CGRect) -> Path {
        var path = Path()
        func p(_ x: Double, _ y: Double) -> CGPoint { CGPoint(x: x, y: y) }
        path.move(to: p(20.5, 1.5))
        path.addCurve(to: p(34.2617, 4.67676), control1: p(25.9528, 1.5), control2: p(30.8152, 2.74333))
        path.addCurve(to: p(39.5, 11.5), control1: p(37.7561, 6.63702), control2: p(39.5, 9.10904))
        path.addCurve(to: p(34.2617, 18.3232), control1: p(39.5, 13.891), control2: p(37.7561, 16.363))
        path.addCurve(to: p(20.5, 21.5), control1: p(30.8152, 20.2567), control2: p(25.9528, 21.5))
        path.addCurve(to: p(6.73828, 18.3232), control1: p(15.0472, 21.5), control2: p(10.1848, 20.2567))
        path.addCurve(to: p(1.5, 11.5), control1: p(3.24393, 16.363), control2: p(1.5, 13.891))
        path.addCurve(to: p(6.73828, 4.67676), control1: p(1.5, 9.10904), control2: p(3.24393, 6.63702))
        path.addCurve(to: p(20.5, 1.5), control1: p(10.1848, 2.74333), control2: p(15.0472, 1.5))
        path.closeSubpath()
        return path.applying(CGAffineTransform(scaleX: rect.width / 41, y: rect.height / 23))
    }
}

// MARK: - The toss

/// One frame of the toss: prep, flick, open, catch.
private struct TossFrame: View {
    /// How far through the flip, 0 to 1.
    let progress: Double

    var body: some View {
        let p = progress
        ZStack(alignment: .topLeading) {
            // The hand draws back with the coin on its thumb...
            hand("prep", side: 84)
                .opacity(Toss.prepOpacity.value(at: p))
                .offset(x: 0, y: Toss.prepTop.value(at: p))
            // ...flicks it...
            hand("flick", side: 80)
                .opacity(Toss.flickOpacity.value(at: p))
                .offset(x: 2, y: Toss.flickTop.value(at: p))
            // ...opens under it, dips as it lands, and lets go.
            hand("open", side: 80)
                .rotationEffect(.degrees(Toss.openTilt.value(at: p)))
                .opacity(Toss.openOpacity.value(at: p))
                .offset(x: Toss.openLeft.value(at: p), y: Toss.openTop.value(at: p))
            // Two turns in the air, then stood up once it is caught.
            CoinOval()
                .frame(width: Coin.width, height: Coin.height)
                .rotationEffect(.degrees(Toss.coinTurn.value(at: p)))
                .scaleEffect(x: 1, y: Toss.coinStand.value(at: p))
                .offset(x: Coin.left, y: Toss.coinTop.value(at: p))
        }
        .frame(width: TossSlot.size.width, height: TossSlot.size.height, alignment: .topLeading)
        .accessibilityHidden(true)
    }

    /// A solid hand under its line art, so the coin behind it is covered.
    private func hand(_ pose: String, side: CGFloat) -> some View {
        ZStack {
            Image("coin-hand-\(pose)-fill").resizable()
                .renderingMode(.template)
                .foregroundStyle(Palette.bg)
            Image("coin-hand-\(pose)-lines").resizable()
                .renderingMode(.template)
                .foregroundStyle(Palette.fg)
        }
        .frame(width: side, height: side)
        // Faded as one thing, not as two see-through layers.
        .compositingGroup()
    }
}

/// The keyframes, as Figma authored them: each property on its own
/// timeline, every time a fraction of the flip. Lengths are in the slot's
/// 80 by 144 units.
private enum Toss {
    static let prepOpacity = Track(
        [0, 0.0408, 0.0817, 0.1225, 0.1634, 1],
        [0, 0.40627, 0.72801, 0.94451, 0, 0]
    )
    static let prepTop = Track([0, 0.1509, 1], [80, 60, 60], [.easeIn, .linear])

    static let flickOpacity = Track(
        [0, 0.1509, 0.1602, 0.4011, 0.4123, 1],
        [0, 0, 1, 1, 0, 0],
        [.linear, .easeOut, .linear, .easeOut, .linear]
    )
    static let flickTop = Track([0, 0.1601, 0.255, 1], [60, 60, 56, 56], [.linear, .easeOut, .linear])

    static let openOpacity = Track(
        [0, 0.4011, 0.4123, 0.7601, 0.817, 1],
        [0, 0, 1, 1, 0, 0],
        [.linear, .easeOut, .linear, .easeOut, .linear]
    )
    static let openLeft = Track([0, 0.4123, 0.5294, 1], [-1, -1, 3, 3], [.linear, .easeOut, .linear])
    static let openTop = Track(
        [0, 0.4123, 0.5294, 0.6585, 0.7293, 0.8, 1],
        [66, 66, 54, 54, 74, 54, 54],
        [.linear, .easeOut, .linear, .easeOut, .easeIn, .linear]
    )
    static let openTilt = Track([0, 0.4123, 0.5951, 1], [-14.324, -14.324, 1.676, 1.676], [.linear, .easeOut, .linear])

    /// Figma's own sampled arc: up, over the top, down, a dip into the
    /// hand nearly back to where it started, then up to where it rests.
    static let coinTop = Track(
        [
            0, 0.0408, 0.0817, 0.1225, 0.1634, 0.2042, 0.2451, 0.2859, 0.3268, 0.3676, 0.4085, 0.4493,
            0.4902, 0.531, 0.5719, 0.6127, 0.6536, 0.6944, 0.7353, 0.7761, 0.817, 0.8578, 0.8987, 1,
        ],
        [
            65.28, 63.7, 60.01, 54.94, 46.3, 35.17, 25.47, 17.32, 11.09, 7.43, 7.57, 11.41,
            17.78, 26.04, 35.83, 47.05, 51.39, 60.57, 63.01, 54.76, 46.78, 46.04, 45.83, 45.83,
        ].map { $0 * 1.44 }
    )
    static let coinTurn = Track([0, 0.1451, 0.6271, 1], [720, 720, 0, 0])
    static let coinStand = Track([0, 0.7293, 0.8269, 1], [1, 1, 2, 2], [.linear, .easeOut, .linear])
}

/// One property's keyframes: a value at each time, and how it eases from
/// each to the next.
private struct Track {
    let times: [Double]
    let values: [Double]
    let eases: [Ease]

    init(_ times: [Double], _ values: [Double], _ eases: [Ease] = []) {
        precondition(times.count == values.count && times.count > 1)
        self.times = times
        self.values = values
        self.eases = eases
    }

    func value(at progress: Double) -> Double {
        guard progress > times[0] else { return values[0] }
        for i in 1..<times.count where progress <= times[i] {
            let span = times[i] - times[i - 1]
            guard span > 0 else { return values[i] }
            let ease = i - 1 < eases.count ? eases[i - 1] : .linear
            let t = ease.curve((progress - times[i - 1]) / span)
            return values[i - 1] + (values[i] - values[i - 1]) * t
        }
        return values[values.count - 1]
    }
}

/// The easings the keyframes name, as the web's motion library defines
/// them: cubic Béziers with the same control points as CSS.
private enum Ease {
    case linear, easeIn, easeOut

    func curve(_ t: Double) -> Double {
        switch self {
        case .linear: return t
        case .easeIn: return Self.bezier(t, 0.42, 0, 1, 1)
        case .easeOut: return Self.bezier(t, 0, 0, 0.58, 1)
        }
    }

    /// y on the curve from (0,0) to (1,1) at the given x.
    private static func bezier(_ x: Double, _ x1: Double, _ y1: Double, _ x2: Double, _ y2: Double) -> Double {
        func at(_ s: Double, _ a: Double, _ b: Double) -> Double {
            let r = 1 - s
            return 3 * r * r * s * a + 3 * r * s * s * b + s * s * s
        }
        var low = 0.0
        var high = 1.0
        for _ in 0..<24 {
            let mid = (low + high) / 2
            if at(mid, x1, x2) < x { low = mid } else { high = mid }
        }
        return at((low + high) / 2, y1, y2)
    }
}
