// Bundled evidence is re-analyzed at display time. It cannot authorize a live operation.
const capturesD=[
 ['sdk','AD2 response','Follow a simulated WaveForms input through the two channels.'],
 ['survey','Strip scan','Compare eleven sequential pairs sharing the same reference.'],
 ['contact','Poor contact','An occupied lead can still be electrically open.'],
 ['repair','Repair log','See why a second replacement was needed.']
]
function recordD(s){
 const id=s.recording||'sdk'
 if(s.replayCache?.id===id)return s.replayCache
 const t=initial(),history=[]
 const set=({sdk:[KIT.ad2],survey:[],contact:[KIT.before,KIT.after],repair:KIT.session?.surveys.map(raw=>({
     title:KIT.session.title,source:KIT.session.source,out:KIT.session.out,raw,format:'BenchGuide-D-survey'}))})[id]
 requireBG(Array.isArray(set)&&set.every(Boolean),'Regenerate the replay records to use this tool.')
 for(let obj of set){
    const w=importedSurvey(t,obj)
    enter(t,w);history.push(w)
 }
 return s.replayCache={id,history}
}
function recordingPage(g,s,y){
 const m=s.margin,w=g.w-2*m,n=w<935,wide=n?w:w-365,side=n?w:349,x=n?m:m+wide+16
 let t=sectionTitle(g,s,m,y,w,'Measurement replay','Read the evidence from four simulated runs. Each comparison is recalculated from the bundled records. No device is connected by this tool.',true)
 const id=s.recording||'sdk',rows=w<630?2:1,cols=4/rows,bw=(w-(cols-1)*8)/cols
 capturesD.forEach(([k,name],j)=>act(g,m+j%cols*(bw+8),t+Math.floor(j/cols)*48,bw,40,'recording:'+k,name,k===id?'primary':'normal'))
 t+=rows*48+7
 const history=recordD(s).history,work=history[s.recordIndex||0],survey=id==='survey',sdk=id==='sdk'
 const a=m+18,iw=wide-36
 let b=t
 if(survey){
    const v=KIT.survey,ht=455
    card(g,m,t,wide,ht)
    g.label(a,t+33,'Eleven routes',18,D.ink,600)
    g.label(a+iw,t+32,v.seconds.toFixed(3)+' s',14,D.accent,550,'end',true)
    const cols=wide<540?[0,.44,1]:[0,.26,.50,.74,1],compact=cols.length===3
    ;(compact?['Pair','End time','CH2']:['Ref / target','End time','CH1','CH2','Age at end']).forEach((k,i)=>g.label(a+cols[i]*iw,t+73,k,12.5,D.quiet,500,i?'end':'start'))
    v.readings.forEach((p,j)=>{
       const yy=t+84+j*32
       divider(g,a,yy,iw)
       const elapsed=(p.time_ns-v.starts_ns[0])*1e-9
       const nums=[p.pair.join('  /  '),elapsed.toFixed(3)+' s',...(compact?[si(p.mean[1],'V',4)]:[...p.mean.map(z=>si(z,'V',4)),si((v.readings.at(-1).time_ns-p.time_ns)*1e-9,'s',4)])]
       nums.forEach((k,i)=>g.label(a+cols[i]*iw,yy+21,k,12.3,i===nums.length-1?D.accent:D.ink,450,i?'end':'start',true))
    })
    b+=ht
 }else{
    const h0=history.length>1?55:0
    if(h0)segments(g,m,t,wide,history.map((w,i)=>[i,'Rev '+w.rev]),s.recordIndex||0,'rec-step',false,40)
    const local={...s,w:work,page:'recordings',asBuilt:true,checkMode:s.recordTrace||'step'}
    b+=h0
    const trace=traceD(local)
    if(trace){
       b+=scopeD(g,s,m,b,wide,trace,{title:sdk?'Simulated AD2 input':'Recorded signal',labels:['Expected','Observed'],entries:[['step','Step'],['db','Gain'],['phase','Phase']],action:'rec-trace',low:trace.low,high:trace.high,h:wide<640?321:300})+12
    }
    if(!sdk){
      b+=precision(g,local,m,b,wide,true)
    }else{
      const times=work.observed.at(-1).capture.blockTimes.map(Number),span=times.at(-1)-times[0]
      card(g,m,b,wide,154)
      g.label(a,b+31,'Acquisition sequence',16,D.ink,600)
      g.line(a+8,b+78,a+iw-8,b+78,'#9bb0b1',2)
      times.forEach((t,i)=>{
        const cx=a+8+(t-times[0])/span*(iw-16)
        g.circle(cx,b+78,6,i<2?D.orange:D.accent,'white',1.1)
        g.mid(cx,b+(i%2?97:58),['DC','Step','10','10','30','100','300','1k','3k','10k'][i],12,D.ink,550,true)
      })
      g.label(a,b+132,ellipsis('Tones in Hz. Two shorter captures at 10 Hz.',iw,13),13,D.quiet)
      b+=154
    }
 }
 const sy=n?b+14:t,sx=x+17,sw=side-34
 const scanSpan=((KIT.survey.readings.at(-1).time_ns-KIT.survey.readings[0].time_ns)*1e-9).toFixed(2)
 const info=survey?['Pair timing','Each row is a simultaneous pair. The rows span '+scanSpan+' s. A signal drifting 1 mV per second could move by '+(1000*KIT.survey.max_drift_at_1mv_s).toFixed(2)+' mV between the first and last pair.']:explanationD(work)
 const tip=survey?'Channel 1 stays on strip 1. The second channel steps through strips 2–12 with both switches open between routes.':sdk?'The SDK test double exercised ten gated, paired captures. The buffer response is calibrated separately from the passive component tester.':id==='repair'?'Compare the capacitor readings at each revision. DC alone would miss the wrong part.':'Select the revisions above to compare the split pickup readings before and after reseating R1.'
 const summary=survey?[
   ['Sequential pairs','11'],['Gap between requests',Math.round(KIT.survey.min_gap_s*1000)+' ms'],['Settle budget','5 ms'],['Largest DC error',si(KIT.survey.max_error_v,'V',3)]]:
   sdk?[['Route',work.observed.at(-1).capture.pair.join(' / ')],['Timing','Paired blocks'],['Sequential blocks','10'],['Signal checks','4 / 4']]:
   id==='contact'?[['Hole','B5'],['Visible','Yes'],['Contact',si(work.report.graph.status['R1.1'].r,'Ω')],['Recheck',work.trace?.accepted?'Passed':'Pending']]:
   [['Capacitor',observedValue(work.report.graph.parts.C1)],['DC',work.report.checks.dc.pass?'Pass':'Fail'],['Step',work.report.checks.step.pass?'Pass':'Fail'],['Recheck',work.trace?.accepted?'Passed':'Pending']]
 const ht=374+wrap(info[1],sw-4,14).length*20+wrap(tip,sw-4,14).length*20
 card(g,x,sy,side,ht)
 pill(g,sx,sy+16,'Simulation')
 g.label(sx,sy+76,ellipsis(info[0],sw,20,true),20,D.ink,600)
 let py=g.para(sx,sy+106,sw,info[1],14,20)
 summary.forEach(([k,v],i)=>{
   divider(g,sx,py+i*32,sw)
   rowD(g,sx,py+21+i*32,sw,k,v)
 })
 g.para(sx,py+150,sw,tip,14,20,D.quiet)
 act(g,sx,sy+ht-105,sw,41,survey?'file:scan':'rec-open',survey?'Download scan JSON':'Open this record','primary',survey?'save':'folder')
 act(g,sx,sy+ht-56,sw,40,survey?'go:loading':'file:recording',survey?'Check loading':'Download survey','link',survey?'probe':'save')
 return Math.max(b,sy+ht)
}
