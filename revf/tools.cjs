'use strict'
// A small model-independent surface. No paths, device handles, uploads, commands
// or mutations are accepted. The trusted HTML is read by index.cjs at startup.
const a=require('./index.cjs')
const names=['ohmkind_catalog','ohmkind_draft','ohmkind_test','ohmkind_compare','ohmkind_fit','ohmkind_experiment','ohmkind_receiver']
const edit={type:'object',additionalProperties:false,properties:{control:{type:'string',enum:a.controlsF},value:{type:'string',minLength:1,maxLength:30}},required:['control','value']}
const base={type:'string',description:'Exact JSON text of the base object from a device brief. Includes revision and device only.',minLength:16,maxLength:10000}
function tool(name,description,properties){
 return {name,description,inputSchema:{type:'object',additionalProperties:false,properties,required:Object.keys(properties)},
    annotations:{readOnlyHint:true,openWorldHint:false,idempotentHint:true,destructiveHint:false}}
}
const sources=['device','switch-a','switch-b','burst','sequence']
const cases=['single','hidden','heavy']
const frequencies=[10,30,100,300,1000,3000,10000]
const experimentSchema={
 base,stimulus:{type:'string',enum:sources,description:'Use the device opening, switch one sensor, try the short burst or play the sequence.'},
 after_ms:{type:'integer',minimum:10,maximum:3990,multipleOf:10,description:'Change the input just after this 10 ms clock sample.'},
 channel:{type:'string',enum:['A','B']},
 level:{type:'string',enum:['low','high'],description:'Source level preset, independent of whether the logic is active high.'},
 hold_ms:{type:'integer',minimum:0,maximum:3990,multipleOf:10,description:'Duration in 10 ms steps. Zero finds the shortest duration that changes an output request.'}
}
function experiment(args,archive=false){
 exact(args,Object.keys(experimentSchema))
 const b=packet(args),s=a.createF(),f=a.makeWorkF(b.device)
 s.e.product=f
 f.rev=b.revision
 const {stimulus,after_ms:at,channel,level,hold_ms:hold}=args
 const clk=n=>Number.isInteger(n)&&n>=0&&n%10===0
 if(!clk(at)||!clk(hold)||!at||at>=4000||at+hold>4000)throw Error('Use 10 ms increments with the change inside the four-second record.')
 const lane=['A','B'].indexOf(channel)
 if(!sources.includes(stimulus)||lane<0||!f.d.lanes[lane]||!['low','high'].includes(level))throw Error('Choose an available source and sensor setting.')
 const key={'switch-a':'f-hot:0','switch-b':'f-hot:1',burst:'f-world:pulse',sequence:'f-world:sweep'}[stimulus]
 if(key)a.action(s,key)
 a.action(s,'cursor',(at/10-1)/399)
 a.action(s,'f-try')
 a.action(s,'f-alt:lane:'+lane)
 a.action(s,'f-alt:level:'+(level==='high'?1:0))
 const q=a.experimentF(f)
 if(hold){
    q.count=hold/10
    a.refreshExperimentF(q)
 }else a.action(s,'f-alt:find')
 const answer={simulated:true,revision:b.revision,hardware:false,verifiedRepair:false,referenceTest:false,
    stimulus,after_ms:at,channel,level,shortest_ms:q.search?q.search.shortest===null?null:q.search.shortest*10:undefined}
 if(q.search?.shortest===null){
    if(archive)throw Error('No duration changed the output request.')
    return {...answer,different_ms:0,message:a.searchWordsF(q)}
 }
 if(archive)return JSON.parse(a.action(s,'f-alt:save').body)
 const instant=n=>n>=0?q.rows[n].ms:null
 return {...answer,hold_ms:q.count*10,firstInput_ms:instant(q.diff.input),firstRule_ms:instant(q.diff.gate),
   firstOutput_ms:instant(q.diff.output),different_ms:q.diff.apart*10,
   outcome:a.trialNoteF(q),steps:a.trialStepsF(q).map(([index,name,why])=>({at_ms:instant(index),name,why}))}
}
function receiver(args){
 exact(args,['example','hz'])
 const n=cases.indexOf(args.example)
 if(n<0||!frequencies.includes(args.hz))throw Error('Choose one named receiver example and a listed frequency.')
 const item=a.leadStudyF(n,args.hz)
 return {...item,example:args.example,source_ohm:100000,stripCount:1,phaseUnit:'degrees',skewUnit:'ns',extraUnit:'pF',
    interpretation:a.receiverWordsF(item).slice(0,2),hardware:false,permit:false}
}

