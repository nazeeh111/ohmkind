// This walkthrough begins with just the first changing signal from trial 31.
// The remaining rows are only added by an explicit reveal.
function readingDemo(u){
 const root=contextLab(u),s=createE(),stage=initial()
 const item=benchFixtures.dispute
 openFileD(stage,item.circuit,'filter.cir','ear');startBenchE(s,stage)
 let i=1
 while(root.states.has('choose-'+i))i++
 openStation(u,newStation('choose-'+i,s,'Example · Choose a reading'))
 const v=fxOpen(u),b=v.bank
 v.saved=v.notes=item.notes.split('\n')[1];v.generated=true
 fxRun(v,fxParse(b.d,v.notes,b.load,b).rows)
 pairOpen(v);readingStart(v)
 v.duo.plan.lesson=true;u.modal='diagnosis';u.fxJump=true
}
function readingStart(v,skip=[],index=0){
 const result=readingPlan(v,skip)
 v.duo.plan={result,skip,index:result.steps[index]?index:0}
}
function readingReveal(v,c){
 if(!v.duo.plan.lesson||!c||c.part)return ''
 const prefix=(c.hz?'volts,'+c.node+','+c.hz:'dc,'+c.node)+','
 return benchFixtures.dispute.notes.split('\n').find(s=>s.startsWith(prefix))
}
function readingAct(u,v,op,k){
 const t=v.duo,m=t?.plan,c=m?.result.steps[m.index]
 if(op==='overview'&&t&&!m){
    if(t.previous&&t.previous.skip===t.skip)t.plan=t.previous
    else{readingStart(v,t.skip);t.plan.lesson=t.previous?.lesson}
    delete t.previous
 }else if(op==='onePair'&&m){
    t.previous=m;t.skip=m.skip;delete t.plan;delete t.proposal
 }
 else if(op==='switchPoint'&&m?.result.steps.length===2&&/^[01]$/.test(k)){
    m.index=+k;delete m.at;delete m.spot
 }else if(c&&['spot','pinMap','showMap','bands'].includes(op)){
    const data=readingSites(v,c)
    requireBG(data,'This view needs an editable plan without a survey.')
    if(op==='spot'){
       requireBG(m.map&&!c.part&&data.rows.every(r=>r.available.length)&&data.rows[0].available.includes(k),'Choose a free signal hole away from the parts.')
       m.spot=k
    }else{
       m.map=op!=='bands'
       if(op==='showMap')u.fxMapJump=true
    }
 }else if(op==='exclude'&&c||op==='unskip'&&m?.skip.length){
    readingStart(v,op==='exclude'?[...m.skip,fxKey(c)]:[])
    t.plan.lesson=m.lesson
 }else if(op==='allSaved'&&m?.lesson){
    const b=v.bank
    v.saved=v.notes=benchFixtures.dispute.notes
    fxRun(v,fxParse(b.d,v.notes,b.load,b).rows)
    pairOpen(v);v.duo.dispute=true
 }else if(op==='reveal'&&c&&readingReveal(v,c)){
    const notes=v.saved+'\n'+readingReveal(v,c)
    const {bank,rows}=fxParse(v.bank.d,notes,v.bank.load,v.bank)
    fxRun(v,rows,[],bank);v.saved=v.notes=notes
    pairOpen(v);readingStart(v,m.skip);v.duo.plan.lesson=true
    v.duo.plan.added=fxName(c)+' · '+si(rows.at(-1).volts,'V',4)+(c.hz?' / '+round(rows.at(-1).deg,1)+'°':'')
 }else if(op==='usePoint'&&c){
    v.probing={map:true,choice:c,back:t}
    fxFields(v);v.duo=null
    Object.assign(v.form,{mode:c.part?'part':c.hz?'volts':'dc',node:c.node||v.bank.d.out,id:c.part||v.form.id,hz:c.hz||100})
 }else throw Error('Open a current reading plan before choosing a point.')
 u.fxJump=!['switchPoint','spot','pinMap','showMap','bands'].includes(op)
}
function readingCursor(v){
 const m=v.duo.plan,{names,steps}=m.result,c=steps[m.index],a=c.ranges
 const l=Math.min(...a.map(r=>r[0])),h=Math.max(...a.map(r=>r[1])),span=h-l
 const x=z=>100*(z-l)/span
 const at=m.at??Math.round(10*x((a[0][0]+a[0][1])/2)),value=l+span*at/1000
 const unit=c.part?fxUnit(fxPart(v,c.part)):'V'
 const fmt=z=>si(z,unit,4),match=names.filter((_,i)=>a[i][0]<=value&&value<=a[i][1])
 const label=fmt(value)+' · '+match.length+' of '+names.length+' ranges'
 return {at,x,fmt,l,h,label,match,description:label+(match.length?' · '+match.join(', '):'')}
}
function readingPlot(v){
 const m=v.duo.plan,{names,steps}=m.result,c=steps[m.index]
 const {at,x,fmt,l,h,label,match,description}=readingCursor(v)
 const lines=c.ranges.map(([a,b],i)=>
    `<div class="rp-row${match.includes(names[i])?' rp-hit':''}">
    <div><b>${esc(names[i])}</b><span>${esc(fmt(a)+' – '+fmt(b))}</span></div>
    <div class="pr-track"><i style="left:${x(a)}%;width:${x(b)-x(a)}%"></i></div></div>`).join('')
 return `<div class="rp-plot">
 <label for="rp-slide">Explore a possible reading</label><strong>${esc(label)}</strong>
 <input id="rp-slide" type="range" min="0" max="1000" value="${at}" aria-valuetext="${quote(description)}" data-field="rpSlide">
 <div class="rp-scale"><span>${esc(fmt(l))}</span><span>${esc(fmt(h))}</span></div>
 <div class="rp-lines" style="--mark:${at/10}%">${lines}</div>
 <p>Highlighted ranges include the marker. Moving it leaves your readings alone.</p>
 </div>`
}
function readingPanel(v){
 const {duo:t,pairResult:s}=v,m=t.plan,{names,total,steps,separated}=m.result,n=names.length,c=steps[m.index]
 const title=c?'Which reading helps most?':n<2?(n?'One explanation found.':'No match found.'):'These checks cannot separate the remaining ranges.'
 const back=btn('fx:onePair','Inspect the parts','left','dg-out')
 const restore=m.skip.length?btn('fx:unskip','Restore points','reset','dg-out'):''
 const next=readingReveal(v,c)
 const all=m.lesson?btn('fx:allSaved','Use all 8 saved signals','right',next?'dg-out':'dg-primary'):''
 const name=r=>r.part?fxName(r):r.node+(r.hz?' at '+si(r.hz,'Hz',4):' at DC')
 const footer=`<div class="dg-actions">${s.examples.length?back:''}${btn('fx:closePair','Review readings','log','dg-out')}${btn('fx:export','Save plan','save','dg-out')}</div>`
 const why=`<details><summary>Why these checks?</summary>
 <p>${esc(steps.length===2?'Together these checks separate '+separated+' of '+total+' pairings. The second suggestion can change after the first result.':'This check separates '+separated+' of '+total+' pairings.')}</p>
 <p>One row covers the range for a single cause or one concrete example of a pair. Other values can still fit. Overlapping ranges may separate when phase is included.</p>
 <p>Start with a usable signal when possible. Try up to two checks and count how many pairs of rows have separate ranges on at least one check. This count can change after each reading.</p>
 <p>Use only saved observations of the same circuit. Leave equipment disconnected and unpowered.</p></details>`
 const added=m.added?`<p class="fx-near">${esc('Added '+m.added)}. All readings were checked again.</p>`:''
 const first=v.rows[0]
 const learned=m.lesson&&v.rows.length===1?'The output (ear) is '+si(first.volts,'V',4)+' at 100 Hz. Compare it with link, the point between the two stages.':
    n>1&&m.result.common.length?m.result.common.join(' and ')+(m.result.common.length>1?' appear':' appears')+' in all '+n+' explanations. Other causes can still fit.':''
 const open=`<div class="pr-panel fx-advice" tabindex="-1"><div class="fx-meta"><span>${v.generated?'Simulated example':'Unverified notes'} · ${v.rows.length} ${v.rows.length===1?'reading':'readings'}</span><b>${n} ${n===1?'explanation':'explanations'}</b></div>
 ${lead(title,learned)}${s.normalAllowed?'<p class="fx-check">Ordinary tolerances also fit. No fault is required.</p>':''}${added}`
 if(!c)return open+`<p>${m.result.screened?'Check the receiver and signal level.':'Review the model and wiring. These searches can miss other explanations.'}</p>
 <div class="dg-actions">${restore}${all}</div>${footer}${why}</div>`
 const choices=steps.length===2?`<div class="fr-options" role="group" aria-label="Compare planned checks">
 ${steps.map((p,i)=>`<button type="button" class="dg-b" aria-pressed="${m.index===i}" data-do="fx:switchPoint:${i}">${esc((i?'2 · ':'1 · ')+fxName(p))}</button>`).join('')}</div>`:''
 const preview=readingSites(v,c)
 const cue=preview&&!c.part?preview.rows[0].available[0]:null
 const place=preview?btn('fx:showMap',c.part?'Locate '+c.part:cue?'Show '+(m.spot||cue)+' on plan':'View layout','pin','dg-out rs-open'):''
 return open+`<div class="rp-grid"><div class="rp-main">
 ${choices}
 <div class="pr-test"><small>${m.index?'Follow-up':'Start here'}</small><h3>${esc(name(c))}</h3>
 <p>${c.worst<n?'At most <b>'+c.worst+' of these '+n+' ranges</b> overlap at any one value. Other part values may still fit.':'Some explanations may still overlap.'}</p>
 ${c.part?fxNear(v,c):''}
 <div class="dg-actions">${next?btn('fx:reveal','Reveal saved reading','play','dg-primary'):''}
 ${btn('fx:usePoint',m.lesson?'Try your own value':'Enter a saved reading','edit',next||m.lesson?'dg-out':'dg-primary')}${btn('fx:exclude',c.part?'No part reading':'Point unavailable','left','dg-out')}${restore}</div></div>
 <div class="dg-actions">${all}${place}</div></div>
 ${readingPane(v,c)}<div class="rp-foot">${footer}${why}</div></div></div>`
}
