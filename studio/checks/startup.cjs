'use strict'
// Inspect the actual HTML boundary and exercise a scene before, during and
// after loading. No timing or browser speed is inferred from byte positions.
const A=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path')
const read=name=>fs.readFileSync(path.join(__dirname,'../..',name),'utf8')
const html=read('docs/index.html'),body=html.split('<script>')[1].split('</script>')[0]
const bank=html.split('<script type="application/json" id="benchguide-illustrations">')[1].split('</script>')[0]
const payload=JSON.parse(bank),parent=JSON.parse(read('Ohmkind.html').match(/^const photosF=(.*)$/m)[1])
// Compare the packed data to the unmodified numeric and string values.
const sourceKit=JSON.parse(read('Ohmkind.html').match(/^const KIT=([^\n]+);$/m)[1])
const packedKit=new Function('return '+body.match(/^const KIT=([^\n]+);$/m)[1])()
A.deepEqual(packedKit,sourceKit)
for(const key of ['recordingsE','draftReceiverF','caseStartF']){
 const data=src=>src.split('\n').find(l=>l.startsWith('const '+key+'=')).split('=').slice(1).join('=').replace(/;$/,'')
 A.deepEqual(new Function('return '+data(body))(),JSON.parse(data(read('Ohmkind.html'))))
}
const coreBytes=Buffer.byteLength(html.slice(0,html.indexOf('</script>')+'</script>'.length))
A(coreBytes<2_000_000)
A(html.indexOf('id="bg-boot"')<html.indexOf('<script>'))
A.equal(Object.keys(payload).length,181)
A(!body.includes('data:image/jpeg;base64,/9j/'))
const rack=[],doc={readyState:'loading',
 getElementById(id){
    if(id==='ohm-photo-defs')return {appendChild:element=>rack.push(element)}
    if(id==='benchguide-illustrations')return {textContent:bank,remove(){doc.read=true}}
 },
 addEventListener(name,fn){A.equal(name,'DOMContentLoaded');doc.done=fn},
 createElementNS(){return {setAttribute(k,v){this[k]=v},setAttributeNS(ns,k,v){this[k]=v},addEventListener(){}}}
}
const p=new Function('window','document',body.replace(/\nmountD\(\)\s*$/,'')+
  '\nreturn {beginArtworkBG,photoF,photosF,Canvas} ')({SVGUseElement:class{}},doc)
p.beginArtworkBG(()=>{throw Error('A supported browser should not repaint the workspace')})
const show=k=>{const g=new p.Canvas(500);p.photoF(g,k,0,0,200,250);A(g.body.includes('#ohm-sample-'+k))}
show('soil0');show('soil0')
A.equal(rack.length,0)
doc.done()
A(doc.read);A.equal(rack.length,1)
show('soil0');A.equal(rack.length,1)
show('flag1');A.equal(rack.length,2)
A.equal(rack[0]['xlink:href'],parent.soil0.data)
for(const [key,item] of Object.entries(parent)){
 A.equal(p.photosF[key].data,item.data)
 A.deepEqual(p.photosF[key].crop,item.crop)
}
const a=require('../api.cjs')
a.loadIllustrations()
const u=a.DockBG.fresh(a.start())
a.DockBG.action(u,'page:Simulate')
A.match(a.DockBG.render(u),/data:image\/jpeg;base64,/)
console.log(JSON.stringify({coreBytes,offlineBytes:Buffer.byteLength(html),unchangedImages:181,requestedImages:rack.length}))
