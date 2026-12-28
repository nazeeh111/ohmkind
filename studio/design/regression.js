// A saved test is an input, a goal and a declared acceptance rule. Replay it
// on every revision. Never accept stored results or use other tests to fit.
const benchTestModel='BG-RC-10ms-v1'
function validateTests(data){
 requireBG(Array.isArray(data)&&data.length<=8,'Save up to eight named tests per design.')
 const names=new Set()
 for(const test of data){
    checkKeysF(test,['model','name','inputs','csv','limit'],'saved test')
    cleanTextF(test.name,48,'the test name')
    requireBG(!names.has(test.name.toLowerCase()),'Choose a different name for each test.')
    names.add(test.name.toLowerCase())
    requireBG(test.model===benchTestModel&&[0,10].includes(test.limit),'Choose exact edges or a 10 ms tolerance.')
    requireBG(Array.isArray(test.inputs)&&[1,2].includes(test.inputs.length)&&test.inputs.every(k=>typeof k==='string'&&Object.hasOwn(inputsF,k)),'Unknown test input.')
    const driver=parseDriveF(test.csv,{lanes:test.inputs.map(id=>laneF(id))})
    requireBG(driver.want,'A saved test needs a desired output.')
 }
 return copyF(data)
}
function toggleTimes(bits){
 const edges=[]
 for(let i=1;i<bits.length;i++)if(bits[i]!==bits[i-1])edges.push((i+1)*10)
 return edges
}
function measureEdges(trace,rows){
 const actual=trace.map(q=>Number(q.on)),goal=rows.map(q=>q.want)
 const a=toggleTimes(actual),b=toggleTimes(goal)
 const comparable=a.length===b.length&&actual[0]===goal[0]
 const errors=actual.flatMap((v,j)=>v!==goal[j]?[j]:[])
 const mismatches=errors.length
 const peak=comparable?Math.max(0,...a.map((v,i)=>Math.abs(v-b[i]))):null
 return {mismatches,first:errors.length?trace[errors[0]].ms:null,peak,actual:a,desired:b}
}
function edgeNear(trace,rows,index){
 const sameAt=j=>Number(trace[j].on)===rows[j].want
 if(!trace[index]||sameAt(index))return null
 let lo=index,hi=index
 while(lo>0&&!sameAt(lo-1))lo--
 while(hi<trace.length&&!sameAt(hi))hi++
 if(!lo||hi===trace.length)return null
 // Pair only isolated, same-direction transitions. Ignore pulses where a
 // channel changes twice or both channels switch together during the gap.
 const actual=[],goal=[]
 for(let j=lo;j<=hi;j++){
   if(trace[j].on!==trace[j-1].on)actual.push(j)
   if(rows[j].want!==rows[j-1].want)goal.push(j)
 }
 if(actual.length!==1||goal.length!==1)return null
 const time=i=>trace[i].ms
 return {current:time(actual[0]),target:time(goal[0]),offset:time(actual[0])-time(goal[0]),on:!!trace[actual[0]].on}
}
function scoreTest(d,test){
 if(!same(test.inputs,d.lanes.map(l=>l.id)))return {name:test.name,compatible:false,pass:false}
 const input=parseDriveF(test.csv,d),corners=combinationsF(d)
 const results=corners.map((corner,i)=>{
   const trace=simulationF(d,400,(lane,j)=>input.rows[j].input[lane],corner,true)
   const {mismatches,first,peak}=measureEdges(trace,input.rows)
   const pass=peak!=null&&peak<=test.limit
   return {corner,first,mismatches,peak,pass,index:i}
 })
 const misses=results.filter(v=>!v.pass)
 return {name:test.name,compatible:true,pass:!misses.length,limit:test.limit,settings:results.length,
    passed:results.length-misses.length,nominal:results[0],firstFailure:misses[0]||null,
    exact:results.filter(t=>!t.mismatches).length,results}
}
function testResults(u,d=product(u).d){
 const tests=u.tests||[]
 if(!tests.length)return []
 if(u.testCache?.d===d&&tests===u.testCache.tests)return u.testCache.rows
 const rows=tests.map(t=>scoreTest(d,t))
 u.testCache={d,tests,rows}
 return rows
}
function proofSummary(f){
 if(!fernInputBG(f))return null
 const a=stateBG(f)
 if(a.stress?.key!==stampF(f.d))a.stress=testShiftBG(f.d)
 const z=a.stress
 return {scope:'Separate shifts of light start and end, 17 parameter settings per pair',
    total:z.total,exact:z.exact,within10ms:z.within,missedSamples:z.missed,worstEdgeMs:z.worst,
    allSettings:z.cells.filter(cell=>cell.count===z.corners.length).length,pairs:z.cells.length}
}
function exerciseSummary(f){
 return f.d.lanes.map((lane,i)=>{
    const stage=f.boards?.[i]
    if(!stage||stage.source!==deckF(lane))return {lane:refLetter(i),status:'No current practice scan'}
    const w=currentE(stage.u).s.w,facts=benchFactsE(w)
    return {lane:refLetter(i),revision:w.rev,placed:Object.keys(w.placed).length,physical:false,
       status:facts.current?'Simulation · '+facts.finding:'No current practice scan',
       occupied:facts.occupied,contacts:facts.current?facts.good:null,connected:facts.current?facts.matched:null,
       identities:facts.current?facts.identities:null}
 })
}
function nextTestName(u){
 const names=new Set(u.tests.map(t=>t.name.toLowerCase()))
 let n=1
 while(names.has('test '+n))n++
 return 'Test '+n
}
function timingEntry(f,cell,limit){
 const {start,end}=cell,{rows}=shiftedInputBG(start,end)
 // CSV samples use the same right-edge times as the simulator.
 const data=rows.filter((r,i)=>!i||r.want!==rows[i-1].want||r.input.some((x,j)=>x!==rows[i-1].input[j]))
 const csv=[csvColumnsF(f.d)+',want',...data.map(v=>[v.ms,...v.input,v.want].join(','))].join('\n')+'\n'
 const name='Light '+start+' / '+end+' ms · '+(limit?'±10 ms':'exact')
 return {name,csv,inputs:f.d.lanes.map(l=>l.id),model:benchTestModel,limit}
}
function saveTimingCase(u,limit){
 const f=product(u),report=currentStressBG(f),cell=report?.cells[u.shiftCell]
 requireBG(cell&&u.modal==='shifts','Choose a cell from the timing experiment.')
 const entry=timingEntry(f,cell,limit)
 requireBG(!u.tests.some(t=>same({...t,name:entry.name},entry)),'This timing requirement is already saved.')
 let name=entry.name,i=2
 while(u.tests.some(t=>t.name.toLowerCase()===name.toLowerCase()))name=entry.name+' ('+(i++)+')'
 entry.name=name
 u.tests=validateTests([...u.tests,entry])
 u.check=null;u.testCache=null;testAction(u,'tests')
 const result=testResults(u,u.trial?.next||f.d).at(-1)
 u.notice='Saved '+name+'. '+result.passed+' of '+result.settings+' settings pass'+(u.trial?' in the preview.':'.')
}
function testAction(u,op,x){
 const f=product(u)
 if(op==='tests'){
   u.testName=nextTestName(u)
   u.testLimit=0;u.modal='tests'
 }else if(op==='add-test'){
   requireBG(f.csv?.want&&f.mode==='recorded','Select a recording with a goal or draw one first.')
   const test={name:String(u.testName||'').trim(),csv:f.csv.text,inputs:f.d.lanes.map(l=>l.id),model:benchTestModel,limit:u.testLimit}
   u.tests=validateTests([...u.tests,test])
   u.check=null;u.testName=nextTestName(u)
 }else if(op==='test-limit')u.testLimit=+x
 else if(op==='remove-test'){
    requireBG(u.tests[x],'Select a test from this project.')
    u.lastTest=u.tests[x];u.tests=u.tests.filter((_,i)=>i!==Number(x));u.check=null
 }else if(op==='restore-test'){
    requireBG(u.lastTest,'No recent test to restore.')
    u.tests=validateTests([...u.tests,u.lastTest]);u.lastTest=null;u.check=null
 }else if(op==='inspect-test'){
    const t=u.tests[x],r=testResults(u)[x]
    requireBG(r?.compatible,'This test uses different inputs. Restore those sensors before replaying.')
    commitDrive(u,t.csv,t.name)
    setAtF(f,r.nominal.first==null?0:r.nominal.first/10-1);u.scope='logic'
 }
}
function studyCard(u,report){
 const p=report?.study
 if(!p)return ''
 return `<section class="rg-study">
   ${bar(line('Beyond the recording','graph'),btn('shifts','See variations','right','dg-out'))}
   <p>We shifted when the light changes relative to the soil reading. Each timing pair was tested at 17 settings for resistance and capacitance.</p>
   <div class="rg-figures">${[[p.exact,'Exact matches'],[p.within10ms,'Within 10 ms'],[p.allSettings,'Timing pairs exact at all settings']].map(([n,k],i)=>`<div><strong>${n} <em>/ ${i===2?p.pairs:p.total}</em></strong><span>${k}</span></div>`).join('')}</div>
   <small>${p.worstEdgeMs==null?'Some runs do not have the two expected transitions.':'Largest timing difference was '+p.worstEdgeMs+' ms.'} This separate simulation is informational. Save a test to require a timing limit.</small>
 </section>`
}
function savedTests(u){
 const f=product(u),q=testResults(u),trial=u.trial&&testResults(u,u.trial.next)
 const rows=q.map((r,i)=>{
    const t=u.tests[i],bad=r.firstFailure,delta=trial?.[i]
    const corner=bad?.corner.map(([a,b],n)=>'R'+(n+1)+' '+(a===0?'nominal':a>0?'+1%':'−1%')+' · C'+(n+1)+' '+(b===0?'nominal':b>0?'+10%':'−10%')).join(', ')
    const feedback=r.compatible?`<p>${r.passed} of ${r.settings} settings meet ${t.limit?'the 10 ms allowance':'the exact goal'}. ${r.nominal.mismatches} nominal samples differ.</p>
       ${bad?`<small>First failing setting · ${esc(corner)}. First difference at ${bad.first} ms.</small>`:''}
       ${delta?`<p>Preview · ${delta.compatible?delta.passed+' of '+delta.settings+' settings meet the goal.':'Different sensors.'}</p>`:''}`:
       '<p>Input channels changed. Restore the sensors or remove this test.</p>'
    return `<article class="rg-test">${bar(line(r.name,r.pass?'check':'warn'),mini('remove-test:'+i,'minus','Remove '+r.name))}
      ${feedback}${btn('inspect-test:'+i,'Replay nominal input','graph','dg-light',!r.compatible||!!u.trial)}
    </article>`
 }).join('')
 return `<p>Keep signals you care about. Every saved test must pass at the planned values and at each modeled tolerance limit before you can export a ZIP.</p>
    ${rows}${u.lastTest?btn('restore-test','Restore '+u.lastTest.name,'undo','dg-out'):''}
    ${f.csv?.want&&f.mode==='recorded'?`<section class="dg-section">${line('Save current signal','plus')}
      ${inp('testName','Test name',u.testName,'maxlength="48"')}
      <div class="dg-seg">${btn('test-limit:0','Exact edges','',on(!u.testLimit))}${btn('test-limit:10','Within 10 ms','',on(!!u.testLimit))}</div>
      <small>The output must start in the right state and switch the right number of times. Choose how early or late each switch can be.</small>
      ${btn('add-test','Save and test','check','dg-primary',u.tests.length>=8)}</section>`:links([['Draw a goal','sequence','edit'],['Choose a signal','signals','folder']],'dg-out')}
    ${u.trial?btn('close','Back to preview','left','dg-out'):u.tests.length?btn('review','Check full design','check','dg-out'):''}`
}
function errorStarts(t){
 return t.errors.filter((n,j,indices)=>!j||indices[j-1]!==n-1||t.trace[n].on!==t.trace[n-1].on)
}
function compareInterval(u){
 const f=product(u)
 if(!f.csv?.want||f.mode!=='recorded')return ''
 const t=target(f),j=t.errors.includes(f.at)?f.at:t.errors[0]
 if(j==null)return ''
 const edge=edgeNear(t.trace,f.csv.rows,j),starts=errorStarts(t)
 const lo=clip(Math.round(j-8),0,373),hi=lo+27
 const w=640,h=u.trial?.replay?145:104,g=new Canvas(w),x=j=>100+(j-lo)*19.3
 const sample=t.trace[j].ms
 const rows=[['Command',orange,t.trace.map(k=>+k.on)],['Goal','#c3d5e5',f.csv.rows.map(k=>k.want)]]
 if(u.trial?.replay)rows.push(['Preview',green,u.trial.replay.trace.map(k=>+k.on)])
 for(let n=lo;n<hi;n++){
    g.line(x(n),3,x(n),h-19,'#37414d',.75)
    if(t.errors.includes(n))g.rect(x(n),2,19.3,h-19,'#f88c3733')
 }
 for(const [i,[name,tint,values]] of rows.entries()){
    const y=35+41*i
    g.mid(46,y-12,name,13,tint,590)
    let path=''
    for(let n=lo;n<hi;n++)path+=(n===lo?'M'+x(n)+' ':'V')+(y-21*values[n])+'H'+x(n+1)
    g.path(path,tint,2.4)
 }
 for(let j=lo;j<hi;j+=5)g.mid(x(j),h-8,(j+1)*10+' ms',11,dim,500,true)
 if(f.at>=lo&&f.at<hi)g.line(x(f.at)+9.65,0,x(f.at)+9.65,h-20,light,1.5)
 const note=edge?edge.current+' ms vs '+edge.target+' ms · '+Math.abs(edge.offset)+' ms '+(edge.offset>0?'late':'early'):'Different state at '+sample+' ms'
 return `<section class="rg-edge">${bar(line(note,'graph'),starts.length===1&&starts[0]===f.at?'<small>One interval</small>':btn('next-error',starts.length===1?'Go to difference':'Next difference','forward','dg-light'))}
    <div class="rg-chart">${stage(g,w,h,'edge')}</div>
    <small>Each column is 10 ms. The orange band marks disagreements between the current model and the goal.</small></section>`
}
