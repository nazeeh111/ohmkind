// Give the learner a place to repair text without changing any circuit.
// Locations are suggestions only. The importer remains the sole parser.
function issueLine(source,reason){
 if(!source||source.length>240000)return null
 const quoted=reason.match(/“([^”\n]{1,80})”/)?.[1]
 const ref=reason.match(/^(?:Review |Unresolved model |Check the pin count of |Unsupported range for )([A-Z][A-Z0-9_]{0,15})[. ]/)?.[1]
 const target=(ref||quoted||'').toUpperCase()
 if(!target||/^Output node/.test(reason))return null
 const value=/^(Unresolved value|Unsupported or missing node)/.test(reason)
 let start=0,n=0,hit=null
 for(const line of source.split('\n')){
    n++
    const clean=line.split(';',1)[0].trim().toUpperCase()
    if(clean&&!clean.startsWith('*')&&!clean.startsWith('#')){
       const tokens=clean.split(/\s+/)
       const attr=tokens[0]==='SYMATTR'&&tokens[1]==='INSTNAME'
       if(value?tokens.slice(1).includes(target):(attr?tokens[2]:tokens[0])===target){
          if(hit)return null
          hit={number:n,start,end:start+line.length}
       }
    }
    start+=line.length+1
 }
 return hit
}
function importProblem(u,e,text,fileName=''){
 const reason=String(e?.message||e||'Check the input and try again.').slice(0,360)
 const source=typeof text==='string'?text.replace(/\r\n?/g,'\n'):''
 const attachment=!!u.lab?.attachment
 const mayEdit=!!fileName&&!attachment&&!u.paste&&source.length<=240000&&
   /\.(asc|cir|sp|spice|net|ckt)$/i.test(fileName)&&!source.trimStart().startsWith('{')
 if(mayEdit)u.paste=source
 const location=issueLine(source,reason)
 let help='Review the input and try again. The current project has not changed.'
 if(attachment)help='Use a survey for this same circuit and revision. A new reading needs its own timestamp and calibration record.'
 else if(/Unresolved model|model names|unsupported device|unknown symbol|subcircuit/i.test(reason))
    help='Use a reviewed linear equivalent. BenchGuide can model resistors, capacitors, inductors, voltage inputs and ideal voltage-controlled sources. It cannot guess a missing device.'
 else if(/Unresolved value/i.test(reason))help='Use a numeric value such as 10k for 10 kΩ or 100n for 100 nF. Resolve any parameter names in the source first.'
 else if(/Output node/i.test(reason))help='Enter a node from the circuit or clear the output field for automatic selection.'
 else if(/KiCad/i.test(reason))help='In KiCad, export a netlist in KiCad or XML format. Keep the pin numbers and values in the export.'
 else if(/ground|return node/i.test(reason))help='Check which node the circuit uses as the voltage reference. Name that node 0 or GND in the source.'
 else if(/up to 8 MB|over 240 kB/.test(reason))help='Choose a smaller file or a single stage to review.'
 const pasted=!fileName||mayEdit
 u.issue={reason,help,location,pasted,file:fileName?String(fileName).slice(0,110):'',copy:mayEdit}
 u.error='';u.notice='';u.imported=null;u.modal='open';u.running=false
}
function importAlert(u){
 const v=u.issue
 if(!v)return ''
 const line=v.location?.number
 const title=(line?'Check line '+line:'Import paused')+(v.file?' · '+v.file:'')
 return `<div class="im-issue" tabindex="-1" id="im-issue" role="alert">
   <div class="im-problem"><h3>${icon('warn',17)}${esc(title)}</h3>
      ${line&&v.pasted?btn('import-line','Select line '+line,'edit','dg-out'):''}
   </div>
   <p>${esc(v.reason)}</p>
   <p>${esc(v.help)}</p>
   ${v.copy?'<small>You can edit this copy. The original file stays unchanged.</small>':''}
 </div>`
}
function projectInput(u){
 const attach=u.lab?.attachment,issue=u.issue
 const formats=attach?'BenchGuide survey JSON':'LTspice · SPICE · KiCad netlist · CircuitJS · VCD · CSV · BenchGuide JSON'
 return `<div class="im-layout">
   <div class="im-method">
     <div class="im-drop">
       <svg viewBox="0 0 196 110" aria-hidden="true">
         <rect x="27" y="23" width="132" height="75" rx="10" fill="#0b2522" transform="rotate(-10 94 61)"/>
         <rect x="30" y="17" width="132" height="75" rx="10" fill="#61998a" transform="rotate(-10 94 61)"/>
         <rect x="34" y="17" width="132" height="76" rx="10" fill="#e7f1e8"/>
         <path fill="none" stroke="#2a6b57" stroke-width="3" stroke-linejoin="round" d="M50 48h15l4-7 7 14 7-14 7 14 7-14 4 7h50M126 48v13m-11 0h22m-22 7h22m-11 0v10h25"/>
         <g fill="#1c5749"><circle cx="50" cy="48" r="4"/><circle cx="126" cy="48" r="4"/><circle cx="151" cy="48" r="4"/><circle cx="151" cy="78" r="4"/></g>
         <path stroke="#94b6ac" stroke-width="3" stroke-linecap="round" d="M50 71h22m-22 8h33"/>
         <circle cx="155" cy="23" r="17" fill="#f5ba77" stroke="#193932" stroke-width="3"/>
         <path d="M155 30V16m-6 6 6-6 6 6" fill="none" stroke="#213b34" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/>
       </svg>
       <h3>Drop one file here</h3>
       ${btn('file','Choose a file','folder','dg-primary')}
       <small>${formats}<br>Up to 8 MB</small>
     </div>
     <p>${attach?'Choose a converted survey for the same circuit, output and fixture.':'Your file stays on this device. You can check its contents before opening it.'}</p>
   </div>
   <div class="im-manual">
     <div class="im-paste">
       ${line(attach?'Paste a survey':'Paste a circuit or trace')}
       <textarea data-field="paste" aria-label="Circuit or trace" rows="8" wrap="off" spellcheck="false"${issue?.pasted?' aria-invalid="true" aria-describedby="im-issue"':''} placeholder="${attach?'Paste the survey JSON':'V1 in 0 1&#10;R1 in out 10k&#10;C1 out 0 100n&#10;.end'}">
${esc(u.paste||'')}</textarea>
     </div>
     ${attach?'':labeled('Output node for a circuit (optional)',inp('outNode','Output node',u.outNode||'','maxlength="48" placeholder="Auto-detect"'))}
     ${importAlert(u)}
   </div>
 </div>`
}
function intakeNodes(q){
 if(!q?.candidate||q.kind!=='circuit'||q.candidate.readOnly||q.candidate.waitingE||
    !q.raw||q.raw.trimStart().startsWith('{'))return []
 const d=q.candidate.d,supply=d.parts.filter(t=>t.kind==='V')
 if(supply.length!==1||supply[0].nets[1]!=='0')return []
 return d.nets.filter(n=>n!=='0'&&n!==supply[0].nets[0])
}
function reviewOutput(u,arg){
 const q=u.imported
 requireBG(u.modal==='reviewFile'&&q&&q.base===contextKey(product(u))&&!u.lab?.attachment,'Review the circuit again.')
 const choices=intakeNodes(q),node=choices[Number(arg)]
 requireBG(choices.length>1&&/^\d+$/.test(arg)&&node,'Choose a signal from this circuit.')
 const previous=u.outNode
 try{
    u.outNode=node
    const next=prepareCircuit(u,q.raw,q.name)
    requireBG(next.candidate.d.out===node&&next.candidate.d.normalized===q.candidate.d.normalized,'Check the output in the original circuit.')
    u.imported={...q,...next}
 }catch(error){u.outNode=previous;throw error}
}
function circuitPreview(u,q){
 const w=q.candidate,d=w.d,info=benchFactsE(w),choices=intakeNodes(q)
 const name=q.name==='Pasted text'&&!w.readOnly?d.format+' circuit':q.name
 // Always a preview of the intended design. No accepted electrical
 // observation or event is created by displaying its topology.
 const compact=d.parts.every(p=>p.ref.length<=6&&partValue(p).length<=9)&&d.nets.every(n=>n.length<=11)
 const drawing=compact?pathDiagram(d,'',d.out,false,true,true):''
 const context=u.transfer?'Review this plan. The waveform will wait for your choice of signal point.':q.resume?'This reopens a separate plan with unverified notes. All suggestions will be recalculated.':q.kind==='attach'?'This survey will be checked against the selected circuit and its earlier revisions.':w.waitingE?'A fresh survey is still required.':w.readOnly?(info.origin==='simulated'?'Simulated observation. The file contains practice readings for this revision.':'Imported record. The original instrument and calibration remain unverified.'):'This opens a separate bench. Placing a part cannot establish contact.'
 const routed=choices.length>1?`<div class="im-nodes" role="group" aria-label="Output for this circuit">
    <span>Read voltage at</span>${choices.map((n,i)=>`<button type="button" class="dg-b dg-out ${on(d.out===n)}" data-do="intake-node:${i}" aria-pressed="${d.out===n}">${esc(n)}</button>`).join('')}</div>`:
    `<p>Output node · <b>${esc(d.out||'Not selected')}</b></p>`
 const groups=drawing||`<div class="im-groups">${d.nets.map(n=>`<div><b>${esc(printableNet(n))}</b><span>${esc(d.parts.flatMap(t=>t.nets.flatMap((p,k)=>p===n?[t.ref+'.'+(k+1)]:[])).join(' · '))}</span></div>`).join('')}</div>`
 return `<div class="im-layout im-check">
    <div>
      <h3>${esc(name)}</h3>
      <p>${esc(d.format)} · ${d.parts.length} parts · ${d.nets.length} networks · ${w.plan.keys.length} planned holes</p>
      <div class="im-plan">${icon(info.planned?'check':'warn',16)}${info.planned?'Equivalent plan':'Review needed'}</div>
      ${groups}
      ${routed}
      <p class="im-context">${esc(context)}</p>
    </div>
    <div>
      ${line('Planned connections','patch')}
      <div class="im-values">${d.parts.map(p=>`<div><b>${esc(p.ref)}</b><span>${esc(partValue(p))}</span><small>${esc(p.nets.map(printableNet).join(' → '))}</small></div>`).join('')}</div>
      ${d.parts.some(p=>p.kind==='C'&&p.polar)?'<p class="dg-sub">The plan treats the first terminal of a polarized capacitor as positive. Plain SPICE values alone cannot verify the package or its markings.</p>':''}
      ${d.modelOnly?'<p class="dg-sub">An ideal controlled source has no physical package here. Use it in simulation only.</p>':''}
      <details><summary>Normalized SPICE</summary><pre>${esc(d.normalized)}</pre></details>
    </div>
 </div>`
}
function intakeFooter(u){
 if(u.modal==='open'){
    return `<div class="dg-actions im-confirm">${btn('review-text','Review text','right','dg-out')}${u.lab?.attachment?'':btn('classic:open','More import options','folder')}<small>⌘ / Ctrl + Enter to review</small></div>`
 }
 const q=u.imported
 if(u.modal!=='reviewFile'||!q?.candidate)return ''
 const w=q.candidate
 const back=q.name==='Pasted text'&&u.paste===q.raw?btn('intake-back','Edit text','edit','dg-out'):btn('close','Cancel')
 return `<div class="dg-actions im-confirm">${btn('confirm-file',q.kind==='attach'?'Attach survey':u.transfer?'Choose the signal point':q.resume?'Recalculate notes':'Open circuit bench','right','dg-primary',!provePlan(w.d,w.plan.map))}${back}</div>`
}
