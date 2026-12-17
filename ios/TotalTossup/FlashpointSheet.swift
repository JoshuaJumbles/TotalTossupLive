import SwiftUI
import UIKit

/**
 Every Flashpoint Sheet, drawn by one view.

 Scene on top, then a band holding the two bars the Night is played on,
 then the coin grid. Only the scene and the two symbols are art; the
 bars, the grid's numbers and the lock boxes' frames are drawn here from
 the Sheet's config, at the positions `FlashpointLayout` gives -- the
 web client's own, in the same 409-wide units.

 ## The lock is in two pieces

 A lock box's frame passes through its lock: the shackle is drawn behind
 the frame and the body in front. That is why the grid is layered the
 way it is -- lines, each box's paper, shackles, frames, then the cells,
 and over them the lock bodies and the cross-offs.

 ## One drawing sequence, on the server's clock

 What a round did is drawn during the pause after it, to
 `FlashpointPen`'s timetable (the web's own): a beat's wait, then each
 bar mark in about half a second, or one slower scribble across a lock.
 Progress is read from the snapshot's phase window rather than started
 on appear, so a viewer who opens the app mid-pause sees the drawing
 where it is.
 */
struct FlashpointSheet: View {
    let snapshot: ChannelSnapshot
    let night: FlashpointNightState
    let config: FlashpointSheetConfig
    let art: FlashpointSheetArt

    /// What the last round did, during the pause it is drawn in. Not
    /// during flipping, where it has already been cleared anyway.
    private var lastRound: FlashpointNightState.LastRound? {
        snapshot.phase != .flipping ? night.lastRound : nil
    }

    /// Marks wobble differently every Night, and the same for everyone
    /// watching it. The web's own seed.
    private var markSeed: String {
        "\(snapshot.seasonNumber):\(snapshot.weekNumber):\(snapshot.nightNumber)"
    }

    /// How far the pen is through whatever the round did; 1 when there
    /// is nothing to draw.
    private func penProgress(at date: Date) -> Double {
        guard let lastRound else { return 1 }
        let phase = snapshot.phaseEnd.timeIntervalSince(snapshot.phaseStart)
        return FlashpointPen.progress(
            elapsed: date.timeIntervalSince(snapshot.phaseStart),
            duration: FlashpointPen.duration(for: lastRound, phase: phase)
        )
    }

    /// What the pen draws for the last round, in Sheet units from the top
    /// of the bars: its bar marks, or the cross-off on the lock it opened.
    private var route: PenRoute? {
        guard let lastRound else { return nil }
        var marks: [[CGPoint]] = []
        if let box = lastRound.unlocked {
            guard config.lockBoxes.indices.contains(box),
                  let geometry = FlashpointLayout.lockBox(cells: config.lockBoxes[box].cells.map { ($0.pairIndex, $0.half) })
            else { return nil }
            marks = [FlashpointLayout.lockMark(seed: markSeed, box: box, center: geometry.lockCenter)
                .map { CGPoint(x: $0.x, y: $0.y + FlashpointLayout.bandHeight) }]
        } else {
            let bar = FlashpointLayout.bar(lastRound.side, length: config.barLength, leftSide: config.leftSide ?? .humans)
            marks = lastRound.spaces.filter(bar.centers.indices.contains).map {
                FlashpointLayout.barMark(seed: markSeed, side: lastRound.side, space: $0, center: bar.centers[$0], radius: bar.radius)
            }
        }
        return PenRoute(marks.map { (polyline($0, scale: 1), FlashpointLayout.length(of: $0)) }, liftWeight: FlashpointPen.liftWeight)
    }

