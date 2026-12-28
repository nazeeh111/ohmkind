// An optional home for first-time visitors. Each illustration is rendered
// from a fresh example. Nothing replaces an open project until approved.
const stories=[
 ['device','Design','Why did the flag go up','40 ms early?','Follow two sensors into a plant alarm. Compare its output with the goal, preview a change, then test it on new inputs.','Inspect the timing','graph'],
 ['build','Assemble','Can you move a lead','and keep the circuit?','Start with an LTspice filter. Place a lead in a different hole and see whether it still reaches the right connection.','Place the first lead','grid'],
 ['fault','Repair','Six leads are in.','Why do only five work?','Find a poor contact, replay the repair and check what happens when a second fault passes a steady voltage test.','Investigate the board','aperture']
]
const previews=new Map()
function storyArt(id){
 if(previews.has(id))return previews.get(id)
 const s=createF('fern')
 openBG(s,'')
 const temp=fresh(s)
 let graphic='',caption=''
 if(id==='device'){
    temp.width=855;temp.height=401
    graphic=artwork(temp)
    const f=product(temp),r=target(f),j=r.errors[0],edge=edgeNear(r.trace,f.csv.rows,j)
    caption=`<span>Flag rises <b>${edge.current} ms</b></span><span>Goal <b>${edge.target} ms</b></span>`
 }else{
    launchStation(temp,id==='build'?'passive':'case')
    const q=currentLab(temp)
    if(id==='build'){q.tab='Assemble';labFocus(q,'R1.1')}
    const ctx=assessedLab(q)
    graphic=labMap(ctx).match(/<svg [\s\S]*?<\/svg>/)[0]
    caption=id==='build'?`<span>Resistor <b>R1 · 10 kΩ</b></span><span>First pin <b>${ctx.w.plan.map['R1.1']}</b></span>`:
     `<span>Occupied <b>${ctx.facts.occupied} / ${ctx.facts.n}</b></span><span>Good contacts <b>${ctx.facts.good} / ${ctx.facts.n}</b></span>`
 }
 const html=`<div class="hs-drawing" aria-hidden="true">${graphic}</div><div class="hs-caption">${caption}</div>`
 previews.set(id,html)
 return html
}
function enterStory(u,id){
 if(id==='device'){
    const f=product(u)
    if(f.rev===1&&same(f.d,presetF('fern'))&&fernInputBG(f)&&!pendingEdit(u)&&inspect(f,u.build.wires).complete){
       u.modal='';u.focus=u.drawer=u.collapsed=false
       action(u,'error');u.top=true;return
    }
    return action(u,'preset:fern')
 }
 requireBG(['build','fault'].includes(id),'Choose a listed example.')
 launchStation(u,id==='build'?'passive':'case')
 const q=currentLab(u)
 if(id==='build'){
    q.tab='Assemble'
    if(!Object.keys(q.core.w.placed).length)labFocus(q,'R1.1')
 }else if(assessedLab(q).facts.accepted)labAction(u,'restart')
}
function studioHome(u){
 const step=stories.find(v=>v[0]===u.story)||stories[0]
 const [id,,a,b,desc,call,symbol]=step
 const f=product(u)
 return `<div class="hs-home">
  <div class="hs-top">${brand}<strong>BenchGuide</strong><span class="hs-local">Offline simulator</span><span class="dg-grow"></span>${btn('open','Open file','folder','dg-out')}${mini('close','x','Close start screen')}</div>
  <div class="hs-in" data-scroll="modal:start">
   <div class="hs-tabs" role="group" aria-label="Choose an activity">${stories.map(([k,title],i)=>`<button type="button" aria-pressed="${id===k}" data-do="story:${k}"><span>0${i+1}</span> ${title}</button>`).join('')}</div>
   <div class="hs-hero">
    <div class="hs-headline">
     <h2 id="dg-title">${esc(a)} <span>${esc(b)}</span></h2>
     <p>${esc(desc)}</p>
     ${btn('begin:'+id,call,symbol,'dg-primary')}
    </div>
    <div class="hs-image ${id}">${storyArt(id)}</div>
   </div>
   <div class="hs-options">
    <button type="button" data-do="new">${icon('plus',21)}<span>Start a project<small>Describe a device or choose an example</small></span>${icon('next')}</button>
    <button type="button" data-do="lab:open">${icon('folder',21)}<span>Bring a circuit<small>LTspice, SPICE or a KiCad netlist</small></span>${icon('next')}</button>
    <button type="button" data-do="lab:drawer">${icon('aperture',21)}<span>Open the bench<small>Practice assembly or review AD2 data</small></span>${icon('next')}</button>
   </div>
   <div class="hs-bottom">${btn('close','Return to '+f.d.name,'left','dg-flat')}<span>Simulation only · No hardware is connected</span></div>
  </div>
 </div>`
}
