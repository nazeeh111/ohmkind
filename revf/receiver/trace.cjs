'use strict'
// Compile an entirely local worksheet from the readback and two frozen SDK examples.
const fs=require('node:fs'),path=require('node:path'),A=require('node:assert/strict'),crypto=require('node:crypto')
const root=path.resolve(__dirname,'../..')
const text=file=>fs.readFileSync(path.join(__dirname,file),'utf8')
const read=file=>JSON.parse(text(file))
const hash=s=>crypto.createHash('sha256').update(s)
const original=read('native/readback.json')
A.equal(original.engine,'ngspice')
A(/^[0-9.]+$/.test(original.release))
A(!original.hardware&&!original.authorizes)
const source=text('trace.js')
const samples=original.bench.simulations
const plot=new Function(source+'\nreturn traceView')()
const api=plot({})
const observed={}
for(const name of api.sides){
 const raw=read('../../reve/examples/'+name+'.json').raw
 A.equal(raw.revision,name==='before'?7:8)
 A.equal(raw.dt,5e-5)
 observed[name]=raw.capture.samples
}
const checks=['dc',...api.modes],limits={dc:.020,step:.050,db:.5,phase:5},hz=[10,30,100,300,1000,3000,10000]
const data={},csv=['quantity,abscissa,abscissa_unit,value_unit,design_low,design_high,sdk_before,ngspice_before,sdk_after,ngspice_after,before_matches,after_matches,physical']
const totals={}
for(const mode of checks){
 const n={dc:1,step:60,db:7,phase:7}[mode]
 data[mode]=[]
 for(let i=0;i<n;i++){
    const possibilities=['reference','corner0','corner1','corner2','corner3'].map(k=>samples[k][mode][i])
    const x=mode==='step'?50*(i+1):mode==='dc'?0:hz[i]
    const r={x,lo:Math.min(...possibilities)-limits[mode],hi:Math.max(...possibilities)+limits[mode],model:{}}
    for(let k of api.sides){
       r[k]=observed[k][mode][i]
       r.model[k]=samples[k][mode][i]
    }
    A([r.lo,r.hi,r.before,r.after,r.model.before,r.model.after].every(Number.isFinite))
    csv.push([mode,x,mode==='step'?'us':mode==='dc'?'DC':'Hz',mode==='phase'?'deg':api.unit(mode,false).trim(),
        r.lo,r.hi,r.before,r.model.before,r.after,r.model.after,...api.sides.map(k=>api.valid(r,k)),false].join(','))
    data[mode].push(r)
 }
 totals[mode]=api.sides.map(k=>{
    const pass=data[mode].every(row=>api.valid(row,k))
    A.equal(pass,original.bench.matches[k].modes[mode])
    return '<td class="flag '+(pass?'good':'bad')+'">'+(pass?'Passed':'Failed')+'</td>'
 }).join('')
}
const code=source+'\nrunTrace(document,window,'+JSON.stringify(data)+')\n'
const {svg,view}=plot(data).draw('step',19,false,768)
const readout=view.readings.map((q,i)=>'<div class="reading"><div><span class="label">'+(i?'After':'Before')+'</span><span class="flag'+(q.status?' good':'')+'" id="'+q.side+'-status">'+q.label+'</span></div><strong class="number" id="'+q.side+'-value">'+q.shown+'</strong><p class="meta" id="'+q.side+'-model">'+q.ng+'</p></div>').join('')
const group=checks.map(k=>'<tr><th scope="row">'+api.labels[k]+'</th>'+totals[k]+'</tr>').join('')
const table=checks.map(k=>{
 const rows=data[k].map(r=>'<tr><th scope="row">'+api.display(r,k)+'</th>'+[r.lo,r.hi,r.before,r.model.before,r.after,r.model.after].map(v=>'<td>'+v.toFixed(5)+'</td>').join('')+'</tr>').join('')
 return '<table><caption>'+api.labels[k]+' ('+api.unit(k,false).trim()+')</caption><thead><tr><th>Sample</th><th>Low</th><th>High</th><th>SDK before</th><th>SPICE before</th><th>SDK after</th><th>SPICE after</th></tr></thead><tbody>'+rows+'</tbody></table>'
}).join('')
const base=text('trace.html'),mark=text('../labbook.html').match(/<svg viewBox="0 0 40 40".*?<\/svg>/)[0]
const fields={GRAPH:svg,MARK:mark,READOUT:readout,RANGE:view.range,MEANING:view.summary,CHECKS:group,TABLE:table,
 VERSION:original.release,CSV:'data:text/csv;charset=utf-8,'+encodeURIComponent(csv.join('\r\n')+'\r\n'),
 CODE:code,HASH:hash(code).digest('base64')}
const body=base.replace(/%%([A-Z]+)%%/g,(_,k)=>{A(Object.hasOwn(fields,k),k);return fields[k]})
A(!body.includes('%%')&&!body.includes('undefined')&&!body.includes('NaN'))
A.equal((body.match(/<script>/g)||[]).length,1)
const out=process.argv[2]||path.join(root,'Ohmkind-Trace.html')
if(fs.existsSync(out))A(fs.readFileSync(out,'utf8')===body,'Worksheet differs from current readings. Use a new destination to rebuild.')
else fs.writeFileSync(out,body,{flag:'wx'})
console.log('Offline trace worksheet',Buffer.byteLength(body),'bytes.',hash(body).digest('hex'))
