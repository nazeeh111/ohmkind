// Which part of a shunt can a voltage trace identify? Keep the exercise
// separate from the project, observed graph, measurement and repair trace.
function canSplit(w,fit){
 if(!w||w.waitingE||fit?.status!=='equivalent'||!fit.excess)return false
 const reading=w.evidence?.readings?.[fit.ref]
 return finite(reading)&&reading>0&&reading<fit.range[0]&&fit.range[0]<=fit.estimate&&fit.estimate<=fit.range[1]
}
function splitInputs(w,fit,pair){
 if(!pair||!canSplit(w,fit))return null
 const {r,c}=partsE(w.d)
 const reading=w.evidence.readings[c.ref],resistance=w.evidence.readings[r.ref]
 const match=p=>{
    const actual=w.report.graph.parts[p.ref]
    return actual?.kind===p.kind&&actual.value===w.evidence.readings[p.ref]
 }
 if(!match(r)||!match(c))return null
 const point=pair.lanes[1].members.find(p=>pinName(p.pin)===c.ref)
 if(!point)return null
 return {r,c,point,reading,resistance}
}
function splitResponse(w,share=100,omit=false){
 if(!w?.report?.graph||w.waitingE||!w.evidence?.capture||!Number.isInteger(share)||share<0||share>100||typeof omit!=='boolean')return null
 // captureMap checks the current metrics and both channel identities.
 if(!Object.values(w.report.checks||{}).some(t=>t?.pass===false))return null
 const pair=captureMap(w)
 if(!pair)return null
 const fit=equivalentShuntE(w)
 const picked=splitInputs(w,fit,pair)
 if(!picked)return null
 const {r,c,point,reading,resistance}=picked
 const raw=reportedE(w),total=fit.estimate
 const part=share===100?reading:total-(total-reading)*share/100
 const extra=total-part
 if(!(part>0)||extra<0||(omit&&extra===0))return null
 // Add an actual second branch on the same pair of nodes. Grouping taps
 // by node preserves the receiver load instead of duplicating it per part.
 const proposed=withValues(w.d,{[r.ref]:resistance,[c.ref]:part})
 if(extra>0&&!omit)proposed.parts.push({...c,ref:c.ref==='C_ALT'?'C_AUX':'C_ALT',value:extra})
 const result=prediction(proposed,raw.load,raw.dt)
 const single=fit.predicted,record=w.report.samples
 const differences=base=>Object.fromEntries(['dc','step','db','phase'].map(k=>[k,Math.max(...result[k].map((v,j)=>
   Math.abs(k==='phase'?radDiff(v,base[k][j]):v-base[k][j])))]))
 const vsSingle=differences(single),vsRecord=differences(record)
 if(![...Object.values(vsSingle),...Object.values(vsRecord)].every(finite))return null
 return {revision:w.rev,origin:raw.origin,dt:raw.dt,hz:tones.slice(),ref:c.ref,lead:point.pin,
   site:point.site,reading,resistance,load:{...raw.load},total,range:fit.range,part,extra,
   share,omit,result,single,record,designStep:w.report.model.nominal.step.slice(),vsSingle,vsRecord}
}
function splitView(u,share=u.split?.share,omit=u.split?.omit){
 const q=currentLab(u),t=u.split,w=q?.core.w
 if(!u.lab?.active||u.modal!=='parallel'||!w||!t||t.board!==w||t.rev!==w.rev||
    t.raw!==reportedE(w)||t.id!==w.evidence?.capture?.id)return null
 return splitResponse(w,share,omit)
}
function splitAction(u,op,value){
 if(op==='example'){
    launchStation(u,'ad2')
    const q=currentLab(u)
    if(!q.core.w.waitingE&&splitResponse(q.core.w)){
       labAction(u,'tab','Signals')
       return splitAction(u,'open')
    }
    u.notice='This replay has moved on. Choose Circuits → Restart this replay to see the earlier comparison.'
    return
 }
 const w=currentLab(u)?.core.w
 if(op==='open'){
    requireBG(u.lab?.active&&w&&splitResponse(w),'Choose a current recording with excess capacitance and a separate part reading.')
    u.split={board:w,rev:w.rev,raw:reportedE(w),id:w.evidence.capture.id,share:100,omit:false}
    u.modal='parallel';u.running=false;return
 }
 const expired='The comparison has expired. Open a current inspection.'
 if(op==='share'){
    const n=Number(value)
    requireBG(/^\d{1,3}$/.test(String(value))&&Number.isInteger(n)&&n>=0&&n<=100,'Choose how much to move into the extra path.')
    const next=splitView(u,n,false)
    requireBG(next,expired)
    u.split.share=n;u.split.omit=false
    return next
 }
 const v=splitView(u)
 requireBG(v,expired)
 if(op==='omit'){
    requireBG(v.extra>0,'Move some capacitance to the extra path first.')
    u.split.omit=!v.omit
 }else if(op==='pin'){
    labAction(u,'follow',v.lead);u.modal='';u.split=null
 }else if(op==='export'){
    const {record,lead,site,...model}=v
    const payload={format:'BenchGuide-parallel-model-1',modelOnly:true,hardwarePermit:false,repairEvidence:false,
       units:{capacitance:'F',resistance:'ohm',dt:'s',dc:'V',step:'V',db:'dB',phase:'degrees'},
       assumptions:'Ideal shunts across one output. Peak differences use the recorded load. A fit cannot identify a physical part.',...model}
    return {file:{body:JSON.stringify(payload,null,2)+'\n',mime:'application/json',filename:'benchguide-parallel-r'+v.revision+'.json'}}
 }else throw Error('Use the comparison controls.')
}
function splitPicture(v){
 const W=336,H=176,g=new Canvas(W),ink='#9fb3ba',muted='#81919a'
 const extra=v.extra>0&&!v.omit
 const railEnd=extra?264:151
 g.rect(0,0,W,H,'#111c21',13)
 for(let x=14;x<W;x+=14)for(let y=12;y<163;y+=14)g.circle(x,y,.8,'#223439')
 // Simplified output shunt. The physical receiver is deliberately omitted
 // from the drawing but retained on both non-ground nets in the solver.
 g.label(17,30,'In',14,ink,600)
 g.path('M19 48H47l5-8 8 16 8-16 8 16 8-16 8 16 5-8H'+railEnd,ink,2.1)
 g.mid(72,27,si(v.resistance,'Ω',3),12,light,560,true)
 g.path('M19 137H'+railEnd,ink,2)
 g.circle(19,48,4,ink);g.circle(19,137,4,ink)
 g.label(17,160,'Return',12,ink,550)
 g.mid(151,28,'Out',14,green,610)
 for(const [x,live,hue] of [[151,true,green],[264,extra,orange]]){
    const c=live?hue:muted
    if(live){
       g.circle(x,48,4,hue);g.circle(x,137,4,hue)
       g.path('M'+x+' 48v38m0 11v40',c,2.4)
    }else{
       g.path('M'+x+' 63v23m0 11v25',c,1.6,'none','3 5')
       g.mid(x,28,v.omit?'Excluded':'No extra',13,dim,550)
    }
    for(const y of [86,97])g.line(x-21,y,x+21,y,c,4)
 }
 const part=si(v.part,'F',4),other=si(v.extra,'F',4)
 g.mid(151,160,part,14.5,green,620,true)
 g.mid(264,160,extra?other:'—',14.5,extra?orange:dim,620,true)
 return stage(g,W,H,'split-diagram')
}
function splitPlot(v){
 const W=336,H=176,g=new Canvas(W),steps=v.result.step,record=v.record.step
 const left=52,right=W-13,top=16,bottom=143
 // This comparison is restricted to a positive 1 V passive RC step.
 // Never rescale the recording when the learner moves a hypothetical part.
 const high=Math.max(1,...v.designStep,...record,...v.single.step)
 const low=Math.min(0,...v.designStep,...record,...v.single.step)
 const X=j=>left+(right-left)*j/(steps.length-1),Y=n=>bottom-(bottom-top)*(n-low)/(high-low)
 g.rect(0,0,W,H,'#111c21',13)
 for(const r of [1,.5,0]){
    const value=high*r+low*(1-r)
    g.line(left,Y(value),right,Y(value),'#3b515b',1,'3 4')
    g.label(left-7,Y(value)+4,si(value,'V',2),10.7,dim,460,'end',true)
 }
 const path=s=>'M'+s.map((y,i)=>round(X(i),2)+' '+round(Y(y),2)).join('L')
 const mid=19
 g.line(X(mid),top,X(mid),bottom,'#b7c9ce',1,'3 3')
 g.path(path(v.designStep),light,1.75,'none','5 5')
 g.path(path(steps),green,2.6)
 for(let i=0;i<record.length;i++)if(i===0||i%4===3)g.circle(X(i),Y(record[i]),2.45,orange,'#111c21',.9)
 g.circle(X(mid),Y(steps[mid]),5,green,'#111c21',1.7)
 g.circle(X(mid),Y(record[mid]),2.6,orange,'#111c21',1)
 for(const i of [0,mid,39,59])g.mid(clip(X(i),36,W-28),164,si((i+1)*v.dt,'s',3),11.7,dim,500,true)
 return stage(g,W,H,'split-trace')
}
function splitSpoken(v){
 const other=v.omit?'extra path excluded':si(v.extra,'F',4)+' in parallel'
 return [v.ref+' '+si(v.part,'F',4),other,'design '+si(v.designStep[19],'V',4),'model '+si(v.result.step[19],'V',4)+' at '+si(20*v.dt,'s',3),
   'record '+si(v.record.step[19],'V',4)].join(', ')
}
function splitFigures(v){
 return `<div class="sp-circuit">
    <h3>${esc(v.ref)} and a possible extra path</h3>${splitPicture(v)}
    <div class="sp-read"><span>${esc(v.ref)} <b>${esc(si(v.part,'F',4))}</b></span><span>Extra <b>${v.omit?'Excluded':esc(si(v.extra,'F',4))}</b></span></div>
  </div><div class="sp-plot">
    <h3>Voltage at ${esc(si(v.dt*20,'s',3))}</h3>${splitPlot(v)}
    <div class="sp-read"><span>Design <b>${esc(si(v.designStep[19],'V',4))}</b></span><span>Model <b>${esc(si(v.result.step[19],'V',4))}</b></span><span>Record <b>${esc(si(v.record.step[19],'V',4))}</b></span></div>
  </div>`
}
function splitFinding(v){
 const single=v.share===0,same=v.vsSingle.step<1e-8
 const title=v.omit?'Only '+v.ref+' is in the model':single?'One capacitor fits the trace':same?'Two paths give the same curve':'Compare the two predictions'
 const detail=v.omit?'The model now has less capacitance, so the voltage rises faster. The recording has stayed the same.':
    single?'That large value fits the signal but disagrees with the separate part reading. Try spreading it across two paths.':
    'Both paths share the same two connections. Their capacitances add together. The signal alone cannot say how much belongs to each.'
 const delta=(n,u)=>n===0?'0 '+u:n<.001?'under 0.001 '+u:round(n,4)+' '+u
 const voltage=n=>n===0?'0 V':n<1e-9?'under 1 nV':si(n,'V',3)
 return `<div class="sp-finding" role="status">
      <h3>${esc(title)}</h3><p>${esc(detail)}</p>
    </div>
    <details class="sp-detail"><summary>Compare 60 samples and seven tones</summary>
      <p>Largest absolute differences from the one-capacitor model. Each run keeps the receiver load, resistance and timing from this record.</p>
      ${pairs([['DC',voltage(v.vsSingle.dc)],['Step',voltage(v.vsSingle.step)],
        ['Gain',delta(v.vsSingle.db,'dB')],['Phase',delta(v.vsSingle.phase,'°')],['Peak step difference from record',voltage(v.vsRecord.step)]])}
      <p>The total estimate is ${esc(si(v.range[0],'F'))} to ${esc(si(v.range[1],'F'))} for ±1% resistance variation across the fitted tones. This range excludes other sources of error. The drawing omits the receiver.</p>
    </details>`
}
function splitPanel(u){
 const v=splitView(u)
 if(!v)return '<p>This record has changed. Open a current inspection before comparing explanations.</p>'
 return `<div class="sp-intro">
   <small>${v.origin==='simulated'?'Simulated':'Imported'} record · r${v.revision} · Model only</small>
   <p>The signal fits <b>${esc(si(v.total,'F',3))}</b> in total. The separate reading for ${esc(v.ref)} is <b>${esc(si(v.reading,'F',4))}</b>. Can both be right?</p>
 </div>
 <div class="sp-figures">${splitFigures(v)}</div>
 <div class="sp-controls">
   <label><span>Move capacitance to the extra path</span>
   <input type="range" min="0" max="100" value="${v.share}" data-range="split" aria-label="Move capacitance to the extra path" aria-valuetext="${quote(splitSpoken(v))}"></label>
   <div class="sp-actions">
   ${btn('split:share:0','One part','','dg-out')}
   ${btn('split:share:100','Match part reading','','dg-out')}
   ${btn('split:omit',v.omit?'Restore extra path':'Exclude extra path',v.omit?'plus':'minus','dg-out',!v.extra)}</div>
 </div>
 <div class="sp-result">${splitFinding(v)}</div>
 <p class="sp-guide">A part reading helps only if it isolates the part. Check the markings, other connections and receiver assumptions. No physical cause is confirmed.</p>
 <div class="dg-actions">${btn('split:pin','Find '+v.ref+' at '+v.site,'pin','dg-primary')}${btn('split:export','Save model comparison','save','dg-out')}</div>`
}
