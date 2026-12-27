function summaryF(f){
 if(f.page==='welcome'&&f.demo)return 'Ohmkind. Give your idea a circuit. '+promiseF(f.demo.d)+' '+currentlyF(f.demo.d,pointNowF(f.demo))
 const d=f.d,row=pointNowF(f)
 if(f.page==='receiver')return receiverWordsF(receiverInfoF(f).item).slice(0,2).join('. ')
 if(f.page==='experiment')return trialNoteF(experimentF(f)).join('. ')
 if(f.page==='check'&&checkedF(f))return (f.checked.pass?'Simulated checks passed. ':'Review needed. ')+failReasonF(f.checked.logic)
 if(f.page==='teach'){
    const q=lessonF(f),j=q.state.focus
    return lessonWordsF(f.d,q)[0]+'. Example '+(j+1)+'. '+q.list[j].labels.join(' and ')+'.'
 }
 if(f.page==='trial'&&f.change)return 'Proposed change. '+f.change.why+'. '+(f.change.b.pass?'Preview passed.':'Review failed checks.')
 if(f.page==='home'||f.page==='insight')return promiseF(d)+' '+timeF(row.ms)+'. '+currentlyF(d,row)+'. '+explainNowF(f)
 return pagesF[f.page]+'. '+d.name+'. Revision '+f.rev+'. Simulation only.'
}
function readerF(s,v){
 const f=s.e.product,d=f.d,row=pointNowF(f)
 const p=str=>'<p>'+esc(str)+'</p>'
 const table=(name,headers,rows)=>'<section style="overflow:auto"><table><caption>'+esc(name)+'</caption><thead><tr>'+headers.map(k=>'<th scope="col">'+esc(k)+'</th>').join('')+'</tr></thead><tbody>'+
   rows.map(arr=>'<tr>'+arr.map((k,i)=>i?'<td>'+esc(k)+'</td>':'<th scope="row">'+esc(k)+'</th>').join('')+'</tr>').join('')+'</tbody></table></section>'
 if(f.page==='welcome')return '<h1 id="heading" tabindex="-1">Ohmkind</h1>'+p(summaryF(f))+p('Try a device in a virtual environment, check its behavior, and take an editable input card and controller logic with you. All examples are simulated.')
 let out='<h1 id="heading" tabindex="-1">'+esc(f.page==='home'?d.name:pagesF[f.page])+'</h1>'
 if(s.alert||s.note)out+=p(s.alert||s.note)
 if(f.page==='records')out+=p('Read-only viewer. Records are separate from device tests and never authorize power.')
 else out+=p('Local simulation. Revision '+f.rev+'. No hardware output.')+p(summaryF(f))
 if(tabsF.includes(f.page)||['timeline','insight','replay'].includes(f.page)){
    out+=p(sentenceF(d))+table('Current sample at '+timeF(row.ms),['Input','Source','Filtered','ADC','Condition'],d.lanes.map((l,i)=>[
      addressF(i)+' '+inputsF[l.id].title,unitF(l,row.drive[i]),row.volts[i].toFixed(4)+' V',row.adc[i],row.gates[i]?'True':'False']))
    if(['home','circuit','insight','timeline','code','replay'].includes(f.page))out+='<details><summary>What changed and when</summary>'+
       table('Signal events',['Time','Volts','Inputs','Output'],eventsF(traceForF(f)).map(q=>[timeF(q.ms),q.volts.map(v=>v.toFixed(3)).join(', '),q.gates.map(v=>v?'active':'resting').join(', '),currentlyF(d,q)]))+'</details>'
    if(f.page==='code')out+='<details><summary>Controller source</summary><pre>'+esc(hostF(d))+'</pre></details>'
    if(f.page==='card'||f.page==='circuit'){
       const b=boardForF(f)
       out+=table('Passive card including all terminals',['Ref','Part','Pin 1','Pin 2','Location mm'],b.parts.map(q=>[
         q.ref+(q.locked?' locked':''),q.value,q.pads[0].net,q.pads[1].net,mmF(q.x)+', '+mmF(q.y)]))
    }
 }
 if(['home','insight'].includes(f.page))out+='<h2>First transition</h2>'+sequenceReadingF(f)
 if(f.page==='home'&&f.inside)out+=livePathReaderF(f,table,p)
 if(f.page==='experiment')out+=changeReadF(f,p,table)
 if(f.page==='teach')out+=lessonReaderF(f,p,table)
 if(f.page==='practice')out+=labReadingF(f)
 if(f.page==='debug')out+=challengeReadingF(f)
 if(f.page==='receiver')out+=receiverTextF(f,p,table)
 if(f.page==='probe')out+=probeReaderF(f,p,table)
 if(f.page==='records')out+=receiptReadingF(s,table,p)
 if(f.page==='example'&&checkedF(f)){
    const q=selectedCaseF(f),r=q.rows[f.sample]
    out+=p(testCaptionF(q.row)+'. '+s.cursorText)+table('Simulated sample',['Input','Source','After filter','Decision'],r.drive.map((v,i)=>[addressF(i),unitF(f.d.lanes[i],v),r.volts[i].toFixed(4)+' V',r.gates[i]?'True':'False']))
 }
 if(f.page==='trial'&&f.change)out+=table('Proposed changes',['Setting','Current','Proposal'],f.change.delta.map(q=>[q.label,q.from,q.to]))
 // Preserve the explanations in all secondary views, including file rejection.
 const labels=new Set(v.buttons.map(b=>b.label))
 const lines=[...new Set(v.texts.filter(t=>t.z>=14&&t.x>=frameF(v.w).x-1&&t.y>94).map(t=>t.t).filter(t=>t.length>2&&!labels.has(t)))]
 if(lines.length)out+='<details'+(s.reader?' open':'')+'><summary>On this page</summary>'+p(lines.join(' '))+'</details>'
 return out
}
function workKeyF(s,id,k){
 if(id==='cursor'&&s.e.product.page==='experiment')return experimentKeyF(s.e.product,k)
 if(s.e.product.page==='example'&&id==='cursor'&&checkedF(s.e.product))return caseKeyF(s,k)
 if(id.startsWith('sensor:'))return slideKeyF(s,id,k)
 if(s.e.product.page==='debug'&&id==='orbit'){
    const q=challengeF(s.e.product)
    if(!q||!['Home','ArrowRight','ArrowLeft','ArrowDown','ArrowUp'].includes(k))return false
    if(k==='Home')q.s.view={yaw:-17,tilt:49,zoom:1}
    else if(k==='ArrowLeft'||k==='ArrowRight')q.s.view.yaw=(q.s.view.yaw+(k==='ArrowRight'?12:-12))%360
    else q.s.view.tilt=clip(q.s.view.tilt+(k==='ArrowUp'?6:-6),19,90)
    return true
 }
 if(s.e.product.page==='practice')return moveE(practiceF(s.e.product),id,k)
 const f=s.e.product
 if(id==='cursor'&&['ArrowRight','ArrowLeft','ArrowDown','ArrowUp','Home','End','PageUp','PageDown'].includes(k)){
    const dir=['ArrowLeft','ArrowDown','PageDown'].includes(k)?-1:1
    if(f.page==='probe'){
       const o=probeDeskF(f)
       o.tone=clip(k==='Home'?0:k==='End'?6:o.tone+dir*(k.startsWith('Page')?3:1),0,6)
       return true
    }
    pauseF(f);setAtF(f,k==='Home'?0:k==='End'?399:f.at+dir*(k.startsWith('Page')?25:1))
    return true
 }
 if(id==='orbit'&&['ArrowRight','ArrowLeft','ArrowDown','ArrowUp','Home'].includes(k)){
    f.face='3d'
    if(k==='Home')f.view={yaw:-24,tilt:48,zoom:1}
    else if(k==='ArrowRight'||k==='ArrowLeft')f.view.yaw=(f.view.yaw+(k==='ArrowRight'?12:-12))%360
    else f.view.tilt=clip(f.view.tilt+(k==='ArrowUp'?8:-8),19,90)
    return true
 }
 return false
}
function shortcutF(s,key,e){
 const f=s.e.product
 if(e.key==='Escape'&&key==='field:searchF'&&f.query)return 'f-reset-query'
 if(e.key==='Escape')return s.alert||s.note?'dismiss':f.page==='home'?'f-page:more':'f-back'
 if(key.startsWith('field:')){
    if(e.key==='Enter'){
       if(key==='field:searchF'){
          const first=matchesF(f.query)[0]
          return first?destIdF(first[0]):null
       }
       if(key==='field:ideaF'&&!e.shiftKey)return 'f-plan'
       if(['field:cutoffF','field:shelfRF','field:shelfCF'].includes(key)&&!e.shiftKey)return 'f-rank'
       if(key==='field:nameF')return 'f-name'
       if(key==='field:nodeF'||key==='field:textF'&&(e.ctrlKey||e.metaKey))return 'f-open'
       if(key.startsWith('field:x'))return 'f-apply'
    }
    return null
 }
 if(e.metaKey||e.ctrlKey){
    if(e.key.toLowerCase()==='s')return 'f-download:project'
    if(e.key.toLowerCase()==='k')return 'f-page:more'
    if(e.key.toLowerCase()==='z'&&f.past.length)return 'f-undo'
 }
 return null
}
function pickF(s,x,y){
 const picks=s.sceneRegion?.refs||[]
 const n=picks.map(q=>({...q,dist:Math.hypot(q.cx-x,q.cy-y)})).sort((a,b)=>a.dist-b.dist)[0]
 return n&&n.dist<=n.r?n.ref:null
}

// Static inspection uses the same fonts and a bounded preview of each input.
// The app uses real textareas with their native selection and scrolling.
function previewFieldF(g,f){
 const plain=['ideaF','noteF','shelfRF','shelfCF'].includes(f.key)
 const z=plain?16:14,lh=plain?24:20,rows=Math.floor((f.h-12)/lh)
 const cols=Math.max(1,Math.floor((f.w-24)/(z*.62)))
 const raw=String(f.value).slice(0,2*rows*cols)
 const blocks=raw.split('\n'),lines=[]
 for(let block of blocks){
   if(lines.length>=rows)break
   if(plain)lines.push(...wrap(block,f.w-26,z))
   else{
      const chars=[...block]
      for(let i=0;i<Math.max(chars.length,1)&&lines.length<rows;i+=cols)lines.push(chars.slice(i,i+cols).join(''))
   }
 }
 lines.slice(0,rows).forEach((line,i)=>g.label(f.x+12,f.y+24+lh*i,line,z,C.ink,400,'start',!plain))
}
