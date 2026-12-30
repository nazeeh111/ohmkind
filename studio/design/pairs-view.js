// Drive the cancellation exercise only with samples. The alternate search
// never receives the hidden model or the expected outcome.
function pairExample(u){
 const root=contextLab(u),s=createE(),stage=initial()
 openFileD(stage,benchFixtures.passive,'filter.asc','out')
 startBenchE(s,stage)
 let n=1
 while(root.states.has('stage-pair-'+n))n++
 openStation(u,newStation('stage-pair-'+n,s,'Example · Two wrong parts'))
 const v=fxOpen(u),b=v.bank
 const hidden=withValues(b.d,{R1:22000,C1:47e-9})
 const lines=[0,100,1000].map(hz=>{
    const r=fxRead(b,{node:b.d.out,hz},hidden)
    return hz?['volts',r.node,hz,r.volts,r.deg].join(','):'dc,out,'+r.volts
 })
 v.notes=v.saved=[...lines,'part,R1,22k'].join('\n');v.generated=true
 const {rows}=fxParse(b.d,v.notes,b.load,b)
 fxRun(v,rows)
 u.modal='diagnosis';pairOpen(v);v.duo.demo=true;u.fxJump=true
}
function pairDispute(u){
 const root=contextLab(u),s=createE(),stage=initial()
 const item=benchFixtures.dispute
 openFileD(stage,item.circuit,'filter.cir','ear')
 startBenchE(s,stage)
 let n=1
 while(root.states.has('stage-dispute-'+n))n++
 openStation(u,newStation('stage-dispute-'+n,s,'Example · Trial 31'))
 const v=fxOpen(u),b=v.bank
 v.notes=v.saved=item.notes;v.generated=true
 fxRun(v,fxParse(b.d,v.notes,b.load,b).rows)
 pairOpen(v);v.duo.dispute=true;u.modal='diagnosis';u.fxJump=true
}
function pairContinue(v,pending){
 const row=v.rows.at(-1),c=pending.choice
 if(!row||followKey(c)!==followKey(row))return
 const level=row.part?(row.low+row.high)/2:row.volts
 const check=a=>level>=a[0]&&level<=a[1]
 pairOpen(v)
 const t=v.duo
 const i=v.pairResult.examples.findIndex(e=>Object.keys(e.values).join(' + ')===pending.refs)
 if(i>=0)t.index=i
 const yes=check(c.aim)?pending.refs:check(c.other)?c.label:null
 t.update=fxName(row)+'. The new '+(row.hz?'magnitude':'value')+(yes?' falls inside the earlier range for '+yes+'.':' is outside both earlier ranges.')+(v.answer.groups.length?' All readings were retested.':' No single change remains.')
}