    var body: some View {
        let route = route
        VStack(spacing: 0) {
            FlashpointScene(art: art, nightNumber: snapshot.nightNumber)
                .aspectRatio(FlashpointLayout.sheetWidth / FlashpointLayout.sceneHeight, contentMode: .fit)

            TimelineView(.animation(minimumInterval: 1.0 / 30.0, paused: lastRound == nil)) { context in
                let pen = penProgress(at: context.date)
                VStack(spacing: 0) {
                    FlashpointBars(
                        config: config,
                        night: night,
                        art: art,
                        seed: markSeed,
                        fresh: pen < 1 ? lastRound : nil,
                        pen: pen
                    )
                    .aspectRatio(FlashpointLayout.sheetWidth / FlashpointLayout.bandHeight, contentMode: .fit)

                    FlashpointGrid(
                        config: config,
                        night: night,
                        art: art,
                        seed: markSeed,
                        revealed: night.currentRound.flips.map(\.face),
                        freshBox: pen < 1 ? lastRound?.unlocked : nil,
                        pen: pen
                    )
                    .aspectRatio(FlashpointLayout.sheetWidth / FlashpointLayout.gridHeight, contentMode: .fit)
                }
                .overlay {
                    PenHand(
                        route: route,
                        space: CGRect(
                            x: 0, y: 0,
                            width: FlashpointLayout.sheetWidth,
                            height: FlashpointLayout.bandHeight + FlashpointLayout.gridHeight
                        ),
                        progress: pen,
                        duration: lastRound.map {
                            FlashpointPen.duration(for: $0, phase: snapshot.phaseEnd.timeIntervalSince(snapshot.phaseStart))
                        } ?? 0,
                        side: lastRound?.side ?? .humans
                    )
                }
            }
        }
    }
}

// MARK: - Shared drawing

private func scaled(_ rect: CGRect, by s: Double) -> CGRect {
    CGRect(x: rect.minX * s, y: rect.minY * s, width: rect.width * s, height: rect.height * s)
}

private func polyline(_ points: [CGPoint], scale s: Double) -> Path {
    var path = Path()
    guard let first = points.first else { return path }
    path.move(to: CGPoint(x: first.x * s, y: first.y * s))
    for point in points.dropFirst() { path.addLine(to: CGPoint(x: point.x * s, y: point.y * s)) }
    return path
}

private extension GraphicsContext {
    /// A template image, tinted, fitted inside `rect` without stretching.
    func draw(template name: String, in rect: CGRect, colour: Color) {
        var image = resolve(Image(name))
        image.shading = .color(colour)
        guard image.size.width > 0, image.size.height > 0 else { return }
        let fit = min(rect.width / image.size.width, rect.height / image.size.height)
        let size = CGSize(width: image.size.width * fit, height: image.size.height * fit)
        draw(image, in: CGRect(x: rect.midX - size.width / 2, y: rect.midY - size.height / 2, width: size.width, height: size.height))
    }

    /// A painted symbol: its whole shape in paper, then its ink on top,
    /// so whatever is behind it doesn't show through.
    func draw(symbol: FlashpointSheetArt.Symbol, in rect: CGRect, ink: Color) {
        draw(template: symbol.fill, in: rect, colour: Palette.bg)
        draw(template: symbol.ink, in: rect, colour: ink)
    }
}

/// A mark's pen style: round everywhere, since a hatch's turns are where
/// the pen doubles back.
private func markStyle(width: Double) -> StrokeStyle {
    StrokeStyle(lineWidth: width, lineCap: .round, lineJoin: .round)
}

// MARK: - Scene

private struct FlashpointScene: View {
    let art: FlashpointSheetArt
    let nightNumber: Int

    var body: some View {
        GeometryReader { geo in
            let scale = geo.size.width / FlashpointLayout.sheetWidth
            ZStack {
                Palette.bg
                // Filling, not stretching: the box is the panel's shape
                // to within a point, and the art runs to every edge.
                Image(art.sceneImage)
                    .resizable()
                    .renderingMode(.template)
                    .aspectRatio(contentMode: .fill)
                    .foregroundStyle(Palette.fg)
                    .frame(width: geo.size.width, height: geo.size.height)
                    .clipped()

                if let label = art.label {
                    NightLabel(nightNumber: nightNumber, lines: label.lines, alignment: label.corner == .left ? .leading : .trailing, scale: scale * label.size)
                        .padding(.horizontal, 9 * scale)
                        .padding(.top, 7 * scale)
                        .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: label.corner == .left ? .topLeading : .topTrailing)
                }
            }
            .overlay(Rectangle().stroke(Palette.fg, lineWidth: 3))
        }
    }
}

/**
 "Night N", lettered onto the scene.

 Joshua letters it one of two ways depending on the room a scene leaves:
 on one line, or stacked on two, which fits a tighter corner. Each letter
 gets a rim of paper under its ink, because the scene runs behind the
 label -- drawn as the same text in the paper colour, nudged a little in
 every direction, since SwiftUI has no outlined text.
 */
private struct NightLabel: View {
    let nightNumber: Int
    let lines: Int
    let alignment: HorizontalAlignment
    let scale: Double

    private var text: String {
        "Night\(lines == 2 ? "\n" : " ")\(NightName.word(nightNumber))".uppercased()
    }

