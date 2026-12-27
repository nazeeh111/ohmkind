function summaryE(s){
 const e=s.e,l=currentE(s),m=storiesE[l.id],which=titleE(s)
 if(e.menu==='bench')return s.w.d.name+'. '+benchStatusE(s)+'. '+benchE(s).tab+'. '+benchMessageE(s).slice(0,2).join('. ')
 if(e.menu==='moment')return readingE(l)+'. '+momentE(l).rows.map(q=>q[1]).join(' ')
 if(e.menu==='targets'&&e.reviewed)return tasksForE(l).filter(q=>q.pass).length+' of four choices meet your personal limits.'
 if(e.menu)return which+'. '+m.name+'. '+settingE(l)+'. Simulation only.'
 if(l.tab==='build'){
    const w=l.s.w,brief=buildBriefE(l)
    return which+'. '+(w.plan.keys.length-pending(w).length)+' of six leads. '+brief[0]+'. '+brief[1]
 }
 if(l.tab==='repair'){
    const q=l.issue
    if(!q)return 'Choose a symptom on a practice copy.'
    if(q.stage==='found')return explanationD(q.s.w)[0]+'. '+explanationD(q.s.w)[1]
    if(q.stage==='edited')return 'Board edited. Fresh checks required.'
    if(q.stage==='done')return 'Repair verified in simulation. '+reasonsE(l)[0]+'.'
    return q.last?cluesE(q.s.w)[q.last]:mysteriesE.find(v=>v[0]===q.name)[2]
 }
 const details=l.tab==='circuit'?componentE(l,l.focus).story:(l.check?reasonsE(l,l.check).join('. '):m.goal)
 return which+'. '+m.control+' '+settingE(l)+'. '+(m.tests[l.trial]||'Custom')+'. '+readingE(l)+'. '+details
}
function a11yE(s,view){
 const e=s.e,l=currentE(s),m=storiesE[l.id]
 const p=v=>'<p>'+esc(v)+'</p>',title=v=>'<h2>'+esc(v)+'</h2>'
 const table=(heading,headers,rows)=>'<section style="overflow:auto"><table><caption>'+esc(heading)+'</caption><thead><tr>'+
    headers.map(x=>'<th scope="col">'+esc(x)+'</th>').join('')+'</tr></thead><tbody>'+
    rows.map(a=>'<tr>'+a.map((x,i)=>i?'<td>'+esc(x)+'</td>':'<th scope="row">'+esc(x)+'</th>').join('')+'</tr>').join('')+'</tbody></table></section>'
 let out='<h1 id="heading" tabindex="-1">'+esc(titleE(s))+'</h1>'+p(e.menu==='bench'?'Record review. Hardware outputs locked.':'Simulation only. Hardware outputs locked.')+p(summaryE(s))
 if(s.alert||s.note)out+=p(s.alert||s.note)
 if(!e.menu&&['try','circuit'].includes(l.tab)){
   out+=title('What changes')+p(m.what)+p(m.why)
   if(l.tab==='circuit'){
      const z=componentE(l,l.focus)
      out+=title(z.name)+p(z.tip)
      if(l.why)out+=p('Time constant '+si(z.tau,'s')+'. An ideal step reaches about 63% in one time constant.')
   }
   out+=title('Both conditions')+p(m.targets.join('. ')+'.')
   if(l.check){
      out+=p(l.check.hits+' of 10 tests passed.')+table('Goals including component variation',['Goal','Result'],m.targets.map((v,i)=>[v,l.check.objectives[i]?'Passed':'Retry']))
   }
   const a=runE(l).samples,events=focusEventsE(l)
   out+='<details><summary>Signal changes, '+events.length+' time points</summary>'+
      table('Computed event times',['Time','Input','Output','State'],events.map(i=>{
         const q=a[i];return [timeE(l.id,q.t),q.source.toFixed(3)+' V',q.vin.toFixed(3)+' V',snapshotE(l,q).join(', ')]
      }))+'</details>'
 }
 if(!e.menu&&['circuit','build','repair'].includes(l.tab)&&(l.tab!=='repair'||l.issue)){
    const repair=l.tab==='repair',z=repair?l.issue.s.w:l.s.w
    const data=repair&&l.issue.stage==='look'?null:z.report?.graph
    out+=table('Practice board',['Lead','Value','Role','Target','Placed','Contact'],z.plan.pieces.flatMap(p=>pinsOf(p).map((k,i)=>[
        k,partValue(p),pinRole(p,i),z.plan.map[k],z.placed[k]||'Empty',data?.status[k]?.state||'Unchecked'])))
    if(l.s.probes&&!repair)out+=p('Virtual probe holes. Input '+l.s.probeSites[0]+', output '+l.s.probeSites[1]+', return '+l.s.probeSites[2]+'.')
    if(l.tab==='build'&&l.map)out+=p('Arrow keys move between holes. Enter selects the focused hole. The five holes in each column are connected.')
    if(repair&&l.issue.stage==='done')out+=p('Fresh wiring, identity, steady voltage, step, frequency gain and phase checks passed on revision '+z.rev+'.')
 }
 if(e.menu==='bench')out+=benchReadingE(s,table,p,title)
 if(e.menu==='moment')out+=p(readingE(l))
 if(e.menu==='input')out+=p('Custom test preview. '+readingE({...l,...e.draft,trial:2}))
 if(e.menu==='logic')out+=table('All ten tests',['Condition','R','C','Result','Status'],scanE(l).trials.map(a=>[m.tests[a.test],a.rm,a.cm,statsE(l,a),a.pass?'Pass':'Retry']))
 if(e.menu){
   const inButton=p=>view.buttons.some(b=>p.x>=b.x&&p.x<=b.x+b.w&&p.y>=b.y&&p.y<=b.y+b.h)
   const tx=view.texts.filter(v=>v.y>148&&v.x>=s.margin&&v.z>=13&&!inButton(v))
   let paragraph=''
   for(const v of tx){
      if(v.z>=16){if(paragraph)out+=p(paragraph);paragraph='';out+=title(v.t)}
      else paragraph+=(paragraph?' ':'')+v.t
   }
   if(paragraph)out+=p(paragraph)
 }
 if(s.reader)out+=title('Controls')
 return out
}
function roveE(s,key,k,items){
 const l=currentE(s)
 if(!key.startsWith('hole:')||l.tab!=='build'||!l.map||!['ArrowUp','ArrowDown','ArrowLeft','ArrowRight','Home','End'].includes(k))return null
 const h=key.slice(5),row=rows.indexOf(h[0]),col=column(h)
 const cols=items.filter(q=>q.hole).map(q=>column(q.hole))
 if(!cols.length)return null
 const lo=Math.min(...cols),hi=Math.max(...cols)
 const x=k==='Home'?lo:k==='End'?hi:clip(col+(k==='ArrowRight'?1:k==='ArrowLeft'?-1:0),lo,hi)
 const y=clip(row+(k==='ArrowDown'?1:k==='ArrowUp'?-1:0),0,4)
 l.pick=rows[y]+x
 return 'hole:'+l.pick
}
function benchReadingE(s,table,p,title){
 const w=s.w,t=benchE(s),info=benchFactsE(w),r=w.report
 let out=title('Pin plan')+table(w.d.name,['Lead','Planned net','Planned hole','Placed'],w.plan.keys.map(k=>[k,netAtE(w,k),w.plan.map[k],w.placed[k]||'Unknown']))
 if(!info.current)return out+p('No readings on this revision.')
 const map=contactMapE(w)
 out+=title('Observation')+table('Occupied positions',['Hole','Lead','Contact','Conductor'],map.filter(v=>v.occupied).map(v=>[
     v.site,v.lead||'Unknown',v.contact,v.node==null?'Unknown':'N'+v.node]))
 out+=table('Part comparison',['Part','Planned','Reported'],w.d.parts.map(v=>[v.ref,partValue(v),observedValue(evidencePartE(w,v))]))
 if(info.signals){
    out+=title('Functional checks')+table('Signal results',['Test','Outcome'],Object.entries(r.checks).map(([key,q])=>[checkLabelE[key],q.pass?'Pass':'Fail']))
    if(t.tab==='scope'){
       const trace=benchTraceE(w,t.mode,t.focus)
       out+='<details><summary>All '+checkLabelE[t.mode].toLowerCase()+' readings</summary>'+
          table('Signal comparison',['Sample','Model','Reported','Before'],trace.ref.map((v,i)=>[trace.xLabel(i),trace.format(v),trace.format(trace.observed[i]),trace.prior?trace.format(trace.prior[i]):'Unavailable']))+'</details>'
    }
 }
 return out
}
