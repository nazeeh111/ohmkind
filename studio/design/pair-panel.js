// Live comparison UI. The frozen experiment still owns point selection.
// A teaching outcome always enters through the normal parser and search.
function pairContinue(v,pending){
 const row=v.rows.at(-1),c=pending.choice
 if(!row||followKey(c)!==followKey(row))return
 if(pending.map){
    pairOpen(v);readingStart(v,pending.back.plan.skip)
    v.duo.plan.added=fxName(row)+' · '+fxValue(v,row);return
 }
 const level=row.part?(row.low+row.high)/2:row.volts
 const check=a=>level>=a[0]&&level<=a[1]
 pairOpen(v)
 const t=v.duo
 t.checked={...pending,back:undefined,level}
 const i=v.pairResult.examples.findIndex(e=>Object.keys(e.values).join(' + ')===pending.refs)
 if(i>=0)t.index=i
 const yes=check(c.aim)?pending.refs:check(c.other)?c.label:null
 t.update=fxName(row)+'. The new '+(row.hz?'magnitude':'value')+(yes?' falls inside the earlier range for '+yes+'.':' is outside both earlier ranges.')+(v.answer.groups.length?' All readings were retested.':' No single change remains.')
}

function pairOpen(v){
 if(!v.pairResult)v.pairResult=pairTolerance(v.bank,v.rows,v.answer)
 v.duo={index:0,mask:0,signal:0}
}
function pairActions(u,v,op,k){
 const t=v.duo,study=v.pairResult,p=study?.examples[t?.index]
 if(op==='pairs'&&!v.example&&!v.record&&v.rows.length&&!v.edit&&!v.follow&&!v.theory&&!v.tone)pairOpen(v)
 else if(op==='closePair'&&t)v.duo=null
 else if(op==='undoPair'&&t?.checked&&v.rows.length>1&&!v.record&&!v.example){
    const old=t.checked
    // Reconstruct the earlier analysis from its raw notes, including the bank
    // of frequencies. A measurement can have added a new analysis point.
    const {bank,rows}=fxParse(v.bank.d,old.notes,v.bank.load,v.bank)
    requireBG(rows.length===v.rows.length-1,'The earlier readings have changed.')
    fxRun(v,rows,v.skip,bank)
    v.saved=v.notes=old.notes
    pairResume(v,old.view)
    Object.assign(v.duo,old.context)
 }else if(op==='samplePair'&&t?.dispute&&p&&v.generated&&(t.proposal||pairNext(v,t.index,t.skip))?.part==='C47'&&(!k||k==='marked')){
    pairActions(u,v,'takePair')
    v.form.level=k?'220nF':'92nF';fxAction(u,'add');return
 }
 else if((op==='takePair'||op==='passPair')&&p){
    const c=t.proposal||pairNext(v,t.index,t.skip)
    requireBG(c,'Choose an available reading.')
    if(op==='takePair'){
       const {demo,dispute,skip}=t
       v.probing={back:t,choice:c,refs:Object.keys(p.values).join(' + '),notes:v.saved,view:pairSave(v),context:{demo,dispute,skip}}
       fxFields(v);v.duo=null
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
    fxShowBoard(u,v,'fx:locatePair:'+k);return
 }else throw Error('Review the two-part comparison first.')
 u.fxJump=!['restorePart','passPair','pairPoint','returnPoints'].includes(op)
}
function pairBands(v,c,refs,level){
 const unit=c.part?fxUnit(fxPart(v,c.part)):'V'
 const has=finite(level),lo=Math.min(c.aim[0],c.other[0],has?level:Infinity)
 const hi=Math.max(c.aim[1],c.other[1],has?level:-Infinity)
 const span=hi-lo
 if(!finite(span)||span<=0)return ''
 const x=z=>4+92*((z-lo)/span)
 const label=(a,b)=>si(a,unit,5)+' – '+si(b,unit,5)
 const row=(name,[a,b])=>`<div class="pr-band"><div><span>${esc(name)}</span><b>${esc(label(a,b))}</b></div>
 <div class="pr-track" aria-hidden="true"><i style="left:${x(a)}%;width:${x(b)-x(a)}%"></i>${has?`<em style="left:${x(level)}%"></em>`:''}</div></div>`
 return `<div class="pr-bands">${row(refs,c.aim)}${row(c.label,c.other)}</div>`
}
function pairQuestion(v,t,p){
 if(!Object.hasOwn(t,'proposal'))t.proposal=pairNext(v,t.index,t.skip)
 const c=t.proposal
 const restore=t.skip?.length?btn('fx:returnPoints','Restore points','reset','dg-out'):''
 if(!c)return `<div class="pr-test"><h3>No clear separation</h3><p>None of the available readings separates these possibilities. Check the wiring and the measurement setup.</p>${restore}</div>`
 const title=c.part?'Independent '+c.part+' value':fxName(c)+(c.hz?' · amplitude':'')
 const demo=t.dispute&&c.part==='C47'
 return `<div class="pr-test">
 <small>What would tell them apart?</small>
 <h3>${esc(title)}</h3>
 ${pairBands(v,c,Object.keys(p.values).join(' + '))}
 <p>${demo?'The smaller value fits both parts changing. The marked value fits R17 alone.':'The two ranges are separate before any replacements. Other explanations may still fit.'}</p>
 ${demo?`<div class="dg-actions pr-try">${btn('fx:samplePair','Try 92 nF for C47','play','dg-primary')}${btn('fx:samplePair:marked','Try 220 nF','play','dg-out')}</div>`:''}
 ${fxNear(v,c)}
 <div class="dg-actions">${btn('fx:takePair','Enter a saved reading','edit',demo?'dg-out':'dg-primary')}${btn('fx:passPair',c.part?'No part reading':'Point unavailable','left','dg-out')}${restore}</div></div>`
}
function pairChecked(v,t){
 const {choice:c,refs,level}=t.checked
 const measured=si(level,c.part?fxUnit(fxPart(v,c.part)):'V',5)
 const title=c.part?c.part:fxName(c)+(c.hz?' amplitude':'')
 return `<div class="pr-test pr-checked">
 <small>Before the last reading</small>
 <h3>${esc(title)} <span>${esc(measured)}</span></h3>
 ${pairBands(v,c,refs,level)}
 <p>The white marks show the added ${c.part?'value':'voltage'} on both earlier ranges. The search used every reading again.</p>
 ${btn('fx:undoPair','Back to '+(v.rows.length-1)+' readings','undo','dg-out')}
 </div>`
}
function pairPanel(v){
 if(v.duo.plan)return readingPanel(v)
 const {pairResult:s,bank:b,board:w,duo:t}=v,hit=s.examples[t.index]
 const count=s.examples.length+v.answer.groups.length
 const plan=t.previous?btn('fx:overview','Back to plan','left','dg-out'):t.dispute?btn('fx:choose','Start with one reading','graph','dg-out'):count>2?btn('fx:overview','Compare all '+count+' explanations','axis','dg-out'):''
 const dispute=s.conflict,ids=dispute?.lines||[]
 const intro=ids.length?`<details${hit?'':' open'}><summary>Why one changed part falls short</summary>
 <p>Even these readings together rule out a single changed part in the model. Check units, the revision and the connections. A bad note could also explain a conflict.</p>
 ${pairs(ids.map(i=>['Line '+i+' · '+fxName(v.rows[i-1]),fxValue(v,v.rows[i-1])]))}
 <p>${dispute.revisit.length?'Recheck '+(dispute.revisit.length===1?'line ':'lines ')+dispute.revisit.join(', ')+'. Omitting any one of these lines restores a possible fit.':'Removing one line alone cannot restore a match.'} Nothing was removed.</p></details>`:''
 const footer=`<div class="dg-actions">${btn('fx:closePair','Back to readings','left','dg-out')}${btn('fx:export','Save comparison','save','dg-out')}</div>
 <details><summary>How far can I trust this?</summary><p>One concrete example per pair at most. Each value can be 0.1 to 0.8 or 1.25 to 10 times its marking, outside tolerance. Other values stay marked unless a reading requires an in-tolerance adjustment. A separate solver rechecks each fit. Only the same receiver, input and wiring are modeled. Missing pairs are still possible. ${s.inconclusive?s.inconclusive+' attempts could not be evaluated. ':''}No physical fault or repair is confirmed. Leave hardware disconnected.</p></details>`
 const checked=t.checked?pairChecked(v,t):''
 const open=`<div class="fx-advice fr-panel pr-panel" tabindex="-1" aria-labelledby="pr-title"><div class="fx-meta"><span>${v.generated?'Simulated example':'Unverified notes'} · Two changes</span>${plan||'<b>'+s.examples.length+(s.examples.length===1?' example':' examples')+'</b>'}</div>`
 const heading=(title,copy)=>lead(title,copy).replace('<h2>','<h2 id="pr-title">')
 const update=t.update?`<p class="fx-near">${esc(t.update)}</p>`:''
 if(!hit){
    const one=t.checked&&v.answer.groups.length===1&&v.answer.groups[0].ref
    const title=one?one+' alone still fits.':s.screened?'Check the measurement setup.':'No two-part example found.'
    const summary=one?'The search found no pair that fits all '+v.rows.length+' readings. A second change is still possible.':s.screened?'This search needs usable signals. Check the receiver, signal strength and loading.':'That does not rule out a second change. Check the model and wiring before changing parts.'
    return open+heading(title,summary)+update+`<div class="pr-clear">${checked}${intro}${footer}</div></div>`
 }
 const refs=Object.keys(hit.values),names=refs.join(' and ')
 const controls=(mask,label)=>`<button type="button" class="dg-b" data-do="fx:restorePart:${mask}" aria-pressed="${t.mask===mask}"><span>${esc(label)}</span></button>`
 const result=pairPreview(b,v.rows,hit.values,t.mask,hit.neighbors)
 const ac=followCurves(result)
 const harm=result.outside
 const title=t.checked&&!v.answer.groups.length?names+' still fit.':t.dispute?'Does R17 tell the whole story?':t.demo?!t.mask?'Two wrong parts can hide each other.':t.mask===3?'Both values are back.':harm?'Changing one makes it worse.':'The signal still fits.':names+' could fit together.'
 const explanation=t.dispute?'R17 alone fits eight voltage readings. So do R17 and C47 together. Try a separate C47 reading.':t.demo?'A larger resistance slows charging. Less capacitance speeds it up. Try restoring one part, then both.': 'One possible explanation for all '+v.rows.length+' readings. '+(s.examples.length>1?'Other pairs fit too. ':v.answer.groups.length?'At least one single-change candidate remains. ':'')+'This does not identify the physical parts.'
 const pager=(key,choices,index)=>choices.length>1?`<div class="fr-paging">${btn('fx:'+key+':'+(index-1),'Previous pair','left','dg-out',index===0)}<span>${index+1} of ${choices.length} ${key==='choosePair'?'pairs':'tones'}</span>${btn('fx:'+key+':'+(index+1),'Next pair','right','dg-out',index+1===choices.length)}</div>`:''
 const parts=refs.map((ref,i)=>{
    const p=fxPart(v,ref),part=si(hit.values[ref],fxUnit(p),4)
    const holes=[1,2].map(n=>w.plan.map[ref+'.'+n]).filter(Boolean)
    return `<div><b>${esc(ref)}</b><span>Possible ${esc(part)} · Marked ${esc(partValue(p))}</span>${holes.length===2?btn('fx:locatePair:'+i,holes.join(' · '),'pin','dg-out',false,'Locate '+ref+' on the plan'):''}</div>`
 }).join('')
 return open+heading(title,explanation)+pairContext(v,s,hit)+update+`<div class="pr-grid${t.demo?' pr-first-model':''}">
 ${t.demo?'':`<div class="pr-side">${checked||pairQuestion(v,t,hit)}</div>`}
 <div class="pr-model"><div class="pr-parts">${parts}</div>
 ${pager('choosePair',s.examples,t.index)}
 <h3>Restore marked values in the model</h3>
 <div class="fr-options" role="group" aria-label="Restore marked values">${controls(0,'Neither')}${controls(1,refs[0])}${controls(2,refs[1])}${controls(3,'Both')}</div>
 <p class="pr-summary ${harm?'fx-check':'fr-ok'}">${harm?harm+' of '+result.checks.length+' signals outside the design range.':'All '+result.checks.length+' signals inside the modeled ranges.'} Component values need a separate check.</p>
 ${ac.length?followPlot(v,{result,curve:t.signal,paired:true}):pairs(result.checks.map(r=>[fxName(r.before),fxValue(v,r.after)]))}
 </div>
 ${t.demo?`<div class="pr-side">${pairQuestion(v,t,hit)}</div>`:''}
 <div class="pr-more">${checked?pairQuestion(v,t,hit):''}${t.demo?btn('fx:dispute','Try a two-stage case','right','dg-primary'):''}${intro}${footer}</div></div></div>`
}
