// Faults use a separate, fully assembled fixture. The diagnosis consumes the same
// simulated frames, contact samples, strip observations and waveform checks as Studio.
const mysteriesE=[
 ['contact','It looks connected','All the leads look seated. One connection is unreliable.','probe'],
 ['capacitance','A misleading reading','The steady voltage looks right. Something changes at other speeds.','scope'],
 ['wiring','A signal goes missing','The parts are present, but the signal has no path.','wire'],
 ['polarity','A marking looks wrong','Read the stripes and find the reversed ends.','switch'],
 ['short','Two paths meet','The source and return must stay apart. Leave the board unpowered.','warning'],
 ['occupancy','An empty spot','Track down an open end on the board.','plus'],
 ['performance','A weak signal','The connections look right, yet the output is too small.','graph']
]
function mysteryListE(l){
 return mysteriesE.filter(q=>q[0]!=='polarity'||partsE(l.s.w.d).c.polar)
}
function repairActionE(s,key,v){
 const l=currentE(s),q=l.issue
 requireBG(l.tab==='repair','Open Repair first.')
 switch(key){
  case 'e-cases':l.issue=null;return
  case 'e-fault':{
    requireBG(mysteryListE(l).some(m=>m[0]===v),'Choose an available practice problem.')
    const u=initial(),w=practiceCase(l.s,v)
    enter(u,w)
    l.issue={events:[],name:v,s:u,stage:'look',reveals:[],choice:null,attempts:0,initial:w.report.finding}
    return}
  case 'e-reveal':
    requireBG(q&&q.stage==='look'&&['look','contact','wiring','signal','guide'].includes(v),'Start a practice problem first.')
    if(!q.reveals.includes(v))q.reveals.push(v)
    if(!q.events.some(a=>a[1]===v))q.events.push([key,v])
    q.last=v
    if(v==='guide'||v===cluesE(q.s.w).test)q.stage='found'
    return
  case 'e-fix':{
    requireBG(q&&q.stage==='found'&&q.attempts<15,'Find a cause before choosing a repair.')
    const u=q.s,w=u.w,r=w.report
    requireBG(r&&!['unknown','possible-short','healthy','stale'].includes(r.finding),'No supported repair has been established.')
    const needs=['capacitance','identity'].includes(r.finding),p=w.d.parts.find(p=>p.ref===pinName(faultPin(w)))
    requireBG(needs?[.1,1,10].includes(+v):v==='apply','Choose an available repair.')
    fix(w,needs?p.value*Number(v):undefined)
    q.events.push([key,v]);q.stage='edited';q.attempts++
    return}
  case 'e-recheck':{
    requireBG(q&&q.stage==='edited','Apply the repair before rechecking.')
    const w=q.s.w
    inspectD(w)
    q.events.push([key,'']);q.stage=w.trace?.accepted?'done':'found'
    return}
  case 'e-repair-report':{
    requireBG(q?.s.w.trace?.accepted&&q.stage==='done','Finish the recheck first.')
    const w=q.s.w
    return {filename:'practice-'+l.id+'-'+q.name+'.json',mime:'application/json',
       body:JSON.stringify({format:'BenchGuide-E-practice',exercise:q.name,physicalOutputs:false,origin:'simulated',project:exportD(q.s),
         recheck:w.trace,failedAndRepeated:w.history,designGoals:scanE(l).objectives},null,2)}
  }
 }
}
function cluesE(w){
 const r=w.report,k=faultPin(w),site=w.placed[k]||w.plan.map[k],ref=pinName(k),c=r.graph.status[k]
 const visible=!!w.placed[k]
 const wiring=['short','wiring','possible-short'].includes(r.finding)
 const check=({occupancy:'look',polarity:'look',contact:'contact',wiring:'wiring',short:'wiring',performance:'signal',capacitance:'signal'})[r.finding]||'guide'
 const contact=c?.r!=null?c.r.toFixed(2)+' Ω at '+site+(c.state==='poor'?'. The lead is visible but the contact is poor.':'. The contact passes in this simulation.'):'There is no independent contact reading at this lead.'
 return {test:check,look:r.finding==='polarity'?ref+' has its stripe on the wrong side.':visible?k+' is visible at '+site+'. Presence alone cannot prove contact.':k+' is missing at '+site+'.',
    contact,wiring:wiring?explanationD(w)[1]:r.finding==='contact'||!visible?'Resolve the lead connection before interpreting the circuit path.':'No wiring fault was identified. Look at the part or its signal.',
    signal:Object.keys(r.checks).length?(r.checks.dc.pass?'The steady voltage passed. ':'The steady voltage failed. ')+(r.checks.db.pass?'The size of the changing signal passed.':'The changing signal has the wrong size.'):'No signal test. Check for missing, loose, reversed or shorted connections before any simulated stimulus.'}
}
function faultChooserE(g,s,f,y){
 const l=currentE(s),t=inkE,x=f.x,w=f.iw
 let a=sectionE(g,x,y,w,'Choose a symptom')
 const n=w>=754?2:1,span=(w-(n-1)*25)/n,items=mysteryListE(l)
 for(let i=0;i<items.length;i+=n){
    const sub=items.slice(i,i+n)
    const h=59+Math.max(...sub.map(z=>wrap(z[2],span-88,14).length))*20
    sub.forEach(([id,title,desc,icon],j)=>{
      const u=x+j*(span+25),c=id==='short'?t.amber:t.green
      g.line(u,a,u+span,a,t.line)
      g.circle(u+24,a+37,20,id==='short'?t.warm:t.tint)
      g.icon(icon,u+24,a+37,21,c)
      g.label(u+57,a+29,ellipsis(title,span-88,15,true),15,t.ink,600)
      g.para(u+57,a+52,span-84,desc,14,20,t.soft)
      g.icon('right',u+span-12,a+h/2,17,t.soft)
      g.hit(u,a,span,h,'e-fault:'+id,title+'. '+desc)
    })
    a+=h
 }
 a+=15
 return g.para(x,a,w,'This is a simulated exercise. Positions, electrical contact, connections and part values each have their own evidence.',14,20,t.soft)
}
function evidenceRowsE(g,w,x,y,span){
 const t=inkE,r=w.report
 if(!r)return messageE(g,x,y,span,'Readings cleared','The board changed. The previous check cannot prove this repair.')
 const k=faultPin(w),rows=[
  ['Lead visible',w.placed[k]?'Yes':'Missing'],['Contact',r.graph.status[k]?.state||'Unknown'],
  ['Wiring',r.finding==='short'?'Short':r.finding==='wiring'?'Check strip':r.finding==='contact'||r.finding==='occupancy'?'Unresolved':'No fault found'],
  ['Part check',r.finding==='polarity'?'Reversed':r.finding==='capacitance'?'Wrong size':Object.keys(r.checks).length?'Matches':'Pending']
 ]
 if(Object.keys(r.checks).length)for(let [id,title] of [['dc','Steady voltage'],['step','Step response'],['db','Frequency gain'],['phase','Phase']])rows.push([title,r.checks[id].pass?'Passed':'Failed'])
 let h=y+5
 for(let [name,value] of rows){
    g.line(x,h,x+span,h,t.line)
    g.label(x,h+22,name,14,t.soft)
    g.label(x+span,h+22,value,14,['Yes','Passed','good','Matches','No fault found'].includes(value)?t.green:t.amber,550,'end')
    h+=34
 }
 return h
}
function repairPageE(g,s,f,y){
 const l=currentE(s),t=inkE,q=l.issue
 if(!q)return faultChooserE(g,s,f,y)
 const u=q.s,w=u.w,r=w.report,ex=mysteriesE.find(a=>a[0]===q.name),x=f.x,width=f.split
 let a=sectionE(g,x,y,width,ex[1])
 a=boardViewE(g,s,u,x,a,width,true)
 const k=w.selected,site=w.placed[k]||w.plan.map[k]
 const label=q.stage==='look'?'Start with '+k+' at '+site:q.stage==='done'?'New simulated readings · revision '+w.rev:k+'   ·   '+site+'   ·   revision '+w.rev
 g.mid(x+width/2,a+17,label,14,t.soft,500)
 a+=43
 const bX=f.rx,bW=f.rw
 let b=f.r?y:a+8
 if(q.stage==='look'){
   b=sectionE(g,bX,b,bW,'What would you check?')
   b=g.para(bX,b+13,bW,ex[2],15,22,t.ink)+9
   const clues=cluesE(w)
   for(let [id,title,icon] of [['look','Placement & stripes','cube'],['contact','Electrical contact','probe'],['wiring','Wire paths','wire'],['signal','Signal response','scope']]){
      const seen=q.reveals.includes(id)
      buttonE(g,bX,b,bW,'e-reveal:'+id,title,seen?'muted':'normal',seen?'check':'',title+(seen?'. '+clues[id]:''))
      b+=49
      if(q.last===id)b=g.para(bX,b+11,bW,clues[id],14,20,t.soft)+7
   }
   buttonE(g,bX,b,bW,'e-reveal:guide','Guide me to the cause','soft','lamp')
   b+=52
 }else if(q.stage==='found'){
    const [head,story,label]=explanationD(w)
    b=messageE(g,bX,b,bW,head,story,'warn')+22
    if(q.attempts)b=g.para(bX,b,bW,'That repair still fails. Check the planned value before trying again.',14,20,t.amber)+10
    if(q.attempts>=15)b=g.para(bX,b,bW,'Start the exercise again for a fresh set of readings.',14,20,t.soft)
    else if(['capacitance','identity'].includes(r.finding)){
       const p=w.d.parts.find(p=>p.ref===pinName(faultPin(w)))
       b=sectionE(g,bX,b,bW,'Choose a replacement')
       for(let scale of [.1,1,10]){
          const part={...p,value:p.value*scale}
          buttonE(g,bX,b,bW,'e-fix:'+scale,'Use '+partValue(part),'normal','',p.ref+' replacement '+partValue(part))
          b+=48
       }
    }else if(!['unknown','stale','possible-short','healthy'].includes(r.finding)){
        buttonE(g,bX,b,bW,'e-fix:apply',label,'main','wrench','Simulate repair. '+label,54);b+=60
    }
 }else if(q.stage==='edited'){
    b=sectionE(g,bX,b,bW,'Did it work?')
    b=g.para(bX,b+10,bW,'The old readings expired when the board changed. Repeat the original test and check the wiring, parts and response again.',15,22,t.ink)+9
    buttonE(g,bX,b,bW,'e-recheck','Repeat all checks','main','refresh','',54)
    b+=63
 }else{
    const check=scanE(l),a1=w.trace
    b=messageE(g,bX,b,bW,'Repair verified in simulation','A fresh set of readings passed on revision '+a1.to+'. The wiring, part values and all four signal checks match the design.','ok')+29
    b=g.para(bX,b,bW,check.pass?'Your design also passes both conditions.':'The board now matches the design. The design still needs work to meet both goals.',15,22,t.ink)+5
    buttonE(g,bX,b,bW,'e-tab:try','Return to the test','main','play','',51);b+=55
    buttonE(g,bX,b,bW,'e-repair-report','Save repair trace','normal','save');b+=50
 }
 buttonE(g,bX,b,bW,'e-cases','Other symptoms','link','back')
 b+=51
 if(q.stage!=='look'){
   if(!f.r)a=b+5
   a=evidenceRowsE(g,w,x,a,width)
 }
 dividerE(g,f,y,Math.max(a,b))
 return Math.max(a,b)
}
