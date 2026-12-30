import SwiftUI

/**
 Every Moshpit Sheet, drawn by one view.

 The board is the Sheet: there is no scene above a grid, because the grid
 is where the fighters stand. It is one flat drawing, exported whole from
 Joshua's sheet editor, with the round's coins under it.

 While the flips come in, the board narrows the way the other Families'
 grids do: a fighter none of whose cells the round can still land on is
 faded, and so is the label of a pair that is ruled out. A big fighter
 stays whole while any of its cells is in play. After the fourth flip the
 attacker stands out, with whoever it marks.

 What a round did is drawn during the pause after it, to `MoshpitPen`'s
 timetable (the web's own). Progress is read from the snapshot's phase
 window rather than started on appear, so a viewer who opens the app
 mid-pause sees the pen where it is.
 */
struct MoshpitSheet: View {
    let snapshot: ChannelSnapshot
    let night: MoshpitNightState
    let config: MoshpitSheetConfig
    let board: MoshpitBoard

    /// What the last round did, during the pause it is drawn in. Not
    /// during flipping, where it has already been cleared anyway.
    private var lastRound: MoshpitNightState.LastRound? {
        snapshot.phase != .flipping ? night.lastRound : nil
    }

    /// The fighters at full strength, by index.
    private var standingOut: Set<Int> {
        if let lastRound {
            let squares = [lastRound.cell] + lastRound.marks.map(\.square)
            return Set(squares.filter(board.squares.indices.contains).map { board.squares[$0].entity })
        }
        let revealed = night.currentRound.flips.map(\.face)
        return Set(config.entities.indices.filter { index in
            config.entities[index].cells.contains { MoshpitBoard.isPossible(cell: $0, revealed: revealed) }
        })
    }

    /// Whether each pair of cells is still in play, by pair.
    private var pairsInPlay: [Bool] {
        let revealed = night.currentRound.flips.map(\.face)
        return (0..<MoshpitBoard.gridSize * MoshpitBoard.gridSize / 2).map { pair in
            if let lastRound { return lastRound.cell >> 1 == pair }
            return MoshpitBoard.isPossible(cell: pair * 2, revealed: revealed)
                || MoshpitBoard.isPossible(cell: pair * 2 + 1, revealed: revealed)
        }
    }

    var body: some View {
        let lastRound = lastRound
        let marks = MoshpitMarks.marks(board: board, config: config, wounds: night.wounds, seed: "\(snapshot.markSeed):moshpit")
        // This round's marks, in the order the attack made them.
        let fresh = (lastRound?.marks ?? []).compactMap { made in
            marks.first { $0.key == MoshpitMarks.key(square: made.square, wound: made.wound) }
        }
        let freshKeys = Set(fresh.map(\.key))
        let penTime = MoshpitPen.duration(for: fresh, phase: snapshot.phaseEnd.timeIntervalSince(snapshot.phaseStart))
        let route = PenRoute(fresh.map { ($0.path, $0.weight) }, liftWeight: MoshpitPen.liftWeight)

        VStack(spacing: 14) {
            ZStack {
                Palette.bg
                Image(board.art.image)
                    .resizable()
                    .renderingMode(.template)
                    .foregroundStyle(Palette.fg)
                MoshpitFade(board: board, standingOut: standingOut, pairsInPlay: pairsInPlay)
                // Over the fading, so a mark on a faded fighter keeps its
                // full strength.
                MoshpitInk(board: board, marks: marks.filter { !freshKeys.contains($0.key) }, pen: 1)
                if let attacker = lastRound?.side, !fresh.isEmpty {
                    TimelineView(.animation(minimumInterval: 1.0 / 30.0)) { context in
                        let pen = MoshpitPen.progress(
                            elapsed: context.date.timeIntervalSince(snapshot.phaseStart),
                            duration: penTime
                        )
                        ZStack {
                            MoshpitInk(board: board, marks: fresh, pen: pen)
                            PenHand(
                                route: route,
                                space: CGRect(origin: .zero, size: board.size),
                                progress: pen,
                                duration: penTime,
                                side: attacker
                            )
                        }
                    }
                }
                Rectangle().stroke(Palette.fg, lineWidth: 3)
            }
            .aspectRatio(board.size.width / board.size.height, contentMode: .fit)
            // The hand can hang over the coins.
            .zIndex(1)
            .accessibilityElement()
            .accessibilityLabel("Moshpit board")

            SheetCoins {
                CoinRow(flips: night.currentRound.flips, slots: 4)
                    .undockedPadding(.bottom, 14)
            }
        }
    }
}

