'use strict'
// A small model-independent surface. No paths, device handles, uploads, commands
// or mutations are accepted. The trusted HTML is read by index.cjs at startup.
const a=require('./index.cjs')
const names=['ohmkind_catalog','ohmkind_draft','ohmkind_test','ohmkind_compare','ohmkind_fit']
const edit={type:'object',additionalProperties:false,properties:{control:{type:'string',enum:a.controlsF},value:{type:'string',minLength:1,maxLength:30}},required:['control','value']}
const base={type:'string',description:'Exact JSON text of the base object from a device brief. Includes revision and device only.',minLength:16,maxLength:10000}
function tool(name,description,properties){
 return {name,description,inputSchema:{type:'object',additionalProperties:false,properties,required:Object.keys(properties)},
    annotations:{readOnlyHint:true,openWorldHint:false,idempotentHint:true,destructiveHint:false}}
}
const tools=[
 tool(names[0],'List available sensors, rules, outputs, example IDs, controls and limits.',{}),
 tool(names[1],'Start a virtual device from a supported example ID or a short rule. Returns its assumptions for human review.',{
    idea:{type:'string',minLength:1,maxLength:200}}),
 tool(names[2],'Test the exact supplied design under reference signals and sampled component tolerances. Returns timing, plan and passive card findings.',{base}),
 tool(names[3],'Compare proposed edits to the current device. Returns a change document for a person to open in Ohmkind. Cannot apply edits.',{
   base,reason:{type:'string',minLength:1,maxLength:300},edits:{type:'array',minItems:1,maxItems:a.controlsF.length,items:edit}}),
 tool(names[4],'Find a candidate wait for a 10 ms sensor timeline with a target output. The caller supplies CSV content. No files are read.',{
   base,csv:{type:'string',minLength:1,maxLength:160000}})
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
module.exports=Object.freeze({tools,invoke,functions,catalog})

