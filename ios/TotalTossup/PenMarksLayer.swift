import SwiftUI

/**
 Marks over a Sheet, one of which may be being drawn.

 Progress is read from the snapshot's phase window rather than started on
 appear, so a viewer who opens the app mid-pause sees the drawing where
 it is.

 The hand that follows the pen on the web is not here yet, as on every
 other Sheet in this app.
 */
struct PenMarksLayer: View {
    /// The width of the space the marks are in, which is scaled to fit.
    let width: Double
    let marks: [PenMark]
    /// The mark this round made, during the pause it is drawn in.
    let drawingKey: String?
    let snapshot: ChannelSnapshot
    /// How long that mark takes to draw, if the pause has room for it.
    let draw: TimeInterval

    /// A canvas clips at its edge, and a mark near one can spill over.
    private let spill: Double = 24

    var body: some View {
        TimelineView(.animation(minimumInterval: 1.0 / 30.0, paused: drawingKey == nil)) { timeline in
            let pen = PenTiming.progress(
                elapsed: timeline.date.timeIntervalSince(snapshot.phaseStart),
                phase: snapshot.phaseEnd.timeIntervalSince(snapshot.phaseStart),
                draw: draw
            )
            Canvas { context, size in
                let scale = (size.width - spill * 2) / width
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
        }
        .allowsHitTesting(false)
    }
}

extension ChannelSnapshot {
    /// The pause after a round, whether or not that round ended the Night.
    var isRoundPause: Bool { phase == .roundResolved || phase == .nightWon }

    /// Marks differ from Night to Night, and are the same for everyone
    /// watching one. The web's own seed.
    var markSeed: String { "\(seasonNumber):\(weekNumber):\(nightNumber)" }
}
