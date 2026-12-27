'use strict'
// Exercise the real mount, click, keyboard and file handlers in the existing
// DOM fixture. This tests URL dispatch and state, not browser tab creation.
const fs=require('node:fs'),path=require('node:path'),A=require('node:assert/strict')
const setup=fs.readFileSync(path.join(__dirname,'../../reve/checks/mount.cjs'),'utf8')
    .split('async function benchTest(){')[0]
    .replace("appendChild(el){this.children.push(el)}","appendChild(el){if(el.tag==='fragment')this.children.push(...el.children);else this.children.push(el)}")
    .replace("'../../BenchGuide-E.html'","'../../'+bundle")
    .replace('vm.runInContext(code,ctx)','win.location={hash};doc.getElementById("app").clientWidth=width;win.innerHeight=height;vm.runInContext(code,ctx)')
const run=new Function('require','__dirname','bundle','hash','width','height',setup+'\nreturn {win,app,ctrl,find,key,doc,wait,events,downloads,click,screen,elements}')
const view=(hash='',width=1366,bundle='Ohmkind.html')=>run(require,__dirname,bundle,hash,width,768)
async function go(){
 const base=view()
 await base.click('f-hot:0','f-mark:1','f-page:help')
 const labels=['timer','shadow','response','contact','placement','repair','probe','mask','rule']
 const links=labels.map(k=>base.find('guide-link:'+k))
 for(let [j,el] of links.entries()){
    A.equal(el.tag,'a')
    A.equal(el.target,'_blank')
    A.equal(el.rel,'noopener noreferrer')
    A.equal(el.href,'#try-'+labels[j])
    A.match(el['aria-label'],/new tab/)
 }
 base.ctrl.onclick({target:links[0],detail:1})
 A.match(base.doc.title,/Guided experiments/)
 await base.click('f-back')
 A.match(base.find('cursor')['aria-valuetext'],/520 ms|0\.52 s/)
 let count=0
 for(const [i,link] of links.entries()){
    const q=view(link.href,i%2?390:1366)
    const n=+q.elements.announce.textContent.match(/Step 1 of (\d+)/)?.[1]
    A(n>=2&&n<=6,'Boot step '+link.href)
    for(let j=0;j<n;j++){
       const step=q.ctrl.children.find(el=>el['aria-label'].startsWith('Current step.'))
       A(step,'Missing step '+link.href+' '+j)
       const b=j%2?step:q.find('walk:next')
       q.key(b,'Tab')
       await q.click(b.dataset.key)
       A(q.elements.announce.textContent.includes(j===n-1?'Completed':'Step '+(j+2)+' of '+n),link.href+' '+j+' '+q.elements.announce.textContent)
       count++
    }
    await q.click('walk:restart','reader')
    A.match(q.elements.readerInfo.innerHTML,/Step 1 of/)
    q.key(q.find('walk:next'),'Escape');await q.wait()
    A(!q.ctrl.children.some(el=>el.dataset.key.startsWith('walk:')))
    A.equal(q.downloads.length,0)
 }
 A.equal(count,37)
 const second=view('#try-placement',320,'Meet-Ohmkind.html')
 await second.click('e-board:map','hole:C5')
 second.app.clientWidth=1160
 second.events.resize()
 await second.click('walk:previous')
 A(second.find('hole:C5')['aria-label'].includes('Current step'))
 await second.click('hole:C5','walk:leave')
 second.screen(/C5/)
 const res=view('#try-contact')
 await res.click('f-survey:edit')
 A.match(res.elements.announce.textContent,/expired/)
 const data=Buffer.from(fs.readFileSync(path.join(__dirname,'../../examples/passive.asc')))
 await res.events.drop({preventDefault(){},dataTransfer:{types:['Files'],files:[{name:'passive.asc',size:data.length,arrayBuffer:async()=>data}]}})
 await res.wait()
 A(!res.ctrl.children.some(b=>b.dataset.key.startsWith('walk:')))
 res.find('f-open')
 const record=view('#case-01',390)
 record.find('f-series:case')
 await record.click('f-survey:edit','f-survey:fresh','f-fit-evidence')
 record.screen(/988 nF/)
 await record.click('f-survey:edit','f-survey:fresh','f-revision:7')
 record.screen(/0\.096 V/)
 await record.click('reader')
 A.match(record.elements.readerInfo.innerHTML,/Inspection history/)
 A.match(record.elements.readerInfo.innerHTML,/0\.637 V/)
 const untrusted=view('#try-contact:open')
 A(!untrusted.ctrl.children.some(b=>b.dataset.key.startsWith('walk:')))
 A(untrusted.find('f-hot:0'))
 console.log('Nine guide links, 37 transitions, independent original session, direct placement, resize, previous, replay, Escape, text view, drop, and an unknown fragment checked.')
}
go().catch(e=>{console.error(String(e).slice(0,380),e.stack?.split('\n').filter(k=>k.trim().startsWith('at ')).slice(0,5));process.exitCode=1})
