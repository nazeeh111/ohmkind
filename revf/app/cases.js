// Regenerate the exact input mask and tolerance corner for one standard test.
// The first sample is at 10 ms. Stimulus edges are at the interval boundaries.
function testTraceF(d,row){
 const corner=combinationsF(d)[row.corner]
 requireBG(corner&&integerF(row.mask,1,(1<<d.lanes.length)-1),'Choose an available test case.')
 const width=row.burst?d.noise:d.deadline+300
 const rows=simulationF(d,(width+d.release+200)/tickF,(i,j,t)=>t<width&&!!(row.mask&(1<<i)),corner)
 const fired=rows.find(q=>q.on)?.ms??null
 const met=rows.find(q=>q.met)?.ms??null
 const off=rows.find((q,j)=>j>0&&!q.on&&rows[j-1].on)?.ms??null
 return {rows:motionF(d,rows),corner,width,fired,off,met}
}
function testCaptionF(r){return (r.mask===3?'A + B':r.mask===1?'A':'B')+'  ·  '+(r.burst?'Brief':'Sustained')+'  ·  '+(r.corner?'Set '+r.corner:'Nominal')}
function responseLinesF(g,x,y,w,sets,focus=null){
 // Display the sensor edge at zero, not at the end of the first sample.
 const t=shellG,span=sets[0].width,last=sets[0].rows.at(-1).ms
 const end=focus==null?Math.min(last,Math.max(span*1.52,160,...sets.map(v=>(v.off||v.fired||span)+35))):last
 const inset=77,xx=x+inset,dx=w-inset-17,ty=y+43,lh=39,top=ty+9
 const left=end/12,tx=ms=>xx+dx*(ms+left)/(end+left)
 const low=ty+(sets.length+1)*lh,bottom=low+42
 g.rect(x,y,w,bottom-y,t.stage,11)
 const wide=w>430
 g.label(x+15,y+25,focus==null?'Short disturbance':'Timing',15,t.chalk,560)
 g.label(x+w-15,y+25,(wide?'Input width  ':'')+timeF(span),14,t.sun,550,'end',true)
 const gate=sets[0].met,fire=sets[0].fired
 if(gate!=null&&fire!=null&&fire>gate)g.rect(tx(gate),ty,tx(fire)-tx(gate),low-ty,'#3d5147',2)
 for(let ms of [0,span])g.line(tx(ms),ty,tx(ms),low,'#709487',1.2,'3 4')
 const input='M'+xx+' '+(top+18)+'H'+tx(0)+'V'+top+'H'+tx(span)+'V'+(top+18)+'H'+tx(end)
 g.path(input,t.mint,2.35)
 g.label(x+14,top+14,'Input',13,t.chalk,500)
 for(let [n,row] of sets.entries()){
    const py=top+(n+1)*lh
    const color=sets.length===1?t.sun:n?t.mint:'#ff987e'
    g.label(x+14,py+14,sets.length>1?(n?'New':'Current'):'Output',13,t.chalk,500)
    let line='M'+xx+' '+(py+18),on=false
    for(const q of row.rows){
       if(q.ms>end)break
       if(q.on===on)continue
       line+='H'+tx(q.ms)+'V'+(py+(q.on?0:18))
       on=q.on
    }
    g.path(line+'H'+tx(end),color,2.35)
    if(row.fired!=null){
       const px=tx(row.fired)
       g.line(px,ty,px,py,color,1.45,'3 3')
       g.circle(px,py,3.7,color,'#122a2b',1)
    }
 }
 if(focus!=null){
    const px=tx(sets[0].rows[focus].ms)
    g.line(px,ty-4,px,low+3,'#fafde7',1.3)
    g.path('M'+(px-4)+' '+(ty-5)+'h8l-4 5Z','none',0,'#fafde7')
 }
 g.label(tx(0),low+24,'0 ms',12,'#d4e7de',500,'middle',true)
 if(tx(end)-tx(span)>55&&tx(span)-tx(0)>63)g.label(tx(span),low+24,timeF(span),12,'#d4e7de',500,'middle',true)
 g.label(tx(end),low+24,timeF(end),12,'#d4e7de',500,'end',true)
 return {bottom,x:tx(tickF),w:tx(last)-tx(tickF),y:ty,h:low-ty}
}
function failureVisualF(g,x,y,w,d,next,report){
 const t=toneF,row=report.first
 if(next&&(d.noise!==next.noise||d.lanes.length!==next.lanes.length||d.lanes.some((l,i)=>l.id!==next.lanes[i].id||l.side!==next.lanes[i].side||l.trip!==next.lanes[i].trip))){
    return noteF(g,x,y,w,'Different test inputs','Compare each design in its own tests. The two traces would use different input conditions.')
 }
 const sets=[d,next].filter(Boolean).map(des=>testTraceF(des,row))
 const clock=responseLinesF(g,x,y,w,sets)
 const effect=z=>z.fired==null?'No request':'Request at '+timeF(z.fired)
 let b=clock.bottom+8
 for(let [i,z] of sets.entries()){
    const tag=(next?(i?'New':'Current'):'Rule met')+(z.met==null?'':' · '+timeF(z.met))
    b=statLineF(g,x,b,w,tag,effect(z),z.fired==null?t.teal:t.amber)
 }
 return b
}
function selectedCaseF(f){
 requireBG(checkedF(f),'Run the tests on this revision first.')
 const row=f.checked.logic.cases[f.example]
 requireBG(row,'Select a checked case.')
 if(!f.caseData||f.caseData.row!==row){
    const result=testTraceF(f.d,row)
    requireBG(result.fired===row.first,'The replay changed. Repeat all tests.')
    f.caseData={...result,row}
    f.sample=Math.max(0,(result.fired??result.met??result.width)/tickF-1)
 }
 return f.caseData
}
function caseActionF(s,id,arg){
 const f=s.e.product,[k,v]=id.split(':')
 requireBG(checkedF(f),'Run the tests on this revision first.')
 const detail=f.checked.logic,rows=detail.cases
 if(k==='f-cases'){
    let j=v==='last'?rows.findLastIndex(q=>q.want&&q.first===detail.delay?.[1]):v==='pulse'?rows.findIndex(q=>q.burst&&q.mask===(1<<f.d.lanes.length)-1):rows.indexOf(detail.first)
    if(j<0)j=rows.findIndex(q=>q.want)
    f.example=j;f.caseData=null;goF(f,'example')
    return
 }
 requireBG(f.page==='example','Open a test case.')
 const q=selectedCaseF(f)
 if(k==='f-case-save')return {filename:'test-r'+f.rev+'-case-'+(f.example+1)+'.csv',mime:'text/csv',body:csvF(q.rows)}
 if(k==='cursor'){requireBG(finite(arg),'Choose a sample.');f.sample=clip(Math.round(arg*(q.rows.length-1)),0,q.rows.length-1);return}
 if(k==='f-event'){
    const jump=v==='met'?q.met:v==='on'?q.fired:v==='off'?q.off:q.width
    requireBG(jump!=null,'There is no such event in this test.')
    f.sample=clip(jump/tickF-1,0,q.rows.length-1);return
 }
 if(k==='f-near'){
    const step=v==='prev'?-1:1
    f.example=(f.example+step+rows.length)%rows.length
 }else if(k==='f-case'){
    const field={burst:'burst',steady:'burst',corner:'corner',mask:'mask'}[v]
    requireBG(field,'Pick a test setting.')
    const filter={corner:q.row.corner,burst:q.row.burst,mask:q.row.mask}
    const direction=id.split(':')[2]
    if(field==='burst')filter.burst=v==='burst'
    else if(field==='corner')filter.corner=(filter.corner+(direction==='prev'?-1:1)+detail.corners.length)%detail.corners.length
    else filter.mask=Number(direction)
    const choice=rows.findIndex(r=>r.burst===filter.burst&&r.corner===filter.corner&&r.mask===filter.mask)
    requireBG(choice>=0,'Unknown input combination.')
    f.example=choice
 }else throw Error('Choose a case navigation control.')
 selectedCaseF(f)
}
function caseKeyF(s,k){
 if(!['Home','End','ArrowLeft','ArrowRight','ArrowUp','ArrowDown','PageUp','PageDown'].includes(k))return false
 const f=s.e.product,n=selectedCaseF(f).rows.length-1
 const dir=['ArrowLeft','ArrowDown','PageDown'].includes(k)?-1:1
 f.sample=clip(k==='Home'?0:k==='End'?n:f.sample+dir*(k.startsWith('Page')?10:1),0,n)
 return true
}
function casePageF(g,s,z,y){
 const f=s.e.product,t=toneF
 if(!checkedF(f))return actionButtonF(g,z.x,y,z.iw,'f-test','Run tests for this revision')
 const q=selectedCaseF(f),data=q.row,logic=f.checked.logic,a=q.rows[f.sample]
 s.count=q.rows.length;s.cursor=f.sample/(s.count-1)
 s.cursorText=timeF(a.ms)+' · rule '+(a.met?'met':'unmet')+' · output '+(a.on?'on':'off')
 return splitF(g,z,y,(x,y,w)=>{
    y=titleBarF(g,x,y,w,testCaptionF(data),(f.example+1)+' of '+logic.total)
    const h=w*.475
    const ww=Math.min(w,h/.475)
    sceneF(g,f.d,a,x+(w-ww)/2,y,ww,h,f.lane)
    y+=h+12
    const chart=responseLinesF(g,x,y,w,[q],f.sample)
    s.scopeRegion={x:chart.x,w:chart.w,y:chart.y,h:chart.h}
    g.hit(x,y,w,chart.bottom-y,'cursor','Inspect the case. '+s.cursorText)
    y=chart.bottom+5
    y=titleBarF(g,x,y,w,'Drag to inspect',timeF(a.ms))
    const jumps=[['f-event:met','Rule met'],['f-event:on','Output on'],['f-event:end','Input ends'],['f-event:off','Off']]
    const options=jumps.filter((item,i)=>[q.met,q.fired,q.width,q.off][i]!=null)
    if(w<383&&options.length>2){
       y=tabsBarF(g,x,y,w,options.slice(0,2),null,'normal')+4
       y=tabsBarF(g,x,y,w,options.slice(2),null,'normal')+12
    }else y=tabsBarF(g,x,y,w,options,null,'normal')+12
    for(let i=0;i<f.d.lanes.length;i++){
       const l=f.d.lanes[i],val=unitF(l,a.drive[i])+' · '+a.volts[i].toFixed(3)+' V'
       y=statLineF(g,x,y,w,addressF(i)+' · '+inputsF[l.id].title,val,i?t.blue:t.teal)
    }
    y=statLineF(g,x,y,w,'Rule at cursor',a.met?'Met':'Waiting')
    y=statLineF(g,x,y,w,'Controller request',a.on?'On':'Off')
    y=statLineF(g,x,y,w,'At this sample',currentlyF(f.d,a))
    return actionButtonF(g,x,y+7,w,'f-case-save','Save this trace as CSV','normal','save')
 },(x,y,w)=>{
    y=noteF(g,x,y,w,data.problem?'This test failed':'This test passed',data.problem?failReasonF({first:data}):
        data.want?'The controller requested an output within the deadline and released on time.':data.burst?'The short input ended without a request.':'These inputs should leave the device off. They did.',data.problem?'bad':'ok')+14
    y=statLineF(g,x,y,w,'Rule first met',q.met==null?'Never':timeF(q.met))
    y=statLineF(g,x,y,w,'First request',q.fired==null?'None':timeF(q.fired))
    y=statLineF(g,x,y,w,'After input ends',data.off==null?(q.fired==null?'Stayed off':'No release'):data.off<0?'Released early':timeF(data.off))
    y=ruleLineF(g,x,y,w,13)
    y=titleBarF(g,x,y,w,'Explore a test')
    y=tabsBarF(g,x,y,w,[['f-case:steady','Sustained'],['f-case:burst','Brief']],data.burst?'f-case:burst':'f-case:steady')+8
    if(f.d.lanes.length===2)y=tabsBarF(g,x,y,w,[['f-case:mask:1','A only'],['f-case:mask:2','B only'],['f-case:mask:3','A + B']],'f-case:mask:'+data.mask)+6
    y=stepperF(g,x,y,w,'Modeled part values',data.corner?'Set '+data.corner:'Nominal','f-case:corner:prev','f-case:corner:next')
    for(let [i,[r,c]] of q.corner.entries()){
       const l=f.d.lanes[i]
       y=statLineF(g,x,y,w,'Input '+addressF(i),fmtRF(l.r*(1+r*.01))+' · '+fmtCF(l.c*(1+c*.10)))
    }
    y=teeF(g,x,y+5,w,'Synthetic inputs at 10 ms sampling. The trace starts after the first interval. The hardware remains disconnected.',14,400,t.muted)+10
    y=tabsBarF(g,x,y,w,[['f-near:prev','Previous','leftF'],['f-near:next','Next','arrowF']])+8
    return actionButtonF(g,x,y,w,'f-page:check','All test results','link','testsF')
 })
}