function pairOpen(v){
 if(!v.pairResult)v.pairResult=pairStudy(v.bank,v.rows,v.answer)
 v.duo={index:0,mask:0,signal:0}
}
function pairActions(u,v,op,k){
 const t=v.duo,study=v.pairResult,p=study?.examples[t?.index]
 if(op==='pairs'&&!v.example&&!v.record&&v.rows.length&&!v.edit&&!v.follow&&!v.theory&&!v.tone)pairOpen(v)
 else if(op==='closePair'&&t)v.duo=null
 else if(op==='samplePair'&&t?.dispute&&p&&t.proposal?.part==='C47'&&v.generated){
    pairActions(u,v,'takePair')
    v.form.level='92nF';fxAction(u,'add');return
 }
 else if((op==='takePair'||op==='passPair')&&p){
    const c=t.proposal||pairNext(v,t.index,t.skip)
    requireBG(c,'Choose an available reading.')
    if(op==='takePair'){
       fxFields(v);v.probing={choice:c,refs:Object.keys(p.values).join(' + ')};v.duo=null
       Object.assign(v.form,{mode:c.part?'part':c.hz?'volts':'dc',node:c.node||v.bank.d.out,id:c.part||v.form.id,hz:c.hz||100})
    }else{
       t.skip=[...(t.skip||[]),fxKey(c)];delete t.proposal
    }
 }else if(op==='returnPoints'&&t){t.skip=[];delete t.proposal}
 else if(op==='choosePair'&&t&&/^\d{1,2}$/.test(k)&&study.examples[+k]){
    t.index=+k;t.mask=0;delete t.proposal
 }else if(op==='restorePart'&&p&&/^[0-3]$/.test(k))t.mask=+k
 else if(op==='pairPoint'&&p&&/^\d{1,2}$/.test(k)&&v.rows.filter(r=>r.hz)[+k])t.signal=+k
 else if(op==='locatePair'&&p&&/^[01]$/.test(k)){
    const ref=Object.keys(p.values)[+k]
    labFocus(currentLab(u),ref+'.1');labAction(u,'tab','Assemble')
    v.duo=null;u.modal='';return
 }else throw Error('Review the two-part comparison first.')
 u.fxJump=op!=='restorePart'&&op!=='passPair'
}
function pairPreview(b,rows,values,mask){
 const changed=Object.fromEntries(Object.entries(values).filter((_,i)=>!(mask>>i&1)))
 const d=withValues(b.d,changed)
 const checks=rows.filter(r=>!r.part).map(r=>{
    const after=fxRead(b,r,d)
    const status=followFit(b,after)
    return {before:r,after,status}
 })
 return {checks,outside:checks.filter(t=>t.status!=='within').length}
}
// Compare the selected witness to all alternatives in a named group.
// Only show non-overlapping projected intervals. A surviving one-change
// family keeps its full tolerance envelope. Other pairs are point examples.
function pairNext(v,index,skip=[]){
 const {bank:b,answer:a,rows}=v,all=v.pairResult.examples
 const item=all[index]
 if(!item)return null
 const tags=h=>Object.keys(h.values).join(' + ')
 const one=a.groups.length>0
 const others=one?[]:all.filter(r=>r!==item)
 const tested=[item,...others],sets=[]
 if(one||others.length){
    for(const e of tested){
       try{
          const d=withValues(b.d,e.values)
          const values=fxCorner(d,b.nodes,b.load,[...new Set(b.tests.map(t=>t.hz))])
          const box={family:0,bands:[]}
          sets.push({bank:{...b,family:[{columns:[values]}]},groups:[{boxes:[box]}]})
       }catch{return null}
    }
 }
 const signals=[],direct=[],skipSet=new Set([...(v.skip||[]),...skip])
 function offer(out,test,aim,candidates){
    const [l,h]=aim
    if(!finite(l)||!finite(h))return
    for(const {label,band:[p,q]} of candidates){
       const gap=Math.max(l-q,p-h)
       if(gap>1e-5*Math.max(Math.abs(l),Math.abs(h),Math.abs(p),Math.abs(q),1e-16)){
          out.push({...test,aim,other:[p,q],label,margin:gap/(h-l+q-p+1e-20)})
       }
    }
 }
 function extent(discs,magnitude){
    if(!discs.bands)return null
    const z=discs.bands.flat().map(r=>{
       const f=magnitude?fxMag(r.at):r.at[0]
       return [magnitude?Math.max(0,f-r.radius):f-r.radius,f+r.radius]
    })
    return [Math.min(...z.map(t=>t[0])),Math.max(...z.map(t=>t[1]))]
 }
 const origin='At most one change'
 if(sets.length)for(const [k,test] of b.tests.entries()){
    if(skipSet.has(fxKey(test))||rows.some(r=>r.test===k))continue
    const list=sets.map(q=>extent(fxDiscs(q.bank,q.groups,k),test.hz))
    const prior=one&&extent(fxDiscs(b,a.groups,k),test.hz)
    if(!list[0]||one&&!prior)continue
    const candidates=one?[{label:origin,band:prior}]:others.map((g,i)=>({label:tags(g),band:list[i+1]})).filter(r=>r.band)
    offer(signals,test,list[0],candidates)
 }
 if(!signals.length)for(const part of passives(b.d)){
    const key=part.ref
    if(rows.some(t=>t.part===key)||skipSet.has('part/'+key))continue
    const indication=e=>{
       const y=e.values[key]??part.value
       return [y/1.05,y/.95]
    }
    const candidates=one?[{label:origin,band:extent({bands:fxFamilies(a.groups,part)},false)}]:
       others.length?others.map(g=>({label:tags(g),band:indication(g)})):
       [{label:'Marked tolerance',band:fxLimits(part).map((x,i)=>x/(i ? .95 : 1.05))}]
    offer(direct,{part:key},indication(item),candidates)
 }
 return (signals.length?signals:direct).sort((x,y)=>+(x.hz>0)- +(y.hz>0)||y.margin-x.margin)[0]||null
}
function pairQuestion(v,t,p){
 if(!Object.hasOwn(t,'proposal'))t.proposal=pairNext(v,t.index,t.skip)
 const c=t.proposal
 const restore=t.skip?.length?btn('fx:returnPoints','Restore points','reset','dg-out'):''
 if(!c)return `<p>No clear separation at an available point. Check the connections and the measurement setup.</p>${restore}`
 const unit=c.part?fxUnit(fxPart(v,c.part)):'V'
 const interval=b=>b.map(x=>si(x,unit,5)).join(' – ')
 const title=c.part?'Independent '+c.part+' value':fxName(c)+(c.hz?' · amplitude':'')
 return `<div class="pr-test"><h3>${esc(title)}</h3>
 ${pairs([[Object.keys(p.values).join(' + '),interval(c.aim)],[c.label,interval(c.other)]])}
 <p>These ranges do not overlap. They apply before any replacements. Other explanations may still fit.</p>
 ${t.dispute&&c.part==='C47'?btn('fx:samplePair','Try 92 nF for C47','play','dg-primary'):''}
 ${fxNear(v,c)}
 <div class="dg-actions">${btn('fx:takePair','Enter a saved reading','edit',t.dispute&&c.part==='C47'?'dg-out':'dg-primary')}${btn('fx:passPair',c.part?'No part reading':'Point unavailable','left','dg-out')}${restore}</div></div>`
}
function pairResume(v,o){
 pairOpen(v)
 const candidates=v.pairResult.examples
 const k=candidates.findIndex(e=>Object.keys(e.values).join('/')===o?.refs)
 if(k<0)return
 const t=v.duo
 t.index=k
 if(Number.isInteger(o.mask)&&o.mask>=0&&o.mask<=3)t.mask=o.mask
 const j=v.rows.filter(r=>r.hz).findIndex(r=>followKey(r)===o.point)
 if(j>=0)t.signal=j
}
function pairSave(v){
 const t=v.duo,h=v.pairResult.examples[t.index]
 const r=v.rows.filter(r=>r.hz)[t.signal]
 return {refs:h&&Object.keys(h.values).join('/'),mask:t.mask,point:r&&followKey(r)}
}

