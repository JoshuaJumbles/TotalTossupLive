import SwiftUI

/**
 Rock Paper Flipper's Sheet: the ring, the fighters, and every blow of
 the Night.

 ## What is new here

 Trifecta brought authored vector marks. This Family adds the other kind:
 marks that are *computed*. A blow is drawn as an arrow from the fighter
 who struck to the one who took it, there are sixteen attacker/defender
 pairs a side, and exporting art for each was never on the table -- so
 the arrow is geometry, built from the same ring positions the fighters
 stand at.

 And the arrows stay. On the physical sheet they accumulate by hand into
 a map of how the fight went, so the engine keeps a bout per round and
 this draws all of them, the newest at full strength and the older ones
 faded back toward a floor so the latest action stays readable against a
 Night's worth of history.

 ## One drawing sequence

 The blow that just landed is drawn as one pass of the pen: the arrow's
 shaft, its two barbs, then the wound it caused inside the defender's own
 box. The strokes are timed by their length on screen, so the pen keeps
 one speed across an arrow that crosses the ring and a wound a tenth its
 size. The reveal is derived from the phase's own timestamps, like every
 other piece of timing in the app -- a viewer who reconnects mid-pause
 picks the drawing up where it actually is rather than restarting it.

 One hand draws the whole pass, over everything else on the ring.
 */
struct RpfSheet: View {
    let snapshot: ChannelSnapshot
    let night: RpfNightState
    let config: RpfSheetConfig

    /// Four flips pick the matchup; the fifth is the tiebreaker, which
    /// only some rounds need. The slot is always shown so the row does
    /// not resize mid-round.
    private let coinSlots = 5

    /// A blow draws itself during whichever pause the round came to rest
    /// in -- not during `flipping`, where the previous round's arrow
    /// should simply be shown finished.
    private var drawing: Bool {
        snapshot.phase != .flipping && night.lastRound != nil
    }

    var body: some View {
        VStack(spacing: 4) {
            Text("NIGHT \(snapshot.nightNumber)")
                .font(.system(.title3, design: .rounded).weight(.black))
            // The printed sheet carries this as its own subtitle, and
            // it genuinely changes how a Night plays.
            Text("PRINCELINGS ARE \(config.royaltyStrength.uppercased())")
                .font(.caption2.weight(.semibold))
                .foregroundStyle(Palette.fg.opacity(0.7))

            GeometryReader { geo in
                RpfArena(
                    snapshot: snapshot,
                    night: night,
                    config: config,
                    size: min(geo.size.width, geo.size.height),
                    drawing: drawing,
                    // Stable for a Night and different on the next,
                    // so wound drawings vary run to run without ever
                    // disagreeing between viewers. The same key the
                    // web client builds.
                    variantSeed: "\(snapshot.markSeed):\(snapshot.sheetId)"
                )
                .frame(width: geo.size.width, height: geo.size.height)
            }
            .aspectRatio(1, contentMode: .fit)
            // The hand can hang over the coins.
            .zIndex(1)

            SheetCoins {
                CoinRow(flips: night.currentRound.flips, slots: coinSlots)
                    .undockedPadding(.top, 6)
            }
        }
    }
}

// MARK: - The blow being drawn

/// One arrow, as three strokes in the order a hand would draw them.
private struct Arrow {
    let shaft: Path
    let barbs: [Path]
    let attacker: Side
    /// 0 for the bout that just landed, rising into the past.
    let age: Int
    let shaftLength: Double
    let barbLength: Double
}

/// The blow that just landed: every stroke in the order it is drawn, in
/// the arena's own points. Both the ink and the hand are timed by it.
private struct Blow {
    /// What lifting the pen is worth, as a share of the arena's width:
    /// enough to see it hop, against a shaft about half the ring long.
    private static let lift = 0.06

    let schedule: FillSchedule
    let route: PenRoute?

    init(strokes: [(path: Path, weight: Double)], size: Double) {
        schedule = FillSchedule(lengths: strokes.map(\.weight), liftWeight: Self.lift * size)
        route = PenRoute(strokes, liftWeight: Self.lift * size)
    }
}

// MARK: - The ring

