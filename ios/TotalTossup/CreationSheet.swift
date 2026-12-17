import SwiftUI

/**
 Every Creation Sheet, drawn by one view.

 Scene above, coin grid below, the same arrangement as Teamwork and
 Trifecta, with the per-Sheet differences as data.

 ## The fill is ordinary pen strokes

 A zone is filled with a hatch, and the hatch is not a pattern clipped to
 a shape: it is a list of strokes generated ahead of time from the Sheet's
 zone map (web/scripts/extract-fill-zones.mjs) and carried here as the
 same `DrawnMarkSet` the Trifecta marks use. So there is no geometry in
 this file. It strokes paths it was handed.

 ## The ink goes on top

 The hatch is drawn first and the Sheet's line art over it. The strokes
 run right up to a zone's edge and a little under it, the way a zone
 coloured in by hand meets its outline, and the bold line the zones are
 drawn with hides the difference. Drawn the other way round, every stroke
 end would sit visibly on top of the outline.

 ## One drawing sequence, on the server's clock

 The zones a round just filled are drawn in during the pause that follows
 it, stroke by stroke, to `FillSchedule`'s timetable -- the web client's
 own, so both show the same stroke at the same moment. Progress is read
 from the snapshot's phase window rather than started on appear, so a
 viewer who opens the app mid-pause picks the drawing up where it is.
 */
private let sceneWidth: Double = 409
private let sceneHeight: Double = 315
private let gridHeight: Double = 166

struct CreationSheet: View {
    let snapshot: ChannelSnapshot
    let night: CreationNightState
    let config: CreationSheetConfig
    let art: CreationSheetArt
    let fills: DrawnMarkSet

    /// Whether this is a pause with something to draw. Not during
    /// flipping, where the last round has already been cleared anyway.
    private var drawing: Bool {
        snapshot.phase != .flipping && !(night.lastRound?.zones.isEmpty ?? true)
    }

    /// The strokes of the zones the round just filled, for the hand.
    private var route: PenRoute? {
        guard drawing, let round = night.lastRound else { return nil }
        let strokes = round.zones.flatMap { fills.strokes(for: round.side, target: $0) ?? [] }
        return PenRoute(strokes.compactMap { stroke in
            MarkPathParser.cachedPath(from: stroke.d).map { ($0, stroke.length) }
        }, liftWeight: FillSchedule.liftWeight)
    }

    var body: some View {
        let route = route
        VStack(spacing: 0) {
            TimelineView(.animation(minimumInterval: 1.0 / 30.0, paused: !drawing)) { context in
                let progress = drawing ? snapshot.progress(at: context.date) : 1
                ZStack {
                    Palette.bg
                    CreationFills(
                        night: night,
                        fills: fills,
                        progress: progress
                    )
                    Image(art.sceneImage)
                        .resizable()
                        .renderingMode(.template)
                        .foregroundStyle(Palette.fg)
                }
                .overlay(Rectangle().stroke(Palette.fg, lineWidth: 3))
                .overlay {
                    PenHand(
                        route: route,
                        space: fills.viewBox.rect,
                        progress: progress,
                        duration: snapshot.phaseEnd.timeIntervalSince(snapshot.phaseStart),
                        side: night.lastRound?.side ?? .humans
                    )
                }
            }
            .aspectRatio(sceneWidth / sceneHeight, contentMode: .fit)
            // The hand can hang over the grid.
            .zIndex(1)

            CreationGrid(
                config: config,
                art: art,
                revealed: night.currentRound.flips.map(\.face)
            )
            .aspectRatio(sceneWidth / gridHeight, contentMode: .fit)
        }
    }
}

/// Every filled zone's hatch, in one canvas.
private struct CreationFills: View {
    let night: CreationNightState
    let fills: DrawnMarkSet
    /// How far through the pause we are; 1 when nothing is being drawn.
    let progress: Double

    var body: some View {
        Canvas { context, size in
            // The line art is stretched to this same box, so the hatch
            // matches it exactly rather than being letterboxed against it.
            let sx = size.width / fills.viewBox.width
            let sy = size.height / fills.viewBox.height
            let transform = CGAffineTransform(scaleX: sx, y: sy)
                .translatedBy(x: -fills.viewBox.minX, y: -fills.viewBox.minY)
            let style = StrokeStyle(
                lineWidth: fills.strokeWidth * min(sx, sy),
                // Round, unlike the Trifecta marks' miters: a zigzag's
                // turns are where the pen doubles back at a zone's edge,
                // and a mitered turn would spike out past the line.
                lineCap: .round,
                lineJoin: .round
            )

            let fresh = progress < 1 ? night.lastRound : nil
            let schedule = fresh.map { round in
                FillSchedule(lengths: round.zones.flatMap { zone in
                    (fills.strokes(for: round.side, target: zone) ?? []).map(\.length)
                })
            }

            for side in [Side.humans, Side.demons] {
                // The filler's own colour -- see Creation.swift.
                let colour = GraphicsContext.Shading.color(Palette.side(side))
                for zone in night.filled[side] {
                    guard let strokes = fills.strokes(for: side, target: zone) else { continue }

                    // Where this zone's strokes start in the round's
                    // sequence, if it is one the round just filled.
                    var offset: Int?
                    if let fresh, fresh.side == side, let place = fresh.zones.firstIndex(of: zone) {
                        offset = fresh.zones.prefix(place).reduce(0) {
                            $0 + (fills.strokes(for: side, target: $1)?.count ?? 0)
                        }
                    }

                    for (index, stroke) in strokes.enumerated() {
                        guard let path = MarkPathParser.cachedPath(from: stroke.d) else { continue }
                        let drawn = offset.flatMap { schedule?.drawn($0 + index, at: progress) } ?? 1
                        guard drawn > 0 else { continue }
                        let visible = drawn >= 1 ? path : path.trimmedPath(from: 0, to: drawn)
                        context.stroke(visible.applying(transform), with: colour, style: style)
                    }
                }
            }
        }
    }
}

