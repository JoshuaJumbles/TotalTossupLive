import Foundation

/**
 The Flashpoint Family, as the coordinator broadcasts it.

 Each side has a bar and races to fill it. Same 4x4 coin grid as the
 other grid Families underneath: a cell holds a number and belongs to one
 side, and that side marks that many spaces on its own bar. First to fill
 its bar wins the Night; a number bigger than the spaces left just fills
 it. The two bars are separate races.

 What makes the Family is the lock boxes. Some cells sit two to a box
 behind a lock, and they are worth far more than the open ones. The first
 round to land on either cell of a locked box crosses off its lock and
 does nothing else; from then on both cells play like any other.

 As in Creation, **the ink is the marker's own colour**: a side marks its
 own bar and crosses off its own locks.
 */

/// One grid cell: a number and the side it belongs to.
struct FlashpointCell: Decodable {
    let side: Side
    let value: Int
}

struct FlashpointPair: Decodable {
    let o: FlashpointCell
    let x: FlashpointCell
}

/// Where a cell sits in the grid: its pair, and which half of the pair.
struct FlashpointCellRef: Decodable {
    let pairIndex: Int
    /// "o" or "x".
    let half: String
}

/// Two cells of one side, one above the other, behind a single lock.
struct FlashpointLockBox: Decodable {
    let cells: [FlashpointCellRef]
}

struct FlashpointSheetConfig: Decodable {
    /// Each side's one symbol, as a key into the Sheet's art.
    let icons: BySide<String>
    /// How many spaces each side's bar has. The bar is drawn from this
    /// number rather than baked into the art.
    let barLength: Int
    /// Which side is on the left of the scene, whose bar is the upper
    /// one. Left out by a Sheet drawn with the humans there.
    let leftSide: Side?
    /// Keyed by pair index as a string -- JSON object keys are strings
    /// even where the server's type reads `Record<number, …>`.
    let arrangement: [String: FlashpointPair]
    let lockBoxes: [FlashpointLockBox]

    func cell(pairIndex: Int, half: String) -> FlashpointCell? {
        guard let pair = arrangement[String(pairIndex)] else { return nil }
        return half == "x" ? pair.x : pair.o
    }

    /// Which lock box a cell sits in, or nil for an open cell. Mirrors
    /// `lockBoxIndexFor` in shared/src/flashpoint.ts.
    func lockBox(pairIndex: Int, half: String) -> Int? {
        lockBoxes.firstIndex { box in
            box.cells.contains { $0.pairIndex == pairIndex && $0.half == half }
        }
    }

    /// The side a lock box belongs to: both its cells are that side's.
    func side(ofBox index: Int) -> Side? {
        guard lockBoxes.indices.contains(index), let first = lockBoxes[index].cells.first else { return nil }
        return cell(pairIndex: first.pairIndex, half: first.half)?.side
    }
}

struct FlashpointNightState: Decodable {
    struct Round: Decodable {
        let roundIndex: Int
        let flips: [Flip]
    }

    /// What the round that just closed did. Either it opened a box
    /// (`unlocked` is that box's index and `spaces` is empty) or it
    /// marked the bar (`unlocked` is nil and `spaces` holds the 0-based
    /// spaces just marked, in order). Broadcast rather than diffed
    /// client-side, so a client that joined mid-pause still knows what
    /// to draw. Null while a round is running.
    struct LastRound: Decodable {
        let side: Side
        let unlocked: Int?
        let spaces: [Int]
    }

    let currentRound: Round
    /// How many spaces of its bar each side has marked.
    let marked: BySide<Int>
    /// Indexes into the config's lock boxes, in the order they opened.
    let unlocked: [Int]
    let lastRound: LastRound?
}

/**
 When the pen moves during a Flashpoint pause.

 The web client's own numbers (FlashpointNightSheetScreen.tsx), so both
 clients show the same mark at the same moment: the pen comes down a
 beat after the round lands, each bar mark takes the same brisk time
 however many there are, a lock's cross-off is one slower scribble, and
 the whole thing is squeezed only if the pause is too short for it.
 */
enum FlashpointPen {
    static let lead: TimeInterval = 0.45
    static let barMark: TimeInterval = 0.52
    static let lockMark: TimeInterval = 1.1
    /// However short the pause, the pen is done by this far through it.
    static let doneBy = 0.8
    /// What lifting the pen between two bar marks is worth, in the units
    /// a mark's own length is measured in.
    static let liftWeight: Double = 26
    /// How far through its cross-off a lock's box comes up to full
    /// strength.
    static let unlockAt = 0.6

    /// How long the pen is moving for, given what the round did.
    static func duration(for round: FlashpointNightState.LastRound, phase: TimeInterval) -> TimeInterval {
        let wanted = round.unlocked != nil ? lockMark : Double(round.spaces.count) * barMark
        return max(0, min(wanted, phase * doneBy - lead))
    }

    /// How far through the pen's own window we are: 0 before it comes
    /// down, 1 once it has lifted for good.
    static func progress(elapsed: TimeInterval, duration: TimeInterval) -> Double {
        guard duration > 0 else { return 1 }
        return min(1, max(0, (elapsed - lead) / duration))
    }
}
