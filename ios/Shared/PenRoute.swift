import SwiftUI

/**
 Where the hand holding the pen is, while it draws what a round did.

 The iOS half of web/src/lib/useHandDrawing.ts: the same strokes in the
 same order on the same timetable, so the hand is on the same part of the
 same stroke in both clients. Ink and hand both read `FillSchedule`, which
 is what keeps the ink ending at the nib.
 */
struct PenRoute {
    struct Pose {
        let point: CGPoint
        /// Degrees, clockwise.
        let tilt: Double
        let opacity: Double
    }

    private let tracks: [PenTrack]
    private let schedule: FillSchedule

    /// Nil when there is nothing to draw. The paths must all be in one
    /// space; the weights can be in another, as long as `liftWeight` is
    /// in the same one.
    init?(_ strokes: [(path: Path, weight: Double)], liftWeight: Double) {
        guard !strokes.isEmpty else { return nil }
        tracks = strokes.map { PenTrack($0.path) }
        schedule = FillSchedule(lengths: strokes.map(\.weight), liftWeight: liftWeight)
    }

    /// The most the hand leans from upright.
    private static let maxTilt: Double = 15
    /// How far along a stroke to look ahead for its direction.
    private static let lookAhead = 0.02
    /// How much of the way to its target the tilt moves each frame, at
    /// the web's 60 a second.
    private static let smoothing = 0.12
    /// How many of those frames back still matter.
    private static let memory = 36

    /// `duration` is how long the whole drawing takes, which is what
    /// turns progress into time for the wrist.
    func pose(at progress: Double, duration: TimeInterval) -> Pose? {
        guard let here = place(at: progress) else { return nil }

        // In as the pen comes down and out once it has finished, so the
        // hand doesn't pop on and off.
        let fade = progress < 0.05 ? progress / 0.05 : progress > 0.94 ? (1 - progress) / 0.06 : 1
        return Pose(point: here.point, tilt: tilt(at: progress, duration: duration), opacity: min(1, max(0, fade)))
    }

    /// A slight wrist rather than a hand that spins to face the stroke.
    ///
    /// The web eases the tilt towards its target a little every frame.
    /// The same easing, worked out from the timetable instead of carried
    /// from the last frame: how far it had got is a weighted average of
    /// where it was heading over the last half second.
    private func tilt(at progress: Double, duration: TimeInterval) -> Double {
        let frame = duration > 0 ? 1 / (60 * duration) : 1
        var tilt = 0.0
        var left = 1.0
        for i in 0..<Self.memory {
            let then = progress - Double(i) * frame
            let target = Self.maxTilt * sin(place(at: max(0, then))?.angle ?? 0)
            // The web starts the tilt off at its target.
            if then < 0.02 || i == Self.memory - 1 { return tilt + left * target }
            tilt += left * Self.smoothing * target
            left *= 1 - Self.smoothing
        }
        return tilt
    }

    /// Where the pen is and which way it is heading, in radians.
    private func place(at progress: Double) -> (point: CGPoint, angle: Double)? {
        switch schedule.beat(at: progress) {
        case nil:
            return nil
        case .drawing(let stroke, let along):
            return tracks[stroke].place(at: along, lookAhead: Self.lookAhead)
        case .lifted(let next, let along):
            // A straight hop from where the pen left off to where it
            // comes back down.
            guard let from = tracks[next - 1].place(at: 1, lookAhead: 0),
                  let to = tracks[next].place(at: 0, lookAhead: Self.lookAhead)
            else { return nil }
            return (
                CGPoint(x: from.point.x + (to.point.x - from.point.x) * along, y: from.point.y + (to.point.y - from.point.y) * along),
                to.angle
            )
        }
    }
}

/// A path as a run of short straight pieces, to find a point partway
/// along it without cutting the path up every frame.
private struct PenTrack {
    private var points: [CGPoint] = []
    /// How far along each point is.
    private var distances: [Double] = []

    private static let curveSteps = 16

    init(_ path: Path) {
        path.forEach { element in
            switch element {
            case .move(let to):
                // Every stroke is one pen-down, so this is the start.
                add(to)
            case .line(let to):
                add(to)
            case .quadCurve(let to, let control):
                guard let from = points.last else { return }
                curve { t in
                    let u = 1 - t
                    return Self.blend([(u * u, from), (2 * u * t, control), (t * t, to)])
                }
            case .curve(let to, let control1, let control2):
                guard let from = points.last else { return }
                curve { t in
                    let u = 1 - t
                    return Self.blend([(u * u * u, from), (3 * u * u * t, control1), (3 * u * t * t, control2), (t * t * t, to)])
                }
            case .closeSubpath:
                if let first = points.first { add(first) }
            }
        }
    }

    private static func blend(_ parts: [(share: Double, point: CGPoint)]) -> CGPoint {
        parts.reduce(into: CGPoint.zero) { sum, part in
            sum.x += part.share * part.point.x
            sum.y += part.share * part.point.y
        }
    }

    private mutating func add(_ point: CGPoint) {
        let step = points.last.map { hypot(point.x - $0.x, point.y - $0.y) } ?? 0
        distances.append((distances.last ?? 0) + step)
        points.append(point)
    }

    private mutating func curve(_ point: (Double) -> CGPoint) {
        for i in 1...Self.curveSteps { add(point(Double(i) / Double(Self.curveSteps))) }
    }

    func place(at along: Double, lookAhead: Double) -> (point: CGPoint, angle: Double)? {
        guard let here = point(at: along), let ahead = point(at: along + lookAhead) else { return nil }
        return (here, atan2(ahead.y - here.y, ahead.x - here.x))
    }

    private func point(at along: Double) -> CGPoint? {
        guard let total = distances.last else { return nil }
        let distance = min(1, max(0, along)) * total
        // The first point at or past this distance.
        var low = 0
        var high = distances.count - 1
        while low < high {
            let middle = (low + high) / 2
            if distances[middle] < distance { low = middle + 1 } else { high = middle }
        }
        guard low > 0 else { return points[0] }
        let span = distances[low] - distances[low - 1]
        let t = span > 0 ? (distance - distances[low - 1]) / span : 1
        let (a, b) = (points[low - 1], points[low])
        return CGPoint(x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t)
    }
}
