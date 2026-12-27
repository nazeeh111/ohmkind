#!/usr/bin/env node
'use strict'
// Read-only CLI for the same local release as the browser. Only writes stdout.
const fs=require('node:fs'),path=require('node:path'),a=require('./index.cjs')
const usage=[
 'BenchGuide E · simulation and record review. No physical outputs.',
 '  node reve/cli.cjs labs',
 '  node reve/cli.cjs compare lamp [CIRCUIT]',
 '  node reve/cli.cjs goal "Smooth noise at 330 Hz" [--band 10] [--spice | --project]',
 '  node reve/cli.cjs spares CIRCUIT C1 "82n, 100n, 120n"',
 '  node reve/cli.cjs inspect FIRST.json [NEXT.json ...] [--spice | --project | --paper]',
 '  node reve/cli.cjs run SCENARIO.json [--workbook | --paper | --csv | --svg] [--width 1280]',
 '  node reve/cli.cjs open FILE [--svg] [--width 1280]',
 '  node reve/cli.cjs studio --help',
 'Use - for one input from stdin. Files contain data only.'
].join('\n')
const ensure=(v,m)=>{if(!v)throw Error(m)}
function read(file){
 ensure(typeof file==='string'&&file.length,'Missing file.')
 const d=fs.readFileSync(file==='-'?0:file)
 ensure(d.length>0&&d.length<=8e6,'Expected a nonempty file up to 8 MB.')
 return a.decodeInput(d,file)
}
function scenario(obj){
 ensure(obj&&obj.format==='BenchGuide-E-scenario-1'&&a.idsE.includes(obj.lab)&&Array.isArray(obj.steps)&&obj.steps.length<=100,'Expected a guided scenario with up to 100 steps.')
 const s=a.createE()
 a.action(s,'e-lab:'+obj.lab)
 if(obj.source){
    ensure(typeof obj.source==='string','Use a netlist string.')
    const d=a.parseBench(obj.source,'Scenario circuit',obj.out||'')
    s.e.labs[obj.lab]=a.labE(obj.lab,d)
 }
 const l=a.currentE(s),events=[]
 for(const [i,q] of obj.steps.entries()){
   const names=['action','setting','seek','memo','bits'].filter(k=>Object.hasOwn(q,k))
   ensure(names.length===1,'Choose one operation at step '+(i+1))
   switch(names[0]){
     case 'action':{
       const key=q.action
       ensure(typeof key==='string'&&key.length<=60&&/^(?:e-(?:tab|trial|next|test|set|undo|menu:(?:notes|input|compare|logic)$|pattern|bit|custom|stress|close|capture|recall|focus|why|lead|board|fault|reveal|fix|recheck|cases)|pin|hole|view|bank)(?:$|:)/.test(key),'Unsupported guided action at step '+(i+1))
       const view=a.renderScreen(s,1360,true)
       ensure(view.buttons.some(b=>b.id===key),'Action unavailable here at step '+(i+1)+' · '+key)
       a.action(s,key);break}
     case 'setting':{
       const ix=a.settingsE(l).indexOf(q.setting)
       ensure(ix>=0&&!s.e.menu&&l.tab==='try','Use an available Try it setting at step '+(i+1))
       a.action(s,'e-set:'+ix);break}
     case 'seek':
       ensure(Number.isFinite(q.seek)&&q.seek>=0&&q.seek<=1&&!s.e.menu&&['try','circuit'].includes(l.tab),'Seek is a time fraction between 0 and 1.')
       a.action(s,'cursor',q.seek);break
     case 'memo':
       ensure(s.e.menu==='notes'&&typeof q.memo==='string'&&q.memo.length<=400,'Write a note of at most 400 characters in the notebook.')
       a.assignField(s,'memo',q.memo);break
     case 'bits':
       ensure(/^[01]{16}$/.test(q.bits)&&typeof q.bits==='string'&&!a.storiesE[l.id].plant,'Use sixteen binary intervals for a lamp or button.')
       a.action(s,'e-menu:input')
       for(let j=0;j<16;j++)if(q.bits[j]!==s.e.draft.bits[j])a.action(s,'e-bit:'+j)
       a.action(s,'e-custom');break
   }
   const w=l.s.w,r=l.issue?.s.w
   const event={step:i+1,view:a.titleE(s),operation:q[names[0]],revision:w.rev,setting:a.valueE(l),condition:l.trial,time:a.sampleE(l).t,
      gate:a.sampleE(l).gate,goals:l.check?.pass??null,placed:Object.keys(w.placed).length,board:w.report?.finding??null,
      practiceStage:l.issue?.stage??null,finding:r?.report?.finding??null,verified:!!r?.trace?.accepted}
   if(q.expect!==undefined){
     ensure(q.expect&&typeof q.expect==='object'&&!Array.isArray(q.expect)&&Object.keys(q.expect).length,'Use an object of expected event fields.')
     for(let [k,v] of Object.entries(q.expect))ensure(Object.hasOwn(event,k)&&event[k]===v,'Step '+(i+1)+' expected '+k+' = '+v+', got '+event[k])
   }
   events.push(event)
 }
 return {s,summary:{lab:l.id,events,simulated:true,physicalOutputs:false}}
}
function intake(file){
 const s=a.load(read(file),path.basename(file))
 if(s.e.offer?.type==='book')a.action(s,'e-confirm')
 else{
   ensure(s.e.offer?.state?.page!=='logic','Use the Studio logic command for digital recordings.')
   a.action(s,'e-bench:file')
 }
 return s
}
function inventory(s){
 if(s.e.menu==='bench'){
    const facts=a.benchFactsE(s.w)
    return {title:s.w.d.name,modelOnly:s.w.d.modelOnly,format:s.w.d.format,plan:s.w.plan.map,facts,check:s.w.report?.checks||null,
       repair:s.w.trace||null,equivalentCapacitance:a.equivalentShuntE(s.w),physicalOutputs:false}
 }
 const l=a.currentE(s)
 return {lab:l.id,title:a.titleE(s),setting:a.settingE(l),available:a.settingsE(l),physicalOutputs:false}
}
function main(argv){
 const [command,...rest]=argv
 if(!command||command==='--help'||command==='help')return usage
 if(command==='studio'){
    const z=require('node:child_process').spawnSync(process.execPath,[path.join(__dirname,'../revd/cli.cjs'),...rest],{stdio:'inherit'})
    if(z.error)throw z.error
    process.exitCode=z.status??1;return
 }
 let out='',width=1360,band=10,params=[],args=[]
 for(let i=0;i<rest.length;i++){
    const q=rest[i]
    if(/^--(svg|spice|project|workbook|paper|csv)$/.test(q)){
       ensure(!out,'Choose one output format.');out=q.slice(2)
    }else if(q==='--width'){width=Number(rest[++i]);params.push(q)}
    else if(q==='--band'){band=Number(rest[++i]);params.push(q)}
    else{ensure(!q.startsWith('--'),'Unknown option '+q);args.push(q)}
 }
 ensure(Number.isInteger(width)&&width>=320&&width<=1640,'Width must be 320–1640 px.')
 ensure(!params.includes('--width')||out==='svg','Width needs SVG output.')
 ensure(!params.includes('--band')||command==='goal','Band applies only to a design goal.')
 ensure(args.filter(v=>v==='-').length<=1,'Read stdin once.')
 let s,summary
 switch(command){
   case 'labs':ensure(!args.length&&!out,usage);return a.idsE.map(id=>({id,...a.storiesE[id]}))
   case 'goal':{
      ensure(args.length===1&&['','project','spice'].includes(out),usage)
      const q=a.proposeE(args[0],band)
      if(out==='spice')return a.designDeck(q.design)
      if(out==='project'){
         const u=a.initial();u.w=q.w;u.kit=null;u.spec=q.spec
         return a.exportD(u)
      }
      return {brief:q.text,model:q.design.normalized,plan:q.w.plan.map,result:q.result,physicalOutputs:false}
   }
   case 'compare':{
      ensure(!out&&args.length>=1&&args.length<=2&&a.idsE.includes(args[0]),usage)
      const input=args[1]?intake(args[1]):null
      if(input&&input.e.menu!=='bench')ensure(input.e.labs[args[0]],'This workbook has no saved circuit for the requested lab.')
      const circuit=input?(input.e.menu==='bench'?input.w.d:input.e.labs[args[0]].s.w.d):null
      const l=a.labE(args[0],circuit)
      return a.compareE(l).map(v=>({setting:a.settingE(l,v.value),passed:v.pass,trials:v.trials,hits:v.hits}))
   }
   case 'spares':{
      ensure(args.length===3&&!out,usage)
      s=intake(args[0]);ensure(s.e.menu==='bench','Supply a circuit, project or survey.')
      const q=a.trySparesE(s.w,args[1],args[2])
      return {ref:q.ref,usesReadings:q.usesReadings,load:q.load,physicalOutputs:false,options:q.rows.map(z=>({valueSI:z.value,insideAll:z.robust,worstNormalizedChange:z.worst,passes:z.passes,total:z.total,checks:z.test.rows}))}
   }
   case 'run':{
      ensure(args.length===1&&['','workbook','svg','csv','paper'].includes(out),usage)
      const r=scenario(JSON.parse(read(args[0])))
      s=r.s;summary=r.summary;break}
   case 'inspect':
      ensure(args.length>=1&&args.length<=24&&['','project','spice','paper'].includes(out),usage)
      s=intake(args[0]);ensure(s.e.menu==='bench'&&s.w.readOnly,'Begin with a survey or recorded project.')
      for(const v of args.slice(1))a.addSurveyE(s,read(v))
      ensure(a.reportedE(s.w),'The last record is stale.')
      break
   case 'open':
      ensure(args.length===1&&['','svg'].includes(out),usage)
      s=intake(args[0]);break
   default:throw Error(usage)
 }
 if(out==='svg')return a.renderScreen(s,width,true).svg
 if(out==='project')return a.exportD(s)
 if(out==='spice')return a.action(s,'e-bsave:observed').body
 if(out==='workbook')return a.exportE(s)
 if(out==='csv')return a.downloadE(s,'trace').body
 if(out==='paper')return command==='inspect'?a.benchPaperE(s):a.downloadE(s,'paper').body
 return summary||inventory(s)
}
if(require.main===module){
 try{
    const out=main(process.argv.slice(2))
    if(out!=null)process.stdout.write((typeof out==='string'?out.trimEnd():JSON.stringify(out,null,2))+'\n')
 }catch(err){console.error(String(err.message||err).slice(0,1100));process.exitCode=2}
}
module.exports={scenario,main}
