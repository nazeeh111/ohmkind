// Optional macOS pass for directly placed labels on the released SVGs.
// Measurement uses the actual fonts available on this machine. Board silkscreen
// and transformed lettering have a separate projection check.
import Foundation
import AppKit
import CoreText

struct Label {
    let left, right, base, size:Double
    let phrase:String
}
struct Finding:Encodable {
    let screen:String
    let reason:String
    let phrases:[String]
    let gap:Double
}
struct Result:Encodable {
    let files, labels:Int
    let messages:[Finding]
    let fonts:[String]
}
final class Sheet:NSObject,XMLParserDelegate {
    var name:String
    var width:Double = 0
    var height:Double = 0
    var items=[Label]()
    var issues=[Finding]()
    var group=[false]
    var attrs=[String:String]()
    var buffer=""
    var fonts=Set<String>()
    init(name:String){ self.name=name }
    func parser(_ parser:XMLParser, didStartElement tag:String, namespaceURI:String?, qualifiedName:String?, attributes a:[String:String]){
        if tag=="svg" { width=Double(a["width"]!)!; height=Double(a["height"]!)! }
        if tag=="g" { group.append(group.last! || a["transform"] != nil) }
        if tag=="text" && !group.last! && a["transform"]==nil {attrs=a; buffer=""}
    }
    func parser(_ parser:XMLParser,foundCharacters text:String){if !attrs.isEmpty{buffer+=text}}
    func parser(_ parser:XMLParser,didEndElement tag:String,namespaceURI:String?,qualifiedName:String?){
        if tag=="g" {_=group.popLast()}
        if tag != "text" || attrs.isEmpty {return}
        let a=attrs
        attrs.removeAll()
        guard let x=Double(a["x"] ?? ""),let y=Double(a["y"] ?? ""),let px=Double(a["font-size"] ?? ""), px>=12, !buffer.isEmpty else{return}
        let mono=a["font-family"]?.contains("Menlo") ?? false
        let weight=Int(a["font-weight"] ?? "") ?? 400
        let face=mono ? (weight>=600 ? "Menlo-Bold":"Menlo") : (weight>=600 ? "HelveticaNeue-Bold":weight>=500 ? "HelveticaNeue-Medium":"HelveticaNeue")
        let font=NSFont(name:face,size:px)!
        fonts.insert(font.fontName)
        let attributes:[NSAttributedString.Key:Any]=[.font:font]
        let line=CTLineCreateWithAttributedString(NSAttributedString(string:buffer,attributes:attributes))
        let spacing=Double(a["letter-spacing"] ?? "") ?? 0
        let w=CTLineGetTypographicBounds(line,nil,nil,nil)+Double(buffer.count-1)*spacing
        let left=x-(a["text-anchor"]=="middle" ? w/2:a["text-anchor"]=="end" ? w:0)
        let right=left+w
        let outside=min(left,width-right,y-px*0.78,height-y-px*0.19)
        if outside < -1 { issues.append(Finding(screen:name,reason:"bounds",phrases:[buffer],gap:outside)) }
        for prior in items where abs(y-prior.base)<min(px,prior.size)*0.48 {
            let gap=max(left,prior.left)-min(right,prior.right)
            if gap < -1.5 {issues.append(Finding(screen:name,reason:"overlap",phrases:[prior.phrase,buffer],gap:gap))}
        }
        items.append(Label(left:left,right:right,base:y,size:px,phrase:buffer))
    }
}
let base=URL(fileURLWithPath:CommandLine.arguments[1])
let sources=try FileManager.default.contentsOfDirectory(at:base,includingPropertiesForKeys:nil).filter{$0.pathExtension=="svg"}.sorted{$0.path<$1.path}
guard !sources.isEmpty else{fatalError("Empty views directory")}
var count=0,log=[Finding](),fonts=Set<String>()
for src in sources {
    try autoreleasepool {
        let viewer=Sheet(name:src.lastPathComponent)
        let xml=XMLParser(data:try Data(contentsOf:src))
        xml.shouldResolveExternalEntities=false
        xml.delegate=viewer
        guard xml.parse(), !viewer.items.isEmpty else {fatalError(src.lastPathComponent)}
        count+=viewer.items.count
        log+=viewer.issues
        fonts.formUnion(viewer.fonts)
    }
}
let encoder=JSONEncoder()
encoder.outputFormatting=[.sortedKeys,.prettyPrinted]
let result=Result(files:sources.count,labels:count,messages:log,fonts:fonts.sorted())
FileHandle.standardOutput.write(try encoder.encode(result))
if !log.isEmpty {exit(1)}
