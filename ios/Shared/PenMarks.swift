import SwiftUI

/**
 Marks a pen leaves on a Sheet, for the Families where a round makes
 exactly one: Battle and Teamwork.

 **These have to match the web's exactly**, not just resemble them: both
 clients draw the same Night, and which scribble a figure gets and how a
 hatch wobbles are derived from a key so every viewer sees the same ones.
 The web's halves are web/src/lib/battleMarks.ts, hatch.ts and
 unitLayout.ts, and TeamworkBars.tsx. If one side changes, change both.
 */
struct PenMark {
    let key: String
    /// In the space of the layer it is drawn on.
    let path: Path
    /// Whose pen. Their colour, whichever side the mark is on.
    let by: Side
    let width: Double
    /// Generated hatches turn smoothly; Joshua's drawn marks keep the
    /// spiked ends a miter gives them.
    let round: Bool

    var style: StrokeStyle {
        StrokeStyle(lineWidth: width, lineCap: round ? .round : .butt, lineJoin: round ? .round : .miter, miterLimit: 10)
    }
}

/// When the pen draws a round's one mark, within the pause after it.
enum PenTiming {
    /// How long after a round lands the pen comes down.
    static let lead: TimeInterval = 0.45
    /// However short the pause, the pen is done by this far through it.
    static let doneBy = 0.8

    /// How long the pen is moving for: `draw`, if the pause has room.
    static func duration(phase: TimeInterval, draw: TimeInterval) -> TimeInterval {
        max(0, min(draw, phase * doneBy - lead))
    }

    /// How much of the mark is drawn.
    static func progress(elapsed: TimeInterval, phase: TimeInterval, draw: TimeInterval) -> Double {
        let duration = duration(phase: phase, draw: draw)
        guard duration > 0 else { return 1 }
        return min(1, max(0, (elapsed - lead) / duration))
    }
}

/// A quick pen hatch: one stroke zigzagging across a spot, its passes
/// running up and to the right, as its corner points. The angle and the
/// corners wander a little, differently for every key.
enum Hatch {
    static func points(key: String, center: CGPoint, length: Double, spread: Double, passes: Int) -> [CGPoint] {
        let angle = (-52 + (MarkVariant.jitter("\(key):angle") - 0.5) * 18) * Double.pi / 180
        let cosine = cos(angle)
        let sine = sin(angle)
        return (0...passes).map { i in
            let along = (i % 2 == 0 ? -1.0 : 1.0) * (length / 2) * (0.86 + MarkVariant.jitter("\(key):\(i):along") * 0.28)
            let across = (Double(i) / Double(passes) - 0.5) * spread
                + (MarkVariant.jitter("\(key):\(i):across") - 0.5) * (spread / Double(passes)) * 0.5
            return CGPoint(x: center.x + along * cosine - across * sine, y: center.y + along * sine + across * cosine)
        }
    }
}

// MARK: - Battle

/// Column layout for a side's units, ported from web/src/lib/unitLayout.ts.
///
/// Both clients have to agree on this or the two platforms would draw the
/// same Night differently, so the numbers are copied rather than
/// re-derived: one column up to 3 units, two up to 9, three beyond, with
/// uneven remainders going to the outer columns first.
enum UnitLayout {
    static let overlap = 0.28
    static let stagger = 0.5

    static func columnCounts(_ n: Int) -> [Int] {
        let columns = n <= 3 ? 1 : n <= 9 ? 2 : 3
        let base = n / columns
        let remainder = n % columns
        return (0..<columns).map { base + ($0 < remainder ? 1 : 0) }
    }

    /// How big one side's block is, in units.
    static func blockSize(_ n: Int) -> CGSize {
        let counts = columnCounts(n)
        let heights = counts.enumerated().map { column, count in
            1 + Double(count - 1) * (1 - overlap) + Double(column) * stagger
        }
        return CGSize(width: Double(counts.count), height: heights.max() ?? 1)
    }

