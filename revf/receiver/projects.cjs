'use strict'
// Turn the independently solved input records into ordinary studio files.
// Running without an output folder checks byte reproduction and reopening.
const fs=require('node:fs'),path=require('node:path'),A=require('node:assert/strict')
const a=require('../index.cjs'),{read,doc,digest,hash}=require('../study/load.cjs')
const dir=path.join(__dirname,'sequence')
const projectRoot=path.join(__dirname,'..','examples')
const records=read(path.join(dir,'inputs.json.gz')),results=doc(path.join(dir,'report.json'))
const out=process.argv[2]&&path.resolve(process.argv[2])
if(out)fs.mkdirSync(out)
A.equal(results.program,hash)
A(results.passed)
const choose=[['passive-1','filter'],['active-2','buffer'],['multistage-3','ladder']]
function launch(bytes,name){
 const s=a.createF()
 a.action(s,'f-page:open')
 a.fileReadE(s,bytes,name)
 a.action(s,'f-open')
 a.action(s,'f-inspect-file')
 A.equal(a.recordSourceF(s),s)
 return s
}
for(const [id,part] of choose){
 const files=records[id],truth=results.cases[id].large,name='repair-'+part+'.json'
 const s=launch(Buffer.from(JSON.stringify(files.contact)),'contact.json')
 for(const key of ['large','final']){
    a.action(s,'f-survey:edit')
    a.fileReadE(s,Buffer.from(JSON.stringify(files[key])),key+'.json')
 }
 A(a.benchFactsE(s.w).accepted)
 const body=Buffer.from(a.action(s,'e-bsave:project').body)
 const target=path.join(out||projectRoot,name)
 if(out)fs.writeFileSync(target,body,{flag:'wx'})
 const bytes=fs.readFileSync(target)
 A(bytes.equals(body),'Export changed for '+name)
 const session=launch(bytes,name),w=session.w
 A.deepEqual(w.observed,[files.contact.raw,files.large.raw,files.final.raw])
 A(a.benchFactsE(w).accepted)
 a.action(session,'f-record-view:history')
 const rows=a.inspectionListF(w)
 A.deepEqual(rows.map(r=>r.code),['contact','performance','healthy'])
 A.deepEqual(rows.map(r=>r.point),truth.map(v=>v.step1msV===null?'—':v.step1msV.toFixed(3)+' V'))
 for(let width of [320,390,800,1024,1366,1440]){
    for(let rev of [1,2,3]){
       a.action(session,'f-revision:'+rev)
       const pic=a.renderScreen(session,width,true)
       A(pic.svg.includes('Revision '+rev)&&!/\bNaN\b|\bundefined\b/.test(pic.svg))
       A(pic.buttons.some(q=>q.id==='e-bsave:sheet'))
       if(rev>1)A(pic.svg.includes(rows[1].point)&&pic.svg.includes(rows[2].point))
       A.equal(session.w.rev,3)
    }
 }
 const brief=a.action(session,'e-bsave:sheet').body
 A(brief.includes('Before edit · revision 2 to 3')&&brief.includes(rows[1].point)&&brief.includes(rows[2].point))
 A(a.benchFactsE(w).accepted)
 console.log(name,body.length,digest(body),rows[0].contact,rows[1].point,rows[2].point)
}
