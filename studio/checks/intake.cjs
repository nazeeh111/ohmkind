'use strict'
// Run the shipping parser, including replacement files that resolve late.
// Never evaluate a circuit, load a component model or open hardware.
const A=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path')
const a=require('../api.cjs'),x=a.DockBG
const file=name=>fs.readFileSync(path.join(__dirname,'../../examples',name),'utf8')
const circuit='* Unsupported package\nV1 in 0 1\nR1 in out 10k\nXU1 in out 0 CustomAmp\n.end\n'
const u=x.fresh(a.start()),go=k=>x.action(u,k)
x.launchStation(u,'case')
const board=()=>x.currentLab(u).core.w
const before=JSON.stringify(board())
let rejections=0
function rejected(text,match,at){
 go('open')
 u.paste=text
 go('review-text')
 A.equal(u.modal,'open');A(u.issue);A.equal(u.imported,null);A.equal(u.paste,text)
 A.match(u.issue.reason,match)
 const html=x.render(u)
 A(!html.includes('</textarea><button>'))
 A.match(html,/im-issue/);A.match(html,/aria-invalid="true"/)
 A(!html.includes('dg-toast dg-warn'));A(!html.includes('data-do="confirm-file"'))
 A(html.indexOf('class="dg-actions im-confirm"')>html.indexOf('id="im-issue"'))
 A.equal(JSON.stringify(board()),before)
 if(at){
    const target=go('import-line').selection
    A.equal(target.number,at)
    A.equal(text.slice(target.start,target.end),text.split('\n')[at-1])
 }else A.throws(()=>go('import-line'))
 go('close');rejections++
}
rejected(circuit,/XU1/,4)
rejected(circuit.replace('XU1','XU1 </textarea><button>'),/XU1/,4)
rejected(circuit.replace('10k','missingValue'),/missingValue/i,3)
rejected(circuit.replace('XU1','\n  XU1'),/XU1/,5)
rejected(circuit.replace('.end','XU1 in out 0 CustomAmp\n.end'),/XU1/,null)
rejected('V1 in 0 1\nR1 in out 10k\nC1 out 0 10n\n.include private.lib\n.end',/include/i,4)
rejected('V1 in 0 1\nR1 in out 10k\nC1 out 0 {CTEST}\n.end',/CTEST/i,3)
rejected('(kicad_sch (version 2024))',/KiCad/,null)
u.outNode='absent'
rejected(file('passive.asc'),/Output node/,null)
u.outNode=''
for(const [n,name] of ['passive.asc','active.cir','multistage.cir'].entries()){
 go('open');u.paste=file(name);go('review-text')
 A.equal(u.modal,'reviewFile');A(!u.issue)
 A.match(x.render(u),/Equivalent/)
 go('confirm-file')
 A.equal(board().d.out,'out')
 A.equal(x.currentLab(u).title,(n?'SPICE':'LTspice')+' circuit '+(n+1))
}
// An output preview may change only the staged file. Closing it returns
// to the same exercise, with the circuit and the pasted text untouched.
go('open')
u.paste='V1 in 0 1\nR_LONG_REFERENCE in out 10k\nC1 out 0 100n\n.end'
go('review-text')
A.equal(u.modal,'reviewFile')
A.match(x.render(u),/im-groups/)
A.match(x.render(u),/R_LONG_REFERENCE.1/)
go('close')
const prior=JSON.stringify(board())
go('start');go('story:build');go('lab:open')
u.paste=file('active.cir');go('review-text')
const offer=u.imported
A.match(x.render(u),/Read voltage at/)
A.match(x.render(u),/class="cp-map"/)
A.doesNotMatch(x.render(u),/dg-split/)
A.doesNotMatch(x.render(u),/data-do="lab:select:|data-do="lab:net:/)
go('intake-node:0')
A.equal(u.imported.candidate.d.out,'mid')
A.equal(u.imported.candidate.d.normalized,offer.candidate.d.normalized)
A.equal(JSON.stringify(board()),prior)
A.throws(()=>go('intake-node:91'))
go('intake-back')
A.equal(u.modal,'open');A.equal(u.paste,file('active.cir'))
A.equal(u.imported,null)
go('review-text')
A.equal(u.imported.candidate.d.out,'mid')
go('escape');A.equal(u.modal,'start');A.equal(u.story,'build')
A.equal(JSON.stringify(board()),prior)
go('open');u.paste=file('active.cir');go('review-text')
go('intake-node:1');go('confirm-file')
A.equal(board().d.out,'out');A.equal(u.modal,'');A.equal(u.outNode,'')
async function runFiles(){
 const body=fs.readFileSync(path.join(__dirname,'../../docs/index.html'),'utf8').split('<script>')[1].split('</script>')[0]
 const win={location:{hash:'#assembly'},innerWidth:390,innerHeight:840,scrollTo(){},addEventListener(){}}
 const doc={hidden:false,documentElement:{classList:{toggle(){}}},getElementById:()=>({})}
 const events={},el={dataset:{},addEventListener:(k,v)=>events[k]=v,querySelector(){return null},querySelectorAll:()=>[]}
 const props={paint(){A.fail('Lost the current screen')}}
 const m=new Function('window','document','el','props','setTimeout','clearTimeout',body.replace(/\nmountD\(\)\s*$/,'')+
    '\nconst s=createF();openBG(s,"");return DockBG.attach(s,el,{querySelector:()=>({})},{},props)')(win,doc,el,props,()=>0,()=>{})
 A(m.redraw())
 const bytes=s=>new TextEncoder().encode(s)
 const incoming=(name,text)=>({name,size:bytes(text).length,arrayBuffer:async()=>bytes(text).buffer})
 await m.read(incoming('stage.cir',circuit.replaceAll('\n','\r\n')))
 A.match(el.innerHTML,/Check line 4/);A.match(el.innerHTML,/Edit this copy/i)
 A.match(el.innerHTML,/data-do="import-line"/);A(!el.innerHTML.includes('data-do="confirm-file"'))
 await m.read(incoming('valid.asc',file('passive.asc')))
 A.match(el.innerHTML,/data-do="confirm-file"/)
 await m.read(incoming('broken.cir',circuit))
 A.match(el.innerHTML,/broken[.]cir/);A(!el.innerHTML.includes('data-do="confirm-file"'))
 let arrive
 const late=m.read({name:'late.asc',size:100,arrayBuffer:()=>new Promise(resolve=>{arrive=resolve})})
 events.input({target:{dataset:{field:'paste'},value:'* my next draft'}})
 arrive(bytes(file('passive.asc')).buffer);await late
 A(m.redraw());A.match(el.innerHTML,/my next draft/);A(!el.innerHTML.includes('data-do="confirm-file"'))
}
runFiles().then(()=>console.log(JSON.stringify({rejections,verified:4,retargeted:true,lateReadsIgnored:1,physical:false})))
