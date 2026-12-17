import SwiftUI

/**
 Every Trifecta Sheet, drawn by one view.

 Same arrangement as Teamwork's: scene above, coin grid below, one
 renderer for all six Sheets with the per-Sheet differences as data. What
 Trifecta adds is a different kind of mark and a different kind of grid
 cell.

 ## The marks are vector, and that is the point

 A Teamwork mark is a quick generated hatch over a known cell. A Trifecta
 mark is an authored burst or scribble of several strokes, and a mark's
 *position is its path data* -- Joshua draws them laid out in place over
 the scene, so there is no geometry table to go with them. They are
 stroked, not filled, with a miter limit rather than round joins, because
 the spiked reversals are the line style and rounding them off would
 flatten exactly what makes them not read as pipes.

 The marks a round landed are drawn one after another by one hand during
 the pause that follows, to `FillSchedule`'s timetable -- the web's own.

 ## Whose colour a mark is

 The *other* side's. A human target is crossed off in the demons' colour,
 matching the physical game's pen convention -- you mark what you
 destroyed. Worth stating because it inverts for a later Family: Creation
 has each team filling in its own shape, so the mark becomes the filler's
 colour. That makes this a per-Family rule, not a constant.
 */
private let sceneWidth: Double = 409
private let sceneHeight: Double = 311
private let gridHeight: Double = 166

struct TrifectaSheet: View {
    let snapshot: ChannelSnapshot
    let night: TrifectaNightState
    let config: TrifectaSheetConfig
    let art: TrifectaSheetArt
    let marks: DrawnMarkSet

    /// What lifting the pen is worth, in the units the marks are drawn
    /// in. The web's default, in useHandDrawing.ts.
    fileprivate static let liftWeight: Double = 140

    /// What the last round hit, during the pause it is drawn in. Not
    /// during flipping, where it has already been cleared anyway.
    private var lastRound: TrifectaNightState.LastRound? {
        guard snapshot.phase != .flipping, let round = night.lastRound, !round.targets.isEmpty else { return nil }
        return round
    }

    private var route: PenRoute? {
        guard let lastRound else { return nil }
        let strokes = lastRound.targets.flatMap { marks.strokes(for: lastRound.side, target: $0) ?? [] }
        return PenRoute(strokes.compactMap { stroke in
            MarkPathParser.cachedPath(from: stroke.d).map { ($0, stroke.length) }
        }, liftWeight: Self.liftWeight)
    }

    var body: some View {
        let route = route
        VStack(spacing: 0) {
            GeometryReader { geo in
                let scale = geo.size.width / sceneWidth
                ZStack(alignment: .topLeading) {
                    Image(art.sceneImage)
                        .resizable()
                        .renderingMode(.template)
                        .foregroundStyle(Palette.fg)

                    timeline { progress in
                        TrifectaMarks(night: night, marks: marks, fresh: lastRound, progress: progress)
                    }

                    Text("NIGHT \(snapshot.nightNumber)")
                        .font(.system(size: 24 * scale, design: .rounded).weight(.black))
                        .foregroundStyle(Palette.fg)
                        .offset(x: art.labelLeft * geo.size.width, y: art.labelTop * geo.size.height)
                }
                .frame(width: geo.size.width, height: geo.size.height)
                .overlay(Rectangle().stroke(Palette.fg, lineWidth: 3))
                .overlay {
                    timeline { progress in
                        PenHand(
                            route: route,
                            space: marks.viewBox.rect,
                            progress: progress,
                            duration: snapshot.phaseEnd.timeIntervalSince(snapshot.phaseStart),
                            side: lastRound?.side.other ?? .humans
                        )
                    }
                }
            }
            .aspectRatio(sceneWidth / sceneHeight, contentMode: .fit)
            // The hand can hang over the grid.
            .zIndex(1)

            TrifectaGrid(
                config: config,
                art: art,
                activated: night.activated,
                revealed: night.currentRound.flips.map(\.face)
            )
            .aspectRatio(sceneWidth / gridHeight, contentMode: .fit)
        }
    }

    /// Redraws `content` with how far through the pause we are, while
    /// there is something being drawn; 1 the rest of the time.
    private func timeline<Content: View>(@ViewBuilder _ content: @escaping (Double) -> Content) -> some View {
        TimelineView(.animation(minimumInterval: 1.0 / 30.0, paused: lastRound == nil)) { context in
            content(lastRound == nil ? 1 : snapshot.progress(at: context.date))
        }
    }
}

/// Whoever crossed a target off is the other side -- see the type comment.
private func markColour(for side: Side) -> Color {
    Palette.side(side == .humans ? .demons : .humans)
}

/// Every destroyed target's mark, in one canvas.
private struct TrifectaMarks: View {
    let night: TrifectaNightState
    let marks: DrawnMarkSet
    /// The round being drawn right now, if there is one.
    let fresh: TrifectaNightState.LastRound?
    /// How far through the pause we are.
    let progress: Double

