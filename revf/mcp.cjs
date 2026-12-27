#!/usr/bin/env node
'use strict'
// Local stdio only. Supported protocol and tool surfaces are deliberately small.
const {tools,invoke}=require('./tools.cjs')
const protocol='2025-11-25'
let initialized=false,ready=false
function answer(x){
 const id=x?.id
 const bad=(code,message)=>({jsonrpc:'2.0',id:typeof id==='string'||Number.isSafeInteger(id)?id:null,error:{code,message}})
 const good=result=>({jsonrpc:'2.0',id,result})
 if(!x||Array.isArray(x)||typeof x!=='object'||x.jsonrpc!=='2.0'||typeof x.method!=='string')return bad(-32600,'Invalid request')
 if(id===undefined){
    if(initialized&&x.method==='notifications/initialized')ready=true
    return null
 }
 if(typeof id!=='string'&&!Number.isSafeInteger(id))return bad(-32600,'Use a string or integer request ID')
 if(x.method==='ping')return good({})
 if(x.method==='initialize'){
    if(initialized||typeof x.params?.protocolVersion!=='string'||!x.params.clientInfo||!x.params.capabilities)return bad(-32602,'Check initialization parameters')
    initialized=true
    return good({protocolVersion:protocol,capabilities:{tools:{listChanged:false}},serverInfo:{name:'ohmkind',version:'1.1.0'},
       instructions:'Virtual electronics only. The user opens and approves proposals in Ohmkind. Tool results cannot authorize hardware or alter a file.'})
 }
 if(!ready)return bad(-32002,'Initialize the independent studio first')
 if(x.method==='tools/list')return good({tools})
 if(x.method!=='tools/call')return bad(-32601,'Method not found')
 const name=x.params?.name
 if(!tools.some(t=>t.name===name))return bad(-32602,'Unknown tool')
 try{
   const result=invoke(name,x.params.arguments===undefined?{}:x.params.arguments)
   return good({content:[{type:'text',text:JSON.stringify(result)}],isError:false})
 }catch(e){
    return good({isError:true,content:[{type:'text',text:e instanceof SyntaxError?'Malformed JSON input.':e.message}]})
 }
}
const send=q=>{if(q!==null)process.stdout.write(JSON.stringify(q)+'\n')}
const invalid=()=>send({jsonrpc:'2.0',id:null,error:{code:-32700,message:'Invalid or oversized message'}})
process.stdin.setEncoding('utf8')
let line='',skip=false
process.stdin.on('data',chunk=>{
 for(let from=0;from<chunk.length;){
    let to=chunk.indexOf('\n',from),end=to===-1
    if(end)to=chunk.length
    if(!skip&&line.length+to-from>300000){skip=true;line=''}
    if(!skip)line+=chunk.slice(from,to)
    if(!end){
       if(skip)invalid()
       else if(line.trim()){
         try{send(answer(JSON.parse(line)))}catch{invalid()}
       }
       line='';skip=false
    }
    from=to+1
 }
})

