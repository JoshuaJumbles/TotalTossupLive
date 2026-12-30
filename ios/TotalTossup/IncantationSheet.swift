import SwiftUI

/**
 Every Incantation Sheet, drawn by one view.

 Like Maze, the scene is the whole Sheet and its own scoreboard: each side
 has six zones in it and fills its own. The coins under it stand in pairs,
 because a pair is what a round is counted in.

 What a round did is drawn during the pause after it, to `IncantationPen`'s
 timetable (the web's own). Progress is read from the snapshot's phase
 window rather than started on appear, so a viewer who opens the app
 mid-pause sees the pen where it is.
 */
struct IncantationSheet: View {
    let snapshot: ChannelSnapshot
    let night: IncantationNightState
    let art: IncantationArt

    /// What the last round did, during the pause it is drawn in. Not
    /// during flipping, where it has already been cleared anyway.
    private var lastRound: IncantationNightState.LastRound? {
        snapshot.phase != .flipping ? night.lastRound : nil
    }

    var body: some View {
        let lastRound = lastRound
        let settled = [Side.humans, .demons].map { side in
            (side, art.strokes(for: side, from: 0, to: lastRound?.side == side ? lastRound!.zone : night.filled[side]))
        }
        let fresh = lastRound.map { ($0.side, art.strokes(for: $0.side, from: $0.zone, to: night.filled[$0.side])) }
        let penTime = IncantationPen.duration(
            for: fresh?.1 ?? [],
            phase: snapshot.phaseEnd.timeIntervalSince(snapshot.phaseStart)
        )
        let route = fresh.flatMap { PenRoute($0.1.map { ($0.path, $0.weight) }, liftWeight: IncantationPen.liftWeight) }
        let round = IncantationRound(night.currentRound.flips.compactMap(\.face))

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
                    IncantationInk(art: art, side: side, strokes: strokes, pen: 1)
                }
                if let (side, strokes) = fresh {
                    TimelineView(.animation(minimumInterval: 1.0 / 30.0)) { context in
                        let pen = IncantationPen.progress(
                            elapsed: context.date.timeIntervalSince(snapshot.phaseStart),
                            duration: penTime
                        )
                        ZStack {
                            IncantationInk(art: art, side: side, strokes: strokes, pen: pen)
                            PenHand(route: route, space: art.viewBox.rect, progress: pen, duration: penTime, side: side)
                        }
                    }
                }
            }
            .aspectRatio(art.viewBox.width / art.viewBox.height, contentMode: .fit)
            // The hand can hang over the coins.
            .zIndex(1)

            SheetCoins {
                PairedCoinRow(flips: night.currentRound.flips, round: round)
                    .undockedPadding(.bottom, 14)
            }
        }
    }

    /// "Night N", in the top left corner, which every panel leaves clear.
    private var label: some View {
        GeometryReader { geo in
            let scale = geo.size.width / art.viewBox.width
            Text("Night \(NightName.word(snapshot.nightNumber))".uppercased())
                .font(.system(size: 9.5 * scale, design: .rounded).weight(.black))
                .foregroundStyle(Palette.fg)
                .fixedSize()
                .frame(height: 20 * scale)
                .padding(.leading, 8 * scale)
        }
    }
}

/// One side's strokes, in its own colour, up to wherever the pen is.
private struct IncantationInk: View {
    let art: IncantationArt
    let side: Side
    let strokes: [IncantationStroke]
    /// How far through all of them the pen is, 0 to 1.
    let pen: Double