private struct RpfArena: View {
    let snapshot: ChannelSnapshot
    let night: RpfNightState
    let config: RpfSheetConfig
    let size: Double
    let drawing: Bool
    let variantSeed: String

    private var leftSide: Side { config.leftSide }
    private var rightSide: Side { config.leftSide.other }
    private var characterSize: Double { RpfRing.span(RpfRing.characterFrac, in: size) }

    var body: some View {
        let arrows = allArrows()
        let blow = freshBlow(arrows: arrows)

        // The timeline only runs while there is something to draw. A
        // settled ring is a still image and should cost like one.
        TimelineView(.animation(minimumInterval: 1.0 / 30.0, paused: !drawing)) { context in
            let progress = drawing ? snapshot.progress(at: context.date) : 1
            ZStack {
                SchemeArt.image("rpf-ring")
                    .resizable()
                    .frame(
                        width: RpfRing.span(RpfRing.ringImageFrac, in: size),
                        height: RpfRing.span(RpfRing.ringImageFrac, in: size)
                    )
                    .position(x: size / 2, y: size / 2)

                ForEach(Array(arrows.enumerated()), id: \.offset) { _, arrow in
                    arrowView(arrow, blow: blow, progress: progress)
                }

                ForEach([leftSide, rightSide], id: \.self) { side in
                    ForEach(0..<config.lineup[side].count, id: \.self) { index in
                        fighter(side: side, index: index, blow: blow, progress: progress)
                    }
                }

                PenHand(
                    route: blow?.route,
                    space: CGRect(x: 0, y: 0, width: size, height: size),
                    progress: progress,
                    duration: snapshot.phaseEnd.timeIntervalSince(snapshot.phaseStart),
                    side: night.lastRound?.attacker ?? .humans
                )
            }
            .frame(width: size, height: size)
        }
    }

    // MARK: Narrowing

    /// Two flips address a side, most significant first: the left court
    /// gets the first pair, the right court the second.
    private func bits(for side: Side) -> [CoinFace?] {
        let faces = night.currentRound.flips.map(\.face)
        let offset = side == leftSide ? 0 : 2
        return [
            offset < faces.count ? faces[offset] : nil,
            offset + 1 < faces.count ? faces[offset + 1] : nil,
        ]
    }

    /// A fighter is still in contention while every flip that has landed
    /// agrees with their index -- the first narrows four to two, the
    /// second to one. The same bit-matching the symbol grid uses.
    private func stillPossible(_ index: Int, _ bits: [CoinFace?]) -> Bool {
        if let high = bits[0], ((index >> 1) & 1) != (high == .heads ? 1 : 0) { return false }
        if let low = bits[1], (index & 1) != (low == .heads ? 1 : 0) { return false }
        return true
    }

    private func pickedIndex(_ bits: [CoinFace?]) -> Int? {
        guard let high = bits[0], let low = bits[1] else { return nil }
        return (high == .heads ? 2 : 0) + (low == .heads ? 1 : 0)
    }

    // MARK: Arrows

