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
   <h3>${icon('warn',17)}${esc(title)}</h3>
   <p>${esc(v.reason)}</p>
   <p>${esc(v.help)}</p>
   ${v.copy?'<small>You can edit this copy. The original file stays unchanged.</small>':''}
   ${line&&v.pasted?btn('import-line','Select line '+line,'edit','dg-out'):''}
 </div>`
}
function projectInput(u){
 const attach=u.lab?.attachment
 const issue=u.issue
 const text=attach?'Choose a converted survey for the same circuit, output and fixture.':'Drop a file here, choose it from your device or paste text. Nothing is uploaded.'
 return `<p>${text}</p>
    <div class="dg-file im-drop">${btn('file','Choose a file','folder','dg-primary')}<small>${attach?'BenchGuide survey JSON':'Project or survey JSON · CSV · VCD · SPICE · LTspice ASC · KiCad netlist'}<br>Up to 8 MB</small></div>
    ${attach?'':labeled('Output node for a circuit (optional)',inp('outNode','Output node',u.outNode||'','maxlength="48" placeholder="Auto-detect"'))}
    <div class="im-paste">
       ${line(attach?'Paste a survey':'Paste a circuit or trace')}
       <textarea data-field="paste" aria-label="Circuit or trace" rows="6" wrap="off" spellcheck="false"${issue?.pasted?' aria-invalid="true" aria-describedby="im-issue"':''} placeholder="${attach?'Paste the survey JSON':'Paste SPICE, LTspice, VCD or CSV here'}">
${esc(u.paste||'')}</textarea>
    </div>
    ${importAlert(u)}
    <div class="dg-actions im-confirm">${btn('review-text','Review text','right','dg-out')}${attach?'':btn('classic:open','More import options','folder')}</div>`
}
