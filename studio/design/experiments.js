// A hand-drawn stimulus is only a simulation input. No guide action in
// this module opens the hardware link, imports evidence or asserts a repair.
function makeScenario(f){
 const d=f.d
 return {base:contextKey(f),withGoal:true,rows:[...d.lanes.map((l,n)=>Array.from({length:40},(_,i)=>+(i>=5+3*n&&i<32-2*n))),Array.from({length:40},(_,i)=>+(i>=12&&i<32))]}
}
function scenarioData(u){
 const f=product(u),seq=u.sequence
 requireBG(seq?.base===contextKey(f),'The project changed. Open a new signal timeline.')
 const d=f.d,count=d.lanes.length
 const header=csvColumnsF(d)+(seq.withGoal?',want':'')
 const lines=Array.from({length:40},(_,i)=>[i*100+10,...d.lanes.map((l,k)=>round(sourceF(l,seq.rows[k][i]),6)),...(seq.withGoal?[seq.rows[count][i]]:[])].join(','))
 const csv=[header,...lines].join('\n')+'\n'
 const driver=parseDriveF(csv,d),t=replayF(d,driver)
 return {csv,driver,...t}
}
function commitDrive(u,raw,label){
 const f=product(u)
 parseDriveF(raw,f.d)
 const old=f.csv
 loadDriveF(f,raw,label)
 stateBG(f).fit=stateBG(f).stress=null
 homeBG(f);synchronize(u)
 u.check=null;u.trial=null
 const valid=sample=>sample.source.length===f.d.lanes.length&&sample.source.every((k,i)=>f.d.lanes[i].id===k)
 u.signals=[...(u.signals||[]).filter(v=>valid(v)&&v.text!==raw&&v.text!==old?.text).slice(-3),...(old&&old.text!==raw?[old]:[])]
 showPage(u,'Simulate')
}
function editSequence(u){
 const f=product(u),d=f.d,t=scenarioData(u)
 const tracks=u.sequence.rows.map((row,n)=>{
    const goal=n===d.lanes.length
    if(goal&&!u.sequence.withGoal)return ''
    const name=goal?'Desired output':describeLaneF(d.lanes[n])
    const tint=goal?orange:color(n)
    const steps=row.map((state,i)=>`<button class="${state?'lit':''}" type="button" data-do="bit:${n}:${i}" aria-pressed="${!!state}" tabindex="${i===0&&n===0?0:-1}" aria-label="${quote(name+' from '+(i*100+10)+' to '+(i*100+100)+' ms')}" title="${i*100+10}–${i*100+100} ms"></button>`).join('')
    return `<div class="dg-track" style="--track:${tint}"><div class="dg-between"><b>${esc(name)}</b><span>${btn('flip:'+n,'Invert','','dg-light')}${btn('clear-track:'+n,'Clear','','dg-light')}</span></div><div class="dg-paint">${steps}</div></div>`
 }).join('')
 const spans=[]
 let length=0
 for(const [i,q] of t.trace.entries()){
    if(i===0||t.trace[i-1].on!==q.on){spans.push([q.on,0])}
    spans.at(-1)[1]++
    if(q.on)length++
 }
 const result=t.errors?'The output differs at '+t.errors.length+' of 400 samples.':'The output is on for '+length*10+' ms.'
 return `<p>Paint when each condition is true. Every square lasts 100 ms. The model samples it every 10 ms. Click or drag across a row, or use the arrow keys and Space.</p>
 <div class="dg-between">${btn('goal-toggle',u.sequence.withGoal?'Remove output goal':'Add output goal','graph','dg-out')}<small>4 seconds · preview only</small></div>
 <div class="dg-scroll-tracks" data-scroll-x="tracks"><div class="dg-tracks">
 <div class="dg-ruler"><span>0 s</span><span>1 s</span><span>2 s</span><span>3 s</span><span>4 s</span></div>${tracks}
 <div class="dg-track"><b>Simulated output</b><div class="dg-signalband">${spans.map(([v,k])=>`<i style="flex:${k};background:${v?orange:'#36404b'}"></i>`).join('')}</div></div>
 </div></div>
 <p aria-live="polite">${esc(result)}</p>
 <div class="dg-actions">${btn('use-sequence','Use this signal','check','dg-primary')}${btn('sequence-csv','Download CSV','save','dg-out')}</div>
 <small>Using this signal replaces the current one. Previous recordings remain available in this session under Signals.</small>`
}
function signalMenu(u){
 const f=product(u)
 const entries=(u.signals||[]).map((v,i)=>[v,i]).filter(([v])=>v.source.length===f.d.lanes.length&&v.source.every((k,i)=>f.d.lanes[i].id===k))
 return `<p>${f.csv?'Loaded · '+esc(f.csv.label):'No input file loaded.'}</p>
 ${toolList([['Try a pulse','pulse:open','clock','Find the shortest change that triggers the output.'],['Draw a signal','sequence','graph','Build a four-second timing goal.'],['Load CSV','open','folder','Review a normalized input trace.'],['Use example','example-signal','book','A reference delay and release test.'],...entries.map(([v,i])=>[v.label,'signal:'+i,'clock','Earlier signal · '+v.points.length+' rows'])])}
 <p class="dg-sub">Signals are virtual stimuli. A saved design carries only its selected recording.</p>`
}
function shifts(u){
 const f=product(u)
 requireBG(fernInputBG(f),'This timing experiment needs the original Fern friend input channels and example signal.')
 const a=stateBG(f)
 if(!currentStressBG(f))a.stress=testShiftBG(targetBG(f)?.proposal||f.d)
 u.modal='shifts';u.heatLimit=0;u.shiftCell=a.stress.cells.reduce((id,row,i,all)=>row.count<all[id].count?i:id,0)
}
function timingCounts(report,cell){
 const trials=report.rows.filter(r=>r[0]===cell.start&&r[1]===cell.end)
 return [cell.count,trials.filter(r=>r[5]!=null&&r[6]!=null&&Math.abs(r[5]-r[3])<=tickF&&Math.abs(r[6]-r[4])<=tickF).length]
}
function timingGrid(u){
 const f=product(u),report=currentStressBG(f)
 if(!report)return '<p>Design changed. Open the timing experiment again.</p>'
 const counts=report.cells.map(c=>timingCounts(report,c))
 const soft=u.heatLimit===10?1:0
 const headings=startsBG.map(t=>'<span>'+t+'</span>').join('')
 const body=endsBG.map((v,j)=>'<span>'+v+'</span>'+startsBG.map((s,i)=>{
   const id=i*endsBG.length+j,matched=counts[id][soft]
   return `<button type="button" data-do="shift-cell:${id}" title="Light begins ${s} ms, ends ${v} ms relative to soil" aria-label="Start ${s}, end ${v}, ${matched} of 17 ${soft?'within 10 ms':'exact'}" aria-pressed="${u.shiftCell===id}" class="${matched===17?'all':!matched?'none':''}">${matched}</button>`
 }).join('')).join('')
 const c=report.cells[u.shiftCell],pair=counts[u.shiftCell]
 const entry=report.rows.find(row=>row[0]===c.start&&row[1]===c.end&&row[2]===c.selected)
 const ms=x=>x==null?'No edge':x+' ms'
 const off=report.worst===null?'Some transitions are absent.':'Largest shift '+report.worst+' ms.'
 const human=x=>x===0?'at the same time':Math.abs(x)+' ms '+(x<0?'earlier':'later')
 const desc='Light starts '+human(c.start)+' and ends '+human(c.end)+' compared with soil.'
 const named=limit=>{
    const value=timingEntry(f,c,limit)
    return u.tests.some(t=>same({...t,name:value.name},value))
 }
 const saved=limit=>named(limit)||u.tests.length>=8
 const action=(limit,label)=>btn('pin-timing:'+limit,named(limit)?(limit?'10 ms saved':'Exact saved'):label,named(limit)?'check':'plus','dg-out',saved(limit))
 return `<div class="tm-intro"><b>${targetBG(f)?.proposal?'Proposed design':'Current design'}</b>
   <div>${report.exact} of ${report.total} simulations match exactly. ${report.within} are within 10 ms. ${off}</div>
 </div>
 <div class="tm-work">
  <section>
   <div class="tm-switch" role="group" aria-label="Show results for">
     ${[0,10].map((n,i)=>btn('heat:'+n,n?'Within 10 ms':'Exact timing','','dg-out '+on(i===soft)).replace('<button ','<button aria-pressed="'+(i===soft)+'" ')).join('')}
   </div>
   <div class="tm-key"><span>Light starts →</span><span>Light ends ↓</span></div>
   <div class="dg-heat"><span>ms</span>${headings}${body}</div>
   <small>Choose a square. Each number counts passing settings out of 17. Green means every setting passed. Changing the view leaves your requirements alone.</small>
  </section>
  <section class="tm-read">
   <div role="status">
    <b>${esc(desc)}</b>
    <div class="tm-options">${pair.map((n,i)=>`<div class="${i===soft?'tm-active':''}"><span>${i?'Within 10 ms':'Exact timing'}</span><strong>${n} / 17</strong></div>`).join('')}</div>
   </div>
   <p>Setting with the most differences</p>
   ${pairs([['Expected on / off',ms(entry[3])+' / '+ms(entry[4])],['Model on / off',ms(entry[5])+' / '+ms(entry[6])],['Samples that differ',entry[7]]])}
   ${line('Make this a test','check')}
   <small>Save this light pattern with a timing limit. All 17 component settings must pass before export.</small>
   <div class="dg-actions">${action(0,'Require exact timing')}${action(10,'Allow 10 ms')}</div>
   ${u.tests.length>=8||named(0)||named(10)?btn('tests','Manage saved tests','check','dg-light'):''}
  </section>
 </div>
 <div class="tm-foot">${btn('download:stress','Save all 425 runs','save','dg-light')}
 <small>The original recording is separate. Every result here is a simulation.</small></div>`
}
function experimentCommand(u,op,x,y){
 const f=product(u)
 switch(op){
   case 'sequence':u.sequence=makeScenario(f);u.modal='sequence';break
   case 'signals':u.modal='signals';break
   case 'example-signal':commitDrive(u,starterCsvF(f.d),'Example target');break
   case 'signal':{
      const v=u.signals[+x]
      requireBG(v.source.length===f.d.lanes.length&&v.source.every((k,i)=>f.d.lanes[i].id===k),'The previous drive used different inputs.')
      commitDrive(u,v.text,v.label);break
   }
   case 'goal-toggle':u.sequence.withGoal=!u.sequence.withGoal;break
   case 'bit':case 'flip':case 'clear-track':{
      const row=u.sequence.rows[+x]
      if(op==='bit')row[+y]=1-row[+y]
      else for(let j=0;j<row.length;j++)row[j]=op==='flip'?1-row[j]:0
      break
   }
   case 'use-sequence':commitDrive(u,scenarioData(u).csv,'Custom timeline');break
   case 'sequence-csv':return {file:{body:scenarioData(u).csv,mime:'text/csv',filename:'benchguide-stimulus.csv'}}
   case 'shifts':shifts(u);break
   case 'heat':
      requireBG(u.modal==='shifts'&&['0','10'].includes(x),'Open the timing experiment.')
      u.heatLimit=+x;break
   case 'shift-cell':
      requireBG(u.modal==='shifts'&&Number.isInteger(+x)&&currentStressBG(product(u))?.cells[+x],'Choose an available timing pair.')
      u.shiftCell=+x;break
 }
}
