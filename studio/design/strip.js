// A vertical close-up of one actual five-hole strip, with the same A–E
// order as the board. Planning and recorded evidence use disjoint inputs.
function stripContext(ctx){
 const {q,w,lead,s,facts,waiting}=ctx
 if(waiting||q.scene||s.probes||!['Inspect','Assemble'].includes(q.tab))return null
 const observing=q.tab==='Inspect'||w.readOnly
 if(observing){
    if(!facts.current||q.viz==='measured')return null
    const r=w.report,g=r.graph,decoded=w.evidence.decoded
    if(r.assignment?.status==='unresolved'||g.unresolved?.[pinName(lead)])return null
    const site=g.leads[lead]
    if(!sockets.includes(site)||!decoded.occupied[site]||decoded.uncertain?.includes(site))return null
    const keys=Object.keys(g.leads).filter(k=>!g.unresolved?.[pinName(k)]&&w.plan.keys.includes(k))
    const cells=Array.from('ABCDE',letter=>{
       const socket=letter+column(site),matches=keys.filter(k=>g.leads[k]===socket)
       const uncertain=decoded.uncertain?.includes(socket)
       const seen=!!decoded.occupied[socket]
       const pin=seen&&!uncertain&&matches.length===1?matches[0]:null
       const reading=pin&&g.status[pin]
       const kind=uncertain?'uncertain':!seen?'empty':!pin?'unassigned':
          reading?.state==='poor'?'poor':reading?.state==='good'?'good':'unconfirmed'
       const label=({uncertain:'Uncertain',empty:'Not seen',unassigned:'Occupied',poor:'Poor contact',good:'Good contact',unconfirmed:'Contact unknown'})[kind]
       const detail=finite(reading?.r)?si(reading.r,'Ω',3):''
       return {socket,pin,kind,label,detail,action:pin&&pin!==lead?'select':''}
    })
    const p=labPart(w,lead),piece=surveyPart(w,p)
    const note=piece?.kind==='C'&&piece.polar==null?'The record identifies a capacitor. Check its markings separately.':
       'An occupied hole still needs a good electrical contact. A missing reading leaves that contact unknown.'
    return {cells,site,n:column(site),observing,heading:lead+' · observed at '+site,note}
 }
 if(w.conflict||!ctx.planned)return null
 const site=w.placed[lead]||w.plan.map[lead]
 if(!sockets.includes(site))return null
 const p=labPart(w,lead)
 const cells=Array.from('ABCDE',letter=>{
    const socket=letter+column(site)
    const pin=w.plan.keys.find(k=>w.placed[k]===socket)
    if(pin)return {socket,pin,kind:'placed',label:pin===lead?'Selected':'Placed',detail:'',action:pin===lead?'':'select'}
    // An empty socket can already have a suggested future lead.
    // Exchange those two suggestions and prove the complete partition
    // before calling any alternate equivalent. Keep all anchors fixed.
    const map={...w.plan.map}
    const other=w.plan.keys.find(k=>map[k]===socket)
    if(other)map[other]=map[lead]
    map[lead]=socket
    const equivalent=provePlan(w.d,map)
    const kind=!equivalent?'unconfirmed':socket===site?'suggested':'alternate'
    return {socket,pin:null,kind,label:!equivalent?'Unavailable':socket===site?'Suggested':'Same strip',
       detail:equivalent?(w.placed[lead]?'Move here':'Place here'):'',action:equivalent?'socket':''}
 })
 return {cells,site,n:column(site),observing,heading:lead+' · '+pinRole(p,pinNo(lead)),
   note:'Choose any free hole shown here. These five share one strip. Check lead spacing separately.'}
}
function stripToggle(ctx){
 const view=stripContext(ctx)
 if(!view)return ''
 return btn('lab:strip',ctx.q.strip?'All strips':'Strip '+view.n,ctx.q.strip?'grid':'zoom','dg-out sr-toggle',false,
    ctx.q.strip?'Show the full board':'Enlarge strip '+view.n).replace('<button ','<button aria-expanded="'+!!ctx.q.strip+'" ')
}
function stripView(ctx){
 const v=ctx.q.strip&&stripContext(ctx)
 if(!v)return labMap(ctx)
 const cells=v.cells.map(({socket,pin,kind,label,detail,action})=>{
    const current=socket===v.site,filled=kind==='placed'||v.observing&&['good','poor','unassigned','unconfirmed'].includes(kind)
    const name=[socket,pin,label,detail,action==='socket'?ctx.lead:''].filter(Boolean).join(', ')
    const tag=action?'button':'div'
    const control=action?'type="button" data-do="lab:stripPick:'+socket+'" aria-label="'+quote(name)+'"':''
    return `<${tag} ${control} class="sr-cell sr-${kind}${current?' sr-current':''}">
       <b>${socket}</b><i class="sr-jack" aria-hidden="true">${filled?'<i></i>':''}</i>
       <span>${pin?' <strong>'+esc(pin)+'</strong> ':''}${esc(label)}</span>
       <em>${esc(detail)}${action?icon('next',14):''}</em>
    </${tag}>`
 }).join('')
 return `<section class="sr-shell" aria-label="Strip ${v.n}">
   <div class="sr-label"><b>Strip ${v.n}</b>${esc(v.heading)}</div>
   <div class="sr-cells">${cells}</div>
   <p>${esc(v.note)}</p></section>`
}
function stripAction(q,task,site){
 const ctx=assessedLab(q),v=stripContext(ctx)
 requireBG(v,'Choose a lead on the board first.')
 if(task==='strip'){q.strip=!q.strip;return}
 requireBG(q.strip,'Open the strip first.')
 const cell=v.cells.find(c=>c.socket===site)
 requireBG(cell?.action,'Choose a free hole in this strip or select a different lead.')
 if(cell.action==='select')labFocus(q,cell.pin)
 else {
    requireBG(!v.observing&&!q.core.w.readOnly,'Recorded positions cannot be moved.')
    editLab(q,'socket',site)
    if(!pending(q.core.w).length||q.core.w.conflict)q.strip=false
 }
}
