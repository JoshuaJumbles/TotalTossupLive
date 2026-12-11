import CoreGraphics
import Foundation

/**
 Where everything the app draws on a Flashpoint Sheet goes.

 Most of a Flashpoint Sheet is generated rather than art: the two bars,
 the grid's numbers and the lock boxes. This is that geometry, a port of
 web/src/lib/flashpointLayout.ts in the same coordinate space -- a Sheet
 409 units wide -- so the two clients lay the Sheet out identically.

 **The marks have to match the web's exactly**, not just resemble them:
 both clients draw the same Night, and a mark's wobble is derived from a
 key so that every viewer sees the same scribble. So `jitter` is the same
 hash as web/src/lib/markVariant.ts and `hatch` the same arithmetic. If
 one side changes, change both.
 */
enum FlashpointLayout {
    static let sheetWidth: Double = 409
    static let sceneHeight: Double = 198
    static let bandHeight: Double = 88
    static let gridHeight: Double = 195

    // MARK: The bar band

    static let bandBorder: Double = 3
    private static let barEdge: Double = 8
    /// The box a side's symbol is fitted into. Wide enough for a symbol
    /// that lies across, like Joust's lance.
    private static let barSymbol = CGSize(width: 27, height: 31)
    private static let barSymbolGap: Double = 3
    /// The biggest a space is drawn, which is what twelve come to. A
    /// longer bar gets smaller spaces rather than a taller band.
    private static let barMaxRadius: Double = 15.5

    struct Bar {
        /// The side's symbol, at the end the bar starts from.
        let symbol: CGRect
        let radius: Double
        /// Each space's centre, by its 0-based number.
        let centers: [CGPoint]
    }

    /// One side's bar. The upper runs left to right from its side's
    /// symbol and the lower right to left from the other's; the upper
    /// one belongs to whichever side is on the left of the scene.
    static func bar(_ side: Side, length: Int, leftSide: Side = .humans) -> Bar {
        let fromLeft = side == leftSide
        let y: Double = fromLeft ? 24 : 62
        let start = barEdge + barSymbol.width + barSymbolGap
        let pitch = (sheetWidth - start - barEdge) / Double(max(1, length))
        let radius = min(barMaxRadius, pitch * 0.53)
        return Bar(
            symbol: CGRect(
                x: fromLeft ? barEdge : sheetWidth - barEdge - barSymbol.width,
                y: y - barSymbol.height / 2,
                width: barSymbol.width,
                height: barSymbol.height
            ),
            radius: radius,
            centers: (0..<max(0, length)).map { i in
                let distance = start + pitch * (Double(i) + 0.5)
                return CGPoint(x: fromLeft ? distance : sheetWidth - distance, y: y)
            }
        )
    }

    // MARK: The grid

    static let cellWidth = sheetWidth / 4
    static let cellHeight = gridHeight / 4
    /// How much of a cell, on its inner side, is left clear for the
    /// pair's label.
    /// A grid symbol's height as a share of its cell's, and the most its
    /// width may be as a multiple of that height: a symbol that lies
    /// across, like Truck Gunner's gun, is held to the second and comes
    /// out shorter, so it still fits inside a lock box's frame.
    static let cellSymbolHeight: Double = 0.56
    static let cellSymbolMaxAspect: Double = 1.4
    static let labelRoom = 0.2
    private static let frameInset: Double = 3.5
    static let frameBand: Double = 5

    /// The lock as exported: the whole is 429x392, the body 429x267 at
    /// 0,125 of it and the shackle 294x132 at 88,0.
    private static let lockWhole = CGSize(width: 429, height: 392)
    private static let lockBodyArt = CGRect(x: 0, y: 125, width: 429, height: 267)
    private static let lockShackleArt = CGRect(x: 88, y: 0, width: 294, height: 132)
    private static let lockWidth: Double = 23

    /// The eight pairs in display order -- SymbolGridMath's, repeated
    /// here so this file stands alone.
    private static let displayOrder = [6, 4, 2, 0, 7, 5, 3, 1]

    /// Which display row and column a grid cell is in.
    static func cellPosition(pairIndex: Int, half: String) -> (row: Int, column: Int) {
        let display = displayOrder.firstIndex(of: pairIndex) ?? 0
        return (display % 4, (display / 4) * 2 + (half == "x" ? 1 : 0))
    }