/**
 Creation's coin-result grid.

 The same 4x4 skeleton, display order and narrowing as the other two
 grids, with the one thing Creation asks of a cell: one to three copies
 of a single symbol, where the count is how many zones that side fills.

 The copies are one size whatever the count, as on Joshua's own grid -- a
 triple reads as three of the thing, not as one smaller thing. Each cell
 keeps clear of the pair label on its inner edge, so a triple never runs
 underneath it.

 A third near-copy of the skeleton, knowingly: the grid-flexibility pass
 is still waiting on having enough custom-cell Families to design
 against, and this is the next of them rather than the pass itself.
 */
private struct CreationGrid: View {
    let config: CreationSheetConfig
    let art: CreationSheetArt
    let revealed: [CoinFace?]

    private var roundFullyResolved: Bool { revealed.count >= 4 }

    var body: some View {
        GeometryReader { geo in
            ZStack(alignment: .topLeading) {
                Palette.bg
                VStack(spacing: 0) {
                    ForEach(0..<4, id: \.self) { row in
                        HStack(spacing: 0) {
                            ForEach(0..<4, id: \.self) { column in
                                cell(row: row, column: column, in: geo.size)
                            }
                        }
                    }
                }

                ForEach(Array(SymbolGridMath.displayOrder.enumerated()), id: \.offset) { i, pairIndex in
                    label(pairIndex: pairIndex, at: i, in: geo.size)
                }
            }
            .overlay(Rectangle().stroke(Palette.fg, lineWidth: 2))
        }
    }

    @ViewBuilder
    private func cell(row: Int, column: Int, in size: CGSize) -> some View {
        let pairIndex = SymbolGridMath.displayOrder[(column / 2) * 4 + row]
        let half = column % 2 == 0 ? "o" : "x"
        let possible = SymbolGridMath.isPossible(pairIndex: pairIndex, side: half, revealed: revealed)
        let cell = config.cell(pairIndex: pairIndex, side: half)
        let iconHeight = size.height / 4 * 0.6
        // The label sits on the line between a pair's two cells, so the O
        // cell gives up room on its right and the X cell on its left.
        let labelRoom = size.width / 4 * 0.2

        HStack(spacing: 1) {
            if let cell, let asset = art.iconImage[config.icons[cell.side]] {
                ForEach(0..<cell.count, id: \.self) { _ in
                    Image(asset)
                        .resizable()
                        .renderingMode(.template)
                        .aspectRatio(contentMode: .fit)
                        // A ceiling rather than a size: three of a wide
                        // symbol (House's nails) share what room the
                        // cell has instead of running into its edge.
                        .frame(maxHeight: iconHeight)
                        // The same colour-shift dim the other grids use:
                        // "not in play" is a lighter ink, not a
                        // see-through element.
                        .foregroundStyle(possible ? Palette.fg : Palette.fg.opacity(0.25))
                        .animation(.easeInOut(duration: 0.3), value: possible)
                }
            }
        }
        .padding(half == "o" ? .trailing : .leading, labelRoom)
        .padding(half == "o" ? .leading : .trailing, size.width / 4 * 0.05)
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

/**
 Each Creation Sheet's art: the scene and its two symbols.

 As thin as the Trifecta table and for the same reason -- the fill's
 position is its path data, generated into CreationFillArt.swift by
 ios/scripts/mark-paths-to-swift.mjs, so there is no geometry to keep
 here. No Night label either: a Creation scene is built to be filled edge
 to edge, and Cage leaves no open corner for one.
 */
struct CreationSheetArt {
    let sceneImage: String
    /// Icon key to asset name, prefixed per Sheet.
    let iconImage: [String: String]
}

enum CreationArt {
    /// By `sheetStyle`, which is what the snapshot carries.
    static func forStyle(_ style: String) -> CreationSheetArt? { all[style] }

    static let all: [String: CreationSheetArt] = [
        // Icon keys from the Sheet's own icon type in shared/src/family.ts.
        "cage": sheet("cage", ["lock", "lightning"]),
        "fireshield": sheet("fireshield", ["shield", "fire"]),
        "house": sheet("house", ["nail", "spring"]),
        "mech": sheet("mech", ["wrench", "tentacles"]),
        "firstaid": sheet("firstaid", ["hand", "blood"]),
        "familymagic": sheet("familymagic", ["heart", "teeth"]),
    ]

    private static func sheet(_ style: String, _ icons: [String]) -> CreationSheetArt {
        CreationSheetArt(
            sceneImage: "\(style)-scene",
            iconImage: Dictionary(uniqueKeysWithValues: icons.map { ($0, "\(style)-\($0)") })
        )
    }
}
