import Foundation

/**
 Rock Paper Flipper, as the coordinator broadcasts it.

 Two courts of four fighters -- one Rock, one Paper, one Scissors, one
 Royalty -- facing each other around a ring. Four flips pick one fighter
 from each side, the matchup resolves as ordinary Rock/Paper/Scissors
 with Royalty as a wildcard whose strength is set per Sheet, and exactly
 one damage lands every round. The Night ends when a Royalty's last
 health is marked off.

 There is no grid here. The ring *is* the board, and the narrowing that
 the symbol grid gives Teamwork and Trifecta happens on the fighters
 themselves as each flip lands.

 The other thing this Family has that no other does is memory on the
 page. Every bout is kept, and each one is drawn as an arrow from the
 fighter who struck to the one who took it, so a Night builds up a map of
 how the fight went -- which is what the physical sheet does by hand, and
 why the arrows are state rather than a transient animation.
 */

/// A value per side, the shape the server writes `Record<Side, T>` as.
struct BySide<Value> {
    let humans: Value
    let demons: Value

    subscript(side: Side) -> Value { side == .humans ? humans : demons }
}

extension BySide: Decodable where Value: Decodable {}

struct RpfCharacter: Decodable {
    /// Printed around the ring, as on the physical sheet.
    let name: String
    /// rock, paper, scissors or royalty. A string rather than an enum so
    /// a type this build has not met costs one symbol, not the Sheet.
    let type: String
    /// Key into the art and the marks -- the drawing is art, the type is
    /// rules, so they stay separate.
    let art: String

    var isRoyalty: Bool { type == "royalty" }
}

struct RpfSheetConfig: Decodable {
    /// Which team holds the left half of the ring. Joshua swaps this
    /// between Sheets, so it is config rather than a convention.
    let leftSide: Side
    /// Four fighters a side, index 0 at the BOTTOM of the arc running up
    /// to 3 at the top -- the order the flips address them in.
    let lineup: BySide<[RpfCharacter]>
    let rpsHealth: Int
    let royaltyHealth: Int
    /// powerful, vulnerable or scrappy. Printed on the Sheet as its own
    /// subtitle, because it genuinely changes how a Night plays.
    let royaltyStrength: String

    func health(of fighter: RpfCharacter) -> Int {
        fighter.isRoyalty ? royaltyHealth : rpsHealth
    }
}

/// One resolved matchup: who the flips picked, who struck, where it landed.
struct RpfBout: Decodable {
    /// Lineup index each side's flips selected.
    let picked: BySide<Int>
    let attacker: Side
    /// The lineup index that actually took it. Usually the defender's
    /// picked fighter -- but when that fighter was already down, the blow
    /// goes through the hole in their line to the Royalty behind.
    let defenderIndex: Int
    let weakSpot: Bool
    let tiebreak: Bool
}

struct RpfNightState: Decodable {
    struct Round: Decodable {
        let roundIndex: Int
        let flips: [Flip]
    }

    let currentRound: Round
    /// Damage taken by each fighter, index-aligned with the lineup.
    let damage: BySide<[Int]>
    /// Every bout so far, oldest first.
    let history: [RpfBout]
    /// The bout that just landed, for the pause to draw. Cleared when the
    /// next round begins.
    let lastRound: RpfBout?
}

/**
 The ring's geometry.

 Joshua's own constants from his Processing renderer, by way of the web
 client's rpfRing.ts, and copied rather than re-derived for the reason
 that file gives: keeping them is what makes the screen match the printed
 sheets. Fighters sit at the same angles, names at the same radius, and
 the health dots fan out the same way.

 Everything is a fraction of the ring's own width.
 */
