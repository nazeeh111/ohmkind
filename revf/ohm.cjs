#!/usr/bin/env node
'use strict'
// Offline CLI. Ordinary output uses stdout. Only "export" writes a new archive.
const a=require('./index.cjs'),t=require('./tools.cjs'),fs=require('node:fs'),path=require('node:path')
const usage=[
 'Ohmkind  /  local electronics studio',
 '  node revf/ohm.cjs list',
 '  node revf/ohm.cjs tools',
 '  node revf/ohm.cjs new "Lamp when the soil is dry"',
 '  node revf/ohm.cjs check PROJECT',
 '  node revf/ohm.cjs circuit PROJECT INPUT.cir [A|B]',
 '  node revf/ohm.cjs compare PROJECT PROPOSAL.json',
 '  node revf/ohm.cjs fit PROJECT INPUT.csv',
 '  node revf/ohm.cjs tune PROJECT INPUT.csv [report|proposal|shelf]',
 '  node revf/ohm.cjs simulate PROJECT [INPUT.csv]',
 '  node revf/ohm.cjs experiment|pair PROJECT STIMULUS AFTER_MS A|B low|high HOLD_MS',
 '  Use device, switch-a, switch-b, burst or sequence. Use 0 for the shortest hold.',
 '  node revf/ohm.cjs receiver single|hidden|heavy HZ',
 '  node revf/ohm.cjs brief|parts|code|paper|svg PROJECT',
 '  node revf/ohm.cjs export PROJECT NEW.zip',
 '  PROJECT is a starter ID, a device JSON file or - for stdin.',
 '  The app must recheck each new revision. All results are simulated.'
].join('\n')
function read(file){
 if(!file)throw Error('Provide a file.')
 const body=fs.readFileSync(file==='-'?0:file,'utf8')
 if(body.length>8000000)throw Error('File is too large.')
 return body
}
const json=o=>process.stdout.write(JSON.stringify(o,null,2)+'\n')
function load(id){
 return a.presetsF.some(q=>q[0]===id)?a.createF(id):a.open(JSON.parse(read(id)))
}
function main(args){
 const [op,name,extra,channel]=args
 if(!op||op==='--help')return console.log(usage)
 const bounds={new:[2,2],list:[1,1],tools:[1,1],check:[2,2],circuit:[3,4],compare:[3,3],fit:[3,3],tune:[3,4],simulate:[2,3],experiment:[7,7],pair:[7,7],receiver:[3,3],brief:[2,2],parts:[2,2],code:[2,2],paper:[2,2],svg:[2,2],export:[3,3]}
 if(!Object.hasOwn(bounds,op)||args.length<bounds[op][0]||args.length>bounds[op][1]||args.filter(v=>v==='-').length>1)throw Error(usage)
 if(op==='list')return json(t.catalog())
 if(op==='tools')return json(t.functions)
 if(op==='new'){
    const draft=t.invoke('ohmkind_draft',{idea:name})
    for(let why of draft.assumptions)console.error(why)
    return json(a.projectF(a.makeWorkF(draft.base.device)))
 }
 const number=k=>{
    if(!/^(0|[1-9][0-9]{0,4})$/.test(k))throw Error('Use a whole number.')
    return Number(k)
 }
 if(op==='receiver')return json(t.invoke('ohmkind_receiver',{example:name,hz:number(extra)}))
 const s=load(name),f=s.e.product,d=f.d,b=a.packetF(d,f.rev)
 if(op==='experiment'||op==='pair')return json(t.experiment({base:JSON.stringify(b),stimulus:extra,after_ms:number(channel),channel:args[4],level:args[5],hold_ms:number(args[6])},op==='pair'))
 if(op==='compare')return json(a.inspectProposalF(b,JSON.parse(read(extra))))
 if(op==='fit')return json(t.invoke('ohmkind_fit',{base:JSON.stringify(b),csv:read(extra)}))
 if(op==='tune'){
    const mode=channel||'report',csv=read(extra),search=require('./tune.cjs')
    if(!['report','proposal','shelf'].includes(mode))throw Error('Choose report, proposal or shelf.')
    const tuning=search.tune(b,csv)
    if(mode==='report')return json(tuning)
    if(!tuning.proposal)throw Error('No change proposed. '+tuning.status+'.')
    return json(mode==='proposal'?tuning.proposal:search.shelf(b,csv,tuning))
 }
 if(op==='circuit'){
    const index=['A','B'].indexOf(channel||'A')
    const next=a.importLaneF(d,index,a.parseBench(read(extra),'Imported filter'))
    const result=a.makeProposalF(b,next,'Try the imported passive values on input '+(channel||'A')+'.')
    return json(result)
 }
 if(op==='simulate'){
    const trace=extra?a.replayF(d,a.parseDriveF(read(extra),d)).trace:a.presetTraceF(d,'custom',f.pattern,[])
    return process.stdout.write(a.csvF(trace))
 }
 if(op==='svg')return process.stdout.write(a.renderScreen(s,1440,true).svg+'\n')
 if(op==='code')return process.stdout.write(a.hostF(d))
 if(op==='parts')return process.stdout.write(a.downloadF(f,'bom').body)
 a.action(s,'f-test')
 if(op==='check'){
    json({simulated:true,hardware:false,revision:f.rev,...a.outcomeF(f.checked)})
    if(!f.checked.pass)process.exitCode=1
    return
 }
 if(op==='paper')return process.stdout.write(a.paperF(f))
 if(op==='brief')return json(a.briefPacketF(f))
 if(op==='export'){
    if(path.extname(extra).toLowerCase()!=='.zip')throw Error('Choose a new .zip file.')
    const archive=a.downloadF(f,'zip').body
    fs.writeFileSync(extra,archive,{flag:'wx'})
    json({file:path.basename(extra),bytes:archive.length,hardware:false,revision:f.rev})
 }
}
try{main(process.argv.slice(2))}catch(e){console.error(e.message);process.exitCode=2}