    /// Builds one bout's arrow: a bowed shaft from whoever struck to
    /// whoever took it, plus the two strokes of a head.
    ///
    /// The target is the bout's `defenderIndex`, not the fighter the
    /// flips named. On a weak-spot round those differ -- the blow goes
    /// through a downed fighter to the Royalty behind them -- and showing
    /// the real path is the whole point of drawing the arrow.
    private func arrow(for bout: RpfBout, index: Int, age: Int) -> Arrow {
        let attackerOnLeft = leftSide == bout.attacker
        let from = RpfRing.point(
            angleDeg: RpfRing.angle(for: bout.picked[bout.attacker], onLeft: attackerOnLeft),
            radiusFrac: RpfRing.characterRadiusFrac, in: size
        )
        let to = RpfRing.point(
            angleDeg: RpfRing.angle(for: bout.defenderIndex, onLeft: !attackerOnLeft),
            radiusFrac: RpfRing.characterRadiusFrac, in: size
        )

        let dx = to.x - from.x, dy = to.y - from.y
        let length = max(hypot(dx, dy), 1)
        let ux = dx / length, uy = dy / length

        // Stop short of each fighter's centre, so the head lands at the
        // edge of the art rather than buried under it.
        let clearance = RpfRing.characterFrac * 0.45 * RpfRing.scale * size
        let start = CGPoint(x: from.x + ux * clearance, y: from.y + uy * clearance)
        let end = CGPoint(x: to.x - ux * clearance, y: to.y - uy * clearance)

        // Straight lines between eight points on a circle pile up into
        // an unreadable star; a bow separates them and reads as drawn
        // rather than ruled. Nudged per round so repeats between the
        // same pair fan out -- which happens often late in a Night, when
        // one side keeps hitting the same weak spot.
        let chord = hypot(end.x - start.x, end.y - start.y)
        let bow = (0.18 + Double(index % 3) * 0.07) * chord
        let control = CGPoint(
            x: (start.x + end.x) / 2 - uy * bow,
            y: (start.y + end.y) / 2 + ux * bow
        )

        var shaft = Path()
        shaft.move(to: start)
        shaft.addQuadCurve(to: end, control: control)

        // The head follows the curve's own final direction, not the
        // chord's, or it sits crooked on a strongly bowed shaft.
        let tangent = atan2(end.y - control.y, end.x - control.x)
        let barbLength = 3.2 * size / 100
        let barbs: [Path] = [1.0, -1.0].map { sign in
            let a = tangent + .pi + sign * 26 * .pi / 180
            var barb = Path()
            barb.move(to: end)
            barb.addLine(to: CGPoint(x: end.x + cos(a) * barbLength, y: end.y + sin(a) * barbLength))
            return barb
        }

        return Arrow(
            shaft: shaft, barbs: barbs, attacker: bout.attacker, age: age,
            // A bowed quadratic is a little longer than its chord; close
            // enough for pacing, which is all this number is for.
            shaftLength: chord * 1.05, barbLength: barbLength
        )
    }

    private func allArrows() -> [Arrow] {
        let bouts = night.history
        return bouts.enumerated().map { i, bout in
            arrow(for: bout, index: i, age: bouts.count - 1 - i)
        }
    }

    @ViewBuilder
    private func arrowView(_ arrow: Arrow, blow: Blow?, progress: Double) -> some View {
        let fresh = arrow.age == 0
        let schedule = fresh && drawing ? blow?.schedule : nil
        let unit = size / 100
        let style = StrokeStyle(lineWidth: (fresh ? 1.1 : 0.7) * unit, lineCap: .round)
        let parts = [arrow.shaft] + arrow.barbs

        ZStack {
            ForEach(Array(parts.enumerated()), id: \.offset) { i, part in
                part
                    .trimmedPath(from: 0, to: schedule?.drawn(i, at: progress) ?? 1)
                    .stroke(Palette.side(arrow.attacker), style: style)
            }
        }
        // Older arrows fade toward a floor rather than to nothing, so the
        // whole Night stays legible without drowning the latest blow.
        .opacity(fresh ? 0.95 : max(0.16, 0.5 - Double(arrow.age) * 0.05))
    }

    // MARK: The fresh blow's sequence

    private func marks(for side: Side, index: Int) -> RpfCharacterMarks? {
        RpfMarkArt.characters[config.lineup[side][index].art]
    }

    /// Which wound drawing a fighter uses for each of their hits. Derived
    /// from a stable key rather than chosen at render time, so every
    /// viewer agrees and a reconnect does not reshuffle what is already
    /// on the page. See MarkVariant.
    private func woundOrder(for side: Side, index: Int) -> [Int] {
        guard let marks = marks(for: side, index: index) else { return [0] }
        return MarkVariant.order("\(variantSeed):\(side.rawValue):\(index)", count: marks.wounds.count)
    }

    private func strokes(for side: Side, index: Int, hit: Int) -> [MarkStroke] {
        guard let marks = marks(for: side, index: index) else { return [] }
        return marks.mark(
            forHit: hit,
            health: config.health(of: config.lineup[side][index]),
            woundOrder: woundOrder(for: side, index: index)
        )
    }

    /// From a character's own 1080 box into the box it is drawn in.
    private func markTransform(_ marks: RpfCharacterMarks) -> CGAffineTransform {
        let k = characterSize / marks.size
        return CGAffineTransform(scaleX: k, y: k).translatedBy(x: -marks.minX, y: -marks.minY)
    }

