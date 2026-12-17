import SwiftUI

/**
 Marks over a Sheet, one of which may be being drawn.

 Progress is read from the snapshot's phase window rather than started on
 appear, so a viewer who opens the app mid-pause sees the drawing where
 it is.
 */
struct PenMarksLayer: View {
    /// The space the marks are in, which is scaled to fit.
    let space: CGSize
    let marks: [PenMark]
    /// The mark this round made, during the pause it is drawn in.
    let drawingKey: String?
    let snapshot: ChannelSnapshot
    /// How long that mark takes to draw, if the pause has room for it.
    let draw: TimeInterval
    /// The Sheet's width in points, where this layer covers less of it.
    var sheetWidth: Double?

    /// A canvas clips at its edge, and a mark near one can spill over.
    private let spill: Double = 24

    var body: some View {
        let phase = snapshot.phaseEnd.timeIntervalSince(snapshot.phaseStart)
        let fresh = marks.first { $0.key == drawingKey }
        let route = fresh.flatMap { PenRoute([($0.path, 1)], liftWeight: 0) }

        TimelineView(.animation(minimumInterval: 1.0 / 30.0, paused: drawingKey == nil)) { timeline in
            let pen = PenTiming.progress(
                elapsed: timeline.date.timeIntervalSince(snapshot.phaseStart),
                phase: phase,
                draw: draw
            )
            Canvas { context, size in
                let scale = (size.width - spill * 2) / space.width
                context.translateBy(x: spill, y: spill)
                context.scaleBy(x: scale, y: scale)
                for mark in marks {
                    let drawn = mark.key == drawingKey ? pen : 1
                    guard drawn > 0 else { continue }
                    context.stroke(
                        drawn >= 1 ? mark.path : mark.path.trimmedPath(from: 0, to: drawn),
                        with: .color(Palette.side(mark.by)),
                        style: mark.style
                    )
                }
            }
            .padding(-spill)
            .overlay {
                PenHand(
                    route: route,
                    space: CGRect(origin: .zero, size: space),
                    progress: pen,
                    duration: PenTiming.duration(phase: phase, draw: draw),
                    side: fresh?.by ?? .humans,
                    sheetWidth: sheetWidth
                )
            }
        }
        .allowsHitTesting(false)
    }
}

extension ChannelSnapshot {
    /// The pause after a round, whichever it is: the round that ends a
    /// Night can end the Week or the Season with it. Also true before a
    /// Night's first flip, when there is no round to have made a mark.
    var isRoundPause: Bool { phase != .flipping }

    /// Marks differ from Night to Night, and are the same for everyone
    /// watching one. The web's own seed.
    var markSeed: String { "\(seasonNumber):\(weekNumber):\(nightNumber)" }
}