    struct LockBox {
        /// The frame's outside and inside edges; the hatched band is
        /// between them.
        let outer: CGRect
        let inner: CGRect
        /// The lock's two pieces: the shackle is drawn behind the frame
        /// and the body in front, so the frame passes through the lock.
        let body: CGRect
        let shackle: CGRect
        /// The middle of the whole lock, where its cross-off goes.
        let lockCenter: CGPoint
    }

    /// One lock box: a frame around its two cells' contents, and the
    /// lock on the frame's inner edge at the line between the two cells.
    /// `cells` are the box's two cells as (pairIndex, half).
    static func lockBox(cells: [(pairIndex: Int, half: String)]) -> LockBox? {
        guard cells.count == 2 else { return nil }
        let a = cellPosition(pairIndex: cells[0].pairIndex, half: cells[0].half)
        let b = cellPosition(pairIndex: cells[1].pairIndex, half: cells[1].half)
        let topRow = Double(min(a.row, b.row))
        let cellX = Double(a.column) * cellWidth
        let room = cellWidth * labelRoom
        let isLeftCell = cells[0].half == "o"

        let left = isLeftCell ? cellX + frameInset : cellX + room
        let right = isLeftCell ? cellX + cellWidth - room : cellX + cellWidth - frameInset
        let outer = CGRect(x: left, y: topRow * cellHeight + frameInset, width: right - left, height: cellHeight * 2 - frameInset * 2)
        let inner = outer.insetBy(dx: frameBand, dy: frameBand)

        let scale = lockWidth / lockWhole.width
        let lockHeight = lockWhole.height * scale
        let edgeX = isLeftCell ? right - frameBand / 2 : left + frameBand / 2
        let lockX = edgeX - lockWidth / 2
        let lockY = (topRow + 1) * cellHeight - lockHeight / 2
        func piece(_ art: CGRect) -> CGRect {
            CGRect(x: lockX + art.minX * scale, y: lockY + art.minY * scale, width: art.width * scale, height: art.height * scale)
        }

        return LockBox(
            outer: outer,
            inner: inner,
            body: piece(lockBodyArt),
            shackle: piece(lockShackleArt),
            lockCenter: CGPoint(x: edgeX, y: lockY + lockHeight / 2)
        )
    }

    // MARK: Marks

    /// FNV-1a, as in web/src/lib/markVariant.ts. Keys are ASCII, so
    /// UTF-8 bytes are the same values the web reads with charCodeAt.
    private static func hash(_ key: String) -> UInt32 {
        var h: UInt32 = 0x811c_9dc5
        for byte in key.utf8 {
            h ^= UInt32(byte)
            h = h &* 0x0100_0193
        }
        return h
    }

    /// A number from 0 to 1 that is always the same for the same key.
    static func jitter(_ key: String) -> Double {
        Double(hash(key) % 1000) / 999
    }

    /// A quick pen hatch: one stroke zigzagging across a spot, its
    /// passes running up and to the right, as its corner points.
    static func hatch(key: String, center: CGPoint, length: Double, spread: Double, passes: Int) -> [CGPoint] {
        let angle = (-52 + (jitter("\(key):angle") - 0.5) * 18) * Double.pi / 180
        let cosine = cos(angle)
        let sine = sin(angle)
        return (0...passes).map { i in
            let along = (i % 2 == 0 ? -1.0 : 1.0) * (length / 2) * (0.86 + jitter("\(key):\(i):along") * 0.28)
            let across = (Double(i) / Double(passes) - 0.5) * spread
                + (jitter("\(key):\(i):across") - 0.5) * (spread / Double(passes)) * 0.5
            return CGPoint(x: center.x + along * cosine - across * sine, y: center.y + along * sine + across * cosine)
        }
    }

    /// The mark on one bar space: three quick passes inside its ring.
    static func barMark(seed: String, side: Side, space: Int, center: CGPoint, radius: Double) -> [CGPoint] {
        hatch(key: "\(seed):bar:\(side == .humans ? "humans" : "demons"):\(space)", center: center, length: radius * 1.55, spread: radius * 0.9, passes: 3)
    }

    /// The cross-off on a lock: bigger than the lock, with more passes.
    static func lockMark(seed: String, box: Int, center: CGPoint) -> [CGPoint] {
        hatch(key: "\(seed):lock:\(box)", center: center, length: 36, spread: 27, passes: 5)
    }

    /// How long a mark's stroke is, which is what the pen's timetable
    /// weighs it by.
    static func length(of points: [CGPoint]) -> Double {
        zip(points, points.dropFirst()).reduce(0) { $0 + hypot($1.1.x - $1.0.x, $1.1.y - $1.0.y) }
    }
}
