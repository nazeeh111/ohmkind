// Match only real transition pairs in the current recorded goal. A
// partial pulse or simultaneous transition still shows the raw samples.
function guideGap(f,t){
 const n=t.errors[0],a=t.trace,rows=f.csv.rows
 const pair=edgeNear(a,rows,n)
 const span=pair?Math.ceil(Math.abs(pair.offset)/10):4
 const lo=Math.max(0,n-6),hi=Math.min(a.length-1,n+span+6)
 const x=i=>round(66+(i-lo)*220/(hi-lo),2)
 const level=(i,goal)=>goal?rows[i].want:+a[i].on
 const stroke=goal=>{
    let s=''
    for(let i=lo;i<=hi;i++){
       const y=24+(goal?36:0)-level(i,goal)*15
       s+=i===lo?'M66 '+y:'H'+x(i)+'V'+y
    }
    return s
 }
 const gap=t.errors.filter(i=>i>=lo&&i<hi).map(i=>`<rect x="${x(i)}" y="2" width="${x(i+1)-x(i)}" height="64" fill="#fead6640"/>`).join('')
 const summary=(t.errors.length===1?'1 sample differs':t.errors.length+' of '+a.length+' samples differ')
 return `<button class="wg-gap" type="button" data-do="error" title="Find the first difference in Simulate">
 <span><strong>${esc(summary)}</strong>${icon('next',16)}</span>
 <svg viewBox="0 0 294 72" aria-hidden="true">
  <path d="M66 24H286 M66 60H286" fill="none" stroke="#40515a" stroke-dasharray="2 4"/>
  ${gap}
  ${[false,true].map(goal=>`<g fill="${goal?'#b2c3da':'#81ecc5'}">
  <text x="0" y="${goal?57:21}" font-size="13">${goal?'Goal':'Model'}</text>
  <path d="${stroke(goal)}" fill="none" stroke="currentColor" color="${goal?'#b2c3da':'#81ecc5'}" stroke-width="2.2" stroke-linejoin="round"/></g>`).join('')}
 </svg>
 <span><small>${a[lo].ms} ms</small><small>${a[hi].ms} ms</small></span>
 </button>`
}
function guidePaths(f){
 return `<div class="wg-paths">${f.d.lanes.map((l,i)=>`<button type="button" data-do="cu:example:${refLetter(i)}" title="Trace the input and output pads on the board">
 <i style="color:${color(i)}">${refLetter(i)}</i><span>${esc(inputsF[l.id].short)}</span>${icon('patch',15)}<b>J${2*i+1} → J${2*i+2}</b>${icon('next',14)}</button>`).join('')}</div>`
}
function guideCard(u,ready,notes){
 const f=product(u),d=f.d,b=boardForF(f),page=u.page,v=u.view
 const goal=f.mode==='recorded'&&ready?target(f):null
 const board=page==='Board',timing=page==='Simulate'||board&&v==='system'
 const intro=page==='Brief'?'Design goal':page==='Release'?'Before you export':page==='Parts'?'Cost assumptions':timing?'What happens':page==='Schematic'?'Reading the circuit':'On the board'
 const text=timing?overview(f,ready):notes[page]
 const focus=board&&v==='system'
 const wantsGuide=board&&['system','assembled','exploded'].includes(v)||page==='Schematic'
 const bad=timing&&goal?.errors.length
 const who=`<button type="button" class="wg-goal" data-do="page:Brief" title="Open the project brief"><span>${icon('book',15)}Project goal${icon('edit',14)}</span>${esc(describe(d))}</button>`
 const mismatch=bad?guideGap(f,goal)+`<div class="dg-actions wg-actions">${btn('fit','Compare a fix','tune','dg-primary')}${btn('follow:miss','Explain the miss','tree','dg-out')}</div>`:''
 let body=`<section class="wg-help"><h3>${intro}</h3><p>${esc(text)}</p>${mismatch}</section>`
 if(wantsGuide&&ready)body+=`<section class="wg-help"><h3>Trace a signal</h3>${guidePaths(f)}</section>`
 if(focus)body+=btn('view:assembled','PCB · '+b.parts.length+' parts · '+sizeOf(b),'board','dg-light wg-board')
 if(page==='Parts'){
    const data=stock(f,u.build)
    body+=`<section class="wg-help"><h3>${data.pcb===null?'Parts only':'Including the bare PCB'}</h3>
       <p>${dollars(data.total)} for ${u.build.count} ${u.build.count===1?'board':'boards'}. ${data.pcb===null?'Enter a bare board price to include fabrication. ':''}Sensors, controller, case, labor and shipping are separate.</p></section>`
 }
 if(page==='Release')body+=`<section class="wg-help"><h3>Scope of this draft</h3><p>The two-layer board filters the inputs. The controller and sensors stay virtual. A passing review does not authorize power or fabrication.</p></section>`
 return `<div class="wg-card">${page==='Brief'?'':who}${body}</div>`
}
function pinReading(u){
 const info=cuInfo(u),{pins,path}=info
 return `<div class="cu-inspect" data-scroll="path-readback"><section>
 <h3>${esc(pins.map(p=>p.key).join(' → '))}</h3><p>${esc(cuDescription(info))}</p>
 ${path?cuScope(u,info):''}
 <div class="dg-actions">${btn('view:copper','Back to copper','left','dg-out')}${btn('unnet','Clear','x','dg-light')}</div></section>
 <section><h3>Follow the pins</h3><div class="cu-steps">${pins.map(p=>btn('part:'+p.ref,cuPad(p),'pin','dg-out')).join('')}</div></section></div>`
}