    /// A canvas clips at its edge, and a mark near one can spill over.
    private let spill: Double = 24

    var body: some View {
        Canvas { context, size in
            // The scene is stretched to the export's box rather than
            // fitted inside it, so the marks line up with the art exactly
            // instead of being letterboxed against it. An export's own box
            // is not always the scene rect -- Ambush's is wider -- which
            // is why the extractor records it per Sheet.
            let sx = (size.width - spill * 2) / marks.viewBox.width
            let sy = (size.height - spill * 2) / marks.viewBox.height
            let transform = CGAffineTransform(translationX: spill, y: spill)
                .scaledBy(x: sx, y: sy)
                .translatedBy(x: -marks.viewBox.minX, y: -marks.viewBox.minY)
            // Miter, not round: the sharp reversals are what give these
            // strokes their spiked ends. Rounding them off is the one
            // change that would make them read as uniform pipes.
            let style = StrokeStyle(lineWidth: marks.strokeWidth * min(sx, sy), lineCap: .butt, lineJoin: .miter, miterLimit: 10)

            // The round's strokes in the order they are drawn, as
            // (target, stroke), timed by length so the pen keeps one speed
            // across marks that differ in size by more than twenty times.
            let sequence = (fresh?.targets ?? []).flatMap { target in
                (marks.strokes(for: fresh!.side, target: target) ?? []).indices.map { (target, $0) }
            }
            let schedule = FillSchedule(
                lengths: sequence.map { marks.strokes(for: fresh!.side, target: $0.0)![$0.1].length },
                liftWeight: TrifectaSheet.liftWeight
            )

            for side in [Side.humans, .demons] {
                for target in night.destroyed(side) {
                    for (index, stroke) in (marks.strokes(for: side, target: target) ?? []).enumerated() {
                        guard let path = MarkPathParser.cachedPath(from: stroke.d) else { continue }
                        var drawn = 1.0
                        if fresh?.side == side, let place = sequence.firstIndex(where: { $0 == (target, index) }) {
                            drawn = schedule.drawn(place, at: progress)
                        }
                        guard drawn > 0 else { continue }
                        let visible = drawn >= 1 ? path : path.trimmedPath(from: 0, to: drawn)
                        context.stroke(visible.applying(transform), with: .color(markColour(for: side)), style: style)
                    }
                }
            }
        }
        .padding(-spill)
        .allowsHitTesting(false)
    }
}

/**
 Trifecta's coin-result grid.

 The same 4x4 skeleton, display order and narrowing as the Teamwork
 grid's, with two additions:

 1. **A cell can hold one or two symbols**, and that count *is* its
    damage -- so a two-symbol cell draws both, a little smaller.
 2. **The tile spans two cells.** Rather than teaching the grid about
    spanning, the cells it covers render empty and the tile is an overlay
    on top of them -- which is also how the Figma composites it. Its
    position comes from wherever the arrangement actually put it rather
    than from per-Sheet config: the two cells are always side by side
    across the centre line, so the minimum and maximum of their columns is
    the whole calculation.

 Deliberately not folded in with the Teamwork grid yet, even though the
 skeleton and labels are near-identical. The grid-flexibility pass wants
 more than one custom-cell Family to design against -- generalising off a
 single case is the mistake avoided by building Rooftop before
 generalising the Teamwork engine. The duplication is known and
 temporary.
 */
private struct TrifectaGrid: View {
    let config: TrifectaSheetConfig
    let art: TrifectaSheetArt
    let activated: [String]
    let revealed: [CoinFace?]

    private var roundFullyResolved: Bool { revealed.count >= 4 }

    var body: some View {
        GeometryReader { geo in
            ZStack(alignment: .topLeading) {
                VStack(spacing: 0) {
                    ForEach(0..<4, id: \.self) { row in
                        HStack(spacing: 0) {
                            ForEach(0..<4, id: \.self) { column in
                                cell(row: row, column: column)
                            }
                        }
                    }
                }

                if let tile = tilePlacement() {
                    TrifectaTile(
                        elements: config.elements,
                        activated: activated,
                        art: art,
                        possible: tile.possible,
                        size: geo.size,
                        row: tile.row,
                        firstColumn: tile.firstColumn,
                        columnSpan: tile.columnSpan
                    )
                }

                ForEach(Array(SymbolGridMath.displayOrder.enumerated()), id: \.offset) { i, pairIndex in
                    label(pairIndex: pairIndex, at: i, in: geo.size)
                }
            }
            .overlay(Rectangle().stroke(Palette.fg, lineWidth: 2))
        }
    }

    private func pairAndSide(row: Int, column: Int) -> (pairIndex: Int, side: String) {
        let pairColumn = column / 2
        return (SymbolGridMath.displayOrder[pairColumn * 4 + row], column % 2 == 0 ? "o" : "x")
    }

