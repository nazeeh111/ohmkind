const A=require('node:assert/strict'),a=require('../index.cjs'),fs=require('node:fs'),path=require('node:path')
const dirs=path.join(__dirname,'../data')
const results=[]
for(let [id] of a.KITLIST){
 const s=a.initial()
 a.action(s,'kit:'+id);a.action(s,'surface:mini');a.action(s,'assemble')
 const map=s.w.plan.map
 A(a.provePlan(s.w.d,map))
 A(!a.guideSites(s).length)
 const r=a.renderScreen(s,1280,true)
 A(r.svg.includes('170-point'))
 a.action(s,'inspect')
 A.equal(s.w.report.finding,'healthy')
 const t=a.restoreD(a.exportD(s))
 A.equal(t.w.surface,'mini');A.equal(t.w.report.finding,'healthy')
 a.action(s,'surface:guide');A(!s.w.report);A(!Object.keys(s.w.placed).length)
 results.push({id,map,clearance_screen:a.fitD(t.w)})
}
const initial=a.projectD('passive'),d=initial.d
let count=0
for(let k of initial.plan.keys)for(let h of a.sockets){
 try{
    const variant=a.adapt(d,{[k]:h},initial.plan)
    A.equal(variant.map[k],h)
    A(a.provePlan(d,variant.map))
    const q=a.makeProject(d);q.placed=variant.map;q.plan=variant
    const record=a.makeRawD(q)
    A.equal(a.diagnosisD(d,record).r.finding,'healthy')
    count++
 }catch(e){throw Error('Alternative '+k+' at '+h+' failed. '+e.message)}
}
A.equal(count,360)
const file=fs.readFileSync(path.join(__dirname,'../hardware/mechanical/registration.csv'),'utf8').trim().split(/\r?\n/)
A.equal(file.length,61)
for(const line of file.slice(1)){
 const [k,x,y,u,v]=line.split(',')
 const pt=a.site3D(k)
 A(Math.hypot(pt[0]-x,pt[1]-y)<1e-6)
 A(Math.abs(+u-x-2.54)<1e-6&&v===y)
}
fs.writeFileSync(path.join(dirs,'layouts.json'),JSON.stringify({alternatives:count,mini:results},null,2)+'\n')
console.log('11 mini projects,',count,'equivalent RC starts and all 60 shroud registrations passed.')