    /// The art is drawn for the default arrangement, humans on the left
    /// and demons on the right, so each fighter already faces the centre
    /// there. When a Sheet swaps the courts both sides look outward, and
    /// mirroring puts them back face to face.
    private func isMirrored(_ side: Side) -> Bool { (side == .humans) != (side == leftSide) }

    private func center(of side: Side, index: Int) -> CGPoint {
        RpfRing.point(
            angleDeg: RpfRing.angle(for: index, onLeft: side == leftSide),
            radiusFrac: RpfRing.characterRadiusFrac, in: size
        )
    }

    /// The arrow's three strokes, then the wound's -- one pass of the pen.
    private func freshBlow(arrows: [Arrow]) -> Blow? {
        guard drawing, let settled = night.lastRound, let newest = arrows.last else { return nil }
        var strokes: [(path: Path, weight: Double)] = [(newest.shaft, newest.shaftLength)]
        strokes += newest.barbs.map { ($0, newest.barbLength) }

        let defender = settled.attacker.other
        let index = settled.defenderIndex
        let hit = night.damage[defender][index] - 1
        if hit >= 0, let marks = marks(for: defender, index: index) {
            // Out of the defender's own box, mirrored with them, to where
            // they stand on the ring.
            let center = center(of: defender, index: index)
            let toRing = CGAffineTransform(translationX: center.x, y: center.y)
                .scaledBy(x: isMirrored(defender) ? -1 : 1, y: 1)
                .translatedBy(x: -characterSize / 2, y: -characterSize / 2)
            let transform = markTransform(marks).concatenating(toRing)
            for stroke in self.strokes(for: defender, index: index, hit: hit) {
                // An unreadable path still takes its turn, so the ones
                // after it keep their places.
                let path = MarkPathParser.cachedPath(from: stroke.d) ?? Path()
                strokes.append((path.applying(transform), stroke.length * characterSize / marks.size))
            }
        }
        return Blow(strokes: strokes, size: size)
    }

    // MARK: Fighters

