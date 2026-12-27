const a=require('../index.cjs'),A=require('node:assert/strict')
let total=0
for(let num=10;num<=999;num++)for(let scale=-2;scale<=9;scale++){
 const v=num*10**scale,count=num>99?5:4
 const q=a.stripeNumbersD(v,count)
 const decoded=a.bandReadingD(q)
 A.equal(q.length,count)
 A.equal(decoded.tol,1)
 A(Math.abs(decoded.value/v-1)<1e-10)
 total++
}
A.deepEqual(a.stripeNumbersD(10000),[1,0,3,1])
A.deepEqual(a.stripeNumbersD(1.2345),[])
A.equal(a.bandReadingD([4,7,2,10]).tol,5)
A.throws(()=>a.bandReadingD([0,7,2,10]))
A.equal(a.markingD('104','C').value,100000*1e-12)
A.equal(a.markingD('104J','C').tol,5)
A.equal(a.markingD('103','R').value,10000)
const s=a.initial();a.action(s,'go:markings')
a.action(s,'mark-mode:cap');a.assignField(s,'markCode','105');a.action(s,'mark-try')
A.equal(s.w.report.finding,'capacitance')
a.action(s,'kit:divider');a.action(s,'fault:healthy')
const db=a.traceD({...s,checkMode:'db'})
A(Math.abs(db.input[0]+6.0206)<.005)
console.log(total,'resistor encodings, color order, tolerance, marking comparison and 1.6 V gain passed.')