    private var lettering: some View {
        Text(text)
            // A size under the web's 21: this face sets wider than the
            // web's, and "THREE" has to clear the same corner.
            .font(.system(size: 19 * scale, design: .rounded).weight(.black))
            .lineSpacing(-3 * scale)
            .multilineTextAlignment(alignment == .leading ? .leading : .trailing)
            .fixedSize()
    }

    var body: some View {
        let rim = 2.2 * scale
        ZStack {
            ForEach(0..<12, id: \.self) { i in
                let angle = Double(i) / 12 * 2 * Double.pi
                lettering
                    .foregroundStyle(Palette.bg)
                    .offset(x: cos(angle) * rim, y: sin(angle) * rim)
            }
            lettering.foregroundStyle(Palette.fg)
        }
    }
}

// MARK: - Bars

/**
 The band between the scene and the grid: each side's bar, a row of
 numbered spaces counting away from that side's symbol.

 Generated rather than drawn. The bars are the same on every Flashpoint
 Sheet, and how many spaces one has comes from the Sheet's config.
 */
private struct FlashpointBars: View {
    let config: FlashpointSheetConfig
    let night: FlashpointNightState
    let art: FlashpointSheetArt
    let seed: String
    /// The round being drawn right now, if the pen is still moving.
    let fresh: FlashpointNightState.LastRound?
    let pen: Double

    var body: some View {
        Canvas { context, size in
            let s = size.width / FlashpointLayout.sheetWidth
            let fg = GraphicsContext.Shading.color(Palette.fg)
            let bg = GraphicsContext.Shading.color(Palette.bg)
            let band = CGRect(origin: .zero, size: size)

            context.fill(Path(band), with: bg)

            // The page's halftone: two offset rows of dots to a 5-unit tile.
            var dots = Path()
            let tile = 5.0 * s
            let dot = 0.85 * s
            var y = 0.0
            while y < size.height {
                var x = 0.0
                while x < size.width {
                    for offset in [1.25, 3.75] {
                        dots.addEllipse(in: CGRect(x: x + offset * s - dot, y: y + offset * s - dot, width: dot * 2, height: dot * 2))
                    }
                    x += tile
                }
                y += tile
            }
            context.fill(dots, with: .color(Palette.fg.opacity(0.55)))

            // The scene's frame carried on down the band's sides and
            // closed along the bottom.
            let half = FlashpointLayout.bandBorder / 2 * s
            var frame = Path()
            frame.move(to: CGPoint(x: half, y: 0))
            frame.addLine(to: CGPoint(x: half, y: size.height - half))
            frame.addLine(to: CGPoint(x: size.width - half, y: size.height - half))
            frame.addLine(to: CGPoint(x: size.width - half, y: 0))
            context.stroke(frame, with: fg, lineWidth: FlashpointLayout.bandBorder * s)

            // The pen's timetable for this round's marks, if it is still
            // drawing them.
            var marking: FlashpointNightState.LastRound?
            if let fresh, fresh.unlocked == nil, !fresh.spaces.isEmpty { marking = fresh }

            for side in [Side.humans, Side.demons] {
                let bar = FlashpointLayout.bar(side, length: config.barLength, leftSide: config.leftSide ?? .humans)
                let fontSize = bar.radius * (config.barLength >= 10 ? 0.86 : 1) * s

                for (space, center) in bar.centers.enumerated() {
                    let r = (bar.radius - 1.3) * s
                    let ring = Path(ellipseIn: CGRect(x: center.x * s - r, y: center.y * s - r, width: r * 2, height: r * 2))
                    context.fill(ring, with: bg)
                    context.stroke(ring, with: fg, lineWidth: 2.6 * s)
                    context.draw(
                        Text("\(space + 1)")
                            .font(.system(size: fontSize, design: .rounded).weight(.black))
                            .foregroundColor(Palette.fg),
                        at: CGPoint(x: center.x * s, y: center.y * s)
                    )
                }

                let marks = (0..<min(night.marked[side], bar.centers.count)).map { space in
                    FlashpointLayout.barMark(seed: seed, side: side, space: space, center: bar.centers[space], radius: bar.radius)
                }
                var schedule: FillSchedule?
                if let marking, marking.side == side {
                    schedule = FillSchedule(
                        lengths: marking.spaces.map { marks.indices.contains($0) ? FlashpointLayout.length(of: marks[$0]) : 0 },
                        liftWeight: FlashpointPen.liftWeight
                    )
                }
                for (space, points) in marks.enumerated() {
                    var drawn = 1.0
                    if let schedule, let place = marking?.spaces.firstIndex(of: space) {
                        drawn = schedule.drawn(place, at: pen)
                    }
                    guard drawn > 0 else { continue }
                    let path = polyline(points, scale: s)
                    context.stroke(
                        drawn >= 1 ? path : path.trimmedPath(from: 0, to: drawn),
                        with: .color(Palette.side(side)),
                        style: markStyle(width: 3 * s)
                    )
                }

                if let symbol = art.symbols[config.icons[side]] {
                    context.draw(symbol: symbol, in: scaled(bar.symbol, by: s), ink: Palette.fg)
                }
            }
        }
    }
}

