import CoreGraphics
import Foundation
import ImageIO
import UniformTypeIdentifiers

let args = CommandLine.arguments
let outPath = args.count > 1 ? args[1] : "AppIcon-1024.png"

let size = 1024
let colorSpace = CGColorSpaceCreateDeviceRGB()
guard let ctx = CGContext(
  data: nil,
  width: size,
  height: size,
  bitsPerComponent: 8,
  bytesPerRow: size * 4,
  space: colorSpace,
  bitmapInfo: CGImageAlphaInfo.premultipliedLast.rawValue
) else {
  fatalError("Failed to allocate CGContext")
}

// Dark studio background
ctx.setFillColor(red: 0.035, green: 0.035, blue: 0.055, alpha: 1.0)
ctx.fill(CGRect(x: 0, y: 0, width: size, height: size))

// Neon acid-lime orbital glow ring
ctx.setStrokeColor(red: 0.72, green: 1.0, blue: 0.0, alpha: 0.92)
ctx.setLineWidth(44)
ctx.strokeEllipse(in: CGRect(x: 150, y: 150, width: 724, height: 724))

// Electric cyan inner accent arc
ctx.setStrokeColor(red: 0.0, green: 0.94, blue: 1.0, alpha: 0.85)
ctx.setLineWidth(20)
ctx.strokeEllipse(in: CGRect(x: 240, y: 240, width: 544, height: 544))

// Kinetic equalizer bars in center
let barHeights: [CGFloat] = [190, 340, 260, 380, 220]
let barWidth: CGFloat = 52
let gap: CGFloat = 30
let totalW = CGFloat(barHeights.count) * barWidth + CGFloat(barHeights.count - 1) * gap
let startX = (CGFloat(size) - totalW) / 2.0

for (idx, h) in barHeights.enumerated() {
  let x = startX + CGFloat(idx) * (barWidth + gap)
  let y = (CGFloat(size) - h) / 2.0
  let rect = CGRect(x: x, y: y, width: barWidth, height: h)
  let path = CGPath(roundedRect: rect, cornerWidth: barWidth / 2, cornerHeight: barWidth / 2, transform: nil)
  ctx.addPath(path)
  if idx % 2 == 0 {
    ctx.setFillColor(red: 0.72, green: 1.0, blue: 0.0, alpha: 1.0)
  } else {
    ctx.setFillColor(red: 1.0, green: 1.0, blue: 1.0, alpha: 0.96)
  }
  ctx.fillPath()
}

guard let img = ctx.makeImage(),
      let dest = CGImageDestinationCreateWithURL(
        URL(fileURLWithPath: outPath) as CFURL,
        UTType.png.identifier as CFString,
        1,
        nil
      ) else {
  fatalError("Failed to write PNG")
}
CGImageDestinationAddImage(dest, img, nil)
CGImageDestinationFinalize(dest)
