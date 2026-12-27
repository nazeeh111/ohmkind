// Supplemental sensitivity work. Do not merge with the primary held-label data.
const m=require('./runtime.cjs'),a=require('node:assert/strict'),z=require('node:zlib'),fs=require('node:fs')
const records=JSON.parse(z.gunzipSync(fs.readFileSync('revc/data/challenge.json.gz')))
const truth=JSON.parse(fs.readFileSync('revc/data/ground-truth.json'))
const withheld=[]
for(const [id,[type,k]] of Object.entries(truth)){
 if(k!=='healthy'||type!=='passive')continue
 const x=records[id],d=m.parseDesign(x.source)
 const e={revision:1,decoded:m.decodeADC(x.frames[2].adc),inventory:x.inventory,contacts:x.contacts,pairs:x.pairs,readings:x.readings,load:x.load,dt:50e-6,profile:'supplementary'}
 e.capture={origin:'synthetic',basis:m.basis(d,e),samples:x.samples,id:id,simultaneous:true,sequential:true}
 a.equal(m.assess(d,e).finding,'healthy')
 const site=Object.keys(e.contacts)[0]
 const edits={
    missing_pair:v=>delete v.pairs['1-2'],
    old_contact:v=>v.contacts[site].revision=0,
    absent_value:v=>delete v.readings.C1,
    low_confidence:v=>v.contacts[site].residual_uv=8,
    unidentified_capture:v=>delete v.capture.id,
    extra_tag:v=>{const addr=m.sockets.find(h=>!v.decoded.occupied[h]);v.decoded.occupied[addr]=true;v.decoded.uncertain.push(addr)},
    changed_load:v=>v.load.stray*=2,
    pickup:v=>v.contacts[site].pickup_ok=false
 }
 for(let [change,modify] of Object.entries(edits)){
    let after=m.clone(e);modify(after)
    const result=m.assess(d,after)
    a.notEqual(result.finding,'healthy')
    a(!m.verifyRepair(d,e,after).accepted)
    withheld.push({id,change,finding:result.finding,reason:result.reason||''})
 }
}
a.equal(withheld.length,40)
let state=20519
const u=()=>((state=(Math.imul(1664525,state)+1013904223)>>>0)/4294967296)
const noise=()=>Math.sqrt(-2*Math.log(Math.max(u(),1e-12)))*Math.cos(2*Math.PI*u())
const cases=[],summary={}
for(let extra of [0,50,150,330,510,1000,2200]){
 const tally=summary[extra]={trials:0,correct:0,rejected:0,wrong:0,wrong_with_label_match:0,correct_with_label_match:0}
 for(let id=1;id<=20;id++)for(let rep=1;rep<=20;rep++){
    const R=1e4*(1+(u()-.5)*.002),tag=m.codes[id-1]*(1+(u()-.5)*.002)+extra,feed=1000+(u()-.5)*20+60+70*u()
    const nominal=[tag,330*(1+(u()-.5)*.002),0,0,22000*(1+(u()-.5)*.002),0,0,100000*(1+(u()-.5)*.002)]
    let outcome='rejected',seen=0,inputs=[]
    const track=new m.Watch()
    try{
       for(let seq=1;seq<=3;seq++){
          let raw=Array.from({length:96},(_,i)=>{
             let x=nominal[i%8]
             if(i>0&&i%8===0)x=0
             let v=x?(x+feed)/(x+feed+R):.9997
             return Math.max(0,Math.min(65535,Math.round(65535*(v+.00018*noise()))))
          })
          inputs.push([raw[0],raw[1],raw[4],raw[7]])
          track.ingest({v:3,seq,adc:raw},seq*50)
       }
       seen=Number(Object.keys(track.stable?.found||{})[0]||0)
       if(seen)outcome=seen===id?'correct':'wrong'
    }catch{}
    let labelMatch=false
    if(track.stable)try{
       labelMatch=m.matchLabels(track.stable,{format:'BenchGuide-C-optical',fixture:'nominal label',boardSeq:3,boardRevision:1,samples:3,uncertain:[],codes:{A1:m.KIT.labels[id-1]}},3,1)
    }catch{}
    if(labelMatch){
       if(seen!==id)tally.wrong_with_label_match++
       else tally.correct_with_label_match++
    }
    cases.push({id,rep,extra,inputs,seen,outcome,labelMatch});tally.trials++;tally[outcome]++
 }
}
a.equal(summary[0].wrong,0)
for(const v of Object.values(summary)){a.equal(v.wrong_with_label_match,0);a.equal(v.correct_with_label_match,v.correct)}
const write=(p,v)=>fs.writeFileSync('revc/data/'+p,JSON.stringify(v,null,2)+'\n')
write('refusals.json',withheld);write('tag-sensitivity.json',summary)
fs.writeFileSync('revc/data/tag-inputs.json.gz',z.gzipSync(JSON.stringify(cases)))
console.log('40 withheld verdicts,',cases.length,'resistor tag trials. Nominal mislabels',summary[0].wrong,'and refusals',summary[0].rejected)
