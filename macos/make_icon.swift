import Cocoa

let outIcnsPath = CommandLine.arguments.dropFirst().first ?? "AppIcon.icns"

func renderPNG(size: Int) -> Data? {
  let s = CGFloat(size)
  let rep = NSBitmapImageRep(
    bitmapDataPlanes: nil,
    pixelsWide: size,
    pixelsHigh: size,
    bitsPerSample: 8,
    samplesPerPixel: 4,
    hasAlpha: true,
    isPlanar: false,
    colorSpaceName: .deviceRGB,
    bytesPerRow: 0,
    bitsPerPixel: 0
  )!
  rep.size = NSSize(width: s, height: s)

  NSGraphicsContext.saveGraphicsState()
  NSGraphicsContext.current = NSGraphicsContext(bitmapImageRep: rep)

  // Rounded macOS icon squircle background (#0A0A0D)
  let inset = s * 0.06
  let rect = NSRect(x: inset, y: inset, width: s - inset * 2, height: s - inset * 2)
  let path = NSBezierPath(roundedRect: rect, xRadius: s * 0.21, yRadius: s * 0.21)
  NSColor(calibratedRed: 0.039, green: 0.039, blue: 0.055, alpha: 1.0).setFill()
  path.fill()

  // Subtle top-right lime glow
  let glow = NSGradient(
    starting: NSColor(calibratedRed: 0.72, green: 1.0, blue: 0.0, alpha: 0.22),
    ending: NSColor(calibratedRed: 0.72, green: 1.0, blue: 0.0, alpha: 0.0)
  )
  glow?.draw(fromCenter: NSPoint(x: s * 0.72, y: s * 0.72), radius: 0, toCenter: NSPoint(x: s * 0.5, y: s * 0.5), radius: s * 0.55, options: [])

  // Bold lime vinyl/disc ring
  let ringSize = s * 0.54
  let ringRect = NSRect(x: (s - ringSize) / 2, y: (s - ringSize) / 2, width: ringSize, height: ringSize)
  let ring = NSBezierPath(ovalIn: ringRect)
  NSColor(calibratedRed: 0.722, green: 1.0, blue: 0.0, alpha: 1.0).setFill()
  ring.fill()

  // Inner dark spindle hole
  let innerSize = s * 0.16
  let innerRect = NSRect(x: (s - innerSize) / 2, y: (s - innerSize) / 2, width: innerSize, height: innerSize)
  let inner = NSBezierPath(ovalIn: innerRect)
  NSColor(calibratedRed: 0.039, green: 0.039, blue: 0.055, alpha: 1.0).setFill()
  inner.fill()

  // Kinetic bar accent
  let barW = s * 0.28
  let barH = s * 0.06
  let barRect = NSRect(x: s * 0.36, y: s * 0.15, width: barW, height: barH)
  let bar = NSBezierPath(roundedRect: barRect, xRadius: barH / 2, yRadius: barH / 2)
  NSColor(calibratedWhite: 1.0, alpha: 0.92).setFill()
  bar.fill()

  NSGraphicsContext.restoreGraphicsState()

  return rep.representation(using: .png, properties: [:])
}

func appendUInt32BE(_ data: inout Data, _ value: UInt32) {
  var be = value.bigEndian
  withUnsafeBytes(of: &be) { data.append(contentsOf: $0) }
}

let chunks: [(String, Int)] = [
  ("icp4", 16),
  ("ic11", 32),
  ("icp5", 32),
  ("ic12", 64),
  ("ic07", 128),
  ("ic13", 256),
  ("ic08", 256),
  ("ic14", 512),
  ("ic09", 512),
  ("ic10", 1024),
]

var body = Data()
for (tag, px) in chunks {
  if let png = renderPNG(size: px) {
    body.append(Data(tag.utf8))
    appendUInt32BE(&body, UInt32(8 + png.count))
    body.append(png)
  }
}

var icns = Data("icns".utf8)
appendUInt32BE(&icns, UInt32(8 + body.count))
icns.append(body)

try icns.write(to: URL(fileURLWithPath: outIcnsPath))

