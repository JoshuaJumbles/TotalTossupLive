import Foundation

/**
 The Creation Family, as the coordinator broadcasts it.

 Each side has a shape of its own and races to fill it in. Which shape is
 whose is told by the drawing rather than by any rule: on Cage, the first
 Sheet, the humans are building a cage around a creature the demons are
 bringing to life.

 Same 4x4 coin grid as Teamwork and Trifecta underneath. A cell holds one
 to three copies of one side's symbol, and that side fills that many of
 its own twelve zones. First to fill all twelve wins the Night.

 **This is the Family where the ink is the filler's own colour.** Every
 other Family marks the opponent's half of the Sheet, so a mark is the
 other side's colour; here a side marks its own.
 */

/// One grid cell: some number of copies of one side's symbol.
struct CreationCell: Decodable {
    let side: Side
    /// One to three, and exactly how many zones the cell fills.
    let count: Int
}

struct CreationPair: Decodable {
    let o: CreationCell
    let x: CreationCell
}

struct CreationSheetConfig: Decodable {
    /// Each side's one symbol, as a key into the Sheet's art.
    let icons: BySide<String>
    /// Keyed by pair index as a string -- JSON object keys are strings
    /// even where the server's type reads `Record<number, …>`.
    let arrangement: [String: CreationPair]

    func cell(pairIndex: Int, side: String) -> CreationCell? {
        guard let pair = arrangement[String(pairIndex)] else { return nil }
        return side == "x" ? pair.x : pair.o
    }
}

struct CreationNightState: Decodable {
    struct Round: Decodable {
        let roundIndex: Int
        let flips: [Flip]
    }

    /// What the round that just closed did: which side filled, and
    /// exactly which of its zones, in draw order. Broadcast rather than
    /// diffed client-side, so a client that joined mid-pause still knows
    /// what to draw. Null while a round is running.
    struct LastRound: Decodable {
        let side: Side
        let zones: [Int]
    }

    let currentRound: Round
    /// Zone indices in the order they were actually filled, per side.
    let filled: BySide<[Int]>
    let lastRound: LastRound?
}

/**
 When each stroke of a round's fill is drawn, as a share of the pause.

 A hand follows the pen as it draws (see PenRoute), and this is their
 timetable: strokes take time in
 proportion to their length, so the pen keeps one speed across zones that
 differ in size several times over, and each lift between strokes is paid
 for out of its own allowance rather than the strokes'.

 It mirrors the beat arithmetic in web/src/lib/useHandDrawing.ts with the
 lift weight web/src/components/CreationFills.tsx passes it, deliberately:
 both clients render from the same server clock, so with the same
 timetable they show the same stroke at the same moment.
 */
struct FillSchedule {
    /// What one lift is worth, in the same units as stroke length.
    static let liftWeight: Double = 45

    private let spans: [(from: Double, to: Double)]

    init(lengths: [Double], liftWeight: Double = FillSchedule.liftWeight) {
        let total = lengths.reduce(0, +) + liftWeight * Double(max(0, lengths.count - 1))
        guard total > 0 else {
            spans = lengths.map { _ in (0, 0) }
            return
        }
        var cursor = 0.0
        var built: [(Double, Double)] = []
        for (index, length) in lengths.enumerated() {
            if index > 0 { cursor += liftWeight / total }
            let end = cursor + length / total
            built.append((cursor, end))
            cursor = end
        }
        spans = built
    }

    /// How much of stroke `index` is drawn at `progress` through the
    /// pause: 0 before its turn, 1 after, and in between along the way.
    func drawn(_ index: Int, at progress: Double) -> Double {
        guard index >= 0, index < spans.count else { return 1 }
        let span = spans[index]
        guard span.to > span.from else { return progress >= span.to ? 1 : 0 }
        return min(1, max(0, (progress - span.from) / (span.to - span.from)))
    }

    /// What the pen is doing at one moment.
    enum Beat {
        case drawing(stroke: Int, along: Double)
        /// Off the paper, on its way to stroke `next`.
        case lifted(next: Int, along: Double)
    }

    func beat(at progress: Double) -> Beat? {
        guard let last = spans.indices.last else { return nil }
        for (index, span) in spans.enumerated() {
            if progress < span.from {
                let left = index > 0 ? spans[index - 1].to : 0
                guard index > 0, span.from > left else { return .drawing(stroke: index, along: 0) }
                return .lifted(next: index, along: min(1, max(0, (progress - left) / (span.from - left))))
            }
            if progress <= span.to { return .drawing(stroke: index, along: drawn(index, at: progress)) }
        }
        return .drawing(stroke: last, along: 1)
    }
}
