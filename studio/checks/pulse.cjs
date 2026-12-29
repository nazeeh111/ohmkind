'use strict'
// Compare binary search against a linear sweep. Use the input definition
// directly in the oracle, independent of the study CSV writer and search.
const A=require('node:assert/strict'),a=require('../api.cjs'),x=a.DockBG
const fresh=(id='fern')=>x.fresh(a.start(id))
const act=(u,...ops)=>ops.reduce((_,op)=>x.action(u,op),null)
let lanes=0,widths=0,corners=0,ticks=0,transfers=0
function raw(l,active){
 const t=a.inputsF[l.id],up=(l.side==='high')===active
 if(t.binary)return up?1:0
 const z=l.trip/t.max+(up ? .28 : -.28)
 return +Math.min(.99,Math.max(.01,z)).toFixed(9)
}
function oracle(d,lane,length,corner=[]){
 const input=(i,j)=>raw(d.lanes[i],i===lane?j>=10&&j<10+length/10:d.logic==='all')
 const values=a.simulationF(d,400,input,corner,true)
 return values
}
// A second calculation uses step superposition at the observation times.
// Solve the two real time constants from KCL instead of advancing filter
// states. Compute the hold from the first true timestamp of each run.
let referenceTicks=0,worstVolts=0
function reference(d,i,width,settings,rows){
 const {series:rs,rin:rl,cin:cl,stray}=a.defaultLoad
 const voltage=d.lanes.map((l,k)=>{
    const [dr,dc]=settings[k]
    const r=l.r*(100+dr)/100,c=l.c*(10+dc)*1e-10+stray
    const gain=rl/(rl+rs+r)
    const sum=(c*r*(1+rs/rl)+cl*(r+rs))*gain,product=c*cl*r*rs*gain
    const t=(sum+Math.sqrt(sum*sum-4*product))/2,s=product/t
    const step=m=>m<=0?0:gain*(1-(t*Math.exp(-m/(1000*t))-s*Math.exp(-m/(1000*s)))/(t-s))
    const base=raw(l,false),swing=raw(l,true)-base
    return ms=>base*gain+swing*(i===k?step(ms-100)-step(ms-100-width):d.logic==='all'?step(ms):0)
 })
 const gates=d.lanes.map(()=>false)
 let start=null
 for(const [j,row] of rows.entries()){
    const now=(j+1)*10
    for(const [k,l] of d.lanes.entries()){
       const v=voltage[k](now),adc=Math.round(4095*v)
       worstVolts=Math.max(worstVolts,Math.abs(row.volts[k]-v))
       A.equal(row.adc[k],adc)
       const q=l.trip/a.inputsF[l.id].max
       const on=l.side==='high'
       const limit=Math.round((q+(gates[k]?(on?-.04:.04):0))*4095)
       const delta=on?adc-limit:limit-adc
       gates[k]=gates[k]?delta>0:delta>=0
       A.equal(row.gates[k],gates[k])
    }
    const ok=d.logic==='any'?gates.includes(true):!gates.includes(false)
    start=ok?(start??now):null
    A.equal(row.held,ok?now-start:0)
    A.equal(row.on,ok&&now-start>=d.wait)
    referenceTicks++
 }
}
function check(d,lane,all){
 const edge=x.pulseEdge(d,lane)
 let first=null
 for(let n=10;n<=3000;n+=10){
    if(!all&&n!==10&&n!==3000&&(!edge||Math.abs(n-edge)>20))continue
    const rows=oracle(d,lane,n),on=rows.find(r=>r.on)
    if(on&&first===null)first=n
    if(edge===null||n<edge)A(!on)
    else A(on)
    if(n===10||n===3000||edge!==null&&Math.abs(n-edge)<=10){
       const v=x.pulseResult(d,lane,n,edge)
       A.deepEqual(v.trace,rows)
       reference(d,lane,n,d.lanes.map(()=>[0,0]),v.trace)
       const csv=a.parseDriveF(v.csv,d)
       A.deepEqual(a.replayF(d,csv).trace,rows);A(!csv.want)
       A.equal(v.on,on?on.ms-100:null)
       let peak=v.held,trips=0
       const settings=[[-1,-1],[1,-1],[-1,1],[1,1]]
       for(const point of d.lanes.length===1?settings.map(q=>[q]):settings.flatMap(q=>settings.map(k=>[q,k]))){
          const data=oracle(d,lane,n,point)
          reference(d,lane,n,point,data)
          for(const r of data)peak=Math.max(peak,r.held)
          if(data.some(r=>r.on))trips++
          corners++
       }
       A.equal(v.count,trips);A.equal(v.peak,peak);A.equal(v.trips,!!on||trips>0)
    }
    widths++;ticks+=rows.length
 }
 A.equal(edge,first)
}
for(const [id] of a.presetsF){
 const u=fresh(id),f=x.product(u),base=f.csv.text
 act(u,'pulse:open')
 for(const [i,l] of f.d.lanes.entries()){
    act(u,'pulse:lane:'+i)
    const v=u.pulse.v
    A.equal(v.lane,i)
    A.match(x.render(u),/How long is long enough/)
    A.equal(v.edge,id==='door'?510:160)
    A.equal(v.gateMs,20)
    check(f.d,i,true)
    act(u,'pulse:edge')
    const exported=act(u,'pulse:export').file
    A.equal(exported.body,u.pulse.v.csv)
    A.equal(exported.mime,'text/csv')
    A(f.csv.text===base)
    lanes++
 }
}
for(const [id,r,c,wait] of [['fern',100000,1e6,150],['path',1000,1,0],['door',33000,1000,2000],
                           ['desk',100000,22000,800],['pool',1000,100,200],['hush',4700,4700,0]]){
 const d=a.presetF(id);Object.assign(d.lanes[0],{r,c});d.wait=wait
 for(let i=0;i<d.lanes.length;i++)check(d,i,false)
}
{
 const u=fresh(),f=x.product(u),before=f.csv.text,rev=f.rev
 act(u,'pulse:open','pulse:short')
 A.equal(u.pulse.v.ms,150)
 A.deepEqual([u.pulse.v.on,u.pulse.v.count,u.pulse.v.peak],[null,8,150])
 A.match(x.render(u),/8 of 16/)
 A.throws(()=>act(u,'pulse:delay'))
 act(u,'pulse:test')
 A.equal(f.csv.text,before);A.equal(f.rev,rev)
 A.throws(()=>act(u,'pulse:test'))
 A.equal(u.tests.length,1)
 const proof=x.testResults(u)[0]
 A(proof.nominal.pass&&!proof.pass&&proof.passed===9)
 act(u,'pulse:delay')
 A.equal(u.trial.next.wait,160)
 A.equal(f.d.wait,150);A.equal(f.csv.text,before);A.equal(u.trial.kind,'edit')
 A(x.testResults(u,u.trial.next)[0].pass)
 act(u,'accept')
 A.equal(f.rev,rev+1);A.equal(f.d.wait,160);A(x.testResults(u)[0].pass)
 act(u,'undo');A(!x.testResults(u)[0].pass)
 act(u,'redo');A(x.testResults(u)[0].pass)
 act(u,'pulse:open','pulse:inspect')
 A.equal(u.modal,'reviewFile');A.equal(f.csv.text,before)
 act(u,'close')
 A.equal(f.csv.text,before)
 act(u,'pulse:open','pulse:edge')
 const v=u.pulse.v
 act(u,'pulse:inspect','confirm-file')
 A.equal(f.csv.text,v.csv)
 A.equal(f.at*10+10,100+v.on)
 A(u.signals.some(q=>q.text===before));A.equal(u.tests.length,1)
}
for(const [i,c,r] of [[0,2200,10e3],[1,470,15e3]]){
 const u=fresh(),f=x.product(u)
 Object.assign(f.d.lanes[i],{c,r})
 act(u,'pulse:open','pulse:lane:'+i,'pulse:schematic')
 A.equal(f.ref,'C'+(i+1));A.equal(u.page,'Schematic')
 act(u,'pulse:open','pulse:build')
 const q=x.currentLab(u),{w,facts}=x.assessedLab(q)
 A(!facts.current);A.equal(q.lane,i)
 A.equal(w.selected,'C1.1')
 A.equal(w.d.parts.find(p=>p.ref==='R1').value,r)
 A(Math.abs(w.d.parts.find(p=>p.ref==='C1').value-c*1e-9)<1e-16)
 act(u,'lab:fill','lab:inspect')
 A(x.assessedLab(q).facts.matched)
 act(u,'lab:leave','pulse:open','pulse:build')
 A.equal(x.currentLab(u),q)
 A(x.assessedLab(q).facts.matched)
 transfers++
}
{
 const u=fresh()
 act(u,'pulse:open','pulse:set:10')
 for(const id of ['less','set:24','set:3010','set:91','lane:3','set:bad','set:20.0','set:1e3'])A.throws(()=>act(u,'pulse:'+id))
 act(u,'pulse:set:3000');A.throws(()=>act(u,'pulse:more'))
 const current=u.pulse.v
 x.product(u).rev++
 for(const op of ['inspect','build','test','export','delay'])A.throws(()=>act(u,'pulse:'+op))
 A.equal(u.pulse.v,current)
 u.build.wires.pop()
 A.throws(()=>act(u,'pulse:open'))
 A(!u.tests.length)
}
A(worstVolts<5e-11)
console.log(JSON.stringify({referenceTicks,worstVolts,lanes,widths,ticks,corners,transfers,trialWait:160,nominalActivations:0,endpointActivations:8,hardware:false}))
