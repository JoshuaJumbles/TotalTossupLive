import SwiftUI

/// One side's figure: Joshua's fill/line pair, each tinted separately.
///
/// Both PNGs are alpha-only silhouettes, so they are drawn as templates
/// over the scheme's own fill and line colours rather than used as
/// pictures. That is what lets a palette change recolour the art, and it
/// is the same technique TeamArt uses on the web.
private struct UnitFigure: View {
    let side: Side

    var body: some View {
        ZStack {
            Image(side == .humans ? "human-fill" : "demon-fill")
                .resizable()
                .renderingMode(.template)
                .foregroundStyle(Palette.unitFill)
            Image(side == .humans ? "human-lines" : "demon-lines")
                .resizable()
                .renderingMode(.template)
                .foregroundStyle(Palette.unitLine)
        }
        .aspectRatio(1, contentMode: .fit)
    }
}

/// One side's units, columned and staggered the way the printed Sheet
/// arranges them. Crossed-off units are marked over the top.
struct UnitColumns: View {
    let side: Side
    let total: Int
    let size: CGFloat

    var body: some View {
        let counts = UnitLayout.columnCounts(total)
        // Demons mirror, so each side's deepest column sits toward the
        // middle of the Sheet rather than both leaning the same way.
        let order: [Int] = side == .demons ? Array(counts.indices).reversed() : Array(counts.indices)

        HStack(alignment: .bottom, spacing: 0) {
            ForEach(order, id: \.self) { column in
                VStack(spacing: -size * UnitLayout.overlap) {
                    ForEach(0..<counts[column], id: \.self) { _ in
                        UnitFigure(side: side)
                            .frame(width: size, height: size)
                    }
                }
                .padding(.bottom, CGFloat(column) * UnitLayout.stagger * size)
            }
        }
    }
}

/// The Battle Sheet: both lines of units facing each other, with the
/// round's coins beneath.
struct BattleSheet: View {
    let snapshot: ChannelSnapshot
    let night: BestOfNightState
    let sheet: BestOfSheetConfig

    /// Whichever side just lost a round is the one with a fresh mark. The
    /// newest entry in their cross order is the unit it landed on -- the
    /// same derivation the web screen makes, from the same broadcast data.
    /// The round that ends the Night counts too.
    private var justCrossed: (side: Side, index: Int)? {
        guard snapshot.isRoundPause else { return nil }
        let winner: Side? = night.currentRound.flipWins.humans > night.currentRound.flipWins.demons
            ? .humans
            : night.currentRound.flipWins.demons > night.currentRound.flipWins.humans ? .demons : nil
        guard let winner else { return nil }
        let loser = winner.other
        let scored = winner == .humans ? night.roundPoints.humans : night.roundPoints.demons
        guard scored > 0, scored <= snapshot.unitCrossOrder[loser].count else { return nil }
        return (loser, snapshot.unitCrossOrder[loser][scored - 1])
    }

    var body: some View {
        VStack(spacing: 14) {
            GeometryReader { geo in
                let total = sheet.targetRoundPoints
                let size = unitSize(in: geo.size)
                let gap = size * 0.4
                let block = UnitLayout.blockSize(total)
                let demonsX = block.width * size + gap

                HStack(alignment: .bottom, spacing: gap) {
                    UnitColumns(side: .humans, total: total, size: size)
                    UnitColumns(side: .demons, total: total, size: size)
                }
                .overlay {
                    PenMarksLayer(
                        space: CGSize(width: demonsX + block.width * size, height: block.height * size),
                        marks: marks(.humans, size: size, offsetX: 0) + marks(.demons, size: size, offsetX: demonsX),
                        drawingKey: justCrossed.map { BattleMarks.key(side: $0.side, unit: $0.index) },
                        snapshot: snapshot,
                        draw: BattleMarks.draw,
                        sheetWidth: geo.size.width
                    )
                }
                .frame(width: geo.size.width, height: geo.size.height, alignment: .bottom)
            }
            .frame(height: 260)
            // The hand can hang over the coins.
            .zIndex(1)

            SheetCoins { CoinRow(flips: night.currentRound.flips, slots: sheet.roundSize) }
        }
    }

    /// One side's crossed-off figures: as many from the front of its
    /// cross order as the other side has won rounds.
    private func marks(_ side: Side, size: Double, offsetX: Double) -> [PenMark] {
        BattleMarks.marks(
            side: side,
            total: sheet.targetRoundPoints,
            size: size,
            offsetX: offsetX,
            crossed: snapshot.unitCrossOrder[side].prefix(night.roundPoints[side.other]),
            seed: snapshot.markSeed
        )
    }

    /// Scales the figures so both lines fit the space they're given,
    /// whether a Night fields three units or thirteen.
    private func unitSize(in box: CGSize) -> CGFloat {
        let counts = UnitLayout.columnCounts(sheet.targetRoundPoints)
        let columns = CGFloat(counts.count)
        let tallest = CGFloat(counts.max() ?? 1)
        // Two lines side by side, plus a gap between them.
        let byWidth = box.width / (columns * 2 + 0.4)
        // A column's own height, plus however far the outer ones are
        // staggered down.
        let stackedRows = tallest - (tallest - 1) * UnitLayout.overlap
        let byHeight = box.height / (stackedRows + (columns - 1) * UnitLayout.stagger)
        return max(18, min(byWidth, byHeight))
    }
}

/// The round's coins. Unflipped slots show as empty ovals, the way the
/// web row does.
struct CoinRow: View {
    let flips: [Flip]
    let slots: Int
    /// A slot to name below its coin -- Maze's bonus flip.
    var caption: (slot: Int, text: String)?

    @Environment(\.coinsDocked) private var docked

    var body: some View {
        if docked {
            // In a panel of their own there is room for the hand.
            TossRow(flips: flips, slots: slots, caption: caption)
        } else {
            plain
        }
    }

    private var plain: some View {
        HStack(spacing: 10) {
            ForEach(0..<slots, id: \.self) { i in
                CoinSlot(face: i < flips.count ? flips[i].face : nil)
                .overlay(alignment: .bottom) {
                    if let caption, caption.slot == i {
                        Text(caption.text.uppercased())
                            .font(.system(size: 10, design: .rounded).weight(.black))
                            .fixedSize()
                            .offset(y: 15)
                    }
                }
            }
        }
    }
}

/// One coin of a round: its face once flipped, an empty oval before.
struct CoinSlot: View {
    let face: CoinFace?

    var body: some View {
        ZStack {
            Circle()
                .fill(face == nil ? Palette.card : Palette.bg)
                .overlay(Circle().stroke(Palette.fg, lineWidth: face == nil ? 1.5 : 2.5))
            if let face {
                Text(face.letter)
                    .font(.system(.subheadline, design: .rounded).weight(.black))
                    // Named, not left to the system: on a phone in dark
                    // mode the default is white, on a white coin.
                    .foregroundStyle(Palette.fg)
            }
        }
        .frame(width: 34, height: 34)
        .opacity(face == nil ? 0.45 : 1)
    }
}

/// A Night's number in words, as Joshua letters it on a Sheet.
enum NightName {
    private static let words = [
        "Zero", "One", "Two", "Three", "Four", "Five", "Six", "Seven",
        "Eight", "Nine", "Ten", "Eleven", "Twelve", "Thirteen", "Fourteen",
    ]

    static func word(_ number: Int) -> String {
        words.indices.contains(number) ? words[number] : String(number)
    }
}
