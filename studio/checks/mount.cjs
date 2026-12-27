'use strict'
// The shipped HTML with its real event handlers in the existing in-memory
// fixture. Keep these results separate from an interactive browser audit.
const fs=require('node:fs'),path=require('node:path'),A=require('node:assert/strict')
const root=path.resolve(__dirname,'../..')
const source=fs.readFileSync(path.join(root,'reve/checks/mount.cjs'),'utf8')
    .split('async function benchTest(){')[0]
    .replace("appendChild(el){this.children.push(el)}","appendChild(el){if(el.tag==='fragment')this.children.push(...el.children);else this.children.push(el)}")
    .replace("BenchGuide-E.html","docs/index.html")
    .replace('vm.runInContext(code,ctx)','win.location={hash};doc.getElementById("app").clientWidth=width;win.innerHeight=height;vm.runInContext(code,ctx)')
const view=new Function('require','__dirname','hash','width','height',source+'\nreturn {win,app,ctrl,find,key,doc,wait,events,downloads,click,screen,elements,input,pointer,upload,tick}')
const open=(hash='',w=1366,h=768)=>view(require,__dirname,hash,w,h)
async function flow(){
 const p=open()
 const has=id=>!!p.ctrl.children.find(q=>q.dataset.key===id)
 const text=()=>p.elements.image.innerHTML
 A.match(p.doc.title,/Workspace · BenchGuide/)
 A.match(text(),/9 of 400/)
 const initial=p.find('cursor')['aria-valuenow']
 p.pointer('cursor',.1,.6)
 A.notEqual(p.find('cursor')['aria-valuenow'],initial)
 const prev=text()
 p.pointer('orbit',.4,.64)
 A.notEqual(text(),prev)
 await p.click('bg:reset','bg:part:C2','bg:tab:circuit')
 p.input('bgValue','3.3 µF')
 p.key(p.find('field:bgValue'),'Enter')
 await p.wait()
 A.match(text(),/3.3 µF/)
 await p.click('bg:undo','bg:redo','bg:tab:pcb','bg:mode:case','bg:grab:cover')
 A.match(p.downloads.at(-1).download,/cover-mm.stl/)
 await p.click('bg:mode:assembled','bg:tab:build','f-page:practice')
 A.match(p.doc.title,/breadboard/i)
 await p.click('e-board:map','hole:E7')
 A.match(p.find('hole:E9')['aria-label'],/C1\.2, selected lead/)
 await p.click('hole:E9')
 A.match(p.find('hole:E7')['aria-label'],/holds C1\.1/)
 A.match(p.find('hole:E9')['aria-label'],/holds C1\.2/)
 await p.click('bg:home','bg:tab:test')
 A(has('bg:fit'))
 p.app.clientWidth=390;p.events.resize()
 A(has('bg:fit'))
 await p.click('f-page:open')
 await p.upload('fern-sensors.csv',fs.readFileSync(path.join(root,'revf/examples/fern-sensors.csv')))
 await p.click('f-open')
 A.match(p.doc.title,/Replay a signal/)
 await p.click('bg:home','bg:tab:pcb')
 p.key(p.find('bg:tab:pcb'),'s',{ctrlKey:true});await p.wait()
 A.match(p.downloads.at(-1).download,/benchguide-project/)
 const json=JSON.parse(await p.downloads.at(-1).href.text())
 A.equal(json.device.lanes[1].c,3300)
 await p.click('f-page:open')
 await p.upload('saved.json',JSON.stringify(json))
 await p.click('f-open','f-confirm')
 A.match(p.doc.title,/Workspace · BenchGuide/)
 await p.click('bg:tab:circuit')
 A.match(text(),/3.3 µF/)
 const u=open('#test')
 await u.click('bg:fit','bg:keep','bg:grab:zip')
 A.match(u.downloads.at(-1).download,/benchguide-r2\.zip/)
 A.match(u.elements.image.innerHTML,/400 samples match/)
 A.equal(u.downloads.at(-1).href.type,'application/zip;charset=utf-8')
 await u.click('bg:tab:device','f-hot:0')
 const stamp=u.find('cursor')['aria-valuetext']
 for(let j=0;j<8;j++)await u.tick(50)
 A.notEqual(stamp,u.find('cursor')['aria-valuetext'])
 u.key(u.find('cursor'),'ArrowRight')
 await u.wait()
 A.match(u.find('cursor')['aria-valuetext'],/ms/)
 console.log('Native controls · keyboard, drag, upload, retest, playback and downloads passed.')
}
async function guides(){
 let n=0
 for(const id of ['timer','shadow','response','contact','placement','repair','probe','mask','rule']){
    const q=open('#try-'+id,n%2?390:1366)
    const total=Number(q.elements.announce.textContent.match(/Step 1 of (\d+)/)?.[1])
    A(total>=2&&total<=8)
    for(let j=0;j<total;j++){
       await q.click('walk:next')
       A.match(q.elements.announce.textContent,new RegExp(j===total-1?'Completed':'Step '+(j+2)))
       n++
    }
 }
 console.log('Guided examples · 9 paths and '+n+' steps passed.')
}
flow().then(guides).catch(e=>{console.error(String(e.stack||e).slice(0,710));process.exitCode=1})
