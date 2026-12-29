import SwiftUI

/**
 The Moshpit Family, as the coordinator broadcasts it.

 Both sides share one four by four grid. Four flips land on a cell and
 whoever stands there attacks, marking the other side's squares in the
 same room: two wounds a square, and a third mark is a knockout. The
 rules are worker/src/families/moshpit.ts's; nothing here decides
 anything, it only reads what was decided.

 **The marks are the attacker's colour**: a square is marked by the
 other side, as on the Battle Sheets.
 */
struct MoshpitEntity: Decodable {
    struct Place: Decodable {
        let row: Int
        let column: Int
    }

    let name: String
    let side: Side
    let strength: Int
    /// The grid cells it stands on, by cell number: row from the bottom
    /// times four, plus column.
    let cells: [Int]
    /// Squares it has hanging over the edge of the grid, on the tall
    /// board. They take marks like its cells, but no flips land there.
    let overhang: [Place]?
}

struct MoshpitSheetConfig: Decodable {
    let entities: [MoshpitEntity]
}

struct MoshpitNightState: Decodable {
    struct Round: Decodable {
        let roundIndex: Int
        let flips: [Flip]
    }

    struct Mark: Decodable {
        /// A square, as `MoshpitBoard.squares` numbers them.
        let square: Int
        /// Which mark this is on that square: 1 or 2 for its wounds, 3
        /// for the knockout.
        let wound: Int
    }

    /// The attack the round that just closed made. Null while a round is
    /// running.
    struct LastRound: Decodable {
        /// The cell the flips landed on.
        let cell: Int
        /// Who attacked: not whoever stands on the cell, if it was
        /// already knocked out.
        let side: Side
        /// In the order they were made.
        let marks: [Mark]
    }

    let currentRound: Round
    /// Marks on each square so far, by square number.
    let wounds: [Int]
    let lastRound: LastRound?
}

/// One square a fighter covers.
struct MoshpitSquare {
    /// Rows count up from the bottom of the grid, so the row under it
    /// is -1.
    let row: Int
    let column: Int
    /// Index into the Sheet's entities.
    let entity: Int
}

/**
 Where everything is on a Moshpit board, in units of a hundred to the
 square. The iOS half of the geometry in
 web/src/components/MoshpitNightSheetScreen.tsx.
 */
struct MoshpitBoard {
    static let gridSize = 4
    static let cell: Double = 100
    /// The mark that puts a square out.
    static let knockout = 3

    /// A pair's label sits on the line between its two cells, halfway
    /// down the row. This is the room it takes, in squares.
    static let labelSize = CGSize(width: 0.34, height: 0.18)

    let art: MoshpitArt
    /// Every square on the board: the sixteen cells in cell order, then
    /// each fighter's squares off the grid. Mirrors `moshpitSquares` in
    /// shared/src/moshpit.ts, which is what the coordinator numbers a
    /// Night's marks by.
    let squares: [MoshpitSquare]

    /// Nil for a Sheet whose fighters do not fill the grid, which the
    /// coordinator would have refused to play.
    init?(config: MoshpitSheetConfig, art: MoshpitArt) {
        let count = Self.gridSize * Self.gridSize
        var cells = [MoshpitSquare?](repeating: nil, count: count)
        var hanging: [MoshpitSquare] = []
        for (index, entity) in config.entities.enumerated() {
            for cell in entity.cells {
                guard cells.indices.contains(cell) else { return nil }
                cells[cell] = MoshpitSquare(row: cell / Self.gridSize, column: cell % Self.gridSize, entity: index)
            }
            for place in entity.overhang ?? [] {
                hanging.append(MoshpitSquare(row: place.row, column: place.column, entity: index))
            }
        }
        let onGrid = cells.compactMap { $0 }
        guard onGrid.count == count else { return nil }
        self.art = art
        squares = onGrid + hanging
    }

    var columns: Int { Self.gridSize + art.bufferColumns * 2 }
    var rows: Int { Self.gridSize + art.bufferRows * 2 }
    var size: CGSize { CGSize(width: Double(columns) * Self.cell, height: Double(rows) * Self.cell) }

    /// The square at this place on the board. The buffer pushes the grid
    /// in from the drawing's edge.
    func rect(row: Int, column: Int) -> CGRect {
        CGRect(
            x: Double(column + art.bufferColumns) * Self.cell,
            y: Double(Self.gridSize - 1 + art.bufferRows - row) * Self.cell,
            width: Self.cell,
            height: Self.cell
        )
    }

    func rect(_ square: MoshpitSquare) -> CGRect { rect(row: square.row, column: square.column) }

    /// Where the label of a pair of cells is drawn. Pair `p` is cells
    /// `2p` and `2p + 1`, side by side.
    func labelRect(pair: Int) -> CGRect {
        let left = rect(row: pair * 2 / Self.gridSize, column: pair * 2 % Self.gridSize)
        let width = Self.labelSize.width * Self.cell
        let height = Self.labelSize.height * Self.cell
        return CGRect(x: left.maxX - width / 2, y: left.midY - height / 2, width: width, height: height)
    }

    /// Whether the round can still land on this cell, given the flips so
    /// far. A cell's number is its four flips in binary, heads for 1,
    /// which makes it a pair of the other Families' grids and a half.
    static func isPossible(cell: Int, revealed: [CoinFace?]) -> Bool {
        SymbolGridMath.isPossible(pairIndex: cell >> 1, side: cell & 1 == 1 ? "x" : "o", revealed: revealed)
    }
}