enum RpfRing {
    /// 27 degrees of dead space at each pole.
    static let bufferDeg = 180 * 0.15
    /// 126 degrees of arc per side.
    static let activeRange = 180 - bufferDeg * 2
    static let characterFrac = 0.2622
    static let symbolFrac = characterFrac * 0.2
    static let symbolShiftDeg = (activeRange / 4) * 0.55
    static let nameRadiusFrac = 0.5 + characterFrac * 0.175
    static let dotRadiusFrac = 0.5 + characterFrac * 0.04
    static let dotGapDeg = 7.5
    static let dotSizeFrac = characterFrac * 0.075
    /// The ring graphic is drawn 10% larger than the arena the fighters
    /// stand on. Missing this renders it tight, with the symbols sitting
    /// on the ring rather than inside it.
    static let ringImageFrac = 1.1
    /// Radius the fighters' own centres sit at.
    static let characterRadiusFrac = 0.5 - characterFrac / 2
    /// The outermost constants sit beyond the arena's own edge, so drawn
    /// at full size they overflow and clip. One factor across everything
    /// keeps the proportions exactly and brings them back inside.
    static let scale = 0.86

    /// Where a lineup slot sits, in degrees. Index 0 is the bottom of the
    /// arc and 3 the top, on both sides.
    static func angle(for position: Int, onLeft: Bool) -> Double {
        let along = (Double(position) / 3) * activeRange
        let normalized = onLeft ? along : activeRange - along + 180
        return 90 + bufferDeg + normalized
    }

    /// A ring-relative polar position inside a square box of side `size`.
    static func point(angleDeg: Double, radiusFrac: Double, in size: Double) -> CGPoint {
        let rad = angleDeg * .pi / 180
        let r = radiusFrac * scale * size
        return CGPoint(x: size / 2 + cos(rad) * r, y: size / 2 + sin(rad) * r)
    }

    /// A ring-relative length, in points.
    static func span(_ frac: Double, in size: Double) -> Double {
        frac * scale * size
    }
}

/// One character's marks, in the character's own square box.
struct RpfCharacterMarks {
    let minX: Double
    let minY: Double
    let size: Double
    /// Alternative drawings of a wound. There are more than any Sheet
    /// needs; a Night picks between them.
    let wounds: [[MarkStroke]]
    let ko: [MarkStroke]

    /// Which mark a given hit draws. The last point of health is always
    /// the KO; everything before it is a wound.
    func mark(forHit hit: Int, health: Int, woundOrder: [Int]) -> [MarkStroke] {
        if hit >= health - 1 || woundOrder.isEmpty { return ko }
        return wounds[woundOrder[hit % woundOrder.count]]
    }
}

/**
 Choosing between alternative drawings of the same mark.

 Joshua authors more wounds than a Sheet needs so repeat runs do not look
 identical. The choice has to be the same for every viewer and the same
 after a reconnect, so it cannot be random at render time -- it is hashed
 from a stable key instead, which keeps it out of the engine and out of
 the snapshot.

 That makes this the one function in the app that must agree with the
 web client bit for bit: a phone and a browser watching the same Night
 have to draw the same wound on the same fighter. So it reproduces
 `markVariant.ts` exactly, including the parts that only matter because
 of JavaScript -- the hash walks UTF-16 code units, as `charCodeAt` does,
 and multiplies with 32-bit wraparound, as `Math.imul` does.
 */
enum MarkVariant {
    /// FNV-1a over UTF-16 code units.
    static func hash(_ key: String) -> UInt32 {
        var h: UInt32 = 0x811c_9dc5
        for unit in key.utf16 {
            h ^= UInt32(unit)
            h = h &* 0x0100_0193
        }
        return h
    }

    /// A number from 0 to 1 that is always the same for the same key.
    static func jitter(_ key: String) -> Double {
        Double(hash(key) % 1000) / 999
    }

    /// A stable ordering of `count` options for `key`: Fisher-Yates
    /// driven by successive hashes, so a fighter taking several wounds in
    /// a Night draws a different one each time.
    static func order(_ key: String, count: Int) -> [Int] {
        var order = Array(0..<count)
        guard count > 1 else { return order }
        for i in stride(from: count - 1, to: 0, by: -1) {
            let j = Int(hash("\(key):\(i)") % UInt32(i + 1))
            order.swapAt(i, j)
        }
        return order
    }
}
