const a=require('../index.cjs'),A=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path')
const s=a.initial()
a.action(s,'match-demo')
A.equal(s.w.report.finding,'healthy');A(s.w.report.assignment)
A.equal(s.w.report.assignment.labels.P4,'R1')
A.equal(a.restoreD(a.exportD(s)).w.report.finding,'healthy')
const deck=a.observedDeck(s.w)
A(deck.includes('R1 N')&&deck.includes('C2 N')&&deck.includes('V1 N'))
A(!deck.includes(' out '))
const measured=a.parseBench(deck,'Observed')
A.equal(measured.parts.length,5)
fs.writeFileSync(path.join(__dirname,'../examples/anonymous.json'),a.downloadData(s,'survey').body+'\n')
fs.writeFileSync(path.join(__dirname,'../examples/reconstructed.cir'),deck)
let claims=0,refused=0
for(let d of ['passive','active','multistage','highpass','sensor','divider'].map(id=>a.projectD(id).d)){
 const w=a.exercise(d)
 for(let n=0;n<5;n++){
    const raw=a.makeRawD(w),nav={}
    raw.anonymous=true
    raw.bodies.forEach((b,i)=>{const id='P'+((i+n)%raw.bodies.length);nav[id]=b.ref;b.ref=id})
    raw.bodies.reverse()
    raw.capture.binding=a.bindingD(d,raw)
    const {r}=a.diagnosisD(d,raw)
    if(r.finding==='unknown'){refused++;continue}
    A.equal(r.finding,'healthy',d.name);A.deepEqual(r.assignment.labels,nav);claims++
 }
}
const d=a.parseBench('V1 in 0 1\nR1 in out 5k\nR2 out 0 10k\nR3 out 0 10k','Parallel')
const w=a.exercise(d),raw=a.makeRawD(w)
raw.anonymous=true;raw.bodies.forEach((p,i)=>p.ref='P'+i)
raw.capture.binding=a.bindingD(d,raw)
const r=a.diagnosisD(d,raw).r
A.equal(r.finding,'unknown')
A.match(r.reason,/Multiple/)
const poor=a.exercise(a.projectD('passive').d,'contact')
a.inspectD(poor);A.throws(()=>a.observedDeck(poor))
A.equal(claims+refused,30);A(claims>=25)
console.log('Unlabelled bodies',claims,'resolved,',refused,'unresolved in 30 variants. Equivalent parallel bodies refused. Raw-net export checked.')
