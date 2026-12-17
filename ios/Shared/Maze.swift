import Foundation

/**
 The Maze Family, as the coordinator broadcasts it.

 A race to the Sheet's target, with no grid. Each round is a best of five
 worth one to three points, and a point is four steps down a side's path
 through the maze -- or, on a Sheet where only one side runs it, one mark
 on the runner's characters for the other.

 **The ink is the scorer's own colour**, on the path and on the marks.
 */
struct MazeNightState: Decodable {
    struct Round: Decodable {
        let roundIndex: Int
        let flips: [Flip]
    }

    /// The points the round that just closed was worth, and what its side
    /// had before them. Null while a round is running.
    struct LastRound: Decodable {
        let side: Side
        let from: Int
        let gained: Int
    }

    let currentRound: Round
    let points: BySide<Int>
    /// For a side that marks characters, the order its marks land in, as
    /// indexes into the Sheet's mark art: its first `points` are drawn.
    /// Empty for a side that runs the maze.
    let markOrder: BySide<[Int]>
    let lastRound: LastRound?
}

enum MazeRound {
    /// Flips one side has to win to take a round: a best of five.
    static let flipsToWin = 3

    /// Which slot the round's bonus flip is in, or nil if it has not
    /// earned one. A round earns it when the winner's three come one
    /// straight after another, and this says so before the coin is
    /// flipped. Mirrors `resolveMazeRound` in shared/src/maze.ts.
    static func bonusSlot(_ faces: [CoinFace]) -> Int? {
        var wins: [CoinFace: Int] = [:]
        for (i, face) in faces.enumerated() {
            wins[face, default: 0] += 1
            guard wins[face] == flipsToWin else { continue }
            let straight = faces[(i + 1 - flipsToWin)...i].allSatisfy { $0 == face }
            return straight ? i + 1 : nil
        }
        return nil
    }
}

/**
 When the pen moves during a Maze pause: the web client's own numbers
 (MazeNightSheetScreen.tsx), so both show the same line at the same
 moment. One speed down a corridor, raised only when a pause is too short
 for everything in it.
 */
enum MazePen {
    static let lead: TimeInterval = 0.4
    /// However short the pause, the pen is done by this far through it.
    static let doneBy = 0.85
    /// Sheet units a second.
    static let speed: Double = 85
    /// How long an authored drawing counts as, for its real length: a
    /// quick scribble goes much faster than the line.
    static let drawingWeight = 0.35
    /// What lifting the pen is worth, in Sheet units.
    static let liftWeight: Double = 8

    static func duration(for strokes: [MazeStroke], phase: TimeInterval) -> TimeInterval {
        let travel = strokes.reduce(0) { $0 + $1.weight } + liftWeight * Double(max(0, strokes.count - 1))
        return max(0, min(travel / speed, phase * doneBy - lead))
    }

    /// 0 before the pen comes down, 1 once it has lifted for good.
    static func progress(elapsed: TimeInterval, duration: TimeInterval) -> Double {
        guard duration > 0 else { return 1 }
        return min(1, max(0, (elapsed - lead) / duration))
    }
}
