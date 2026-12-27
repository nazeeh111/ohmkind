const labelsD={notebook:'Lab notebook',markings:'Read a part',station:'Station monitor',logic:'Logic analyzer',probes:'Signal explorer',recordings:'Measurement replay',spec:'Design checks',systems:'Feedback lab',studio:'Circuit studio',lab:'Signal lab',optimize:'Tune design',goals:'Design from a goal',projects:'Projects',import:'Import a file',editor:'Circuit netlist',draw:'Schematic editor',parts:'Parts and leads',history:'History',build:'3D assembly',test:'Test and repair',cases:'Fault practice',evidence:'Evidence',sweep:'Part tester',program:'Controller',hardware:'Hardware and costs',camera:'Optical monitor',commands:'Find a tool',access:'Text and keyboard',loading:'Probe loading',challenge:'Mystery diagnosis',tour:'Assembly replay',learn:'Lessons'}
function accessPage(g,s,y){
 const w=g.w-2*s.margin,m=s.margin
 let t=sectionTitle(g,s,m,y,w,'Text and keyboard','Turn on text view for reflow, larger type and a table of component positions. All actions work with Tab and Enter.',true)
 act(g,m,t,Math.min(w,268),45,'reader',s.reader?'Return to graphics':'Use text view','primary','book')
 t+=66
 const guide=[['⌘K or Ctrl K','Find a tool, project or export. Type to filter, then press Enter.'],
 ['Escape','Go back. In a drawing, cancel the active endpoint first.'],
 ['Tab and Shift Tab','Move between commands, fields, symbols, controls and the socket map. The focused item has a blue border.'],
 ['Arrow keys','Rotate a focused board. Left and right change the waveform cursor or the selected standard value.'],
 ['Sliders','Up or right increases a value. Down or left decreases it. Home and End jump to the limits. Page Up and Page Down take larger steps.'],
 ['Grid editor','Use the arrows to move and press Enter for each endpoint. Mark ground and output with one point each.'],
 ['Parts list','Select a part, then open the board. Each pin has a planned position and an independent observation.'],
 ['Save a project','Save downloads a local project file. The recent list lasts only until you close or reload the app.']]
 for(let [a,b] of guide){
    divider(g,m,t,w)
    g.label(m,t+29,a,16,D.ink,550)
    t=g.para(m,t+55,w,b,14.5,21,D.quiet)+16
 }
 return t
}
function panelSummary(s){
 const w=s.w,q=w.d,key=w.selected,site=w.placed[key]||w.plan.map[key]
 const lines=[q.name+'. Revision '+w.rev+'. '+(w.readOnly?'Imported observations':'Practice simulation')+'. Electrical outputs locked.']
 const coach=coachingD(s)
 if(coach)lines.push('First lab step '+coach[0]+'. '+coach[1]+'. '+coach[2])
 if(s.alert||s.note)lines.push(s.alert||s.note)
 if(s.page==='build'||s.page==='parts'){
    lines.push(Object.keys(w.placed).length+' of '+w.plan.keys.length+' leads placed. '+key+(w.placed[key]?' at ':' planned at ')+site+'. '+(w.conflict?.why||''))
    if(s.probes)lines.push('Input, output and return positions '+s.probeSites.join(', ')+'.')
 }
 if(s.page==='draw'&&s.edit){
   const [x,y]=xyDot(s.edit.focus)
   lines.push(TOOLS.find(t=>t[0]===s.edit.tool)[1]+'. Grid column '+(x+1)+', row '+(y+1)+'. '+(s.edit.first==null?'Choose the first point.':'Choose the second point.'))
 }
 if(s.page==='camera')lines.push(s.camera?.message||'No observations yet.')
 if(s.page==='notebook'){
    const ref=s.book.runs[s.book.selected]
    lines.push(ref?'Comparing the current design with '+ref.title+'. '+ref.note:'Record your first design to compare two runs.')
 }
 if(s.page==='loading'){
    const z=loadingBudgetD(s.loadR||100000,s.loadHz||10000,s.taps||1,s.extraPF||0)
    lines.push('At '+si(z.hz,'Hz')+', phase error '+z.phase_deg.toFixed(3)+' degrees. '+budgetTextD(z).join(' '))
 }
 if(s.page==='station'){
    const m=s.station,obs=m?.work
    if(obs)lines.push('Station revision '+obs.rev+'. '+explanationD(obs).slice(0,2).join('. '))
    else if(m?.active||m?.demo===1)lines.push('Waiting for a fresh survey. Prior readings have expired.')
    else lines.push('No active station readings.')
 }
 if(s.page==='test'||s.page==='evidence')lines.push(...explanationD(w).slice(0,2))
 if(['studio','lab'].includes(s.page)){
    try{
      const z=responseD(q,s.mode,s.hz,s.window)
      lines.push('Output '+q.out+'. DC '+si(z.dc,'V')+'. At '+si(s.hz,'Hz')+' the gain is '+z.now.db.toFixed(2)+' dB and phase is '+z.now.phase.toFixed(2)+' degrees.')
    }catch(e){lines.push(e.message)}
 }
 if(s.cursorText)lines.push(s.cursorText)
 return lines.join(' ')
}
function renderA11y(s,view){
 const q=s.w
 let out='<h1 id="heading" tabindex="-1">'+esc(labelsD[s.page])+'</h1><p>'+esc(panelSummary(s))+'</p>'
 if(['build','studio','lab','parts','test','evidence','camera'].includes(s.page)){
    out+='<details'+(s.reader?' open':'')+'><summary>Component values and terminals</summary><table><caption>'+esc(q.d.name)+'</caption><thead><tr><th>Lead</th><th>Value</th><th>Net</th><th>Plan</th><th>Seen</th><th>Contact</th></tr></thead><tbody>'
    for(let p of q.plan.pieces)for(let [j,k] of pinsOf(p).entries()){
       const camera=s.page==='camera'
       const v=[k+' '+pinRole(p,j),partValue(p),printableNet(p.nets[j]),(camera?s.camera?.plan||q.plan:q.plan).map[k],(camera?s.camera?.mapping?.[k]:q.placed[k])||'—',(!camera&&q.report?.graph?.status?.[k]?.state)||'Unknown']
       out+='<tr>'+v.map((u,i)=>i?'<td>'+esc(u)+'</td>':'<th scope="row">'+esc(u)+'</th>').join('')+'</tr>'
    }
    out+='</tbody></table></details>'
 }
 if(s.page==='notebook'){
    try{
      const report=experimentComparisonD(s)
      out+='<table><caption>Simulated comparison · '+esc(report.conditions)+'</caption><thead><tr><th>Measure</th><th>Saved</th><th>Current</th></tr></thead><tbody>'
      out+=report.rows.map(row=>'<tr><th scope="row">'+esc(row[0])+'</th><td>'+esc(row[1])+'</td><td>'+esc(row[2])+'</td></tr>').join('')
      out+='</tbody></table>'
    }catch(e){out+='<p>'+esc(e.message)+'</p>'}
 }
 if(s.page==='draw'&&s.edit){
   const cell=i=>{const [x,y]=xyDot(i);return '('+(x+1)+', '+(y+1)+')'}
   out+='<h2>Drawing</h2><ul>'+s.edit.doc.pieces.map(p=>'<li>'+esc(p.ref+' '+partValue(p)+' '+cell(p.a)+' to '+cell(p.b))+'</li>').join('')+'</ul>'
 }
 if(view){
    // Text equivalents for on-canvas descriptions and values. Skip geometry and action labels.
    const infos=view.texts.filter(p=>p.z>=12&&p.y>=(view.w<970?112:67)&&!view.buttons.some(b=>p.x>=b.x&&p.x<=b.x+b.w&&p.y>=b.y&&p.y<=b.y+b.h))
    out+='<details'+(s.reader?' open':'')+'><summary>Panel readings and instructions</summary>'
    for(let p of infos)out+=p.z>=16?'<h3>'+esc(p.t)+'</h3>':'<span>'+esc(p.t)+' </span>'
    out+='</details>'
 }
 return out
}
function pointCommand(s,id,x,y){
 if(id==='bit-cursor'){const r=s.bitRegion;return clip(r.lo+r.delta*(x-r.x)/r.w,0,1)}
 if(id==='drawing-grid'){
    const {xx,yy,dx,dy}=s.gridRegion
    const a=clip(Math.round((x-xx)/dx),0,10),b=clip(Math.round((y-yy)/dy),0,6)
    return ptDot(a,b)
 }
 if(id==='cursor'){const v=s.scopeRegion;return clip((x-v.x)/v.w,0,1)}
 if(id==='values'){const v=s.valueRegion;return v.presets[Math.round(clip((x-v.x)/v.w,0,1)*(v.presets.length-1))]}
 if(id==='orbit'&&s.page==='build'){
   const r=s.sceneRegion,rank=r.holes.map(([h,u,v,z])=>({h,d:Math.hypot(u-x,v-y),z})).sort((a,b)=>a.d-b.d||b.z-a.z)
   return rank[0].d<=Math.max(5,1.28*r.scale)?rank[0].h:null
 }
 return null
}
function keyMove(s,id,k){
 if(id==='values'||id==='cursor'){
   const choices=id==='values'?s.valueRegion.presets:null
   const limit=(choices?choices.length:s.count)-1
   const dir=k==='ArrowRight'||k==='ArrowUp'||k==='PageUp'?1:-1
   if(!['Home','End','ArrowLeft','ArrowRight','ArrowDown','ArrowUp','PageUp','PageDown'].includes(k))return false
   const jump=k.startsWith('Page')?Math.max(2,Math.round(limit/10)):1
   let i=Math.round(s.cursor*limit)+dir*jump
   if(choices){
      const v=activePart(s.w).value
      const next=dir>0?choices.findIndex(z=>z>v*(1+1e-9)):choices.findLastIndex(z=>z<v*(1-1e-9))
      i=next===-1?(dir>0?limit:0):next+dir*(jump-1)
   }
   i=k==='Home'?0:k==='End'?limit:clip(i,0,limit)
   handle(s,id,choices?choices[i]:i/Math.max(1,limit))
   return true
 }
 const step=k==='ArrowRight'||k==='ArrowDown'?1:-1
 if(!['ArrowLeft','ArrowRight','ArrowDown','ArrowUp'].includes(k))return false
 if(id==='bit-cursor'){handle(s,step>0?'edge:next':'edge:previous')}
 else if(id==='orbit'){
    if(k==='ArrowRight'||k==='ArrowLeft')s.view.yaw=(s.view.yaw+12*step)%360
    else s.view.tilt=clip(s.view.tilt-8*step,19,90)
 }else if(id==='drawing-grid'){
    const [a,b]=xyDot(s.edit.focus)
    s.edit.focus=ptDot(clip(a+(k==='ArrowRight'||k==='ArrowLeft'?step:0),0,10),clip(b+(k==='ArrowUp'||k==='ArrowDown'?step:0),0,6))
 }else return false
 return true
}
