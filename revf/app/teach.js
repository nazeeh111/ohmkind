// Inverse rule design from a partial truth table. Every completion is
// enumerated. The comparison retains the same component values and thresholds.
function exampleRuleF(d,bits){
 const conditions=d.lanes.map((l,i)=>Boolean(bits&(1<<i))===(l.side==='high'))
 return d.logic==='any'?conditions.some(Boolean):conditions.every(Boolean)
}
function exampleLevelsF(d,bits){
 return d.lanes.map((l,i)=>sourceF(l,Boolean(bits&(1<<i))===(l.side==='high')))
}
function exampleChoicesF(d,answers){
 const n=1<<d.lanes.length
 requireBG(Array.isArray(answers)&&answers.length===n&&answers.every(v=>[null,0,1].includes(v)),'Choose on or off for each example.')
 const candidates=[]
 for(const op of n===2?['single']:['all','any'])for(let mask=0;mask<n;mask++){
    const next=copyF(d)
    next.logic=op
    next.lanes.forEach((l,i)=>l.side=mask&(1<<i)?'high':'low')
    const out=answers.map((_,j)=>Number(exampleRuleF(next,j)))
    const misses=out.flatMap((v,i)=>answers[i]==null||v===answers[i]?[]:[i])
    candidates.push({next,out,misses})
 }
 const compatible=candidates.filter(q=>!q.misses.length)
 const minimum=Math.min(...candidates.map(q=>q.misses.length))
 // Choose a question that separates the greatest number of remaining pairs.
 const open=[]
 answers.forEach((answer,j)=>{
    if(answer!==null)return
    const on=compatible.filter(c=>c.out[j]).length
    open.push({j,on,split:on*(compatible.length-on)})
 })
 open.sort((a,b)=>b.split-a.split||a.j-b.j)
 const closest=candidates.filter(q=>q.misses.length===minimum)
 return {compatible,closest,suggest:open[0]?.j,unanswered:open.length,minimum}
}
function lessonF(f){
 const key=stampF([f.d,f.rev])
 if(f.lesson?.key!==key)f.lesson={key,answers:Array(1<<f.d.lanes.length).fill(null),focus:0}
 const state=f.lesson,pick=exampleChoicesF(f.d,state.answers)
 const sample=exampleLevelsF(f.d,state.focus)
 const current=exampleRuleF(f.d,state.focus)
 const option=pick.compatible.length===1?pick.compatible[0]:null
 const changed=!!option&&stampF(option.next)!==stampF(f.d)
 const list=state.answers.map((answer,j)=>({
    values:exampleLevelsF(f.d,j).map((v,k)=>unitF(f.d.lanes[k],v)),
    labels:f.d.lanes.map((l,i)=>inputsF[l.id][j&(1<<i)?'high':'low']),
    want:answer,now:+exampleRuleF(f.d,j),future:option?.out[j]
 }))
 return {state,...pick,current,option,changed,sample,list}
}
function lessonWordsF(d,q){
 const n=q.compatible.length
 if(!n){
   const count=q.minimum
   return ['These answers conflict',d.lanes.length===1?'One sensor must turn the output on in one state and off in the other.':'This controller can require both inputs or accept either input. No rule of that kind can match every answer. Revisit at least '+count+' '+(count===1?'choice.':'choices.'),'bad']
 }
 if(q.unanswered){
    const prompt=q.list[q.suggest].labels.join(' + ').toLowerCase()
    return [n===1?'One rule fits so far':n+' possible rules',n===1?'Confirm the remaining examples before keeping this rule.':q.unanswered===q.list.length?'Answer for the scene shown. The picture follows the current rule until you accept a change.':'Your answers still fit more than one rule. Check '+prompt+'.','plain']
 }
 if(!q.changed)return ['Your rule already fits','Your answers match the current rule. Timing and parts still need separate tests.','ok']
 return ['A rule fits all your answers',promiseF(q.option.next),'ok']
}
function lessonActionF(f,id){
 requireBG(f.page==='teach','Open Teach by example first.')
 const q=lessonF(f),st=q.state,[,k,v]=id.split(':')
 if(k==='pick'&&integerF(+v,0,q.list.length-1)&&String(+v)===v){st.focus=+v;return}
 if(k==='clear'){f.lesson=null;return}
 if(k==='use'){
    requireBG(!q.unanswered&&q.option&&q.changed,'Finish a consistent set of examples before comparing.')
    compareF(f,q.option.next,'You chose the output for all '+q.list.length+' combinations. Check timing separately.','examples')
    return
 }
 if(k==='answer'&&['1','0','skip'].includes(v)){
    st.answers[st.focus]=v==='skip'?null:+v
    const next=exampleChoicesF(f.d,st.answers)
    if(v!=='skip'&&next.compatible.length&&next.suggest!=null)st.focus=next.suggest
    return
 }
 throw Error('Choose a displayed example.')
}
function lessonSampleF(d,drive){
 // A settled illustration, independent of the session clock. The test suite
 // evaluates actual filter settling and the time it takes to turn back off.
 const key=stampF([d,drive])
 if(showcaseF.has(key))return showcaseF.get(key)
 const rows=simulationF(d,2,i=>drive[i],[],true,drive)
 const r=motionF(d,rows).at(-1)
 if(showcaseF.size>=20)showcaseF.delete(showcaseF.keys().next().value)
 showcaseF.set(key,r)
 return r
}
function teachTableF(g,f,q,x,y,w){
 const t=toneF,col=f.d.lanes.length,compact=w<426
 const span=(w-22)/(col+2)
 const X=i=>x+span*(i+.5)+11
 for(let [i,head] of [...f.d.lanes.map((l,i)=>addressF(i)+' · '+inputsF[l.id].short),'Now','Wanted'].entries()){
    const label=compact&&i<col?head.slice(4):head
    g.mid(X(i),y+17,label,compact?12:14,t.muted,560)
 }
 y+=33
 for(let [j,row] of q.list.entries()){
    const lit=q.state.focus===j,a=row.want
    if(lit)g.rect(x,y,w,57,'#e3f0e9',9,'#87b49e')
    else g.line(x,y+57,x+w,y+57,t.rule)
    for(let i=0;i<col;i++){
       const binary=inputsF[f.d.lanes[i].id].binary
       const label=row.labels[i]
       g.mid(X(i),y+(binary?28:19),label,14,t.ink,lit?600:450)
       if(!binary)g.mid(X(i),y+38,row.values[i],12,t.muted,460,true)
    }
    g.mid(X(col),y+28,row.now?'On':'Off',14,t.muted,470)
    g.mid(X(col+1),y+28,a==null?'Choose':a?'On':'Off',compact?13:14,a==null?t.muted:t.teal,600)
    if(lit)g.rect(x+1,y+11,3,35,t.teal,1)
    g.hit(x,y,w,58,'f-show:pick:'+j,'Example '+(j+1)+'. '+row.labels.join(' and ')+'. Now '+(row.now?'on':'off')+'. '+(a==null?'Choose an answer':'Requested '+(a?'on':'off')),9)
    pressE(g,lit)
    y+=59
 }
 return y+6
}
function teachPageF(g,s,z,y){
 const f=s.e.product,d=f.d,t=toneF,q=lessonF(f),j=q.state.focus
 const now=lessonSampleF(d,q.sample)
 const lesson=lessonWordsF(d,q)
 const chosen=q.list[j].want,question=({flag:'Should the flag rise?',bell:'Should the chime sound?',lamp:'Should the lamp light up?',fan:'Should the fan spin?'})[d.output]
 const scene=(x,y,w)=>{
    y=titleBarF(g,x,y,w,'Current rule',now.on?outputsF[d.output].on:outputsF[d.output].off)
    const h=w*.475
    sceneF(g,d,now,x,y,w,h,0,true)
    y=teeF(g,x,y+h+9,w,'After settling · '+promiseF(d),14,440,t.muted,5)+3
    return y
 }
 const answer=(x,y,w)=>{
    y=titleBarF(g,x,y,w,'Your choice','Example '+(j+1)+' of '+q.list.length)
    const label=q.list[j].labels.join(' + ')
    y=teeF(g,x,y,w,label,24,600,t.ink,3)-12
    y=teeF(g,x,y,w,question,16,460,t.ink,3)+1
    const gap=9
    for(let [i,v] of [1,0].entries()){
       const id='f-show:answer:'+v
       buttonF(g,x+i*(w+gap)/2,y,(w-gap)/2,id,v?'Yes, on':'No, off',chosen===v?'selected':'normal',chosen===v?'tickF':'','Set '+label+' to '+(v?'on':'off'),49)
       pressE(g,chosen===v)
    }
    y+=55
    if(!z.split)y=teachTableF(g,f,q,x,y,w)
    const width=(w-gap)/2
    if(chosen!=null)buttonF(g,x,y,width,'f-show:answer:skip','Clear row','quiet')
    buttonF(g,x+width+gap,y,width,'f-show:clear','Start over','quiet','undoF')
    y=noteF(g,x,y+53,w,...lesson)+4
    if(!q.unanswered&&q.changed)y=actionButtonF(g,x,y,w,'f-show:use','Compare this rule','main','compareE')
    if(!q.unanswered&&q.option&&!q.changed)y=actionButtonF(g,x,y,w,'f-test','Test the timing','main','testsF')
    y=ruleLineF(g,x,y,w,10)
    y=teeF(g,x,y,w,'Only the input directions and the choice of AND or OR can change. Thresholds, parts and timing stay yours.',14,430,t.muted,7)+6
    return actionButtonF(g,x,y,w,'f-page:rule','Edit the rule directly','link','edit')
 }
 if(z.split)return splitF(g,z,y,(x,y,w)=>teachTableF(g,f,q,x,scene(x,y,w),w),answer)
 y=scene(z.x,y,z.iw)
 return answer(z.x,y+8,z.iw)
}
function lessonReaderF(f,p,table){
 const q=lessonF(f),d=f.d
 return p('Example '+(q.state.focus+1)+'. '+q.list[q.state.focus].labels.join(' and ')+'. Decide whether the '+outputsF[d.output].title.toLowerCase()+' should turn on.')+
   table('After settling',[...d.lanes.map(l=>inputsF[l.id].title),'Now','Wanted'],q.list.map(r=>[...r.labels,r.now?'On':'Off',r.want==null?'Choose':r.want?'On':'Off']))+
   p(lessonWordsF(d,q).slice(0,2).join('. '))+p('This exercise checks input combinations. Test the timing separately.')
}
