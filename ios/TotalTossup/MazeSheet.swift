import SwiftUI

/**
 Every Maze Sheet, drawn by one view.

 The scene is the whole Sheet, because this Family has no grid: the coins
 under it say what a round is worth, and the maze is the scoreboard.

 What a round did is drawn during the pause after it, to `MazePen`'s
 timetable (the web's own). Progress is read from the snapshot's phase
 window rather than started on appear, so a viewer who opens the app
 mid-pause sees the pen where it is.
 */
struct MazeSheet: View {
    let snapshot: ChannelSnapshot
    let night: MazeNightState
    let art: MazeArt

    /// Best of five. A bonus flip normally lands inside these slots, and
    /// only needs a sixth when the round went the distance to earn it.
    private static let coinSlots = 5

    /// What the last round did, during the pause it is drawn in. Not
    /// during flipping, where it has already been cleared anyway.
    private var lastRound: MazeNightState.LastRound? {
        snapshot.phase != .flipping ? night.lastRound : nil
    }

    /// The line wobbles differently every Night, and the same for
    /// everyone watching it. The web's own seed.
    private var seed: String {
        "\(snapshot.seasonNumber):\(snapshot.weekNumber):\(snapshot.nightNumber)"
    }

    private func strokes(_ side: Side, from: Int, to: Int) -> [MazeStroke] {
        art.strokes(for: side, from: from, to: to, markOrder: night.markOrder[side], seed: seed)
    }

    var body: some View {
        let lastRound = lastRound
        let settled = [Side.humans, .demons].map { side in
            (side, strokes(side, from: 0, to: lastRound?.side == side ? lastRound!.from : night.points[side]))
        }
        let fresh = lastRound.map { ($0.side, strokes($0.side, from: $0.from, to: night.points[$0.side])) }
        let penTime = MazePen.duration(
            for: fresh?.1 ?? [],
            phase: snapshot.phaseEnd.timeIntervalSince(snapshot.phaseStart)
        )
        let route = fresh.flatMap { PenRoute($0.1.map { ($0.path, $0.weight) }, liftWeight: MazePen.liftWeight) }
        let bonusSlot = MazeRound.bonusSlot(night.currentRound.flips.compactMap(\.face))

        VStack(spacing: 14) {
            ZStack {
                Palette.bg
                Image("\(snapshot.sheetStyle)-scene")
                    .resizable()
                    .renderingMode(.template)
                    .foregroundStyle(Palette.fg)
                label
                Rectangle().stroke(Palette.fg, lineWidth: 3)
                ForEach(settled, id: \.0) { side, strokes in
                    MazeInk(art: art, side: side, strokes: strokes, pen: 1)
                }
                if let (side, strokes) = fresh {
                    TimelineView(.animation(minimumInterval: 1.0 / 30.0)) { context in
                        let pen = MazePen.progress(
                            elapsed: context.date.timeIntervalSince(snapshot.phaseStart),
                            duration: penTime
                        )
                        ZStack {
                            MazeInk(art: art, side: side, strokes: strokes, pen: pen)
                            PenHand(route: route, space: art.viewBox.rect, progress: pen, duration: penTime, side: side)
                        }
                    }
                }
            }
            .aspectRatio(art.viewBox.width / art.viewBox.height, contentMode: .fit)
            // The hand can hang over the coins.
            .zIndex(1)

            SheetCoins {
                CoinRow(
                    flips: night.currentRound.flips,
                    slots: max(Self.coinSlots, (bonusSlot ?? 0) + 1),
                    caption: bonusSlot.map { ($0, "Bonus") }
                )
                // Room for the caption, kept whether or not there is one.
                .undockedPadding(.bottom, 14)
            }
        }
    }

    /// "Night N", on the strip of paper every panel leaves above its maze.
    private var label: some View {
        GeometryReader { geo in
            let scale = geo.size.width / art.viewBox.width
            Text("Night \(NightName.word(snapshot.nightNumber))".uppercased())
                .font(.system(size: 9.5 * scale, design: .rounded).weight(.black))
                .foregroundStyle(Palette.fg)
                .fixedSize()
                .frame(height: art.frame.minY * scale)
                .padding(.leading, art.frame.minX * scale)
        }
    }
}

/// One side's strokes, in its own colour, up to wherever the pen is.
private struct MazeInk: View {
    let art: MazeArt
    let side: Side
    let strokes: [MazeStroke]
    /// How far through all of them the pen is, 0 to 1.
    let pen: Double

    /// The maze line against the pen the drawings were authored with: a
    /// touch heavier, since it has a whole corridor to itself.
    private static let lineWeight = 1.5

    var body: some View {
        Canvas { context, size in
            // The scene is stretched to this same box, so the ink matches
            // it exactly.
            let sx = size.width / art.viewBox.width
            let sy = size.height / art.viewBox.height
            let transform = CGAffineTransform(scaleX: sx, y: sy)
                .translatedBy(x: -art.viewBox.minX, y: -art.viewBox.minY)
            let width = art.strokeWidth * min(sx, sy)
            let lineStyle = StrokeStyle(lineWidth: width * Self.lineWeight, lineCap: .round, lineJoin: .round)
            let drawingStyle = StrokeStyle(lineWidth: width, lineCap: .butt, lineJoin: .miter, miterLimit: 10)
            let schedule = FillSchedule(lengths: strokes.map(\.weight), liftWeight: MazePen.liftWeight)

            for (index, stroke) in strokes.enumerated() {
                let drawn = pen >= 1 ? 1 : schedule.drawn(index, at: pen)
                guard drawn > 0 else { continue }
                let path = drawn >= 1 ? stroke.path : stroke.path.trimmedPath(from: 0, to: drawn)
                context.stroke(
                    path.applying(transform),
                    with: .color(Palette.side(side)),
                    style: stroke.isLine ? lineStyle : drawingStyle
                )
            }
        }
        .allowsHitTesting(false)
    }
}
