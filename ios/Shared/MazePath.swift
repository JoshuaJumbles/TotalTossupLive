import SwiftUI

/**
 Where the pen goes on a Maze Sheet: a side's points turned into a line
 through its corridor, with a stop to draw something in every room.

 A port of web/src/lib/mazePen.ts, in the same units and seeded with the
 same keys, so both clients draw the same line with the same wobble. The
 two have to change together.
 */

/// A room on a route. `enter` and `exit` are just inside its doorways.
struct MazeRoom {
    let center: CGPoint
    /// Nil on the Start.
    let enter: CGPoint?
    /// Nil on the End.
    let exit: CGPoint?
    /// What the side draws on arriving.
    let flourish: [MarkStroke]
}

/// Where a step ends.
enum MazeStop {
    case corner(CGPoint)
    case room(MazeRoom)
}

/// One Sheet's art, generated into MazeSheetArt.swift.
struct MazeArt {
    let viewBox: MarkViewBox
    /// The maze's outer walls.
    let frame: CGRect
    /// The distance between two corridors.
    let cell: Double
    let strokeWidth: Double
    /// Each side's stops, indexed by step. Empty for a side that marks
    /// characters instead.
    let routes: BySide<[MazeStop]>
    /// Each marking side's marks, in the order of the Sheet's zones.
    let marks: BySide<[[MarkStroke]]>
}

/// One thing the pen does without lifting.
struct MazeStroke {
    let path: Path
    /// What it is worth in the pen's timetable.
    let weight: Double
    /// The maze line is smooth; authored drawings keep their spiked ends.
    let isLine: Bool

    /// Nil if the path can't be read -- see MarkPathParser.
    init?(drawing stroke: MarkStroke) {
        guard let path = MarkPathParser.cachedPath(from: stroke.d) else { return nil }
        self.path = path
        weight = stroke.length * MazePen.drawingWeight
        isLine = false
    }

    init(line path: Path, length: Double) {
        self.path = path
        weight = length
        isLine = true
    }
}

extension MazeArt {
    /// A point is worth this many steps. The last one can be short.
    private static let stepsPerPoint = 4
    /// How far a corner can be off the middle of the corridor, in cells.
    private static let cornerWander = 0.13
    /// How far a straight can bow, in cells.
    private static let lineBow = 0.06
    /// How far into a room the line goes: this many cells towards the
    /// middle, but never more than this much of the way there.
    private static let roomReach = 0.9
    private static let roomReachShare = 0.45

    /// Everything the pen draws as a side goes from one score to another.
    func strokes(for side: Side, from: Int, to: Int, markOrder: [Int], seed: String) -> [MazeStroke] {
        let route = routes[side]
        if !route.isEmpty {
            let last = route.count - 1
            return mazeStrokes(
                for: side,
                seed: seed,
                from: min(from * Self.stepsPerPoint, last),
                to: min(to * Self.stepsPerPoint, last)
            )
        }
        return markOrder.prefix(to).dropFirst(from).flatMap { zone in
            marks[side].indices.contains(zone) ? marks[side][zone].compactMap(MazeStroke.init(drawing:)) : []
        }
    }

    /**
     What the pen draws between two steps of a route, in order: the line,
     broken wherever it reaches a room, and that room's flourish.

     Arriving at a room, the line goes in through the doorway and a short
     way towards the middle, then stops for the flourish. The next step
     starts near the middle again and leaves the same way. So a move that
     ends on a room ends with its flourish, and the way out waits for the
     side's next turn.
     */
    private func mazeStrokes(for side: Side, seed: String, from fromStep: Int, to toStep: Int) -> [MazeStroke] {
        guard toStep > fromStep else { return [] }
        let route = routes[side]
        var strokes: [MazeStroke] = []
        func key(_ step: Int) -> String { "\(seed):\(side.rawValue):\(step)" }

        var path: Path?
        var length = 0.0
        var at = CGPoint.zero

        func start(_ point: CGPoint) {
            path = Path { $0.move(to: point) }
            length = 0
            at = point
        }
        func line(_ key: String, to: CGPoint) {
            let distance = hypot(to.x - at.x, to.y - at.y)
            guard path != nil, distance > 0 else { return }
            let bow = (MarkVariant.jitter("\(key):bow") - 0.5) * 2 * Self.lineBow * cell
            let middle = CGPoint(
                x: (at.x + to.x) / 2 - (to.y - at.y) / distance * bow * 2,
                y: (at.y + to.y) / 2 + (to.x - at.x) / distance * bow * 2
            )
            path?.addQuadCurve(to: to, control: middle)
            length += distance
            at = to
        }
        func finish() {
            if let path, length > 0 { strokes.append(MazeStroke(line: path, length: length)) }
            path = nil
        }

        for step in (fromStep + 1)...toStep {
            switch route[step - 1] {
            case .room(let room):
                if let exit = room.exit {
                    let doorway = wander("\(key(step - 1)):exit", exit)
                    start(inside(doorway, room.center))
                    line("\(key(step - 1)):out", to: doorway)
                }
            case .corner(let point):
                if path == nil { start(wander(key(step - 1), point)) }
            }

            switch route[step] {
            case .room(let room):
                if let enter = room.enter {
                    let doorway = wander("\(key(step)):enter", enter)
                    line(key(step), to: doorway)
                    line("\(key(step)):in", to: inside(doorway, room.center))
                }
                finish()
                strokes += room.flourish.compactMap(MazeStroke.init(drawing:))
            case .corner(let point):
                line(key(step), to: wander(key(step), point))
            }
        }
        finish()
        return strokes
    }

    private func wander(_ key: String, _ point: CGPoint) -> CGPoint {
        CGPoint(
            x: point.x + (MarkVariant.jitter("\(key):x") - 0.5) * 2 * Self.cornerWander * cell,
            y: point.y + (MarkVariant.jitter("\(key):y") - 0.5) * 2 * Self.cornerWander * cell
        )
    }

    /// A little way into the room from one of its doorways.
    private func inside(_ doorway: CGPoint, _ center: CGPoint) -> CGPoint {
        let distance = hypot(center.x - doorway.x, center.y - doorway.y)
        let share = distance == 0 ? 0 : min(Self.roomReach * cell / distance, Self.roomReachShare)
        return CGPoint(x: doorway.x + (center.x - doorway.x) * share, y: doorway.y + (center.y - doorway.y) * share)
    }
}