/**
 The fading: paper laid back over whatever is not in play.

 The drawing is one flat picture, so a fighter cannot be drawn fainter;
 its squares are covered instead. A label straddles two squares and can
 differ from both, so each square leaves its half of the label's room
 uncovered and the label is covered, or not, on its own.
 */
private struct MoshpitFade: View {
    let board: MoshpitBoard
    let standingOut: Set<Int>
    let pairsInPlay: [Bool]

    /// How much of a square the paper takes back: its ink is left at a
    /// quarter, as on the other Families' grids.
    private static let strength = 0.75
    /// Covered a hair past their edges, so two faded squares side by
    /// side leave no line of full ink between them.
    private static let overlap = 0.5

    var body: some View {
        Palette.bg
            .opacity(Self.strength)
            .mask {
                // Stretched to the same box as the drawing, so the
                // squares land on it exactly.
                GeometryReader { geo in
                    let scale = CGAffineTransform(
                        scaleX: geo.size.width / board.size.width,
                        y: geo.size.height / board.size.height
                    )
                    ZStack {
                        ForEach(board.squares.indices, id: \.self) { index in
                            let square = board.squares[index]
                            let onGrid = index < MoshpitBoard.gridSize * MoshpitBoard.gridSize
                            Cover(
                                rect: board.rect(square).insetBy(dx: -Self.overlap, dy: -Self.overlap),
                                hole: onGrid ? board.labelRect(pair: index >> 1) : nil,
                                scale: scale
                            )
                            .fill(style: FillStyle(eoFill: true))
                            .opacity(standingOut.contains(square.entity) ? 0 : 1)
                        }
                        ForEach(pairsInPlay.indices, id: \.self) { pair in
                            Cover(rect: board.labelRect(pair: pair), hole: nil, scale: scale)
                                .fill()
                                .opacity(pairsInPlay[pair] ? 0 : 1)
                        }
                    }
                    .animation(.easeInOut(duration: 0.3), value: standingOut)
                    .animation(.easeInOut(duration: 0.3), value: pairsInPlay)
                }
            }
            .allowsHitTesting(false)
    }

    /// A rect in the board's units, less a hole.
    private struct Cover: Shape {
        let rect: CGRect
        let hole: CGRect?
        let scale: CGAffineTransform

        func path(in _: CGRect) -> Path {
            var path = Path()
            path.addRect(rect)
            // Only the part of the hole inside the rect: under even-odd
            // filling, the rest would be filled in rather than left out.
            if let hole = hole?.intersection(rect), !hole.isNull, !hole.isEmpty { path.addRect(hole) }
            return path.applying(scale)
        }
    }
}

/// Marks, in their pens' colours, up to wherever the pen is.
private struct MoshpitInk: View {
    let board: MoshpitBoard
    let marks: [MoshpitMark]
    /// How far through all of them the pen is, 0 to 1.
    let pen: Double

    var body: some View {
        Canvas { context, size in
            let sx = size.width / board.size.width
            let scale = CGAffineTransform(scaleX: sx, y: size.height / board.size.height)
            let schedule = FillSchedule(lengths: marks.map(\.weight), liftWeight: MoshpitPen.liftWeight)
            for (index, mark) in marks.enumerated() {
                let drawn = pen >= 1 ? 1 : schedule.drawn(index, at: pen)
                guard drawn > 0 else { continue }
                context.stroke(
                    (drawn >= 1 ? mark.path : mark.path.trimmedPath(from: 0, to: drawn)).applying(scale),
                    with: .color(Palette.side(mark.by)),
                    // Round joins: a scribble doubles back on itself, and
                    // a mitred corner there is a spike that leaves the
                    // square. A round cap would run ahead of the nib.
                    style: StrokeStyle(lineWidth: mark.width * sx, lineCap: drawn >= 1 ? .round : .butt, lineJoin: .round)
                )
            }
        }
        .allowsHitTesting(false)
    }
}
