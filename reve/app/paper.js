// Standalone, script-free engineering note. Report only current evidence and name
// its origin. Historical values appear solely in the comparison for a linked repair.
function benchPaperE(s){
 const z=s.w,b=benchE(s),facts=benchFactsE(z),raw=reportedE(z),d=z.d
 requireBG(!b.pending,'A board change is awaiting fresh evidence.')
 const h2=v=>'<h2>'+esc(v)+'</h2>',p=v=>'<p>'+esc(v)+'</p>'
 const table=(head,rows)=>'<div class="wide"><table><thead><tr>'+head.map(v=>'<th scope="col">'+esc(v)+'</th>').join('')+'</tr></thead><tbody>'+rows.map(row=>'<tr>'+row.map((v,i)=>i?'<td>'+esc(v)+'</td>':'<th scope="row">'+esc(v)+'</th>').join('')+'</tr>').join('')+'</tbody></table></div>'
 const css='*{box-sizing:border-box}body{max-width:930px;margin:auto;padding:28px;font:16px/1.55 system-ui,sans-serif;color:#152f35}h1{font-size:32px;line-height:1.12}h2{font-size:19px;margin:24px 0 9px}header{color:#065f56;font-weight:600;border-bottom:1px solid #9bb3ac;padding-bottom:14px}aside{padding:2px 18px;border-left:4px solid #937237;background:#fff7df}pre{padding:14px;background:#f1f6f4;white-space:pre-wrap}p,pre,h1,td,th{overflow-wrap:anywhere}table{width:100%;border-collapse:collapse;font-size:14px}tr{border-bottom:1px solid #cbd7d4}th,td{text-align:left;padding:6px;vertical-align:top}thead{color:#00685c}svg{display:block;width:100%;height:auto}figure{max-width:680px;margin:16px auto}figcaption{font-size:14px;color:#405957}.wide{overflow:auto}h1,h2,header{break-after:avoid}tr,pre,figure{break-inside:avoid}@media(max-width:520px){body{padding:14px}}@media print{body{font-size:11pt;padding:0}.wide{overflow:visible}td,th{font-size:9pt}figure{max-width:450px}}'
 let out='<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta http-equiv="Content-Security-Policy" content="default-src &#39;none&#39;;style-src &#39;unsafe-inline&#39;"><title>'+esc(d.name)+' · BenchGuide E</title><style>'+css+'</style></head><body><header>BenchGuide E · '+esc(benchStatusE(s))+' · Revision '+z.rev+'</header><h1>'+esc(d.name)+'</h1>'
 out+='<aside>'+p('No electrical action is authorized. Keep sources disconnected. The prototype, isolation, interlocks, calibration and protection remain unverified.')+'</aside>'
 const [title,reason]=benchMessageE(s)
 out+=h2(title)+p(reason)
 if(raw)out+=p('Fixture · '+facts.fixture+' · '+(facts.origin==='simulated'?'Synthetic observations':'Externally supplied record, authenticity unverified'))
 out+=h2('Design and pin plan')+p((facts.planned?'The proposed conductor groups match the intended netlist.':'The plan is unresolved.')+' This addresses electrical equivalence. Check package spacing and polarity independently.')
 const preview=new Canvas(720)
 preview.rect(0,0,720,352,'#e7efec',12)
 modelView(preview,{w:{...z,placed:{}},view:{},probes:false},0,0,720,350,'design')
 out+='<figure>'+preview.svg(352).replace('<svg ','<svg role="img" aria-label="Planned layout. Pin positions are listed below." ')+'<figcaption>Planned layout. The table separates intended positions from recorded evidence.</figcaption></figure>'
 const w=z.report?.graph
 const seen=k=>!!(raw&&z.report.assignment?.status!=='unresolved'&&!w.unresolved?.[pinName(k)])
 out+=table(['Lead','Role','Design','Net','Plan','Observed','Contact','Node'],z.plan.pieces.flatMap(part=>pinsOf(part).map((k,i)=>[
     k,pinRole(part,i),partValue(part),netAtE(z,k),z.plan.map[k],seen(k)?w.leads[k]||'Absent':'Unknown',
     seen(k)?w.status[k]?.state||'Unknown':'Unknown',seen(k)&&w.full&&w.nodes[k]!=null?'N'+w.nodes[k]:'Unknown'])))
 if(!raw&&Object.keys(z.placed).length)out+=p('Manually placed in practice · '+Object.entries(z.placed).map(([k,h])=>k+' at '+h).join(', ')+'.')
 try{
    const [input,output,ground]=probePoints(z)
    out+=p('Candidate pickup holes in the layout · input '+input+', output '+output+', return '+ground+'. Planning information only.')
 }catch{out+=p('No complete pickup map for this design.')}
 if(facts.current){
   out+=table(['Part','Planned','Reported'],d.parts.map(p=>{
     const q=evidencePartE(z,p)
     return [p.ref,partValue(p),q?partValue(q):'Unknown']
   }))
 }
 if(facts.current)out+=p(facts.occupied+' occupied positions. '+facts.good+' good and '+facts.poor+' poor contact readings. '+facts.identities+' of '+facts.expected+' part values reported. Connections '+(facts.matched?'match the circuit.':facts.full?'differ from the plan.':'are incomplete.'))
 out+=h2('Planned SPICE')+'<pre>'+esc(writeDesign(d.parts))+'</pre>'
 out+=h2('As-built SPICE')+(facts.netlist?'<pre>'+esc(facts.netlist)+'</pre>':p('Withheld. The current evidence cannot establish the full observed circuit.'))
 if(s.spec){
    out+=h2('Design target')+p(specText(s.spec.target,s.spec.mode)+' ±'+s.spec.band+'%.')
    try{
      const res=evaluateSpec(d,s.spec)
      out+=p('Nominal prediction '+specText(res.nominal,s.spec.mode)+'. Modeled range '+specText(res.min,s.spec.mode)+' to '+specText(res.max,s.spec.mode)+'.')
      const check=observedSpec(z,s.spec)
      out+=p('Evidence status · '+check.status+'. '+check.why)
    }catch(e){out+=p(e.message)}
 }
 if(facts.signals){
    const r=z.report,cap=raw.capture,fit=equivalentShuntE(z)
    out+=h2('Record against the loaded model')
    out+=p('Capture '+cap.id+'. '+(facts.timed?'Strips '+cap.pair.join(' and ')+' were reported as a simultaneous pair within each of ten sequential blocks.':'No independent SDK timing metadata. Practice signals only.'))
    out+=p('Recorded load · '+si(raw.load.series,'Ω')+' series, '+si(raw.load.rin,'Ω')+' input, '+si(raw.load.cin,'F')+' input capacitance, '+si(raw.load.stray,'F')+' stray per strip.')
    out+=table(['Check','Status','Largest excess'],Object.entries(r.checks).map(([name,c])=>[checkLabelE[name],c.pass?'Passed':'Failed',si(c.excess,name==='phase'?'°':name==='db'?'dB':'V')]))
    out+=p('DC output '+si(r.samples.dc[0],'V',5)+' · predicted '+si(r.model.nominal.dc[0],'V',5)+'.')
    for(const mode of ['step','db','phase']){
       const z1=benchTraceE(z,mode,19)
       const indices=mode==='step'?[0,4,9,19,39,59]:tones.map((_,i)=>i)
       out+=h2(checkLabelE[mode])+table([mode==='step'?'Time':'Tone','Expected','Allowed interval',...(z1.prior?['Before edit']:[]),'This record'],indices.map(i=>[z1.xLabel(i),z1.format(z1.ref[i]),z1.bounds[i].map(z1.format).join(' to '),...(z1.prior?[z1.format(z1.prior[i])]:[]),z1.format(z1.observed[i])]))
    }
    out+=h2('Equivalent capacitance')+p(fit.status==='equivalent'?si(fit.estimate,'F')+' based on '+fit.rows.length+' frequency samples. Peak error against 60 separate step samples '+si(fit.peakError,'V')+'. '+fit.explanation+' This is a single-resistor low-pass fit with one shunt capacitor and the stated input load. All seven gains and phases are checked, including tones omitted from fitting. Fit quality cannot establish component identity or calibration.':fit.reason)
 }
 if(z.history?.length){
    out+=h2('Rechecks')+table(['Revisions','Finding','Failed signals','Repeated','Outcome'],z.history.map(t=>[t.from+' to '+t.to,t.before,t.failed.join(', ')||'Structure or identity',t.repeat.join(', '),t.accepted?'Passed in record':'Incomplete']))
 }
 return out+'</body></html>'
}
