// A different input after an exact sample. The original is always left alone.
// Recreate the whole history so the RC state, release threshold, elapsed ticks
// and illustrative motion at the cursor are inherited without interpolation.
function historyStartF(f){
 if(f.mode!=='hands')return null
 if(f.manual)return {before:f.manual.before,angle:f.manual.angle}
 if(f.start)return {before:f.d.lanes.map((l,i)=>sourceF(l,f.start[i]))}
 return null
}
function otherLevelF(q){
 const l=q.d.lanes[q.lane]
 return +!highLevelF(l,q.rows[q.cut].drive[q.lane])
}
function alternativeRowsF(q,count,draw=true){
 const {d,rows,lane,cut,origin,high}=q
 requireBG(integerF(lane,0,d.lanes.length-1)&&integerF(cut,0,398)&&integerF(count,1,399-cut)&&[0,1].includes(high),'Choose an input and a time within the trace.')
 const l=d.lanes[lane],drive=sourceF(l,(l.side==='high')===!!high)
 const next=simulationF(d,400,(i,j)=>i===lane&&j>cut&&j<=cut+count?drive:rows[j].drive[i],[],true,origin?.before)
 return draw?motionF(d,next,origin):next
}
function changedMarksF(a,b){
 const first=fn=>a.findIndex((r,j)=>fn(r,b[j]))
 const input=first((r,s)=>r.drive.some((v,i)=>v!==s.drive[i]))
 const gate=first((r,s)=>r.met!==s.met)
 const output=first((r,s)=>r.on!==s.on)
 const apart=a.reduce((n,r,i)=>n+Number(r.on!==b[i].on),0)
 return {input,gate,output,apart}
}
function refreshExperimentF(q,keep=false){
 q.count=clip(q.count,1,399-q.cut)
 q.other=alternativeRowsF(q,q.count)
 q.diff=changedMarksF(q.rows,q.other)
 const {input,gate,output}=q.diff
 requireBG([input,gate,output].every(i=>i===-1||i>q.cut),'The two runs disagree before the selected change.')
 if(!keep){
    // Show both mechanisms during an actual disagreement if there is one.
    const at=output>=0?output:gate>=0?gate:input>=0?input:q.cut
    const same=(r,j)=>j>at&&(output>=0?r.on===q.other[j].on:gate>=0?r.met===q.other[j].met:r.drive[q.lane]===q.other[j].drive[q.lane])
    const stop=q.rows.findIndex(same)
    q.at=Math.min(stop>=0?stop-1:399,at+25,q.diff.input<0?q.cut:399)
    resetTrialZoomF(q)
 }
}
function startExperimentF(f){
 const d=f.d,rows=traceForF(f),cut=Math.min(398,f.at)
 const l=d.lanes.findIndex(m=>m.id==='light')
 const lane=l>=0&&rows[cut].met&&!rows[cut].on?l:f.lane
 const q={d,rows,lane,cut,origin:historyStartF(f),sourceAt:f.at,count:50,zoom:false,search:null}
 q.high=otherLevelF(q)
 refreshExperimentF(q)
 return f.experiment=q
}
function experimentF(f){
 const q=f.experiment
 return q&&q.d===f.d&&q.rows===traceForF(f)?q:startExperimentF(f)
}
function shortestHoldF(q){
 // Do not assume that a longer hold will help on a changing source.
 // The other channel is independent, so reuse its gates. Reintegrate the
 // affected analog state from its own initial condition for every duration.
 const {d,rows,lane,cut,origin,high}=q,l=d.lanes[lane],limit=boundsF(l)
 const value=sourceF(l,(l.side==='high')===!!high)
 const second=d.lanes.length===2,all=d.logic==='all'
 const last=rows[cut],elapsed=last.met?last.held/tickF+1:0
 for(let n=1;n<=399-cut;n++){
    const solve=filterF(l,[0,0],origin?.before[lane])
    let active=last.gates[lane],ticks=elapsed
    for(let j=0;j<=cut;j++)solve(rows[j].drive[lane])
    for(let j=cut+1;j<400;j++){
       const sample=rows[j]
       const v=solve(j<=cut+n?value:sample.drive[lane])
       active=switchF(limit,active,clip(Math.round(v*4095),0,4095))
       const other=sample.gates[1-lane]
       const met=second?all?active&&other:active||other:active
       ticks=met?ticks+1:0
       if((met&&(ticks-1)*tickF>=d.wait)!==sample.on)return n
    }
 }
 return null
}
function setTrialTimeF(q,k){
 q.at=clip(Math.round(k),0,399)
 const start=clip(q.center-50,0,299)
 if(q.at<start||q.at>start+100)q.center=q.at
}
function resetTrialZoomF(q){
 const end=Math.max(q.at,q.cut+q.count,q.diff.output,q.diff.gate)
 q.zoom=end-q.cut<=80&&q.count<=50
 q.center=Math.round((end+q.cut)/2)
}
function trialStepsF(q){
 const {rows,other,cut,d,diff}=q
 const i=diff.gate
 const start=i>=0?i:cut+1
 const changed=[]
 for(let j=start;j<400;j++){
    const a=other[j],b=other[j-1]
    if(a.met!==b.met||a.on!==b.on)changed.push(j)
 }
 const stop=changed.find(j=>!other[j].met&&rows[j].met)
 const recovered=changed.find(j=>j>stop&&other[j].met)
 const fire=changed.find(j=>j>=recovered&&other[j].on)
 const unit=d.lanes[q.lane]
 if(stop!=null&&recovered!=null&&fire!=null&&fire-recovered===d.wait/tickF&&d.wait>0&&
    fire>=diff.output&&diff.output>=0&&other[stop-1].met&&rows[stop-1].met&&
    other[stop].gates[q.lane]!==rows[stop].gates[q.lane]&&
    !other.slice(stop,recovered).some(r=>r.met)){
    return [
       [stop,'Wait resets',inputsF[unit.id].title+' leaves the active range.'],
       [recovered,'Wait restarts','The rule is true again. A full '+timeF(d.wait)+' wait begins.'],
       [fire,'Request starts','The rule stayed true for the whole wait.']
    ]
 }
 const events=[[cut,'Same history','Both runs agree through this sample.']]
 if(diff.input>=0)events.push([diff.input,'Input changes','First different reading from the source.'])
 if(i>=0)events.push([i,'Rule differs','The rule gives two different answers.'])
 if(diff.output>=0)events.push([diff.output,'Output differs','First difference in the two controller requests.'])
 return events
}
function trialNoteF(q){
 const {d,rows,other,diff}=q,t=outputsF[d.output].title
 const time=j=>timeF(rows[j].ms)
 const l=d.lanes[q.lane],unit=inputsF[l.id]
 const first=a=>a.findIndex((r,i)=>i>q.cut&&r.on!==a[i-1].on)
 const i=first(rows),j=first(other),verb=r=>r.on?'on':'off'
 const at=diff.output
 if(diff.input<0)return ['The inputs match','That level was already present for the whole interval. Try the other level.']
 if(at<0){
    if(diff.gate<0){
       const hidden=rows.some((r,k)=>r.gates[q.lane]!==other[k].gates[q.lane])
       if(hidden)return ['Same output','The '+unit.short.toLowerCase()+' condition changed, but the other input kept the combined rule the same.']
       return ['Same output','The filtered readings never made a different decision. Try holding this level longer.']
    }
    return ['Different rule, same output','The rule differs at '+time(diff.gate)+'. The wait keeps both requests the same through 4 s.']
 }
 if(i>=0&&j>=0&&i!==j&&Math.min(i,j)===at&&rows[i].on===other[j].on){
    const delay=j>i?'later':'earlier'
    const start=other[j].on?' starts ':' ends '
    const ordered=trialStepsF(q)
    const reset=ordered[0][1]==='Wait resets'&&ordered[2][0]===j?' The '+timeF(d.wait)+' wait restarts at '+time(ordered[1][0])+'.':''
    return [t+' request'+start+timeF(Math.abs(j-i)*10)+' '+delay,
       'Original at '+time(i)+'. Changed at '+time(j)+'.'+reset]
 }
 if(rows[q.cut].on===other[q.cut].on&&(i<0||j<0)){
    const was=rows[q.cut].on,ends=other.findIndex((r,k)=>k>j&&!r.on)
    if(j>=0&&other[j].on&&ends>j){
       const duration=(ends-j)*tickF
       return [t+' requested for '+timeF(duration),'The request starts at '+time(j)+' and ends at '+time(ends)+'.'+(d.output==='flag'&&duration<100?' The flag barely has time to move.':' The original stays off.')]
    }
    const v=j<0?'stays '+(was?'on':'off'):'turns '+verb(other[j])
    const why=j<0?'Only the original':'Only the changed run'
    return [t+' request '+v,why+' switches at '+time(at)+'. The other request stays the same through 4 s.']
 }
 return ['Different at '+time(at),'At that sample the original asks for the '+t.toLowerCase()+' to be '+verb(rows[at])+'. With the change it is '+verb(other[at])+'.']
}
function trialDescriptorF(q){
 const i=q.lane,l=q.d.lanes[i],u=inputsF[l.id],level=q.high?u.high:u.low
 const start=q.rows[q.cut].ms,end=q.rows[q.cut+q.count].ms,drive=q.other[q.cut+1].drive[i]
 return {start,end,level,source:unitF(l,drive),name:u.title,delay:end-start}
}
function searchWordsF(q){
 if(!q.search)return ''
 const n=q.search.shortest
 if(n===null)return 'No hold changes the output in the time left. Try the other level or an earlier start.'
 return timeF(n*tickF)+' is the shortest hold that changes a request here. '+(n>1?timeF((n-1)*tickF)+' leaves all requests unchanged.':'This is one sample.')
}
function plainVoltageF(v){
 // Parse the generated CSV without losing any of the original IEEE-754 inputs.
 const [mantissa,exp]=String(v).split('e-')
 if(!exp)return mantissa
 return '0.'+'0'.repeat(+exp-1)+mantissa.replace('.','')
}
function runCopyF(q,changed){
 const rows=changed?q.other:q.rows,d=copyF(q.d)
 if(changed)d.name=cleanTextF(('Test · '+d.name).slice(0,36).replace(/[\ud800-\udbff]$/,'').trim(),36,'project name')
 const f=makeWorkF(d)
 f.lane=q.lane;f.ref='R'+(q.lane+1)
 if(q.origin){
    const before=q.origin.before.slice(),edges=[]
    const early=rows.findIndex((r,i)=>i>0&&i<50&&r.drive.some((v,k)=>v!==before[k]))
    const from=early<0?50:early
    for(let i=from;i<rows.length;i++){
       const drive=rows[i].drive
       if(i===from||drive.some((v,k)=>v!==rows[i-1].drive[k]))edges.push({at:i,drive:drive.slice()})
    }
    f.manual={before,after:rows.at(-1).drive.slice(),angle:q.origin.angle??null,edges}
    f.states=d.lanes.map((l,i)=>+((l.side==='high')===highLevelF(l,f.manual.after[i])))
 }else{
    const changes=rows.filter((r,i)=>i===0||r.drive.some((v,l)=>v!==rows[i-1].drive[l]))
    if(changes.length===1)changes.push(rows.at(-1))
    const text=[csvColumnsF(d),...changes.map(r=>[r.ms,...r.drive.map(plainVoltageF)].join(','))].join('\n')+'\n'
    loadDriveF(f,text,'Experiment inputs')
    f.page='home';f.prior=[]
 }
 f.at=q.at
 requireBG(JSON.stringify(traceForF(f))===JSON.stringify(rows),'The saved inputs cannot reproduce this run exactly.')
 return f
}
function exportRunsF(q){
 // No other shelf contents, personal note, desired-output labels or bench
 // observations are included. Each run must replay before either is offered.
 const newer=runCopyF(q,true),initial=runCopyF(q,false)
 newer.scratch=[rememberF(initial)]
 const file=shelfFileF(newer)
 const [a,b]=reviewFolderF(JSON.parse(file.body)).projects
 requireBG(JSON.stringify(traceForF(a))===JSON.stringify(q.other)&&JSON.stringify(traceForF(b))===JSON.stringify(q.rows),'Could not verify the saved pair.')
 file.filename='ohmkind-experiment.json'
 return file
}
function trialCommandsF(s,id,arg){
 const f=s.e.product,[k,verb,key]=id.split(':')
 if(k==='f-try'){
    goF(f,'experiment');return
 }
 requireBG(f.page==='experiment','Open an experiment first.')
 const q=experimentF(f)
 if(k==='cursor'){
    requireBG(finite(arg),'Choose a point on the comparison.')
    setTrialTimeF(q,arg*399);return
 }
 if(verb==='focus'){
    const v={cut:q.cut,returned:q.cut+q.count,changed:q.diff.output,first:q.diff.input,rule:q.diff.gate,latest:q.sourceAt}
    requireBG(Object.hasOwn(v,key)&&v[key]>=0,'That event did not occur in this comparison.')
    setTrialTimeF(q,v[key]);return
 }
 if(verb==='inspect'){
    requireBG(['-10','10','-1','1'].includes(key),'Choose a step.')
    setTrialTimeF(q,q.at+Number(key));return
 }
 if(verb==='story'){
    const story=trialStepsF(q)
    requireBG(String(+key)===key&&story[+key],'Choose an existing step.')
    setTrialTimeF(q,story[+key][0]);return
 }
 if(verb==='scale'){q.center=q.at;q.zoom=!q.zoom;return}
 if(verb==='reset'){startExperimentF(f);return}
 if(verb==='save')return exportRunsF(q)
 if(verb==='keep'){
    requireBG(q.diff.input>=0,'Change an input first.')
    requireBG(f.scratch.length<8,'Your shelf is full. Save both runs in a file to keep them together.')
    const next=runCopyF(q,true)
    next.scratch=[...f.scratch,rememberF(f)]
    next.epoch=f.epoch+1;s.e.product=next
    s.note='Opened a new simulation. The original is in My projects. Run fresh tests.'
    return
 }
 if(verb==='start'){
    requireBG(q.at<399,'Choose a sample before 4 s so there is time for a change.')
    q.cut=q.at
 }else if(verb==='lane'){
    requireBG(['0','1'].includes(key)&&q.d.lanes[+key],'Select one of the inputs.')
    if(q.lane===+key)return
    q.lane=+key;q.high=otherLevelF(q)
 }else if(verb==='level'){
    requireBG(['0','1'].includes(key),'Choose an input value.')
    if(q.high===+key)return
    q.high=+key
 }else if(verb==='duration'){
    requireBG(['10','50','end','prev','next'].includes(key),'Choose a supported duration.')
    q.count=key==='prev'?q.count-1:key==='next'?q.count+1:key==='end'?399-q.cut:Number(key)
    refreshExperimentF(q);return
 }else if(verb==='find'){
    if(!q.search)q.search={shortest:shortestHoldF(q)}
    if(q.search.shortest!==null)q.count=q.search.shortest
    refreshExperimentF(q);return
 }else throw Error('Choose a listed experiment control.')
 q.search=null
 refreshExperimentF(q)
}
function experimentKeyF(f,k){
 const q=experimentF(f)
 if(!['Home','End','ArrowRight','ArrowLeft','ArrowUp','ArrowDown','PageUp','PageDown'].includes(k))return false
 const step=k.startsWith('Page')?25:1
 q.at=clip(k==='Home'?0:k==='End'?399:q.at+(['ArrowLeft','ArrowDown','PageDown'].includes(k)?-step:step),0,399)
 return true
}