// MARK: - Grid

/**
 Flashpoint's coin-result grid.

 The same 4x4 skeleton, display order and narrowing as the other grids,
 where a cell holds a number and its side's symbol, and the lock boxes
 frame the cells that start out locked.

 A locked cell is drawn at a middle strength, between a cell in play and
 one a flip has ruled out, until its box is opened.
 */
private struct FlashpointGrid: View {
    let config: FlashpointSheetConfig
    let night: FlashpointNightState
    let art: FlashpointSheetArt
    let seed: String
    let revealed: [CoinFace?]
    /// The box whose lock is being crossed off right now, if the pen is
    /// still moving.
    let freshBox: Int?
    let pen: Double

    private var roundFullyResolved: Bool { revealed.count >= 4 }

    private struct Box {
        let index: Int
        let side: Side
        let geometry: FlashpointLayout.LockBox
        /// Full while either of its cells can still come up; as faint
        /// as they are once neither can, or its frame would be the
        /// loudest thing on the grid.
        let strength: Double
    }

    private var boxes: [Box] {
        config.lockBoxes.enumerated().compactMap { index, box in
            guard let side = config.side(ofBox: index),
                  let geometry = FlashpointLayout.lockBox(cells: box.cells.map { ($0.pairIndex, $0.half) })
            else { return nil }
            let live = box.cells.contains { SymbolGridMath.isPossible(pairIndex: $0.pairIndex, side: $0.half, revealed: revealed) }
            return Box(index: index, side: side, geometry: geometry, strength: live ? 1 : 0.25)
        }
    }

    /// Whether a box counts as open for drawing its cells. The one being
    /// crossed off right now stays locked until the pen is most of the
    /// way through, so its numbers come up as the lock goes.
    private func isOpen(_ box: Int) -> Bool {
        guard night.unlocked.contains(box) else { return false }
        return box != freshBox || pen >= FlashpointPen.unlockAt
    }

    var body: some View {
        GeometryReader { geo in
            let s = geo.size.width / FlashpointLayout.sheetWidth
            let boxes = self.boxes

            ZStack(alignment: .topLeading) {
                backLayer(boxes: boxes)

                VStack(spacing: 0) {
                    ForEach(0..<4, id: \.self) { row in
                        HStack(spacing: 0) {
                            ForEach(0..<4, id: \.self) { column in
                                cell(row: row, column: column, in: geo.size, scale: s)
                            }
                        }
                    }
                }

                frontLayer(boxes: boxes)

                ForEach(Array(SymbolGridMath.displayOrder.enumerated()), id: \.offset) { i, pairIndex in
                    label(pairIndex: pairIndex, at: i, in: geo.size)
                }
            }
        }
    }

