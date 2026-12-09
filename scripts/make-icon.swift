// Draws Vigil's app icon (a sun over a closed MacBook, on a night sky) into an .iconset.
// Usage: swift scripts/make-icon.swift OUT.iconset   then   iconutil -c icns OUT.iconset
import AppKit

let out = URL(fileURLWithPath: CommandLine.arguments.count > 1 ? CommandLine.arguments[1] : "Vigil.iconset")

func color(_ hex: UInt32, _ alpha: CGFloat = 1) -> NSColor {
    NSColor(srgbRed: CGFloat((hex >> 16) & 0xFF) / 255, green: CGFloat((hex >> 8) & 0xFF) / 255,
            blue: CGFloat(hex & 0xFF) / 255, alpha: alpha)
}

/// macOS icon body: the 824-point grid square of a 1024 canvas with continuous ("squircle")
/// corners, built from the well-known cubic approximation of Apple's corner curve.
func squircle(_ rect: NSRect = NSRect(x: 100, y: 100, width: 824, height: 824), radius r: CGFloat = 185.4) -> NSBezierPath {
    // One corner in units of r: x runs back along the edge we arrive on, y along the edge we leave on.
    typealias P = (x: CGFloat, y: CGFloat)
    let segments: [(c1: P?, c2: P?, to: P)] = [
        ((1.08849323, 0), (0.86840689, 0), (0.66993427, 0.06549600)),
        (nil, nil, (0.63149399, 0.07491100)),
        ((0.37282392, 0.16905899), (0.16905899, 0.37282392), (0.07491100, 0.63149399)),
        (nil, nil, (0.06549600, 0.66993427)),
        ((0, 0.86840689), (0, 1.08849323), (0, 1.52866483)),
    ]
    let corners: [(P) -> NSPoint] = [
        { NSPoint(x: rect.maxX - $0.x * r, y: rect.minY + $0.y * r) }, // bottom right
        { NSPoint(x: rect.maxX - $0.y * r, y: rect.maxY - $0.x * r) }, // top right
        { NSPoint(x: rect.minX + $0.x * r, y: rect.maxY - $0.y * r) }, // top left
        { NSPoint(x: rect.minX + $0.y * r, y: rect.minY + $0.x * r) }, // bottom left
    ]
    let path = NSBezierPath()
    path.move(to: corners[3]((0, 1.52866483)))
    for map in corners {
        path.line(to: map((1.52866483, 0)))
        for s in segments {
            if let c1 = s.c1, let c2 = s.c2 {
                path.curve(to: map(s.to), controlPoint1: map(c1), controlPoint2: map(c2))
            } else {
                path.line(to: map(s.to))
            }
        }
    }
    path.close()
    return path
}

func capsule(_ rect: NSRect) -> NSBezierPath {
    let r = min(rect.width, rect.height) / 2
    return NSBezierPath(roundedRect: rect, xRadius: r, yRadius: r)
}

func polygon(_ points: [NSPoint]) -> NSBezierPath {
    let path = NSBezierPath()
    path.move(to: points[0])
    for p in points.dropFirst() { path.line(to: p) }
    path.close()
    return path
}

func polyline(_ points: [NSPoint]) -> NSBezierPath {
    let path = NSBezierPath()
    path.move(to: points[0])
    for p in points.dropFirst() { path.line(to: p) }
    return path
}

func lowered(_ points: [NSPoint], by dy: CGFloat) -> [NSPoint] { points.map { NSPoint(x: $0.x, y: $0.y - dy) } }

/// A closed MacBook seen from the front and a little above. The lid's top is a rounded rectangle in its
/// own plane, projected with a slight perspective: the far edge looks narrower and the corners
/// foreshorten the way a real lid's do. Under its near side are two thin front faces, the lid's edge
/// and the base, with the thumb notch where they meet.
struct Laptop {
    let cx: CGFloat = 512
    let farY: CGFloat = 466, nearY: CGFloat = 320                          // the lid's far and near edges
    let width: CGFloat = 648, depth: CGFloat = 450, radius: CGFloat = 46   // the lid in its own plane
    let farScale: CGFloat = 0.86                                           // the far edge's apparent width
    let lidEdge: CGFloat = 15, baseEdge: CGFloat = 21

    /// A point on the lid (u across from the middle, v from the far edge toward you) on the canvas.
    func project(_ u: CGFloat, _ v: CGFloat) -> NSPoint {
        let t = v / depth
        return NSPoint(x: cx + u * (farScale + (1 - farScale) * t), y: farY + (nearY - farY) * t)
    }

    /// One rounded corner, from one angle to another (degrees; 90 points toward you).
    func corner(_ u: CGFloat, _ v: CGFloat, _ from: CGFloat, _ to: CGFloat) -> [NSPoint] {
        (0...20).map { i in
            let a = (from + (to - from) * CGFloat(i) / 20) * .pi / 180
            return project(u + radius * cos(a), v + radius * sin(a))
        }
    }