    /// Where each unit's centre is, by unit index, with one side's whole
    /// block as the frame and a unit's own size as the measure. The
    /// arrangement UnitColumns lays out, as numbers, so the marks can be
    /// drawn over it in one layer.
    static func centers(_ n: Int, mirrored: Bool) -> [CGPoint] {
        let counts = columnCounts(n)
        let height = blockSize(n).height
        return counts.enumerated().flatMap { column, count in
            (0..<count).map { row in
                CGPoint(
                    x: Double(mirrored ? counts.count - 1 - column : column) + 0.5,
                    y: height - Double(column) * stagger - Double(count - 1 - row) * (1 - overlap) - 0.5
                )
            }
        }
    }
}

/// One of the Trifecta scribbles Battle crosses its figures off with, in
/// the space of the Sheet it was drawn for.
struct BattleBurst {
    let d: String
    /// The rect it covers, for centring it on a figure.
    let box: CGRect
}

enum BattleMarks {
    /// How long one figure takes to cross off.
    static let draw: TimeInterval = 1.3
    /// How much of a figure's box its mark covers, across its longer side.
    private static let reach = 0.86

    static func key(side: Side, unit: Int) -> String { "\(side.rawValue):\(unit)" }

    /// The pen's thickness: heavy enough to put a big figure out, without
    /// turning a small one into a blob.
    static func penWidth(size: Double) -> Double { 1.1 + size * 0.042 }

    /// Which scribble each unit gets. Shuffled per side per Night and
    /// dealt out by unit, so neighbours never match.
    static func deal(seed: String, side: Side) -> [Int] {
        MarkVariant.order("\(seed):battle:\(side.rawValue)", count: BattleBurstArt.all.count)
    }

    /// The marks on one side's crossed-off figures, in points. `offsetX`
    /// is where that side's block starts.
    static func marks(side: Side, total: Int, size: Double, offsetX: Double, crossed: some Sequence<Int>, seed: String) -> [PenMark] {
        let centers = UnitLayout.centers(total, mirrored: side == .demons)
        let deal = deal(seed: seed, side: side)
        let width = penWidth(size: size)
        return crossed.compactMap { unit in
            guard centers.indices.contains(unit) else { return nil }
            let burst = BattleBurstArt.all[deal[unit % deal.count]]
            guard let path = MarkPathParser.cachedPath(from: burst.d) else { return nil }
            let scale = (size * reach - width) / max(burst.box.width, burst.box.height)
            let place = CGAffineTransform(translationX: offsetX + centers[unit].x * size, y: centers[unit].y * size)
                .scaledBy(x: scale, y: scale)
                .translatedBy(x: -burst.box.midX, y: -burst.box.midY)
            return PenMark(
                key: key(side: side, unit: unit),
                path: path.applying(place),
                // Crossed off by the other side, in its colour: the
                // physical game's own pen convention.
                by: side.other,
                width: width,
                round: false
            )
        }
    }
}

// MARK: - Teamwork

enum TeamworkMarks {
    /// How long one mark takes to draw.
    static let draw: TimeInterval = 0.9
    /// The pen's thickness, in the scene's units.
    private static let penWidth: Double = 3

    /// `track` counts the four tracks in the order humans' action and
    /// defense, then demons'.
    static func key(track: Int, index: Int) -> String { "\(track):\(index)" }

    /// A quick scribble over one space of a bar, sized to the space.
    static func points(seed: String, track: Int, index: Int, left: Double, top: Double, size: Double) -> [CGPoint] {
        Hatch.points(
            key: "\(seed):teamwork:\(key(track: track, index: index))",
            center: CGPoint(x: left + size / 2, y: top + size / 2),
            length: size * 0.72,
            spread: size * 0.5,
            passes: 4
        )
    }

    static func mark(seed: String, track: Int, index: Int, left: Double, top: Double, size: Double, by side: Side) -> PenMark {
        var path = Path()
        path.addLines(points(seed: seed, track: track, index: index, left: left, top: top, size: size))
        return PenMark(key: key(track: track, index: index), path: path, by: side, width: penWidth, round: true)
    }
}
