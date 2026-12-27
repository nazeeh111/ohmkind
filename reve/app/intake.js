// Explain a rejected input without making an incomplete substitute circuit.
// The shared strict parser alone decides whether the input can be opened.
function issuesE(text){
 const data=text.trim()
 if(data.length>240000||/^(?:\{|\$|<|\()/.test(data))return []
 const asc=/^version\s/i.test(data),rows=[],lines=text.split(/\r?\n/)
 const add=(i,name,why)=>rows.push({line:i+1,name:String(name).slice(0,44),why})
 for(let [i,raw] of lines.entries()){
   if(rows.length>=12)break
   const str=raw.trim()
   if(!str||/^[*;]/.test(str))continue
   if(asc){
      const sym=str.match(/^SYMBOL\s+(\S+)/i)
      if(sym&&!/^(?:res2?|ind2?|cap|polcap|voltage)$/i.test(sym[1]))add(i,sym[1],'No supported symbol or pin map.')
      if(/^TEXT\s.*!\.(?:lib|include|inc|model|subckt|param)\b/i.test(str))add(i,'Model directive','External libraries and parameters stay unresolved.')
      if(/^SYMATTR\s+Value\s+.*[{}]/i.test(str))add(i,'Expression','Supply one resolved numerical value.')
   }else{
      const fields=str.split(';')[0].split(/\s+/),name=fields[0]
      if(/^\.end$/i.test(name))break
      if(/^\.(title|op|ac|tran)$/i.test(name))continue
      if(name.startsWith('.'))add(i,name,'This directive cannot be expanded here.')
      else if(!/^[RCLVE]/i.test(name))add(i,name,'Unresolved device. Use a verified linear equivalent.')
      else if(str.includes('{')||str.includes('}'))add(i,name,'The value contains an unresolved parameter.')
      else if(/^(sin|pulse|pwl|exp)\s*\(/i.test(fields.slice(3).join(' ')))add(i,name,'Use a constant source for import. Set the stimulus in Studio.')
      else if(fields.length>2&&fields.at(-1))try{scalar(fields.at(-1))}catch{add(i,name,'The final field is not a numeric part value.')}
   }
 }
 return rows
}
function intakePageE(g,s,f,y){
 const e=s.e,t=inkE
 return columnsE(g,f,y,(x,b,w)=>{
    buttonE(g,x,b,Math.min(216,w),'file-open','Choose a local file','normal','folder')
    b+=61
    b=g.para(x,b+13,w,e.filename||'Or paste a design or workbook',15,21,t.ink,3,550)+3
    g.field(x,b,w,196,'source','Circuit design, trace or project text',e.input,'textarea')
    b+=224
    g.label(x,b,'Output node (optional)',14,t.ink,500)
    g.field(x,b+12,w,46,'nodeOut','Output node for a new circuit, optional',e.node||'')
    b+=68
    buttonE(g,x,b,Math.min(w,189),'e-open','Open and check','main','checkD','',51)
    return b+57
 },(x,b,w)=>{
    const problems=s.alert?issuesE(e.input):[]
    if(problems.length){
       b=sectionE(g,x,b,w,'Review these lines')
       for(let q of problems){
          g.line(x,b,x+w,b,t.line)
          b=g.para(x,b+25,w,'Line '+q.line+' · '+q.name,14,20,t.amber,3,600)
          b=g.para(x,b+2,w,q.why,14,20,t.ink)+8
       }
       return g.para(x,b+16,w,'Suggestions only. The source is unchanged and no partial circuit was opened.',14,20,t.soft)
    }
    b=sectionE(g,x,b,w,'What can I open?')
    for(const text of ['BenchGuide workbooks, Studio projects, board observations and saved rechecks.',
       'LTspice .asc, SPICE, KiCad netlist exports, CircuitJS text or VCD within the Studio limits.',
       'Supported models include resistors, capacitors, inductors, voltage sources and ideal voltage-controlled sources.',
       'For KiCad use File → Export → Netlist. A schematic drawing by itself lacks the required pin map.',
       'Design text is limited to 240,000 characters and 24 parts. Only a local file is read.']){
       b=g.para(x,b+14,w,text,14,21,t.soft)+5
    }
    return b
 })
}
