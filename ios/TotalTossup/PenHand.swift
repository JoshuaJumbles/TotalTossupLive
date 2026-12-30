import SwiftUI

/**
 The hand that draws what a round did, with its nib on the end of the ink.

 One hand, at one size whatever it is drawing: a share of the Sheet's
 width, the same as on the web (web/src/components/DrawingHand.tsx). Laid
 over the Sheet last, since it covers whatever it passes.

 A Sheet that puts one over its scene needs that scene above what follows
 it on the page, with `zIndex`: the hand hangs well below the nib.
 */
struct PenHand: View {
    /// Nil when nothing is being drawn.
    let route: PenRoute?
    /// The rect, in the route's own units, that this view covers.
    let space: CGRect
    /// How far through the route the pen is, 0 to 1.
    let progress: Double
    /// How long the whole route takes.
    let duration: TimeInterval
    /// Whose crayon.
    let side: Side
    /// The Sheet's width in points, where this view covers less of it.
    var sheetWidth: Double?

    private static let widthShare = 0.15
    /// Where the crayon's nib is in the hand art, measured off it.
    private static let nib = UnitPoint(x: 0.855, y: 0.29)

    var body: some View {
        GeometryReader { geo in
            if progress > 0, progress < 1, let pose = route?.pose(at: progress, duration: duration) {
                let width = (sheetWidth ?? geo.size.width) * Self.widthShare
                let x = (pose.point.x - space.minX) / space.width * geo.size.width
                let y = (pose.point.y - space.minY) / space.height * geo.size.height

                // A solid hand, its line art, and the crayon on top so it
                // reads as held.
                ZStack {
                    Image("drawing-hand-fill").resizable()
                        .renderingMode(.template)
                        .foregroundStyle(Palette.bg)
                    Image("drawing-hand-lines").resizable()
                        .renderingMode(.template)
                        .foregroundStyle(Palette.fg)
                    // The art only exists in blue.
                    Image("drawing-hand-crayon").resizable()
                        .hueRotation(.degrees(side == .demons ? 145 : 0))
                }
                .frame(width: width, height: width)
                // Faded as one thing, not as three see-through layers.
                .compositingGroup()
                .opacity(pose.opacity)
                .rotationEffect(.degrees(pose.tilt), anchor: Self.nib)
                .offset(x: x - Self.nib.x * width, y: y - Self.nib.y * width)
            }
        }
        .allowsHitTesting(false)
        .accessibilityHidden(true)
    }
}
