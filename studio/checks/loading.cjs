'use strict'
// Independent complex divider equations for the three-terminal RC case.
// No call to the production network solver in the reference calculation.
const A=require('node:assert/strict'),a=require('../api.cjs'),x=a.DockBG
const sum=(...xs)=>xs.reduce(([r,i],[u,v])=>[r+u,i+v],[0,0])
const product=([a,b],[c,d])=>[a*c-b*d,a*d+b*c]
const inverse=([r,x])=>[r/(r*r+x*x),-x/(r*r+x*x)]
const norm=p=>Math.hypot(...p)
const angle=([x,y])=>Math.atan2(y,x)*180/Math.PI
const near=(x,y)=>A(Math.abs(x-y)<Math.max(1e-10,Math.abs(y)*1e-9),x+' vs '+y)
let points=0
for(const r of [1000,10000,100000])for(const c of [1e-9,100e-9,2200e-9]){
 const d=a.parseBench('V1 in 0 1\nR1 in out '+r+'\nC1 out 0 '+c+'\n.end','RC','out')
 for(const {stray,series,rin,cin} of [a.defaultLoad,{series:4747,rin:5e8,cin:8.5e-12,stray:2.2e-12}]){
    for(const extra of [0,1,5,20]){
       const rows=x.probeRows(d,{stray,series,rin,cin},extra)
       A.equal(rows.length,7)
       for(const row of rows){
          const w=2*Math.PI*row.hz
          const z=inverse([1/r,w*c])
          const input=inverse([1/rin,w*cin]),branch=sum(input,[series,0])
          const attached=inverse(sum([1/r,w*(c+stray+extra*1e-12)],inverse(branch)))
          const post=product(product(attached,inverse(branch)),input)
          near(row.mag,norm(z)/r)
          near(row.z,norm(z))
          near(row.affected,norm(attached)/r)
          near(row.measured,norm(post)/r)
          near(row.tap.phase,angle(post)-angle(z))
          near(row.node.phase,angle(attached)-angle(z))
          near(row.tap.db,20*Math.log10(norm(post)/norm(z)))
          near(row.node.db,20*Math.log10(norm(attached)/norm(z)))
          points++
       }
    }
 }
}
A.equal(points,504)
const u=x.fresh(a.start()),go=(...actions)=>actions.reduce((_,id)=>x.action(u,id),null)
go('lab:launch:ad2','probe:open:project')
const q=x.currentLab(u),snapshot=JSON.stringify(q.core.w)
for(const id of ['extra:1','extra:5','extra:20']){
 go('probe:'+id)
 A.doesNotMatch(x.render(u),/\b(NaN|undefined|Infinity)\b/)
}
const downloaded=JSON.parse(go('probe:export').file.body)
A.equal(downloaded.extra_pf_per_strip,20)
A.deepEqual(downloaded.load,x.assessedLab(q).raw.load);A.equal(downloaded.permit,false)
A.equal(JSON.stringify(q.core.w),snapshot)
go('probe:mode:receiver')
const reference=[]
for(let i=0;i<3;i++){
 go('probe:example:'+i)
 const r=x.probeValues(u).at(-1)
 A.equal(r.reason,['improved','masked','loading'][i])
 A(!r.permit);A(!r.hardware)
 reference.push([r.node.phase,r.old.phase,r.lead.phase].map(n=>+n.toFixed(4)))
 if(i===1){
   A(Math.abs(r.node.phase)>5);A(Math.abs(r.lead.phase)<5)
   A.match(x.render(u),/hides a problem/)
 }
}
A.deepEqual(reference,[[-4.203,-5.0168,-4.2162],[-5.0967,-5.6226,-4.822],[-5.6318,-6.4457,-5.6451]])
go('close','lab:edited');A.throws(()=>go('probe:open:project'))
console.log(JSON.stringify({points,reference,physical:false}))
