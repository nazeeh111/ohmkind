// CSV is an input stimulus. Never an acquisition, board observation or authorization.
function csvColumnsF(d){
 return ['time_ms',...d.lanes.map((l,i)=>addressF(i)+'_V')].join(',')
}
function parseDriveF(text,d){
 requireBG(typeof text==='string'&&text.length<=160000,'Use a CSV file up to 160,000 characters.')
 const lines=text.replace(/^\ufeff/,'').trim().split(/\r?\n/),head=lines.shift().split(',').map(x=>x.trim()).join(',')
 const columns=csvColumnsF(d),want=head===columns+',want'
 requireBG(head===columns||want,'This device needs the header '+columns+' with optional ,want.')
 requireBG(lines.length>=2&&lines.length<=400,'Provide 2 to 400 rows for a four-second test.')
 let prior=0
 const points=lines.map((line,index)=>{
    const cols=line.split(',').map(s=>s.trim()),label='Row '+(index+2)+'. '
    requireBG(cols.length===1+d.lanes.length+Number(want),label+'Check the number of columns.')
    const ms=Number(cols[0])
    requireBG(/^\d+$/.test(cols[0])&&ms%10===0&&integerF(ms,10,4000)&&(index?ms>prior:ms===10),label+'Start at 10 ms, then increase in 10 ms multiples up to 4000 ms.')
    prior=ms
    const input=cols.slice(1,d.lanes.length+1).map(z=>{
       const u=Number(z)
       requireBG(/^(?:\d+(?:\.\d+)?|\.\d+)$/.test(z)&&u>=0&&u<=1,label+'Supply a voltage from 0 to 1 V.')
       return u
    })
    if(want)requireBG(/^[01]$/.test(cols.at(-1)),label+'Use 0 or 1 for the desired output.')
    return {ms,input,want:want?+cols.at(-1):null}
 })
 const rows=[]
 let next=0
 for(let j=1;j<=400;j++){
    if(next+1<points.length&&points[next+1].ms===j*10)next++
    rows.push(points[next])
 }
 return {points,rows,want,columns:head,source:d.lanes.map(l=>l.id),last:points.at(-1).ms}
}
function starterCsvF(d){
 // The example describes an idealized target with a 200 ms delay. It does not
 // borrow any decisions from the current rule or model.
 let rows=[csvColumnsF(d)+',want']
 for(let [t,asked,high] of [[10,0,0],[210,1,0],[290,0,0],[810,1,0],[1010,1,1],[2210,0,1],[2230,0,0],[3500,1,0],[3700,1,1],[4000,1,1]]){
    rows.push([t,...d.lanes.map(l=>sourceF(l,asked).toFixed(4)),high].join(','))
 }
 return rows.join('\n')+'\n'
}
function replayF(d,r){
 requireBG(r&&r.source.length===d.lanes.length&&d.lanes.every((l,i)=>l.id===r.source[i]),'The sensors changed. Reopen the CSV for these inputs.')
 const trace=simulationF(d,400,(i,j)=>r.rows[j].input[i],[],true)
 const errors=[]
 if(r.want)for(let [j,q] of trace.entries())if(+q.on!==r.rows[j].want)errors.push(j)
 return {trace,errors:r.want?errors:null}
}
function loadDriveF(f,text,source){
 const csv=parseDriveF(text,f.d)
 f.csv={...csv,text,label:source.trim().slice(0,60)||'Local CSV'}
 f.replayCache=null;f.mode='recorded'
 f.at=recordResultF(f).errors?.[0]??150
 if(f.page!=='replay')goF(f,'replay')
}
function recordResultF(f){
 const id=stampF(f.d)
 if(f.replayCache?.id!==id||f.replayCache.file!==f.csv)f.replayCache={id,file:f.csv,...replayF(f.d,f.csv)}
 return f.replayCache
}
function fitWaitF(d,r){
 requireBG(r?.want,'Include a want column to compare decisions.')
 const base=replayF(d,r),offers=[]
 for(let value=0;value<=2000;value+=10){
    let errors=0
    for(let i=0;i<base.trace.length;i++){
       const q=base.trace[i]
       if(+(q.met&&q.held>=value)!==r.rows[i].want)errors++
    }
    if(errors<base.errors.length)offers.push({value,errors})
 }
 offers.sort((a,b)=>a.errors-b.errors||Math.abs(d.wait-a.value)-Math.abs(d.wait-b.value)||a.value-b.value)
 // Act only on a bounded shortlist. Do not silently change the score definition.
 for(let o of offers.slice(0,12)){
    const next={...d,wait:o.value}
    if(verifyLogicF(next,true))return {device:next,errors:o.errors,before:base.errors.length,candidates:201}
 }
 return null
}
function recordingActionF(f,k){
 if(k==='f-template')return {filename:'sensor-example.csv',mime:'text/csv',body:starterCsvF(f.d)}
 if(k==='f-sample'){
    loadDriveF(f,starterCsvF(f.d),'Built-in timing example');return
 }
 requireBG(f.csv,'Choose a CSV first.')
 if(k==='f-record'){
    f.mode='recorded'
    goF(f,'home');return
 }
 if(k==='f-difference'){
    const err=recordResultF(f).errors
    requireBG(err?.length,'No mismatches in this file.')
    setAtF(f,err.find(i=>i>f.at)??err[0]);return
 }
 if(k==='f-fit'){
    const opt=fitWaitF(f.d,f.csv)
    requireBG(opt,'No improvement passed the standard timing tests among the twelve best wait candidates.')
    compareF(f,opt.device,'The requested output differs at '+opt.before+' of 400 samples now and '+opt.errors+' with this wait. The search considered 201 wait times. Check the fit on a separate file.','recorded')
    return
 }
 throw Error('Choose a replay operation.')
}
function replayPageF(g,s,z,y){
 const f=s.e.product,r=f.csv,t=toneF,d=f.d
 return splitF(g,z,y,(x,y,w)=>{
    if(!r){
       y=teeF(g,x,y,w,'Try a signal you recorded.',22,600,t.deep)+12
       y=teeF(g,x,y,w,'Replay up to four seconds of normalized sensor input. Add the output you want to see exactly when the rule disagrees.',15,400,t.muted)+17
       y=actionButtonF(g,x,y,w,'f-sample','Try a timing example','main','waveE')
       y=actionButtonF(g,x,y+5,w,'f-page:open','Open my CSV','normal','folder')
       return y
    }
    const {trace,errors}=recordResultF(f)
    y=titleBarF(g,x,y,w,'Sensor replay',r.points.length+' rows')
    y=teeF(g,x,y,w,r.label+' · '+timeF(trace[f.at].ms),14,500,t.muted)+7
    const active=f.mode==='recorded'
    if(active){
       y=plotF(g,s,x,y,w,true)+6
       y=tabsBarF(g,x,y,w,[['f-next:back','Earlier'],['f-next:step','Later']])+10
    }
    if(errors){
       for(const [k,label,arr] of [['want','Wanted',r.rows.map(t=>t.want)],['on','Model',trace.map(t=>t.on)]]){
          const left=x+75,width=w-76
          g.label(x,y+18,label,14,t.muted,500)
          g.rect(left,y+3,width,19,t.wash,5)
          let start=null
          for(let i=0;i<=400;i++){
             if(arr[i]){if(start===null)start=i}
             else if(start!==null){
                g.rect(left+width*start/400,y+4,Math.max(1,width*(i-start)/400),17,k==='want'?t.blue:t.teal,3);start=null
             }
          }
          const pos=left+width*f.at/400
          g.line(pos,y+1,pos,y+24,t.amber,2)
          y+=29
       }
       y=statLineF(g,x,y,w,'Disagreements',errors.length+' of 400')
       if(errors.length){
          y=statLineF(g,x,y,w,'First difference',timeF((errors[0]+1)*tickF))
          y=actionButtonF(g,x,y,w,'f-difference','Next difference','normal','skipE')
          y=actionButtonF(g,x,y+5,w,'f-fit','Compare wait times','main','compareE')
       }
    }else y=teeF(g,x,y,w,'There is no desired output in this file. The replay shows only the modeled response.',14,430,t.muted)+8
    y=actionButtonF(g,x,y+8,w,'f-record','See it on the device','link','deviceF')
    return actionButtonF(g,x,y,w,'f-page:open','Open another CSV','link','folder')
 },(x,y,w)=>{
    y=titleBarF(g,x,y,w,'Input format')
    y=teeF(g,x,y,w,csvColumnsF(d)+',want',15,600,t.teal)+9
    y=teeF(g,x,y,w,'Time is the end of each 10 ms interval. Start at 10 ms and end by 4000 ms. Use 0 to 1 V per channel. Missing ticks repeat the last row. The optional want column is 1 for on or 0 for off.',15,400,t.muted,12)+10
    y=actionButtonF(g,x,y,w,'f-template','Save example CSV','normal','save')
    y=ruleLineF(g,x,y,w)
    y=noteF(g,x,y,w,'Separate from the score','The CSV stays in this session. It can help tune a rule. It cannot verify a repair or replace the reference tests. Reopen the source file after loading a project.')
    return y
 })
}
