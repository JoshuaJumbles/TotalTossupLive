// Draws the Total Tossup app icon: one coin with both teams on it. The
// left half is the human's, plain and yellow; the right half is the
// demon's, horned and filled with the dots the game's demon figure has.
// Background, colours and cream accent match the Sheet Slicer, Bookshelf
// Poster and Unmazing icons, so the four sit together as a set.
//
// Usage: swift ios/scripts/make-app-icon.swift ios/TotalTossup/Assets.xcassets/AppIcon.appiconset/AppIcon.png

import CoreGraphics
import Foundation
import ImageIO
import UniformTypeIdentifiers

let size: CGFloat = 1024
let colorSpace = CGColorSpace(name: CGColorSpace.sRGB)!

typealias RGB = (r: CGFloat, g: CGFloat, b: CGFloat)

func rgb(_ hex: UInt32) -> RGB {
    (CGFloat((hex >> 16) & 0xFF) / 255, CGFloat((hex >> 8) & 0xFF) / 255, CGFloat(hex & 0xFF) / 255)
}

func color(_ c: RGB) -> CGColor {
    CGColor(colorSpace: colorSpace, components: [c.r, c.g, c.b, 1])!
}

let backgroundTop = rgb(0x3A1F5C)
let backgroundBottom = rgb(0x1E1438)
let purple = rgb(0x6B2D8F)
let magenta = rgb(0xC0358A)
let yellow = rgb(0xF9C74F)
let cream = rgb(0xFDF3D8)
let ink = rgb(0x1E1438)

// The look. The coin's place and size are in pixels of the 1024 icon;
// everything on the coin is in the coin's own units, where its radius is
// 1, its centre is the origin and y runs down.
let centre = CGPoint(x: 496, y: 566)
let radius: CGFloat = 300
/// Where the two halves meet, a little right of centre so that the horn
/// does not make the demon's side look the larger.
let split: CGFloat = 0.047
let humanEye = CGPoint(x: -0.44, y: -0.1)
let demonEye = CGPoint(x: 0.44, y: -0.1)
let eyeRadius: CGFloat = 0.133
/// The demon's dots: staggered rows, left out close to the eye.
let dotStep: CGFloat = 0.25
let dotRadius: CGFloat = 0.056
let dotsClearOfEye: CGFloat = 0.27

let context = CGContext(
    data: nil, width: Int(size), height: Int(size),
    bitsPerComponent: 8, bytesPerRow: 0, space: colorSpace,
    bitmapInfo: CGImageAlphaInfo.noneSkipLast.rawValue
)!

// Work in top-left coordinates.
context.translateBy(x: 0, y: size)
context.scaleBy(x: 1, y: -1)

// Background: deep purple, slightly darker towards the bottom.
let gradient = CGGradient(
    colorsSpace: colorSpace,
    colors: [color(backgroundTop), color(backgroundBottom)] as CFArray,
    locations: [0, 1]
)!
context.drawLinearGradient(gradient, start: .zero, end: CGPoint(x: 0, y: size), options: [])

/// From the coin's units to the icon's pixels.
let onCoin = CGAffineTransform(translationX: centre.x, y: centre.y).scaledBy(x: radius, y: radius)

func fill(_ path: CGPath, _ c: RGB) {
    context.setFillColor(color(c))
    context.addPath(path)
    context.fillPath()
}

func circle(_ c: CGPoint, _ r: CGFloat) -> CGPath {
    let p = CGMutablePath()
    p.addEllipse(in: CGRect(x: c.x - r, y: c.y - r, width: r * 2, height: r * 2), transform: onCoin)
    return p
}

/// A point on the coin's rim, or just inside it, at an angle.
func rim(_ degrees: CGFloat, _ reach: CGFloat = 1) -> CGPoint {
    CGPoint(x: cos(degrees * .pi / 180) * reach, y: sin(degrees * .pi / 180) * reach)
}

/// Draws inside one side of the coin only: left or right of the split.
func half(right: Bool, _ draw: () -> Void) {
    context.saveGState()
    context.addPath(circle(.zero, 1))
    context.clip()
    let side = CGMutablePath()
    side.addRect(
        right ? CGRect(x: split, y: -3, width: 3, height: 6) : CGRect(x: -3, y: -3, width: 3 - split, height: 6),
        transform: onCoin
    )
    context.addPath(side)
    context.clip()
    draw()
    context.restoreGState()
}

// The horn: a crescent rising from the demon's side of the rim. It is the
// demon's own colour and joined on, so the coin is one outline: round on
// one side, horned on the other.
let horn = CGMutablePath()
horn.move(to: rim(-20, 0.96), transform: onCoin)
horn.addQuadCurve(to: CGPoint(x: 0.68, y: -1.447), control: CGPoint(x: 1.447, y: -1.053), transform: onCoin)
horn.addQuadCurve(to: rim(-62, 0.96), control: CGPoint(x: 0.913, y: -1.053), transform: onCoin)
horn.closeSubpath()
fill(horn, magenta)

half(right: false) { fill(circle(.zero, 1), yellow) }
half(right: true) {
    fill(circle(.zero, 1), magenta)
    for row in -9...9 {
        for column in -5...5 {
            let dot = CGPoint(
                x: CGFloat(column) * dotStep + (row % 2 == 0 ? 0 : dotStep / 2),
                y: CGFloat(row) * dotStep / 2
            )
            if hypot(dot.x - demonEye.x, dot.y - demonEye.y) < dotsClearOfEye { continue }
            fill(circle(dot, dotRadius), purple)
        }
    }
}

fill(circle(humanEye, eyeRadius), ink)
fill(circle(demonEye, eyeRadius), cream)

let output = URL(fileURLWithPath: CommandLine.arguments.count > 1 ? CommandLine.arguments[1] : "AppIcon.png")
let destination = CGImageDestinationCreateWithURL(output as CFURL, UTType.png.identifier as CFString, 1, nil)!
CGImageDestinationAddImage(destination, context.makeImage()!, nil)
guard CGImageDestinationFinalize(destination) else { fatalError("Could not write \(output.path)") }
print("Wrote \(output.path)")
