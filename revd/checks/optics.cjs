const a=require('./runtime.cjs'),A=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path')
let count=0,out=[]
for(let corners of [[[80,70],[579,70],[579,331],[80,331]],[[51,62],[607,49],[565,326],[73,391]],[[88,22],[531,65],[630,397],[59,411]]]){
 const width=666,height=450
 const centers=a.cameraCorners(corners,width,height)
 const blank=new Uint8Array(width*height).fill(88)
 const ref=a.measurePixels({data:blank,width,height},centers)
 for(let h of a.sockets){
    const c=a.startOptical(),[x,y]=centers[h],p=blank.slice()
    for(let j=-3;j<=3;j++)for(let i=-3;i<=3;i++)p[x+i+(y+j)*width]=186+i+j
    const dark=a.cameraDelta(ref,ref),occupied=a.cameraDelta(ref,a.measurePixels({data:p,width,height},centers))
    for(let t of [0,50,100])a.cameraTick(c,dark,t)
    for(let t of [150,200]){a.cameraTick(c,occupied,t);A(c.stale)}
    a.cameraTick(c,occupied,250)
    A.equal(c.selection,h);A.deepEqual(Object.keys(c.state.occupied),[h]);A(!c.stale)
    c.mapping['R1.1']=h
    for(let t of [300,350,400])a.cameraTick(c,dark,t)
    A(!c.stale);A(!Object.keys(c.mapping).length);A.equal(c.transitions.at(-1).left[0],h)
    count+=2
    out.push({h,corners,events:c.transitions})
 }
}
A.throws(()=>a.cameraCorners([[60,50],[61,51],[61,53],[59,53]],80,80))
A.throws(()=>a.cameraDelta(Array(60).fill([60]),Array(60).fill([100])))
const s=a.initial();a.handle(s,'go:camera');a.handle(s,'camera-demo')
A.equal(s.camera.selection,'D7')
a.handle(s,'confirm-lead');A.equal(s.camera.mapping['C1.1'],'D7')
const record=a.cameraRecord(s);const next=a.initial();a.inspectOptical(next,record)
A(!next.w.report&&!next.w.placed['C1.1'])
a.handle(next,'camera-twin')
A.equal(next.w.report.finding,'unknown');A.equal(next.w.report.graph.status['C1.1'].state,'unknown');A(next.w.readOnly)
A.equal(next.w.placed['C1.1'],'D7')
A.equal(a.restoreD(a.exportD(next)).w.report.finding,'unknown')
A.throws(()=>a.inspectOptical(next,{...record,mapping:{'C1.1':'B9'}}))
const c=s.camera
a.cameraTick(c,Array(60).fill(0),500)
A(c.stale&&!Object.keys(c.mapping).length)
A.throws(()=>a.cameraRecord(s))
A.throws(()=>a.cameraTick(c,Array(60).fill(NaN),550))
for(let i=0;i<3;i++)a.cameraTick(c,Array(60).fill(1),650+i*50)
A(c.stale&&!c.state)
A(!s.w.report)
fs.writeFileSync(path.join(__dirname,'../data/vision.json'),JSON.stringify({test:'generated 7x7 patches at registered 60 sites',changes:count,first_to_decision_ms:100,at_20hz_upper_ms:150,trials:out})+'\n')
console.log(count,'synthetic optical changes across three projections. Labels, glare, occlusion, stale frames and position-only snapshot passed.')