    var body: some View {
        Canvas { context, size in
            // The scene is stretched to this same box, so the ink matches
            // it exactly.
            let sx = size.width / art.viewBox.width
            let sy = size.height / art.viewBox.height
            let transform = CGAffineTransform(scaleX: sx, y: sy)
                .translatedBy(x: -art.viewBox.minX, y: -art.viewBox.minY)
            let style = StrokeStyle(lineWidth: art.strokeWidth * min(sx, sy), lineCap: .butt, lineJoin: .miter, miterLimit: 10)
            let schedule = FillSchedule(lengths: strokes.map(\.weight), liftWeight: IncantationPen.liftWeight)

            for (index, stroke) in strokes.enumerated() {
                let drawn = pen >= 1 ? 1 : schedule.drawn(index, at: pen)
                guard drawn > 0 else { continue }
                let path = drawn >= 1 ? stroke.path : stroke.path.trimmedPath(from: 0, to: drawn)
                context.stroke(path.applying(transform), with: .color(Palette.side(side)), style: style)
            }
        }
        .allowsHitTesting(false)
    }
}

/**
 The round's coins, standing in pairs. Once both of a pair are down the
 sign between them says how it came out -- equal, the humans', or not
 equal, the demons' -- in that side's colour. A pair the round never
 needed fades.
 */
private struct PairedCoinRow: View {
    let flips: [Flip]
    let round: IncantationRound

    @Environment(\.coinsDocked) private var docked
    @Environment(\.flipClock) private var clock

    var body: some View {
        if docked { tossed } else { plain }
    }

    /// The pairs with the hand tossing them, for a layout that gives the
    /// coins a panel of their own. The sign sits between a pair's two
    /// standing coins, level with their middles.
    private var tossed: some View {
        HStack(spacing: 16) {
            ForEach(0..<IncantationRound.pairSlots, id: \.self) { pair in
                let winner = pair < round.pairs.count ? round.pairs[pair] : nil
                HStack(spacing: 0) {
                    TossSlot(flips: flips, index: pair * 2, clock: clock)
                    TossSlot(flips: flips, index: pair * 2 + 1, clock: clock)
                }
                .overlay(alignment: .top) {
                    PairSign(isEqual: winner != .demons)
                        .stroke(winner.map(Palette.side) ?? .clear, style: StrokeStyle(lineWidth: 3.5, lineCap: .round))
                        .frame(width: 16, height: 16)
                        .offset(y: TossSlot.size.height * 0.538 - 8)
                        .accessibilityLabel(winner == .humans ? "equal" : winner == .demons ? "not equal" : "")
                }
                .opacity(round.winner != nil && winner == nil ? 0.25 : 1)
            }
        }
    }

    private var plain: some View {
        HStack(spacing: 18) {
            ForEach(0..<IncantationRound.pairSlots, id: \.self) { pair in
                let winner = pair < round.pairs.count ? round.pairs[pair] : nil
                HStack(spacing: 6) {
                    CoinSlot(face: face(pair * 2))
                    PairSign(isEqual: winner != .demons)
                        .stroke(winner.map(Palette.side) ?? .clear, style: StrokeStyle(lineWidth: 3, lineCap: .round))
                        .frame(width: 14, height: 14)
                        .accessibilityLabel(winner == .humans ? "equal" : winner == .demons ? "not equal" : "")
                    CoinSlot(face: face(pair * 2 + 1))
                }
                .opacity(round.winner != nil && winner == nil ? 0.4 : 1)
            }
        }
    }

    private func face(_ index: Int) -> CoinFace? {
        index < flips.count ? flips[index].face : nil
    }
}

/// An equals sign, or one struck through.
private struct PairSign: Shape {
    let isEqual: Bool

    func path(in rect: CGRect) -> Path {
        var path = Path()
        for y in [0.32, 0.68] {
            path.move(to: CGPoint(x: rect.minX, y: rect.minY + rect.height * y))
            path.addLine(to: CGPoint(x: rect.maxX, y: rect.minY + rect.height * y))
        }
        if !isEqual {
            path.move(to: CGPoint(x: rect.minX + rect.width * 0.7, y: rect.minY - rect.height * 0.05))
            path.addLine(to: CGPoint(x: rect.minX + rect.width * 0.3, y: rect.maxY + rect.height * 0.05))
        }
        return path
    }
}