    /// Everything behind the cells: lines, each box's paper, the
    /// shackles, and the frames in front of them.
    private func backLayer(boxes: [Box]) -> some View {
        Canvas { context, size in
            let s = size.width / FlashpointLayout.sheetWidth
            let fg = GraphicsContext.Shading.color(Palette.fg)
            let bg = GraphicsContext.Shading.color(Palette.bg)

            context.fill(Path(CGRect(origin: .zero, size: size)), with: bg)
            var lines = Path()
            for i in 1...3 {
                let x = Double(i) * size.width / 4
                let y = Double(i) * size.height / 4
                lines.move(to: CGPoint(x: x, y: 0))
                lines.addLine(to: CGPoint(x: x, y: size.height))
                lines.move(to: CGPoint(x: 0, y: y))
                lines.addLine(to: CGPoint(x: size.width, y: y))
            }
            context.stroke(lines, with: fg, lineWidth: 1 * s)
            context.stroke(Path(CGRect(origin: .zero, size: size).insetBy(dx: s, dy: s)), with: fg, lineWidth: 2 * s)

            // A box's own paper, over the grid line between its two
            // cells: the two read as one compartment.
            for box in boxes {
                context.fill(Path(scaled(box.geometry.outer, by: s)), with: bg)
            }

            for box in boxes {
                context.draw(template: "flashpoint-lock-shackle-fill", in: scaled(box.geometry.shackle, by: s), colour: Palette.bg)
                context.draw(template: "flashpoint-lock-shackle", in: scaled(box.geometry.shackle, by: s), colour: Palette.fg.opacity(box.strength))
            }

            for box in boxes {
                let outer = scaled(box.geometry.outer, by: s)
                let inner = scaled(box.geometry.inner, by: s)
                var band = Path(outer)
                band.addRect(inner)
                let evenOdd = FillStyle(eoFill: true)
                // Solid paper first, so the shackle behind is hidden by
                // the frame rather than showing between its hatch lines.
                context.fill(band, with: bg, style: evenOdd)

                var hatched = context
                hatched.clip(to: band, style: evenOdd)
                var hatch = Path()
                let step = 2.6 * 1.414 * s
                var offset = -outer.height
                while offset < outer.width {
                    hatch.move(to: CGPoint(x: outer.minX + offset, y: outer.maxY))
                    hatch.addLine(to: CGPoint(x: outer.minX + offset + outer.height, y: outer.minY))
                    offset += step
                }
                hatched.stroke(hatch, with: .color(Palette.fg.opacity(box.strength * 0.6)), lineWidth: 0.75 * s)

                let ink = GraphicsContext.Shading.color(Palette.fg.opacity(box.strength))
                context.stroke(Path(outer), with: ink, lineWidth: 1.8 * s)
                context.stroke(Path(inner), with: ink, lineWidth: 1.4 * s)
            }
        }
    }

    /// Everything in front of the cells: the lock bodies, and the
    /// cross-off on every lock that has been opened.
    private func frontLayer(boxes: [Box]) -> some View {
        Canvas { context, size in
            let s = size.width / FlashpointLayout.sheetWidth
            for box in boxes {
                context.draw(template: "flashpoint-lock-body-fill", in: scaled(box.geometry.body, by: s), colour: Palette.bg)
                context.draw(template: "flashpoint-lock-body", in: scaled(box.geometry.body, by: s), colour: Palette.fg.opacity(box.strength))
            }
            for box in boxes where night.unlocked.contains(box.index) {
                let drawn = box.index == freshBox ? pen : 1
                guard drawn > 0 else { continue }
                let path = polyline(FlashpointLayout.lockMark(seed: seed, box: box.index, center: box.geometry.lockCenter), scale: s)
                context.stroke(
                    drawn >= 1 ? path : path.trimmedPath(from: 0, to: drawn),
                    with: .color(Palette.side(box.side)),
                    style: markStyle(width: 3.4 * s)
                )
            }
        }
        .allowsHitTesting(false)
    }

    @ViewBuilder
    private func cell(row: Int, column: Int, in size: CGSize, scale s: Double) -> some View {
        let pairIndex = SymbolGridMath.displayOrder[(column / 2) * 4 + row]
        let half = column % 2 == 0 ? "o" : "x"
        let possible = SymbolGridMath.isPossible(pairIndex: pairIndex, side: half, revealed: revealed)
        let locked = config.lockBox(pairIndex: pairIndex, half: half).map { !isOpen($0) } ?? false
        // Three strengths: in play, locked, and ruled out. A lighter ink
        // rather than a see-through element, as on the other grids.
        let strength = !possible ? 0.25 : locked ? 0.5 : 1.0
        let labelRoom = size.width / 4 * FlashpointLayout.labelRoom
        let symbolHeight = size.height / 4 * FlashpointLayout.cellSymbolHeight

        HStack(spacing: 3 * s) {
            if let cell = config.cell(pairIndex: pairIndex, half: half) {
                Text("\(cell.value)")
                    .font(.system(size: 26 * s, design: .rounded).weight(.black))
                if let symbol = art.symbols[config.icons[cell.side]] {
                    Image(symbol.ink)
                        .resizable()
                        .renderingMode(.template)
                        .aspectRatio(contentMode: .fit)
                        .frame(
                            width: symbolHeight * min(symbol.aspect, FlashpointLayout.cellSymbolMaxAspect),
                            height: symbolHeight
                        )
                }
            }
        }
        .foregroundStyle(Palette.fg.opacity(strength))
        .animation(.easeInOut(duration: 0.3), value: strength)
        // The label sits on the line between a pair's two cells, so the
        // O cell gives up room on its right and the X cell on its left.
        .padding(half == "o" ? .trailing : .leading, labelRoom)
        .frame(maxWidth: .infinity, maxHeight: .infinity)
    }

