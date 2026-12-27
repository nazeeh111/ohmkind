// Reuse the exact front-end classifier for routing and recording. The only output is a JSON object.
const api=require('./index.cjs'),fs=require('node:fs')
function prepare(station){
 const {source,out,raw}=station
 if(raw.capture||!['external','simulated'].includes(raw.origin))throw Error('Expected an independent, pre-capture D inspection.')
 const d=api.parseBench(source,'Receiver inspection',out)
 const inputs=d.parts.filter(p=>p.kind==='V')
 if(d.acPractice||!d.canSim||inputs.length!==1||inputs[0].value!==1||d.parts.some(p=>p.kind==='E'))throw Error('Receiver requires a 1 V passive test model.')
 const {r}=api.diagnosisD(d,raw)
 if(r.finding!=='stale'||!r.receiver?.qualified||!r.graph.full||r.graph.conductors.length)throw Error('Contact, identity, polarity or continuity unresolved. Use a single tap per net.')
 const pin=inputs[0].ref+'.1',mapping=api.mapNets(d.parts,r.graph.nodes)
 const pair=[r.graph.nodes[pin],mapping.get(d.out)]
 if(pair[0]===pair[1]||!pair.every(x=>Number.isInteger(x)&&x>0&&x<=12))throw Error('Ambiguous signal pair.')
 return {pair,d,raw}
}
function bundle({station,readback}){
 const {pair,d,raw}=prepare(station)
 if(!readback)return {pair,revision:raw.revision}
 const cap={...readback,revision:raw.revision,binding:api.bindingD(d,raw)}
 const result={format:'BenchGuide-D-survey',title:station.title||'AD2 record',source:d.source,out:d.out,raw:{...raw,capture:cap}}
 const w=api.importedSurvey(api.initial(),result)
 if(!w.report.checks?.phase)throw Error('Signal comparison incomplete.')
 return result
}
if(require.main===module){
 try{process.stdout.write(JSON.stringify(bundle(JSON.parse(fs.readFileSync(0,'utf8')))))}
 catch(e){console.error(e.message);process.exitCode=1}
}
module.exports={prepare,bundle}