function pairPanel(v){
 const {pairResult:s,bank:b,board:w,duo:t}=v,hit=s.examples[t.index]
 const dispute=s.conflict,ids=dispute?.lines||[]
 const intro=ids.length?`<details${hit?'':' open'}><summary>Why one changed part falls short</summary>
 <p>Even these readings together rule out a single changed part in the model. Check units, the revision and the connections. A bad note could also explain a conflict.</p>
 ${pairs(ids.map(i=>['Line '+i+' · '+fxName(v.rows[i-1]),fxValue(v,v.rows[i-1])]))}
 <p>${dispute.revisit.length?'Recheck '+(dispute.revisit.length===1?'line ':'lines ')+dispute.revisit.join(', ')+'. Omitting any one of these lines restores a possible fit.':'Removing one line alone cannot restore a match.'} Nothing was removed.</p></details>`:''
 const footer=`<div class="dg-actions">${btn('fx:closePair','Back to readings','left','dg-out')}${btn('fx:export','Save comparison','save','dg-out')}</div>
 <details><summary>How far can I trust this?</summary><p>One concrete example per pair at most. Each value can be 0.1 to 0.8 or 1.25 to 10 times its marking, outside tolerance. The other values stay at their markings. A separate solver rechecks each fit. Only the same receiver, input and wiring are modeled. Missing pairs are still possible. ${s.inconclusive?s.inconclusive+' attempts could not be evaluated. ':''}No physical fault or repair is confirmed. Leave hardware disconnected.</p></details>`
 const open=`<div class="fx-advice fr-panel pr-panel" tabindex="-1"><div class="fx-meta"><span>${v.generated?'Simulated example':'Unverified notes'} · Two changes</span><b>${s.examples.length} ${s.examples.length===1?'example':'examples'}</b></div>`
 const update=t.update?`<p class="fx-near">${esc(t.update)}</p>`:''
 if(!hit)return open+update+lead(s.screened?'Check the measurement setup.':'No two-part example found.',s.screened?'This search needs usable signals. Check the receiver, signal strength and loading.':'That does not rule out a second change. Check the model and wiring before changing parts.')+intro+footer+'</div>'
 const refs=Object.keys(hit.values),names=refs.join(' and ')
 const controls=(mask,label)=>`<button type="button" class="dg-b" data-do="fx:restorePart:${mask}" aria-pressed="${t.mask===mask}"><span>${esc(label)}</span></button>`
 const result=pairPreview(b,v.rows,hit.values,t.mask)
 const ac=followCurves(result)
 const harm=result.outside
 const title=t.dispute?'Does R17 tell the whole story?':t.demo?!t.mask?'Two wrong parts can hide each other.':t.mask===3?'Both values are back.':harm?'Changing one makes it worse.':'The signal still fits.':names+' could fit together.'
 const explanation=t.dispute?'Eight voltage readings leave R17 as the only single-part suspect. This pair also fits. Compare the C47 predictions, then add a separate reading.':t.demo?'A larger resistance slows charging. Less capacitance speeds it up. Try restoring one part, then both.': 'One possible explanation for all '+v.rows.length+' readings. '+(s.examples.length>1?'Other pairs fit too. ':v.answer.groups.length?'At least one single-change candidate remains. ':'')+'This does not identify the physical parts.'
 const pager=(key,choices,index)=>choices.length>1?`<div class="fr-paging">${btn('fx:'+key+':'+(index-1),'Previous pair','left','dg-out',index===0)}<span>${index+1} of ${choices.length} ${key==='choosePair'?'pairs':'tones'}</span>${btn('fx:'+key+':'+(index+1),'Next pair','right','dg-out',index+1===choices.length)}</div>`:''
 const parts=refs.map((ref,i)=>{
    const p=fxPart(v,ref),part=si(hit.values[ref],fxUnit(p),4)
    const holes=[1,2].map(n=>w.plan.map[ref+'.'+n]).filter(Boolean)
    return `<div><b>${esc(ref)}</b><span>Possible ${esc(part)} · Marked ${esc(partValue(p))}</span>${holes.length===2?btn('fx:locatePair:'+i,holes.join(' · '),'pin','dg-out',false,'Locate '+ref+' on the plan'):''}</div>`
 }).join('')
 return open+lead(title,explanation)+update+`<div class="pr-grid"><div><div class="pr-parts">${parts}</div>
 ${pager('choosePair',s.examples,t.index)}
 <h3>Restore marked values in the model</h3>
 <div class="fr-options" role="group" aria-label="Restore marked values">${controls(0,'Neither')}${controls(1,refs[0])}${controls(2,refs[1])}${controls(3,'Both')}</div>
 <p class="pr-summary ${harm?'fx-check':'fr-ok'}">${harm?harm+' of '+result.checks.length+' signals outside the design range.':'All '+result.checks.length+' signals inside the modeled ranges.'} Component values need a separate check.</p>
 ${ac.length?followPlot(v,{result,curve:t.signal,paired:true}):pairs(result.checks.map(r=>[fxName(r.before),fxValue(v,r.after)]))}
 </div><div>${pairQuestion(v,t,hit)}${t.demo?btn('fx:dispute','Try a two-stage case','right','dg-primary'):''}${intro}${footer}</div></div></div>`
}