/// What varies per Moshpit Sheet and is not rules: its drawing, and how
/// much room that has round the grid.
struct MoshpitArt {
    /// The whole board as Joshua's sheet editor drew it, ink only.
    let image: String
    /// Rows of squares above and below the grid, and columns either
    /// side, for a big fighter to hang into.
    let bufferRows: Int
    let bufferColumns: Int
}

/// One thing the pen draws on a square.
struct MoshpitMark {
    let key: String
    /// In the board's units.
    let path: Path
    /// Whose pen.
    let by: Side
    let width: Double
    /// What it costs the pen, a wound being 1.
    let weight: Double
}

/**
 The marks on a Moshpit board. Stand-ins until Joshua draws each
 fighter's own: two slashes for a square's wounds and one of Battle's
 scribbles for its knockout.

 **These have to match the web's exactly**
 (web/src/components/MoshpitNightSheetScreen.tsx): both clients draw the
 same Night, so where a slash wanders and which scribble a square gets
 are derived from the same keys. If one side changes, change both.
 */
enum MoshpitMarks {
    private static let woundWidth = 6.5
    private static let knockoutWidth = 5.5
    /// How much of a square its knockout scribble covers, pen and all.
    private static let knockoutReach = 0.9
    /// Where a square's two wounds are slashed across it, top right to
    /// bottom left as a right hand would, as fractions of the square.
    private static let slashes: [(from: CGPoint, to: CGPoint)] = [
        (CGPoint(x: 0.62, y: 0.22), CGPoint(x: 0.26, y: 0.7)),
        (CGPoint(x: 0.8, y: 0.3), CGPoint(x: 0.44, y: 0.78)),
    ]
    /// How far a slash's ends and its bow wander, so no two are stamps.
    private static let wander = 0.05

    static func key(square: Int, wound: Int) -> String { "\(square):\(wound)" }

    /// Every mark on the board, a square at a time, in the order its
    /// marks were made.
    static func marks(board: MoshpitBoard, config: MoshpitSheetConfig, wounds: [Int], seed: String) -> [MoshpitMark] {
        let cell = MoshpitBoard.cell
        let deal = MarkVariant.order(seed, count: BattleBurstArt.all.count)
        var all: [MoshpitMark] = []
        for (index, square) in board.squares.enumerated() {
            let count = index < wounds.count ? wounds[index] : 0
            guard count > 0 else { continue }
            let origin = board.rect(square).origin
            // Marked by the other side, in its colour.
            let by = config.entities[square.entity].side.other

            for (i, slash) in slashes.prefix(count).enumerated() {
                let markKey = key(square: index, wound: i + 1)
                func wandered(_ part: String) -> Double {
                    (MarkVariant.jitter("\(seed):\(markKey):\(part)") - 0.5) * 2 * wander
                }
                let from = CGPoint(
                    x: origin.x + (slash.from.x + wandered("fx")) * cell,
                    y: origin.y + (slash.from.y + wandered("fy")) * cell
                )
                let to = CGPoint(
                    x: origin.x + (slash.to.x + wandered("tx")) * cell,
                    y: origin.y + (slash.to.y + wandered("ty")) * cell
                )
                // Bowed a little, off to one side of the straight line.
                let bow = wandered("bow") * 2 * cell
                var path = Path()
                path.move(to: from)
                path.addQuadCurve(to: to, control: CGPoint(x: (from.x + to.x) / 2 + bow, y: (from.y + to.y) / 2 + bow))
                all.append(MoshpitMark(key: markKey, path: path, by: by, width: woundWidth, weight: 1))
            }

            if count >= MoshpitBoard.knockout {
                let burst = BattleBurstArt.all[deal[index % deal.count]]
                guard let path = MarkPathParser.cachedPath(from: burst.d) else { continue }
                let scale = (cell * knockoutReach - knockoutWidth) / max(burst.box.width, burst.box.height)
                let place = CGAffineTransform(translationX: origin.x + cell / 2, y: origin.y + cell / 2)
                    .scaledBy(x: scale, y: scale)
                    .translatedBy(x: -burst.box.midX, y: -burst.box.midY)
                all.append(MoshpitMark(
                    key: key(square: index, wound: MoshpitBoard.knockout),
                    path: path.applying(place),
                    by: by,
                    width: knockoutWidth,
                    weight: MoshpitPen.knockoutWeight
                ))
            }
        }
        return all
    }
}

/**
 When the pen moves during a Moshpit pause: the web client's own numbers,
 so both show the same mark at the same moment. Each mark takes its own
 time, squeezed only if the pause is too short to fit them all.
 */
enum MoshpitPen {
    /// How long after a round lands the pen comes down: long enough to
    /// see who is attacking first.
    static let lead: TimeInterval = 0.45
    /// However short the pause, the pen is done by this far through it.
    static let doneBy = 0.8
    /// How long a wound takes to draw. Brisk, because an attack can make
    /// seven marks and they all have to fit in its pause.
    static let woundTime: TimeInterval = 0.33
    /// What a knockout costs the pen, a wound being 1: it is a scribble
    /// over the whole square.
    static let knockoutWeight = 3.5
    /// Lifting between two marks is a hop to a neighbour.
    static let liftWeight = 0.6

    static func duration(for marks: [MoshpitMark], phase: TimeInterval) -> TimeInterval {
        guard !marks.isEmpty else { return 0 }
        let wanted = (marks.reduce(0) { $0 + $1.weight } + liftWeight * Double(marks.count - 1)) * woundTime
        return max(0, min(wanted, phase * doneBy - lead))
    }

    /// 0 before the pen comes down, 1 once it has lifted for good.
    static func progress(elapsed: TimeInterval, duration: TimeInterval) -> Double {
        guard duration > 0 else { return 1 }
        return min(1, max(0, (elapsed - lead) / duration))
    }
}