    /// Where the tile sits, found by looking for the cells that point at
    /// it rather than being told.
    private func tilePlacement() -> (row: Int, firstColumn: Int, columnSpan: Int, possible: Bool)? {
        var found: [(row: Int, column: Int, possible: Bool)] = []
        for row in 0..<4 {
            for column in 0..<4 {
                let (pairIndex, side) = pairAndSide(row: row, column: column)
                guard config.cell(pairIndex: pairIndex, side: side)?.isTile == true else { continue }
                found.append((
                    row, column,
                    SymbolGridMath.isPossible(pairIndex: pairIndex, side: side, revealed: revealed)
                ))
            }
        }
        guard let first = found.first else { return nil }
        let columns = found.map(\.column)
        return (
            first.row,
            columns.min()!,
            columns.max()! - columns.min()! + 1,
            // Its two cells belong to two different pairs, so the tile
            // stays in play as long as either of them does.
            found.contains { $0.possible }
        )
    }

    @ViewBuilder
    private func cell(row: Int, column: Int) -> some View {
        let (pairIndex, side) = pairAndSide(row: row, column: column)
        let possible = SymbolGridMath.isPossible(pairIndex: pairIndex, side: side, revealed: revealed)
        let cell = config.cell(pairIndex: pairIndex, side: side)

        HStack(spacing: 2) {
            ForEach(Array((cell?.symbols ?? []).enumerated()), id: \.offset) { _, icon in
                if let asset = art.iconImage[icon] {
                    Image(asset)
                        .resizable()
                        .renderingMode(.template)
                        .aspectRatio(contentMode: .fit)
                        .foregroundStyle(possible ? Palette.fg : Palette.fg.opacity(0.25))
                        .animation(.easeInOut(duration: 0.3), value: possible)
                }
            }
        }
        .padding(cell?.symbols.count ?? 0 > 1 ? 4 : 6)
        .frame(maxWidth: .infinity, maxHeight: .infinity)
        .overlay(alignment: .trailing) {
            if column != 3 { Rectangle().fill(Palette.fg).frame(width: 1) }
        }
        .overlay(alignment: .bottom) {
            if row != 3 { Rectangle().fill(Palette.fg).frame(height: 1) }
        }
    }

    @ViewBuilder
    private func label(pairIndex: Int, at displayIndex: Int, in size: CGSize) -> some View {
        let pairColumn = displayIndex / 4
        let pairRow = displayIndex % 4
        let active = !roundFullyResolved
            && (SymbolGridMath.isPossible(pairIndex: pairIndex, side: "o", revealed: revealed)
                || SymbolGridMath.isPossible(pairIndex: pairIndex, side: "x", revealed: revealed))

        Text(SymbolGridMath.label(forPair: pairIndex))
            .font(.system(size: max(7, size.height * 0.055)).weight(.semibold))
            .tracking(1)
            .foregroundStyle(active ? Palette.fg : Palette.fg.opacity(0.3))
            .animation(.easeInOut(duration: 0.3), value: active)
            .padding(.horizontal, 3)
            .background(Palette.bg)
            .position(
                x: Double(pairColumn * 2 + 1) * size.width / 4,
                y: (Double(pairRow) + 0.5) * size.height / 4
            )
    }
}

/// The tile: the Trifecta side's three elements, lit as each shows up.
/// The number lit is exactly what a hit on it is worth, so it visibly
/// charges over a Night.
private struct TrifectaTile: View {
    let elements: [String]
    let activated: [String]
    let art: TrifectaSheetArt
    let possible: Bool
    let size: CGSize
    let row: Int
    let firstColumn: Int
    let columnSpan: Int

    var body: some View {
        HStack(spacing: 3) {
            ForEach(elements, id: \.self) { element in
                let lit = activated.contains(element)
                ZStack {
                    if let asset = art.iconImage[element] {
                        Image(asset)
                            .resizable()
                            .renderingMode(.template)
                            .aspectRatio(contentMode: .fit)
                            .foregroundStyle(possible && lit ? Palette.fg : Palette.fg.opacity(0.25))
                    }
                }
                .padding(1)
                .overlay(
                    Circle().stroke(lit ? Palette.fg : .clear, lineWidth: 1)
                )
                .animation(.easeInOut(duration: 0.3), value: lit)
            }
        }
        .padding(3)
        .frame(
            width: size.width / 4 * Double(columnSpan) - 6,
            height: size.height / 4 - 6
        )
        .background(Palette.bg)
        .overlay(
            RoundedRectangle(cornerRadius: 4)
                .stroke(possible ? Palette.fg : Palette.fg.opacity(0.25), lineWidth: 2)
        )
        .position(
            x: (Double(firstColumn) + Double(columnSpan) / 2) * size.width / 4,
            y: (Double(row) + 0.5) * size.height / 4
        )
    }
}