    @ViewBuilder
    private func label(pairIndex: Int, at displayIndex: Int, in size: CGSize) -> some View {
        let pairColumn = displayIndex / 4
        let pairRow = displayIndex % 4
        let active = !roundFullyResolved
            && (SymbolGridMath.isPossible(pairIndex: pairIndex, side: "o", revealed: revealed)
                || SymbolGridMath.isPossible(pairIndex: pairIndex, side: "x", revealed: revealed))

        Text(SymbolGridMath.label(forPair: pairIndex))
            .font(.system(size: max(7, size.width * 0.0225)).weight(.semibold))
            .tracking(1)
            .foregroundStyle(active ? Palette.fg : Palette.fg.opacity(0.3))
            .animation(.easeInOut(duration: 0.3), value: active)
            .padding(.horizontal, 2)
            .background(Palette.bg)
            .position(
                x: Double(pairColumn * 2 + 1) * size.width / 4,
                y: (Double(pairRow) + 0.5) * size.height / 4
            )
    }
}

// MARK: - Art

/**
 Each Flashpoint Sheet's art: the scene and its two symbols.

 Thin, because most of a Flashpoint Sheet is drawn rather than art. A
 symbol is two images -- its ink, and its whole shape to lay under the
 ink in paper where it sits on top of something. The lock is shared by
 every Sheet, so it is not in this table: its pieces are the
 `flashpoint-lock-*` assets.
 */
struct FlashpointSheetArt {
    struct Symbol {
        let ink: String
        let fill: String

        /// Width over height, read off the asset: the grid sizes a
        /// symbol by its height and needs to know how wide that makes it.
        var aspect: Double {
            guard let size = UIImage(named: ink)?.size, size.height > 0 else { return 1 }
            return size.width / size.height
        }
    }

    /// Where "Night N" goes on the scene: a top corner, on one line or
    /// stacked on two, aligned to that side.
    struct Label {
        enum Corner { case left, right }
        let corner: Corner
        let lines: Int
        /// Scales the lettering, for a corner a little too small for it
        /// at full size.
        var size: Double = 1
    }

    let sceneImage: String
    /// Icon key to its two assets, prefixed per Sheet.
    let symbols: [String: Symbol]
    let label: Label?
}

enum FlashpointArt {
    /// By `sheetStyle`, which is what the snapshot carries.
    static func forStyle(_ style: String) -> FlashpointSheetArt? { all[style] }

    static let all: [String: FlashpointSheetArt] = [
        // Icon keys from the Sheet's own icon type in shared/src/family.ts.
        // Stacked in the top left, over the wall behind the king.
        "armwrestle": sheet("armwrestle", ["humanhand", "demonhand"], label: .init(corner: .left, lines: 2)),
        // On one line in the top left, in the open sky above the knight.
        "joust": sheet("joust", ["lance", "mace"], label: .init(corner: .left, lines: 1)),
        // On one line in the top left, above the gunner and short of the
        // demon's raised hand.
        // On one line in the top left, above the demon's eye; the top
        // right is the portal.
        "escape": sheet("escape", ["claw", "tooth"], label: .init(corner: .left, lines: 1)),
        // Stacked in the top left, over the tower block and short of the
        // giant's crown; the top right is demons. A size down, or its
        // second line sits on the block's roofline.
        "flood": sheet("flood", ["crown", "knife"], label: .init(corner: .left, lines: 2, size: 0.85)),
        "truckgunner": sheet("truckgunner", ["gun", "demon"], label: .init(corner: .left, lines: 1)),
    ]

    private static func sheet(_ style: String, _ icons: [String], label: FlashpointSheetArt.Label?) -> FlashpointSheetArt {
        FlashpointSheetArt(
            sceneImage: "\(style)-scene",
            symbols: Dictionary(uniqueKeysWithValues: icons.map {
                ($0, FlashpointSheetArt.Symbol(ink: "\(style)-\($0)", fill: "\(style)-\($0)-fill"))
            }),
            label: label
        )
    }
}
