import Foundation
import AppKit
for src in CommandLine.arguments.dropFirst() {
  let url = URL(fileURLWithPath:src)
  guard let img = NSImage(contentsOf:url),let bytes=img.tiffRepresentation,
    let bitmap=NSBitmapImageRep(data:bytes), let png=bitmap.representation(using:.png,properties:[:]) else { fatalError("SVG load failed") }
  try png.write(to:URL(fileURLWithPath:src+".png"))
}