const tools=[
 tool(names[0],'List available sensors, rules, outputs, example IDs, controls and limits.',{}),
 tool(names[1],'Start a virtual device from a supported example ID or a short rule. Returns its assumptions for human review.',{
    idea:{type:'string',minLength:1,maxLength:200}}),
 tool(names[2],'Test the exact supplied design under reference signals and sampled component tolerances. Returns timing, plan and passive card findings.',{base}),
 tool(names[3],'Compare proposed edits to the current device. Returns a change document for a person to open in Ohmkind. Cannot apply edits.',{
   base,reason:{type:'string',minLength:1,maxLength:300},edits:{type:'array',minItems:1,maxItems:a.controlsF.length,items:edit}}),
 tool(names[4],'Find a candidate wait for a 10 ms sensor timeline with a target output. The caller supplies CSV content. No files are read.',{
   base,csv:{type:'string',minLength:1,maxLength:160000}}),
 tool(names[5],'Compare two nominal sensor runs, changing one input after the selected sample. Does not mutate the original or count as a reference test.',experimentSchema),
 tool(names[6],'Compare receiver phase and circuit loading at 100 kΩ on one tap. Signed simulated errors only. Never approves a measurement.',{
   example:{type:'string',enum:cases},hz:{type:'integer',enum:frequencies}})
]
function exact(obj,fields){
 if(!obj||typeof obj!=='object'||Array.isArray(obj)||Object.keys(obj).length!==fields.length||fields.some(k=>!Object.hasOwn(obj,k)))throw Error('Use only the required named arguments.')
}
function text(v,limit){
 if(typeof v!=='string'||!v.trim()||v.length>limit)throw Error('Check the size and content of this input.')
 return v
}
function catalog(){
 return {name:'Ohmkind',scope:'Local virtual device design. No hardware actions. Passive signal cards only.',
   inputs:a.inputsF,outputs:a.outputsF,logic:['single','all','any'],examples:a.presetsF.map(([id,name,brief])=>({id,name,brief})),
   proposals:{fields:a.controlsF,units:'hold in ms (0 to 2000, multiple of 10), threshold in sensor units, resistance in ohms (1k to 100k), capacitance in nF (1 to 1e6). All values are strings. Use high or low for side, true or false for polar.'}}
}
function packet(args){
 const p=JSON.parse(text(args.base,10000))
 exact(p,['device','revision'])
 if(!Number.isInteger(p.revision)||p.revision<1||p.revision>99999990)throw Error('Invalid base revision.')
 return a.packetF(p.device,p.revision)
}
function invoke(name,args){
 const item=tools.find(t=>t.name===name)
 if(!item)throw Error('Unrecognized tool.')
 exact(args,item.inputSchema.required)
 if(name===names[0])return catalog()
 if(name===names[1]){
    const idea=text(args.idea,200).trim()
    const draft=a.presetsF.some(p=>p[0]===idea)?{device:a.presetF(idea),assumptions:['Reference starter design.']} : a.ideaF(idea)
    return {base:a.packetF(draft.device,1),assumptions:draft.assumptions,summary:a.promiseF(draft.device),hardware:false}
 }
 if(name===names[5])return experiment(args)
 if(name===names[6])return receiver(args)
 const b=packet(args)
 if(name===names[2])return {revision:b.revision,simulated:true,hardware:false,summary:a.outcomeF(a.reviewF(b.device))}
 if(name===names[3])return a.inspectProposalF(b,{format:a.proposalVersionF,base:b,reason:args.reason,edits:args.edits})
 if(name===names[4]){
    const r=a.parseDriveF(text(args.csv,160000),b.device),opt=a.fitWaitF(b.device,r)
    if(!opt)return {candidate:null,hardware:false,reason:'No better wait passed the standard tests among the twelve best candidates.'}
    const p=a.makeProposalF(b,opt.device,'Compare a wait of '+opt.device.wait+' ms on separate inputs before adopting this timing change.')
    return {beforeErrors:opt.before,afterErrors:opt.errors,rows:400,...a.inspectProposalF(b,p)}
 }
}
const functions=tools.map(({name,description,inputSchema})=>({type:'function',name,description,parameters:inputSchema,strict:true}))
module.exports=Object.freeze({tools,invoke,functions,catalog,experiment})

