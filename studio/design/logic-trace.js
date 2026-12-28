// A digital event log is a design aid. It never enters the AD2,
// continuity, impedance or inspection pipeline.
const logicBit=v=>v==='0'||v==='1'
function openEvents(text,title='Logic recording'){
 requireBG(typeof text==='string'&&!/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/.test(text),'Use a text VCD file.')
 const z=parseVCD(text,title,32)
 requireBG(z.lanes.every(l=>l.name.length&&l.points.length),'Choose named channels with data.')
 const find=name=>z.lanes.findIndex(l=>l.name===name)
 const signal=Math.max(0,find('req')),ref=find('req')<0?-1:find('want')
 const v={z,signal,ref,zoom:1,t:0,anchor:0}
 refreshEvents(v)
 return v
}
function refreshEvents(v){
 const {z,signal,ref}=v,a=z.lanes[signal],b=z.lanes[ref]
 requireBG(a&&(!b&&ref===-1||b&&ref!==signal),'Use two different lanes for comparison.')
 const states=[],spans=[],edges=[]
 // Merge ordered input events before rendering. No uniform resampling,
 // and no alignment shift to hide an early or late edge.
 let ai=0,bi=0,high=0,known=0,difference=0
 for(;;){
    const av=a.points[ai],bv=b?.points[bi]
    const t=Math.max(av.t,bv?.t||0)
    const stop=Math.min(a.points[ai+1]?.t??z.end,b?.points[bi+1]?.t??z.end)
    const valid=logicBit(av.v)&&(!bv||logicBit(bv.v))
    const kind=!valid?'unknown':bv&&av.v!==bv.v?'different':'same'
    const dt=stop-t
    if(valid){known+=dt;if(av.v==='1')high+=dt}
    if(kind==='different')difference+=dt
    if(t>0&&av.t===t&&a.points[ai-1].v!==av.v)edges.push(t)
    if(dt>0){
       const last=spans.at(-1)
       if(last?.kind===kind&&last.end===t)last.end=stop
       else spans.push({start:t,end:stop,kind})
    }
    states.push({t,a:av.v,b:bv?.v||null,kind})
    if(t===z.end||stop===z.end&&a.points[ai+1]?.t!==stop&&b?.points[bi+1]?.t!==stop)break
    if(a.points[ai+1]?.t===stop)ai++
    if(b?.points[bi+1]?.t===stop)bi++
 }
 const different=spans.filter(p=>p.kind==='different')
 const last=states.at(-1)
 const terminal=last.t===z.end&&last.kind==='different'&&spans.at(-1)?.kind!=='different'
 if(terminal)different.push({start:z.end,end:z.end,kind:'different'})
 const unknown=spans.filter(p=>p.kind==='unknown')
 const endingUnknown=last.t===z.end&&last.kind==='unknown'
 const incomplete=!!(unknown.length||endingUnknown||z.coincident)
 v.summary={states,spans,different,unknown,edges,known,high,difference,incomplete,terminal}
 v.zoom=1;v.t=different[0]?.start??edges[0]??0;v.anchor=0
}
function traceReport(v){
 const {z,summary:s,signal,ref}=v
 return {format:'BenchGuide-logic-1',physical:false,secondsPerTick:z.ts,durationTicks:z.end,
    sameTickChanges:z.coincident,channels:z.lanes.map((q,i)=>({number:i+1,name:q.name,scope:q.scope})),
    signal:signal+1,reference:ref<0?null:ref+1,knownTicks:s.known,highTicks:s.high,changes:s.edges.length,
    differentTicks:s.difference,differences:s.different,unknown:s.unknown,incomplete:s.incomplete,
    final:s.states.at(-1),focus:v.t,marker:v.anchor,statistics:laneStats(z,signal)}
}
function logicFromProject(u){
 const f=product(u)
 requireBG(inspect(f,u.build.wires).complete,'Finish the virtual wiring before exporting signals.')
 const v=openEvents(vcdBG(f,true),f.d.name+' · simulated logic')
 v.project={key:contextKey(f),rev:f.rev}
 return v
}
function eventClock(v,t){
 if(t===0)return '0 s'
 return si(t*v.z.ts,'s',5)
}
function eventName(v,id){
 const name=v.z.lanes[id].name
 if(!v.project)return name
 return ({req:'Controller output',want:'Goal',met:'Rule satisfied',gate_A:'Input A active',gate_B:'Input B active'})[name]||
    name.replace(/^adc_([AB])\[(\d+)\]$/,'ADC $1 · bit $2')
}
function eventExplanation(v){
 const {z,signal,ref,t,summary:s}=v,pts=s.states
 if(ref<0)return ''
 const i=laneIndex(pts,t),curr=pts[i],before=pts[i-1],after=pts[i+1]
 if(curr.kind==='unknown')return 'One or both levels are unknown here.'
 if(curr.kind==='same')return 'Both signals are '+(curr.a==='1'?'high.':'low.')
 const meaningful=before?.kind==='same'&&after?.kind==='same'&&after.a!==before.a
 if(!meaningful||z.coincident)return 'The two levels differ here.'
 const early=curr.a!==before.a,edge=after.a==='1'?'rises':'falls'
 const name=eventName(v,signal)
 const amount=eventClock(v,after.t-curr.t)
 return name+' '+edge+' '+amount+(early?' before ':' after ')+eventName(v,ref)+'.'
}
function eventSpoken(v){
 const q=v.summary.states[laneIndex(v.summary.states,v.t)]
 const labels={'0':'low','1':'high',x:'unknown',z:'high impedance'}
 return eventClock(v,v.t)+', '+eventName(v,v.signal)+' '+labels[q.a]+(v.ref<0?'':', '+eventName(v,v.ref)+' '+labels[q.b])
}
function eventLink(v){
 if(!v.project)return ''
 if(v.t<10)return '<small>The first simulation sample is at 10 ms.</small>'
 const t=clip(Math.floor(v.t/10),1,400)*10
 return btn('events:seek','See '+t+' ms in simulation','graph','dg-out')
}
function logicGoal(u,v){
 const {z}=v,f=product(u)
 requireBG(!pendingEdit(u)&&!u.lab?.active&&inspect(f,u.build.wires).complete,'Return to a fully wired design and finish any pending change before saving a goal.')
 requireBG(z.coincident===0,'Changes on the same tick could hide a transition.')
 const period=Math.round(.01/z.ts)
 requireBG(period>=1&&Math.abs(period*z.ts-.01)<1e-12&&period*400===z.end,
    'A goal needs exactly four seconds with a time scale that divides 10 ms.')
 const points=z.lanes[v.signal].points
 let previous=null
 for(const p of points){
    if(!logicBit(p.v)){
       requireBG(p.t===0&&p.v==='x','Unknown states cannot define a goal.')
    }else{
       requireBG(p.t%period===0,'A transition falls between controller samples. Keep the full recording in the viewer.')
       if(p.t===period&&previous&&logicBit(previous.v)&&previous.v!==p.v)throw Error('A transition before the first pair of samples would be lost.')
    }
    previous=p
 }
 const source=traceForF(f)
 requireBG(source.length===400,'The current design needs a four-second input.')
 const rows=source.map((sample,j)=>{
    const bit=points[laneIndex(points,(j+1)*period)].v
    requireBG(logicBit(bit),'Every controller sample needs a known low or high level.')
    const values=sample.drive.map(x=>/[Ee]/.test(String(x))?x.toFixed(16):String(x))
    return [(j+1)*10,...values,bit].join(',')
 })
 const csv=[csvColumnsF(f.d)+',want',...rows].join('\n')+'\n'
 const q=parseDriveF(csv,f.d)
 requireBG(q.rows.every((r,j)=>same(r.input,source[j].drive)),'The input precision cannot be preserved.')
 return {csv,inputs:f.d.lanes.map(l=>l.id),model:benchTestModel,limit:0}
}
function traceStats(v){
 const {z,signal,ref,t,anchor}=v,pts=v.summary.states
 const stats=laneStats(z,signal),r=pts[laneIndex(pts,t)]
 const word=q=>({0:'Low',1:'High',x:'Unknown',z:'High impedance'})[q]
 const value=[[eventName(v,signal),word(r.a)]]
 if(ref>=0)value.push([eventName(v,ref),word(r.b)])
 return pairs([['Cursor',eventClock(v,t)],...value,['Time from marker',eventClock(v,Math.abs(t-anchor))]])+
    pairs([['Marker',eventClock(v,anchor)],['Transitions',stats.changes],['Known time',round(stats.observed*100,3)+'%'],['Time high',stats.duty==null?'Unknown':round(100*stats.duty,3)+'% of known']])
}
function tracePane(u,v){
 const out=traceReport(v),s=v.summary,z=v.z
 const names=out.channels.map(r=>[r.number-1,r.number+' · '+eventName(v,r.number-1)])
 const a=eventName(v,v.signal),b=z.lanes[v.ref]?.name
 const message=!b?'Choose a reference to compare two channels.':
   s.different.length?s.different.length+' distinct mismatch'+(s.different.length===1?'':'es')+' · '+eventClock(v,s.difference)+' total':
   s.incomplete?'No difference in the known intervals. The recording has gaps.':'No differences on this recording.'
 const why=v.project?'This simulation starts at 10 ms. The earlier interval is unknown.':s.incomplete?'Unknown or high-impedance states and overwritten changes on a single tick cannot establish agreement.':'The viewer follows the event timestamps stored in the file.'
 let reason=''
 try{logicGoal(u,v)}catch(e){reason=e.message}
 const next=s.different.some(item=>item.start>v.t)
 const prev=s.different.some(item=>item.start<v.t)
 const span=traceWindow(v)
 const rate=v.baud||0
 let bytes=[],decodeError=''
 if(rate){
    try{bytes=decodeUART(z,v.signal,rate)}catch(e){decodeError=e.message}
 }
 return `<div class="lg-top"><div>${line(z.title,'graph')}<small>${z.lanes.length} channels · ${eventClock(v,z.end)} · ${eventClock(v,1)} per tick</small></div>
     ${btn('open','Open VCD','folder','dg-out')}</div>
   <div class="lg-options">${labeled('Signal',sel('logicLane','Signal to inspect',v.signal,names))}
    ${labeled('Compare with',sel('logicRef','Reference signal',v.ref,[[-1,'No reference'],...names.filter(([i])=>v.signal!==i)]))}</div>
   <div class="lg-trace">${logicGraph(v,u.narrow)}
    <label class="lg-scrub"><span>Move cursor</span><input type="range" aria-label="Logic cursor" data-range="eventTime" aria-valuetext="${quote(eventSpoken(v))}" min="${span[0]}" max="${span[1]}" value="${v.t}" step="1"></label>
    <div class="lg-tools">${mini('events:zoom:-1','minus','Zoom out in time','dg-out',v.zoom===1)}
     ${btn('events:full',v.zoom+'×','fit','dg-out')}
     ${mini('events:zoom:1','plus','Zoom into the cursor','dg-out',v.zoom>=Math.min(z.end,1048576))}
     <span class="dg-grow"></span>${btn('events:prev','Previous','left','dg-out',!v.t)}${btn('events:next','Next edge','right','dg-out',!s.edges.some(t=>t>v.t))}
    </div></div>
   <div class="lg-state" role="status"><strong>${esc(message)}</strong>${s.different.length?`<div>${btn('events:prior','Earlier difference','left','dg-light',!prev)}${btn('events:later','Next difference','right','dg-light',!next)}</div>`:''}</div>
   <div class="lg-note"><span>${esc(eventExplanation(v))}</span>${eventLink(v)}</div>
   <div class="lg-points">${traceStats(v)}</div>
   <div class="dg-actions">${btn('events:mark','Mark this time','aperture','dg-out')}${btn('events:report','Save event report','save','dg-out')}${btn('events:source','Save VCD','code','dg-light')}</div>
   <div class="lg-serial"><span>Serial decoder · 8N1</span>${sel('logicBaud','Serial speed',rate,[0,4800,9600,19200,38400,57600,115200].map(n=>[n,n?n+' baud':'Off']))}
    ${rate?`<div><b>${decodeError?esc(decodeError):bytes.length+' frames · '+bytes.filter(b=>b.error).length+' errors'}</b>
    ${bytes.length?`<pre>${esc(bytes.map(b=>b.ascii).join(''))}\n${esc(bytes.map(b=>b.hex).join(' '))}</pre><small>Eight data bits, no parity, one stop bit. Up to 512 frames. A question mark indicates an uncertain byte.</small>`:'<small>Choose a serial transmit channel and check the speed.</small>'}</div>`:''}
   </div>
   <div class="dg-actions">${btn('events:serial','Serial example','code','dg-light')}${!u.lab?.active?btn('events:project','Project logic','graph','dg-light'):''}</div>
   <details><summary>Reading the traces</summary><p>${esc(why)} The vertical amber line is the cursor. The violet line is your marker. Orange shading marks a disagreement and gray means unknown. Dense stretches show activity rather than a single logic state. Zoom or move to an edge for more detail.</p>
    <p>A difference at the last tick has zero duration. A common timestamp does not establish physical synchronization. This view never supplies a board inspection.</p></details>
   <div class="lg-goal">${line('Use the selected signal as a goal','check')}
   <p>${reason?esc(reason):'Pair '+esc(a)+' with the inputs in '+esc(product(u).d.name)+'. The file provides a desired output only. The saved test checks exact transitions on each revision.'}</p>
   ${reason?'':btn('events:pin','Save as a test','plus','dg-primary')}</div>`
}
function traceWindow(v){
 const width=Math.max(1,Math.ceil(v.z.end/v.zoom))
 const lo=clip(v.t-Math.floor(width/2),0,v.z.end-width)
 return [lo,lo+width]
}
function logicGraph(v,small){
 const w=small?338:780,h=v.ref<0?148:217,g=new Canvas(w)
 const {z,t,anchor,summary:s}=v,[lo,hi]=traceWindow(v)
 const start=small?14:26,width=w-2*start,pos=q=>start+width*(q-lo)/(hi-lo)
 const left=laneIndex(s.states,lo),right=laneIndex(s.states,hi)
 const fmt=q=>eventClock(v,q)
 const cols=small&&(hi-lo<4||[lo,hi].some(t=>fmt(t).length>6))?2:4
 for(let i=0;i<=cols;i++){
    const stamp=lo+Math.round((hi-lo)*i/cols)
    g.line(pos(stamp),9,pos(stamp),h-26,'#3b4949',1,'3 5')
    if(hi-lo>=cols||!i||i===cols)g.label(pos(stamp),h-7,fmt(stamp),small?14:12,dim,490,i===0?'start':i===cols?'end':'middle',true)
 }
 const dense=right-left>width*2
 if(!dense){
    for(let i=left;i<=right;i++){
       const p=s.states[i],x=pos(Math.max(lo,p.t)),end=pos(Math.min(hi,s.states[i+1]?.t??hi))
       if(p.kind!=='same')g.rect(x,8,Math.max(1,end-x),h-33,p.kind==='unknown'?'#9da9b532':'#ff9f4a38')
    }
 }
 for(let [i,id] of [v.signal,v.ref].entries()){
    if(id<0)continue
    const key=i?'b':'a',top=42+73*i,c=i?violet:green
    const y=q=>q==='1'?top:q==='0'?top+34:top+17
    const label=eventName(v,id).slice(0,small?(dense?19:27):46)
    if(!dense){
       for(let j=left;j<=right;j++){
          const val=s.states[j][key],x=pos(Math.max(lo,s.states[j].t))
          const end=pos(Math.min(hi,s.states[j+1]?.t??hi))
          g.line(x,y(val),end,y(val),logicBit(val)?c:dim,2.3,logicBit(val)?'':'2 3')
          if(j>left)g.line(x,y(s.states[j-1][key]),x,y(val),c,1.65)
       }
    }else{
       const bins=new Uint8Array(width)
       for(let j=left;j<=right;j++){
          const val=s.states[j][key],mask=!logicBit(val)?4:val==='1'?2:1
          const a=clip(Math.floor(pos(s.states[j].t)-start),0,width-1)
          const b=clip(Math.floor(pos(s.states[j+1]?.t??hi)-start),0,width-1)
          for(let k=a;k<=b;k++)bins[k]|=mask
       }
       for(let k=0;k<bins.length;k++){
          const m=bins[k],x=start+k
          g.line(x,m===1?top+32:top,x,m===2?top+2:top+34,m&4?dim:c,1.2)
       }
       g.label(w-start,top-11,'Activity',small?13:12,dim,500,'end',true)
    }
    // Keep both time markers inside each lane so neither obscures a label.
    if(anchor>=lo&&anchor<=hi)g.line(pos(anchor),top-5,pos(anchor),top+40,violet,1.45,'5 3')
    g.line(pos(t),top-5,pos(t),top+40,orange,1.7)
    g.circle(pos(t),y(s.states[laneIndex(s.states,t)][key]),4,c,'#13202a',1.5)
    g.label(start+4,top-11,label,small?15:13,c,600,'start',true)
 }
 return stage(g,w,h,'digital')
}
function traceAdjust(u,op,value){
 const v=u.eventView
 if(op==='project'){
   u.eventView=logicFromProject(u);u.modal='eventView';u.running=false;return
 }
 if(op==='serial'){
   u.eventView=openEvents(sampleVCD(),'Serial example');u.eventView.baud=9600;u.modal='eventView';u.running=false;return
 }
 requireBG(v&&u.modal==='eventView','Open the logic viewer first.')
 const {z,t,summary:s}=v
 if(op==='seek'){
    const f=product(u)
    requireBG(v.project&&v.project.key===contextKey(f)&&v.project.rev===f.rev&&t>=10&&
       !pendingEdit(u)&&!u.lab?.active&&vcdBG(f,true)===z.text,'Only the open design can show its recorded sample.')
    showPage(u,'Simulate');setAtF(f,clip(Math.floor(t/10)-1,0,399));u.scope='logic';u.top=true
    return
 }
 if(op==='baud'){
    requireBG([0,4800,9600,19200,38400,57600,115200].includes(+value),'Choose a supported speed.')
    v.baud=+value;return
 }
 if(op==='lane'||op==='ref'){
    const index=Number(value)
    requireBG(Number.isInteger(index)&&(z.lanes[index]||op==='ref'&&index===-1),'Choose a channel.')
    if(op==='lane'){if(v.ref===index)v.ref=v.signal;v.signal=index}
    else {requireBG(v.signal!==index,'Choose a second signal.');v.ref=index}
    refreshEvents(v);return
 }
 if(op==='next')v.t=s.edges.find(x=>x>t)??t
 else if(op==='prev')v.t=s.edges.findLast(x=>x<t)??0
 else if(op==='later')v.t=s.different.find(item=>item.start>t)?.start??t
 else if(op==='prior')v.t=s.different.findLast(item=>item.start<t)?.start??t
 else if(op==='zoom')v.zoom=clip(v.zoom*(+value===1?2:.5),1,Math.min(z.end,1048576))
 else if(op==='full'){v.zoom=1;v.t=s.different[0]?.start??s.edges[0]??0}
 else if(op==='point'){
   requireBG(Number.isSafeInteger(+value)&&+value>=0&&+value<=z.end,'Move inside the recording.')
   v.t=+value
 }else if(op==='mark')v.anchor=v.t
 else if(op==='source')return {file:{filename:'benchguide-logic.vcd',body:z.text,mime:'text/plain'}}
 else if(op==='report')return {file:{filename:'benchguide-events.json',body:JSON.stringify(traceReport(v),null,2)+'\n',mime:'application/json'}}
 else if(op==='pin'){
   const test=logicGoal(u,v)
   let i=1
   while(u.tests.some(item=>item.name.toLowerCase()==='logic goal '+i))i++
   test.name='Logic goal '+i
   u.tests=validateTests([...u.tests,test]);u.check=null;u.modal='tests';u.testName=nextTestName(u);u.testLimit=0
   u.notice='Saved '+test.name+' for the current design. Review the outcome in Saved tests.'
 }else throw Error('Choose a logic viewer command.')
}
