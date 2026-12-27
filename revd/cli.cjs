#!/usr/bin/env node
'use strict'
const fs=require('node:fs'),path=require('node:path'),api=require('./index.cjs')
const help='BenchGuide D · local simulation and record replay\n'+[
 'node revd/cli.cjs projects',
 'node revd/cli.cjs goal "filter noise at 330 Hz" [--project]',
 'node revd/cli.cjs loading OHMS [--hz 10000] [--extra-pf 1] [--taps 1] [--csv]',
 'node revd/cli.cjs report FILE [--out NET]',
 'node revd/cli.cjs check FILE [--out NET] [--parts | --project | --spice]',
 'node revd/cli.cjs layout FILE [--mini] [--place R1.1=A5] [--svg]',
 'node revd/cli.cjs simulate FILE [--mode step|pulse|sine|db|phase] [--hz 100] [--csv]',
 'node revd/cli.cjs sweep FILE --ref C1 [--hz 330] [--csv]',
 'node revd/cli.cjs tune FILE --ref C1 --target 330',
 'node revd/cli.cjs system FILE [--plant heat|tank|sun] [--fault none|stuck|open|drift] [--stress 1] [--compare | --csv]',
 'node revd/cli.cjs inspect BEFORE.json [AFTER.json] [--report | --project | --spice]',
 'node revd/cli.cjs logic FILE.vcd [--lane 1 --baud 9600]',
 'node revd/cli.cjs measure SWEEP.json',
 'node revd/cli.cjs run RECIPE.json [--project]',
 'Use - for stdin. Output goes to stdout. No device I/O or hardware authorization.'
].join('\n')
const read=file=>{
 if(!file)throw Error('Missing file. Try --help.')
 if(file!=='-'&&fs.statSync(file).size>8e6)throw Error('File exceeds 8 MB.')
 const b=fs.readFileSync(file==='-'?0:file)
 if(b.length>8e6)throw Error('Input exceeds 8 MB.')
 return api.decodeInput(b,file)
}
function main(args){
 const cmd=args.shift(),flags={},rest=[]
 if(!cmd||cmd==='help'||cmd==='--help')return help
 const allowed={projects:'',loading:'hz extra-pf taps csv',report:'out',logic:'lane baud',goal:'project',run:'project',check:'out parts project spice',layout:'out mini place svg',simulate:'out mode hz csv',sweep:'out ref hz csv',tune:'out target ref',system:'out plant fault stress compare csv',inspect:'report project spice',measure:''}
 if(!Object.hasOwn(allowed,cmd))throw Error('Unknown command. Try --help.')
 for(let i=0;i<args.length;i++){
   let t=args[i]
   if(!t.startsWith('--')){rest.push(t);continue}
   let k=t.slice(2)
   if(!(allowed[cmd].split(' ').includes(k)&&k)||Object.hasOwn(flags,k))throw Error('Unknown or repeated option '+t)
   const bool=['project','parts','mini','svg','spice','csv','report','compare'].includes(k)
   if(!bool&&(!args[i+1]||args[i+1].startsWith('--')))throw Error('Value needed for '+t)
   flags[k]=bool||args[++i]
 }
 if(['csv','project','spice','parts','svg','compare','report'].filter(k=>flags[k]).length>1)throw Error('Choose one output format.')
 if(cmd==='projects'&&!rest.length)return api.KITLIST
 if(!rest.length||rest.length>(cmd==='inspect'?2:1)||cmd==='projects')throw Error('Check command arguments with --help.')
 const [file,next]=rest
 if(cmd==='goal'){
    const z=api.autoDesign(...api.parseBrief(file))
    const s=api.initial();s.proposal=z;s.target=z.target;api.action(s,'use-proposal')
    return flags.project?api.exportD(s):{goal:z.mode,target:z.target,nominal:z.nominal,range:[z.min,z.max],parts:z.parts,...api.summary(s)}
 }
 if(cmd==='loading'){
    const loadR=Number(file),loadHz=Number(flags.hz??10000),taps=Number(flags.taps??1),extraPF=Number(flags['extra-pf']??0)
    const result=api.loadingBudgetD(loadR,loadHz,taps,extraPF)
    return flags.csv?api.budgetCSVD({loadR,taps,extraPF}):result
 }
 if(cmd==='logic'){
    const z=api.parseVCD(read(file),path.basename(file))
    return {seconds:z.end*z.ts,lanes:z.lanes.map((v,i)=>api.laneStats(z,i)),frames:flags.baud?api.decodeUART(z,Number(flags.lane||1)-1,Number(flags.baud)):undefined}
 }
 if(cmd==='measure')return api.identifyD(JSON.parse(read(file)))
 if(cmd==='run'){const result=api.recipe(JSON.parse(read(file)));return flags.project?result.project:result}
 const s=api.open(read(file),path.basename(file),flags.out||'')
 if(s.page==='logic')throw Error('Use logic to inspect a digital capture.')
 if(s.testKey==='External'||s.camera?.saved)throw Error('Use measure for an impedance sweep or open position records in the app.')
 if(cmd==='report')return api.paperD(s)
 if(cmd==='inspect'){
    if(!s.w.readOnly||!s.w.report)throw Error('An independent survey or recorded project is required.')
    if(next){
       const follow=JSON.parse(read(next))
       if(follow.format!=='BenchGuide-D-survey')throw Error('Verify a later D survey.')
       const prior=s.w
       api.openFileD(s,JSON.stringify(follow),path.basename(next),'')
       if(s.w.d.normalized!==prior.d.normalized||s.w.d.out!==prior.d.out||s.w.observed.length<2)throw Error('The records are for different designs.')
    }
    if(flags.report)return api.labNote(s)
    if(flags.spice)return api.observedDeck(s.w)
 }
 if(flags.project)return api.exportD(s)
 if(flags.parts)return api.partsCSV(s.w)
 if(flags.spice)return api.downloadData(s,'netlist').body
 if(cmd==='layout'){
    if(flags.mini)api.action(s,'surface:mini')
    api.action(s,'go:build')
    if(flags.place){
       for(let pair of flags.place.split(',')){
          const [k,h,...extra]=pair.split('=')
          if(!h||extra.length)throw Error('Expected REF.pin=hole.')
          api.action(s,'pin:'+k)
          api.action(s,'hole:'+h)
          if(s.w.placed[k]!==h||s.w.conflict)throw Error('Conflicting placement '+pair)
       }
    }
    if(flags.svg)return api.renderScreen(s,1360,true).svg
 }
 if(flags.hz)api.action(s,'hz:'+flags.hz)
 if(cmd==='simulate'){
   const mode=flags.mode||s.mode
   if(!['step','pulse','sine','db','phase'].includes(mode))throw Error('Unsupported response mode.')
   s.mode=mode
   return flags.csv?api.downloadData(s,'trace').body:api.responseFor(s)
 }
 if(cmd==='sweep'||cmd==='tune'){
    if(!flags.ref)throw Error('Choose a part with --ref.')
    api.selectPart(s,flags.ref)
    if(cmd==='tune')return api.tune(s.w.d,flags.ref,Number(flags.target))
    const rows=api.sweepExperiment(s.w.d,flags.ref,s.hz)
    return flags.csv?api.downloadData(s,'sweep').body:rows
 }
 if(cmd==='system'){
    Object.assign(s,{plant:flags.plant||s.plant,stress:Number(flags.stress||s.stress),disturbance:flags.fault||s.disturbance})
    if(flags.csv)return api.downloadData(s,'system').body
    const {samples,m,...r}=api.resultD(s)
    const data={plant:s.plant,load:s.stress,fault:s.disturbance,state:m.state,unit:m.unit,ceiling:m.goal,...r}
    if(flags.compare){
       const q=api.findControlD(s)
       data.alternative={improves:q.better,rule:q.rule,peak:q.best.peak,duty:q.best.duty,flips:q.best.flips}
    }
    return data
 }
 return api.summary(s)
}
if(require.main===module){
 try{const out=main(process.argv.slice(2));process.stdout.write(typeof out==='string'?out.trimEnd()+'\n':JSON.stringify(out,null,2)+'\n')}
 catch(e){console.error('BenchGuide D failed. '+e.message);process.exitCode=2}
}
module.exports=main
