// Locate a saved observation on a projected layout. No survey, serial
// command, signal generator or impedance route is created by this view.
function readingSites(v,c){
 const w=v.board
 if(!c||w.d.modelOnly||v.record||v.review||w.readOnly||w.report||w.evidence||w.observed?.length||w.conflict||w.waitingE)return null
 const layout={...w.plan.map,...w.placed}
 if(!provePlan(w.d,layout))return null
 const labels=layoutNetsE(w.d,layout),used=new Set(Object.values(layout))
 const covered=spanScreenBG(w,layout)
 const keys=n=>w.plan.keys.filter(k=>labels[k]===n)
 const row=(name,node,pins)=>{
    const sites=[...new Set(pins.flatMap(k=>stripPins(column(layout[k]))))].filter(h=>!used.has(h))
    return {name,node,pins,available:sites.filter(h=>!covered(h)),blocked:sites.filter(covered)}
 }
 if(c.part){
    const p=fxPart(v,c.part)
    if(!p||!['R','L','C'].includes(p.kind))return null
    const leads=pinsOf(p)
    const rows=leads.map((k,i)=>({name:'Lead '+(i+1),node:labels[k],pins:[k],available:[layout[k]],blocked:[]}))
    return {layout,rows,lead:leads[0]}
 }
 const input=w.d.parts.find(p=>p.kind==='V')
 if(!input||!v.bank.nodes.includes(c.node))return null
 const nets=[c.node,input.nets[0],'0']
 if(new Set(nets).size!==3)return null
 const rows=nets.map((n,i)=>row(['Signal','Input','Return'][i],n,keys(n)))
 if(rows.some(r=>!r.pins.length))return null
 return {layout,rows,lead:rows[0].pins[0]}
}
function readingSurface(w,sites,node,holes){
 const {layout,lead}=sites
 return labMap({w:{...w,placed:layout},q:{tab:'Assemble',net:node||''},s:{probes:false},facts:{},lead,
    part:labPart(w,lead),cueOnly:holes.every(Boolean)?holes:[]})
}
function readingGuide(v,c,sites){
 const w=v.board,m=v.duo.plan
 const {rows}=sites
 const possible=rows[0].available
 const selected=possible.includes(m.spot)?m.spot:possible[0]
 const holes=rows.map((r,i)=>i?r.available[0]:selected)
 const complete=holes.every(Boolean)
 const map=readingSurface(w,sites,c.node,holes)
 const hint=c.part?'The two marks locate the leads. Use only an independent saved part value.':
    !complete?'No clear set of three holes in this layout. Check the signal elsewhere or skip this point.':
    'The green mark is the signal. The two amber marks are its input and return references.'
 const value=c.part?partValue(fxPart(v,c.part)):fxName(c)
 const diagram=pathDiagram(w.d,c.part||'',c.node||'',false,true,'search')
 return `<div class="rs-map">
  <div class="rs-head"><b>${esc(c.part?c.part+' · '+value:value)}</b><span>Layout preview</span></div>
  <div class="rs-surface">${map}</div>
  <p>${esc(hint)}</p>
  <div class="rs-leads">${rows.map((r,i)=>`<div><b>${esc(r.name)}</b><span>${esc(r.node==='0'?'0 V':printableNet(r.node))}</span><strong>${esc(holes[i]||'Blocked')}</strong></div>`).join('')}</div>
  ${complete&&!c.part&&possible.length>1?`<div class="rs-spots"><span>Signal hole</span>${possible.map(h=>`<button type="button" class="dg-b dg-out" data-do="fx:spot:${h}" aria-pressed="${h===selected}">${h}</button>`).join('')}</div>`:''}
  ${!c.part&&rows[0].blocked.length?`<small>Under a component · ${esc(rows[0].blocked.join(', '))}</small>`:''}
  <small>Planned positions only. Contact and clearance are unverified. Keep hardware disconnected.</small>
  ${diagram?`<details><summary>See the schematic</summary>${diagram}</details>`:''}
 </div>`
}
function readingPane(v,c){
 const m=v.duo.plan,sites=readingSites(v,c)
 if(!sites)return readingPlot(v)
 return `<div class="rs-pane"><div class="fr-options" role="group" aria-label="Explore this reading">
 ${[['bands','Ranges','axis'],['pinMap','Hole map','grid']].map(([op,name,iconName],i)=>`<button type="button" class="dg-b" aria-pressed="${!!m.map===!!i}" data-do="fx:${op}">${icon(iconName)}${name}</button>`).join('')}
 </div>${m.map?readingGuide(v,c,sites):readingPlot(v)}</div>`
}
