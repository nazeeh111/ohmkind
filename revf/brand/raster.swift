// Native rasterization of trusted, locally generated launch frames and independent
// Image I/O readback of the completed animation. No access to media devices.
import Foundation
import AppKit
import ImageIO
import CoreGraphics

struct Shot: Decodable { let file:String; let ticks:Int }
struct Movie: Decodable { let width:Int; let height:Int; let fps:Int; let frames:[Shot] }
enum Issue: Error { case frame(String), dimensions, table, duration, mismatch(Int), unreadable }
let fm=FileManager.default
func pixels(_ img: CGImage, _ info:Movie) throws -> Data {
    let w=info.width,h=info.height
    guard img.width==w,img.height==h else {throw Issue.dimensions}
    let color=CGColorSpace(name:CGColorSpace.sRGB)!
    var bytes=Data(count:w*h*4)
    try bytes.withUnsafeMutableBytes { (p:UnsafeMutableRawBufferPointer) in
        let flags=CGImageAlphaInfo.premultipliedLast.rawValue | CGBitmapInfo.byteOrder32Big.rawValue
        guard let ctx=CGContext(data:p.baseAddress,width:w,height:h,bitsPerComponent:8,bytesPerRow:w*4,space:color,bitmapInfo:flags) else {throw Issue.dimensions}
        ctx.setBlendMode(.copy)
        ctx.draw(img,in:CGRect(x:0,y:0,width:w,height:h))
    }
    return bytes
}
func run(_ dir:URL,_ action:String,_ source:URL?) throws {
    let info=try JSONDecoder().decode(Movie.self,from:Data(contentsOf:dir.appendingPathComponent("movie.json")))
    guard info.width==1600 && info.height==900 && info.fps==24 && info.frames.count>=6 && info.frames.count<=696 else {throw Issue.table}
    guard info.frames.reduce(0,{$0+$1.ticks})==696 else {throw Issue.duration}
    var imageSource:CGImageSource?=nil
    if let url=source{
        guard let reader=CGImageSourceCreateWithURL(url as CFURL,nil),CGImageSourceGetCount(reader)==info.frames.count else {throw Issue.unreadable}
        imageSource=reader
    }
    for (index,shot) in info.frames.enumerated(){
        try autoreleasepool {
            guard shot.file.range(of:"^[a-z0-9-]+[.]svg$",options:.regularExpression) != nil && (1...240).contains(shot.ticks) else {throw Issue.frame(shot.file)}
            let svg=dir.appendingPathComponent(shot.file)
            let raw=svg.deletingPathExtension().appendingPathExtension("rgba")
            if action=="render" {
                guard let image=NSImage(contentsOf:svg),let data=image.tiffRepresentation,
                      let img=NSBitmapImageRep(data:data)?.cgImage else {throw Issue.frame(shot.file)}
                let rgba=try pixels(img,info)
                if fm.fileExists(atPath:raw.path){
                    guard try Data(contentsOf:raw)==rgba else {throw Issue.mismatch(index)}
                }else{try rgba.write(to:raw,options:.withoutOverwriting)}
            }else{
                guard let reader=imageSource,let img=CGImageSourceCreateImageAtIndex(reader,index,nil) else {throw Issue.frame(shot.file)}
                let rgba=try pixels(img,info)
                guard try Data(contentsOf:raw)==rgba else {throw Issue.mismatch(index)}
                if index==0 || index==info.frames.count-1 || info.frames[index-1].file.prefix(6) != shot.file.prefix(6) {
                    let png=NSBitmapImageRep(cgImage:img).representation(using:.png,properties:[:])!
                    try png.write(to:dir.appendingPathComponent("decoded-\(index).png"),options:.atomic)
                }
            }
        }
        if index%16==0{print(action,index+1,"of",info.frames.count);fflush(stdout)}
    }
    print(action,"complete for",info.frames.count,"frames.")
}
let args=CommandLine.arguments
guard args.count==3 && args[1]=="render" || args.count==4 && args[1]=="verify" else {exit(2)}
do{
    try run(URL(fileURLWithPath:args[2],isDirectory:true),args[1],args.count==4 ? URL(fileURLWithPath:args[3]):nil)
}catch{
    FileHandle.standardError.write(Data(("Frame verification failed. \(error)\n").utf8))
    exit(1)
}