    /// The near side of the lid's outline, from its right end round to its left end.
    var nearSide: [NSPoint] {
        let w = width / 2, r = radius
        return corner(w - r, depth - r, 0, 90) + corner(-w + r, depth - r, 90, 180)
    }

    var outline: [NSPoint] {
        let w = width / 2, r = radius
        return corner(-w + r, r, 180, 270) + corner(w - r, r, 270, 360) + nearSide
    }

    func draw() {
        // A soft shadow on the ground.
        NSGraphicsContext.saveGraphicsState()
        let squash = NSAffineTransform()
        squash.translateX(by: cx, yBy: nearY - lidEdge - baseEdge - 2)
        squash.scaleX(by: 1, yBy: 0.075)
        squash.concat()
        NSGradient(colors: [color(0x000000, 0.65), color(0x000000, 0)], atLocations: [0, 1], colorSpace: .sRGB)!
            .draw(fromCenter: .zero, radius: 0, toCenter: .zero, radius: 420, options: [])
        NSGraphicsContext.restoreGraphicsState()

        // The base's front face, then the lid's front edge above it.
        let seam = lowered(nearSide, by: lidEdge)
        NSGradient(colors: [color(0x5F677C), color(0x8E97AA), color(0xA9B1C1)], atLocations: [0, 0.6, 1], colorSpace: .sRGB)!
            .draw(in: polygon(seam + lowered(nearSide, by: lidEdge + baseEdge).reversed()), angle: 90)
        NSGradient(colors: [color(0xA4ACBD), color(0xD9DEE8)], atLocations: [0, 1], colorSpace: .sRGB)!
            .draw(in: polygon(nearSide + seam.reversed()), angle: 90)
        let seamLine = polyline(seam)
        seamLine.lineWidth = 2.5
        color(0x2E3446, 0.7).setStroke()
        seamLine.stroke()

        // The thumb notch: a shallow scoop in the base's top edge, under the middle of the lid.
        let sy = nearY - lidEdge
        let notch = NSBezierPath()
        notch.move(to: NSPoint(x: cx - 64, y: sy))
        notch.curve(to: NSPoint(x: cx + 64, y: sy), controlPoint1: NSPoint(x: cx - 34, y: sy - 17),
                    controlPoint2: NSPoint(x: cx + 34, y: sy - 17))
        notch.close()
        NSGradient(colors: [color(0x4B5368), color(0x262B3A)], atLocations: [0, 1], colorSpace: .sRGB)!.draw(in: notch, angle: 90)
        let lip = NSBezierPath()
        lip.move(to: NSPoint(x: cx - 60, y: sy - 1.5))
        lip.curve(to: NSPoint(x: cx + 60, y: sy - 1.5), controlPoint1: NSPoint(x: cx - 32, y: sy - 17),
                  controlPoint2: NSPoint(x: cx + 32, y: sy - 17))
        lip.lineWidth = 2
        color(0xC9CFDB, 0.55).setStroke()
        lip.stroke()

        // The lid's top: aluminium, warmed toward the far edge by the sun behind it.
        let top = polygon(outline)
        NSGradient(colors: [color(0xB7BFCE), color(0xD9DEE8), color(0xF1EEEA), color(0xFFE6BF)],
                   atLocations: [0, 0.4, 0.8, 1], colorSpace: .sRGB)!.draw(in: top, angle: 90)
        NSGraphicsContext.saveGraphicsState()
        top.addClip()
        let glare = NSAffineTransform()
        glare.translateX(by: cx, yBy: farY)
        glare.scaleX(by: 1, yBy: 0.42)
        glare.concat()
        NSGradient(colors: [color(0xFFE2A8, 0.75), color(0xFFE2A8, 0)], atLocations: [0, 1], colorSpace: .sRGB)!
            .draw(fromCenter: .zero, radius: 0, toCenter: .zero, radius: 340, options: [])
        NSGraphicsContext.restoreGraphicsState()

        // A bright rim where the sun catches the far edge, and a crisp edge on the near side.
        let w = width / 2 - radius
        let a = project(-w, 0), b = project(w, 0)
        NSGradient(colors: [color(0xFFD7A0, 0), color(0xFFF3DC, 1), color(0xFFD7A0, 0)], atLocations: [0, 0.5, 1],
                   colorSpace: .sRGB)!.draw(in: NSRect(x: a.x, y: a.y - 2, width: b.x - a.x, height: 4), angle: 0)
        let edge = polyline(nearSide)
        edge.lineWidth = 2
        color(0xFFFFFF, 0.6).setStroke()
        edge.stroke()
    }
}

