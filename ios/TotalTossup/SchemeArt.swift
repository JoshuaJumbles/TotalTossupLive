import SwiftUI
import UIKit

/**
 Art that cannot be tinted, redrawn in the scheme's colours.

 Nearly all of the app's art is ink on nothing: a template, coloured as
 it is drawn. Rock Paper Flipper's is not. Its fighters, symbols and ring
 are pictures with their own white and grey painted in, so tinting one
 would fill it to a silhouette.

 Those are recoloured by how light each pixel is instead: what was black
 becomes the scheme's ink, what was white becomes its paper, and a grey
 lands between the two. In Classic that is the picture unchanged, so it
 is not done at all.

 Done once a picture a scheme and kept, since a fighter is drawn every
 frame while a blow lands.
 */
enum SchemeArt {
    private static var cache: [String: UIImage] = [:]

    static func image(_ name: String) -> Image {
        let scheme = Palette.scheme
        guard scheme != .classic else { return Image(name) }

        let key = "\(scheme.name)/\(name)"
        if let done = cache[key] { return Image(uiImage: done) }
        guard let source = UIImage(named: name), let redrawn = recolour(source, in: scheme) else {
            return Image(name)
        }
        cache[key] = redrawn
        return Image(uiImage: redrawn)
    }

    private static func recolour(_ image: UIImage, in scheme: Scheme) -> UIImage? {
        guard let source = image.cgImage else { return nil }
        let width = source.width
        let height = source.height
        guard let context = CGContext(
            data: nil,
            width: width,
            height: height,
            bitsPerComponent: 8,
            bytesPerRow: width * 4,
            space: CGColorSpace(name: CGColorSpace.sRGB)!,
            bitmapInfo: CGImageAlphaInfo.premultipliedLast.rawValue
        ), let data = context.data else { return nil }

        context.draw(source, in: CGRect(x: 0, y: 0, width: width, height: height))

        let ink = components(of: scheme.fg)
        let paper = components(of: scheme.bg)
        let pixels = data.bindMemory(to: UInt8.self, capacity: width * height * 4)

        for i in stride(from: 0, to: width * height * 4, by: 4) {
            let alpha = Double(pixels[i + 3]) / 255
            guard alpha > 0 else { continue }
            // The stored colour is already multiplied by its alpha.
            let r = Double(pixels[i]) / 255 / alpha
            let g = Double(pixels[i + 1]) / 255 / alpha
            let b = Double(pixels[i + 2]) / 255 / alpha
            let light = min(1, 0.2126 * r + 0.7152 * g + 0.0722 * b)
            for c in 0..<3 {
                let value = ink[c] + (paper[c] - ink[c]) * light
                pixels[i + c] = UInt8((value * alpha * 255).rounded())
            }
        }

        guard let result = context.makeImage() else { return nil }
        return UIImage(cgImage: result, scale: image.scale, orientation: image.imageOrientation)
    }

    private static func components(of colour: Color) -> [Double] {
        var r: CGFloat = 0
        var g: CGFloat = 0
        var b: CGFloat = 0
        var a: CGFloat = 0
        UIColor(colour).getRed(&r, green: &g, blue: &b, alpha: &a)
        return [Double(r), Double(g), Double(b)]
    }
}