    @ViewBuilder
    private func fighter(side: Side, index: Int, blow: Blow?, progress: Double) -> some View {
        let lineup = config.lineup[side]
        let fighter = lineup[index]
        let onLeft = side == leftSide
        let angle = RpfRing.angle(for: index, onLeft: onLeft)
        let sideBits = bits(for: side)
        let health = config.health(of: fighter)
        let damage = index < night.damage[side].count ? night.damage[side][index] : 0

        // Once a side's pick is known and that fighter is already down,
        // the blow will carry through to their Royalty -- flagged on the
        // ring before the round even resolves, the one piece of drama
        // this Family gives away early.
        let chosen = pickedIndex(sideBits)
        let chosenDown = chosen.map { night.damage[side][$0] >= config.health(of: lineup[$0]) } ?? false
        let isWeakSpotTarget = chosenDown && fighter.isRoyalty

        // Fading says one thing only: this fighter can no longer be
        // flipped. Being KO'd is said by the mark drawn on them, and a
        // downed fighter is still worth reading because they can still
        // be picked. The exception is the Royalty behind a downed
        // bodyguard, who is about to take the hit and so stays lit.
        let lit = stillPossible(index, sideBits) || isWeakSpotTarget
        let fade = lit ? 1.0 : 0.3
        let enemy = Palette.side(side.other)

        let settled = night.lastRound
        let tookFreshHit = drawing && settled?.attacker == side.other && settled?.defenderIndex == index
        let freshHit = tookFreshHit ? damage - 1 : -1

        // The fighter and their wounds.
        ZStack {
            if isWeakSpotTarget {
                Circle()
                    .fill(RadialGradient(colors: [enemy, .clear], center: .center, startRadius: 0, endRadius: characterSize / 2))
                    .opacity(0.45)
            }
            ZStack {
                // Not a tinted template: unlike every other Sheet's line
                // work these carry opaque white fills, so tinting would
                // turn each one into a silhouette. See SchemeArt.
                SchemeArt.image("rpf-char-\(fighter.art)")
                    .resizable()
                    .aspectRatio(contentMode: .fit)
                    .opacity(fade)

                if let marks = marks(for: side, index: index), damage > 0 {
                    woundMarks(marks, side: side, index: index, damage: damage, freshHit: freshHit, schedule: blow?.schedule, progress: progress)
                }
            }
            // Mirrored together, so a wound authored on the left arm
            // stays on the left arm.
            .scaleEffect(x: isMirrored(side) ? -1 : 1, y: 1)
        }
        .frame(width: characterSize, height: characterSize)
        .position(center(of: side, index: index))

        // Name, printed along the ring the way the sheet prints it.
        Text(fighter.name.uppercased())
            .font(.system(size: size * 0.032 * RpfRing.scale, design: .rounded).weight(.black))
            .fixedSize()
            .foregroundStyle(Palette.fg)
            .opacity(fade)
            .rotationEffect(.degrees(angle + 90))
            .position(RpfRing.point(angleDeg: angle, radiusFrac: RpfRing.nameRadiusFrac, in: size))

        // Rock / Paper / Scissors / Royalty. The symbols come in a pair
        // per type, 0 for the left of the ring and 1 for the right, so
        // the two courts read differently even playing the same hand.
        SchemeArt.image("rpf-symbol-\(fighter.type)\(onLeft ? 0 : 1)")
            .resizable()
            .aspectRatio(contentMode: .fit)
            .frame(
                width: RpfRing.span(RpfRing.symbolFrac, in: size),
                height: RpfRing.span(RpfRing.symbolFrac, in: size)
            )
            .opacity(fade)
            .position(RpfRing.point(
                angleDeg: angle + (onLeft ? -RpfRing.symbolShiftDeg : RpfRing.symbolShiftDeg),
                radiusFrac: 0.5 - RpfRing.symbolFrac / 2, in: size
            ))

        // One dot per point of health, fanned around the fighter's own
        // angle. A struck dot takes the colour of the side that struck it.
        ForEach(0..<health, id: \.self) { dot in
            let offset = (Double(dot) - Double(health - 1) / 2) * RpfRing.dotGapDeg
            let struck = dot < damage
            Circle()
                .fill(struck ? enemy : Palette.bg)
                .overlay(Circle().stroke(Palette.fg, lineWidth: 1.5))
                .frame(
                    width: RpfRing.span(RpfRing.dotSizeFrac, in: size),
                    height: RpfRing.span(RpfRing.dotSizeFrac, in: size)
                )
                .scaleEffect(struck && dot == damage - 1 && tookFreshHit ? 1.35 : 1)
                .position(RpfRing.point(angleDeg: angle + offset, radiusFrac: RpfRing.dotRadiusFrac, in: size))
        }
    }

    /// Every hit a fighter has taken, in the character's own box: wounds
    /// first, and the KO scrawl on their last point of health. Left to
    /// overflow the box, since a KO runs well past the figure.
    @ViewBuilder
    private func woundMarks(
        _ marks: RpfCharacterMarks, side: Side, index: Int, damage: Int, freshHit: Int, schedule: FillSchedule?, progress: Double
    ) -> some View {
        let transform = markTransform(marks)
        let style = StrokeStyle(lineWidth: RpfMarkArt.strokeWidth * characterSize / marks.size, lineCap: .round, lineJoin: .miter, miterLimit: 10)

        ZStack(alignment: .topLeading) {
            ForEach(0..<damage, id: \.self) { hit in
                let hitStrokes = strokes(for: side, index: index, hit: hit)
                ForEach(Array(hitStrokes.enumerated()), id: \.offset) { i, stroke in
                    if let path = MarkPathParser.cachedPath(from: stroke.d) {
                        // The wound follows the arrow's three strokes in
                        // the sequence, hence the offset.
                        let to = hit == freshHit ? schedule?.drawn(3 + i, at: progress) ?? 1 : 1
                        path
                            .trimmedPath(from: 0, to: to)
                            .transform(transform)
                            // A mark takes the colour of whoever made it.
                            .stroke(Palette.side(side.other), style: style)
                    }
                }
            }
        }
        .frame(width: characterSize, height: characterSize, alignment: .topLeading)
    }
}