func drawIcon() {
    let body = squircle()

    // Soft drop shadow under the body, as in Apple's icon template.
    NSGraphicsContext.saveGraphicsState()
    let shadow = NSShadow()
    shadow.shadowColor = color(0x000000, 0.35)
    shadow.shadowBlurRadius = 24
    shadow.shadowOffset = NSSize(width: 0, height: -10)
    shadow.set()
    color(0x0E1030).setFill()
    body.fill()
    NSGraphicsContext.restoreGraphicsState()

    NSGraphicsContext.saveGraphicsState()
    body.addClip()

    // Night sky, with a warm dawn glow rising from behind the laptop.
    NSGradient(colors: [color(0x0B0D2A), color(0x1B1F55), color(0x343B8F)], atLocations: [0, 0.55, 1],
               colorSpace: .sRGB)!.draw(in: NSRect(x: 0, y: 0, width: 1024, height: 1024), angle: 90)
    NSGradient(colors: [color(0xFF9F43, 0.55), color(0xFF7A3D, 0.18), color(0xFF7A3D, 0)], atLocations: [0, 0.5, 1],
               colorSpace: .sRGB)!.draw(fromCenter: NSPoint(x: 512, y: 440), radius: 0,
                                         toCenter: NSPoint(x: 512, y: 440), radius: 500, options: [])

    // A few stars.
    for (x, y, r, a) in [(292.0, 812.0, 7.0, 0.85), (236.0, 690.0, 4.5, 0.6), (372.0, 884.0, 4.0, 0.55),
                         (760.0, 858.0, 6.0, 0.8), (836.0, 716.0, 4.5, 0.6), (668.0, 900.0, 3.5, 0.5)] {
        color(0xFFFFFF, a).setFill()
        NSBezierPath(ovalIn: NSRect(x: x - r, y: y - r, width: r * 2, height: r * 2)).fill()
    }

    // The sun, rising from behind the laptop: a glow, eight rays, and a disk. The laptop, drawn
    // next, hides its lower part.
    let sun = NSPoint(x: 512, y: 528)
    NSGraphicsContext.saveGraphicsState()
    NSBezierPath(rect: NSRect(x: 0, y: 330, width: 1024, height: 694)).addClip() // nothing peeks out below the laptop
    NSGradient(colors: [color(0xFFD15C, 0.6), color(0xFFB238, 0)], atLocations: [0, 1], colorSpace: .sRGB)!
        .draw(fromCenter: sun, radius: 120, toCenter: sun, radius: 330, options: [])
    for i in 0..<8 {
        NSGraphicsContext.saveGraphicsState()
        let t = NSAffineTransform()
        t.translateX(by: sun.x, yBy: sun.y)
        t.rotate(byDegrees: CGFloat(i) * 45)
        t.concat()
        let ray = capsule(NSRect(x: -22, y: 172, width: 44, height: 78))
        NSGradient(colors: [color(0xFFE07A), color(0xFFB627)], atLocations: [0, 1], colorSpace: .sRGB)!
            .draw(in: ray, angle: 90)
        NSGraphicsContext.restoreGraphicsState()
    }
    let disk = NSBezierPath(ovalIn: NSRect(x: sun.x - 132, y: sun.y - 132, width: 264, height: 264))
    NSGradient(colors: [color(0xFFF8D2), color(0xFFD14D), color(0xFFA41C)], atLocations: [0, 0.45, 1],
               colorSpace: .sRGB)!.draw(in: disk, relativeCenterPosition: NSPoint(x: -0.3, y: 0.35))
    NSGraphicsContext.restoreGraphicsState()

    Laptop().draw()

    // Glass: a soft light from the top and a thin bright rim.
    NSGradient(colors: [color(0xFFFFFF, 0.14), color(0xFFFFFF, 0)], atLocations: [0, 1], colorSpace: .sRGB)!
        .draw(in: NSRect(x: 100, y: 560, width: 824, height: 364), angle: -90)
    NSGraphicsContext.restoreGraphicsState()
    color(0xFFFFFF, 0.16).setStroke()
    body.lineWidth = 3
    body.stroke()
}

func png(pixels: Int) -> Data {
    let rep = NSBitmapImageRep(bitmapDataPlanes: nil, pixelsWide: pixels, pixelsHigh: pixels, bitsPerSample: 8,
                               samplesPerPixel: 4, hasAlpha: true, isPlanar: false, colorSpaceName: .deviceRGB,
                               bytesPerRow: 0, bitsPerPixel: 0)!
    rep.size = NSSize(width: pixels, height: pixels)
    NSGraphicsContext.saveGraphicsState()
    NSGraphicsContext.current = NSGraphicsContext(bitmapImageRep: rep)
    NSGraphicsContext.current?.imageInterpolation = .high
    let scale = CGFloat(pixels) / 1024
    let t = NSAffineTransform()
    t.scale(by: scale)
    t.concat()
    drawIcon()
    NSGraphicsContext.restoreGraphicsState()
    return rep.representation(using: .png, properties: [:])!
}

try FileManager.default.createDirectory(at: out, withIntermediateDirectories: true)
for points in [16, 32, 128, 256, 512] {
    try png(pixels: points).write(to: out.appendingPathComponent("icon_\(points)x\(points).png"))
    try png(pixels: points * 2).write(to: out.appendingPathComponent("icon_\(points)x\(points)@2x.png"))
}
print("wrote \(out.path)")
