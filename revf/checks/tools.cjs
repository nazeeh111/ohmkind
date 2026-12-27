'use strict'
const A=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),proc=require('node:child_process'),os=require('node:os')
const t=require('../tools.cjs'),a=require('../index.cjs')
const root=path.join(__dirname,'../..')
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'ohmkind-tools-'))
const sample=k=>fs.readFileSync(path.join(__dirname,'../examples',k),'utf8')
const device=sample('fern.json'),change=sample('fern-change.json'),csv=sample('fern-sensors.csv')
const report={hardware:false,modelCalls:0,stdio:[],cli:[],denied:[]}
const request=(id,method,params={})=>({jsonrpc:'2.0',id,method,params})
const call=(id,name,args)=>request(id,'tools/call',{name:'ohmkind_'+name,arguments:args})
const init=request(2,'initialize',{protocolVersion:'2025-11-25',clientInfo:{name:'offline-check',version:'1'},capabilities:{}})
const {base:obj,reason,edits}=JSON.parse(change)
const base=JSON.stringify(obj)
const messages=[
 request(1,'tools/list'),init,{jsonrpc:'2.0',method:'notifications/initialized'},
 request(3,'ping'),request(4,'tools/list'),call(5,'catalog',{}),
 call(6,'draft',{idea:'Raise a flag if my soil is dry and light above 50%'}),
 call(7,'test',{base}),call(8,'compare',{base,reason,edits}),call(9,'fit',{base,csv}),
 call(10,'compare',{base,reason,edits:[{control:'override',value:'yes'}]}),
 call(11,'test',{base,filename:'examples/passive.asc'}),call(12,'test',{base:'{'}),
 request(13,'files/read'),call(14,'energize',{}),call(15,'compare',{base,reason,edits:[{control:'hold',value:'-0.1'}]}),
 call(16,'compare',{base,reason,edits:[{control:'hold',value:'0'}]}),call(17,'draft',{idea:'charge a lithium battery'}),
 request(18,'initialize',init.params),request(19,'ping')
]
const stream=['{','*'.repeat(300001),...messages.map(m=>JSON.stringify(m))].join('\n')+'\n'
const sub=proc.spawnSync(process.execPath,['revf/mcp.cjs'],{input:stream,cwd:root,encoding:'utf8',maxBuffer:5e6})
A.equal(sub.status,0,sub.stderr)
const rows=sub.stdout.trim().split('\n').map(s=>JSON.parse(s))
A.equal(rows.length,messages.length+1)
A.equal(rows[0].error.code,-32700);A.equal(rows[1].error.code,-32700)
const reply=id=>rows.find(q=>q.id===id)
for(let id of [1,13,14,18])A(reply(id).error)
for(let id of [10,11,12,15,17])A(reply(id).result.isError)
const result=id=>JSON.parse(reply(id).result.content[0].text)
A.deepEqual(reply(19).result,{})
A.equal(reply(2).result.protocolVersion,'2025-11-25')
A.equal(reply(4).result.tools.length,5)
A.equal(result(6).base.device.lanes.length,2)
A.equal(result(7).summary.cases,102)
A.deepEqual(result(8).proposal,JSON.parse(change));A(!result(8).accepted)
A.equal(result(9).afterErrors,1);A.equal(result(9).beforeErrors,9)
A(!result(16).candidate.passed);A(!result(16).accepted)
report.stdio=rows.map(q=>({id:q.id,protocolError:q.error?.code||null,refused:!!q.result?.isError}))
A(t.functions.every(q=>q.strict&&q.type==='function'&&q.parameters.additionalProperties===false))
function cli(args,stdin='',status=0){
 const res=proc.spawnSync(process.execPath,['revf/ohm.cjs',...args],{cwd:root,encoding:'utf8',input:stdin,maxBuffer:5e6})
 A.equal(res.status,status,args[0]+' expected '+status+' '+res.stderr)
 report.cli.push({name:args[0],exit:res.status})
 return res.stdout
}
function deny(label,fn){A.throws(fn,undefined,label);report.denied.push(label)}
A.equal(JSON.parse(cli(['list'])).examples.length,8)
A.equal(JSON.parse(cli(['tools'])).length,5)
A.equal(JSON.parse(cli(['new','Fan when temperature above 27 °C for 300 ms'])).device.wait,300)
A.equal(JSON.parse(cli(['check','-'],device)).cases,102)
const bad=JSON.parse(device);bad.device.wait=0
A(!JSON.parse(cli(['check','-'],JSON.stringify(bad),1)).passed)
A.equal(JSON.parse(cli(['fit','fern','-'],csv)).afterErrors,1)
A.equal(JSON.parse(cli(['compare','fern','-'],change)).candidate.failed,0)
const project=JSON.parse(cli(['circuit','fern','examples/passive.asc','B']))
A.equal(project.edits.find(r=>r.control==='B.nanofarads').value,'100')
A.equal(cli(['simulate','fern','-'],csv).trim().split('\n').length,401)
A(cli(['svg','path']).startsWith('<svg '))
A(cli(['code','path']).includes('Controller'))
A(!cli(['paper','fern']).includes('<script'))
A(cli(['parts','fern']).includes('A_IN'))
A.deepEqual(JSON.parse(cli(['brief','fern'])).base,obj)
const target=path.join(dir,'test.zip')
cli(['export','fern',target])
const bytes=fs.readFileSync(target)
cli(['export','fern',target],'',2)
A(bytes.equals(fs.readFileSync(target)))
A(bytes.equals(fs.readFileSync(path.join(__dirname,'../examples/fern-review.zip'))))
for(let args of [['new','ESP32 wifi'],['export','fern','file.csv'],['launch','bench'],['simulate','-','-'],['fit','fern','-']])cli(args,'',2)
for(const [key,val] of [['power','on'],['hold',1],['B.threshold','9999'],['A.side','reverse'],['A.polar','unknown'],['A.nanofarads','0'],['output','send'],['logic','single'],['A.ohms','10000000']]){
   deny(key,()=>t.invoke('ohmkind_compare',{base,reason,edits:[{control:key,value:val}]}))
}
deny('goal change',()=>t.invoke('ohmkind_compare',{base,reason,edits,deadline:500}))
deny('duplicate',()=>t.invoke('ohmkind_compare',{base,reason,edits:[...edits,...edits]}))
deny('stale',()=>a.inspectProposalF({...obj,revision:2},JSON.parse(change)))
if(process.argv.includes('--record'))fs.writeFileSync(path.join(__dirname,'../data/tools.json'),JSON.stringify(report,null,2)+'\n')
console.log(rows.length,'stdio replies,',report.cli.length,'CLI runs,',report.denied.length,'refusals. No model access or device actions.')

