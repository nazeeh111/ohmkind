// Portable files use uncompressed ZIP with UTF-8 names. Only the fixed application
// list below supplies paths. User names never become filenames, code or formulas.
function zipF(contents){
 const encode=s=>new TextEncoder().encode(s)
 const crc=buf=>{
   let n=0xffffffff
   for(const v of buf){
      n^=v
      for(let j=0;j<8;j++)n=(n>>>1)^((n&1)?0xedb88320:0)
   }
   return (n^0xffffffff)>>>0
 }
 const word=n=>[n&255,n>>>8&255],long=n=>[...word(n),...word(n>>>16)]
 const parts=[],index=[]
 let length=0,n=0
 for(let [name,text] of Object.entries(contents)){
    requireBG((/^[a-zA-Z0-9_-]+(?:[.][a-zA-Z0-9_-]+)?$/.test(name)||/^Ohmkind\.pretty\/[A-Za-z_0-9]+[.]\d+\.kicad_mod$/.test(name))&&typeof text==='string','Use built-in design files only.')
    const key=encode(name),u=encode(text)
    const shared=[...word(20),...word(0x800),...word(0),...word(0),...word(33),...long(crc(u)),...long(u.length),...long(u.length),...word(key.length),0,0]
    const entry=Uint8Array.from([80,75,3,4,...shared,...key])
    parts.push(entry,u)
    index.push(80,75,1,2,20,0,...shared,...word(0),...word(0),...word(0),...long(0),...long(length),...key)
    length+=entry.length+u.length
    n++
 }
 const out=new Uint8Array(length+index.length+22)
 let offset=0
 for(const part of parts){out.set(part,offset);offset+=part.length}
 out.set(index,offset)
 out.set([80,75,5,6,0,0,0,0,...word(n),...word(n),...long(index.length),...long(length),0,0],length+index.length)
 return out
}
function briefPacketF(f){
 const d=f.d
 return {format:'Ohmkind-brief-1',base:packetF(d,f.rev),rule:sentenceF(d),
    projectScope:'Simulation. Inputs are normalized to 0–1 V. One ideal 12-bit ADC reading per 10 ms tick. Output is a virtual request. The board is a passive filter card only.',
    allowed:controlsF.filter(k=>!k.startsWith('B.')||d.lanes.length===2),
    instructions:'Return an Ohmkind-change-1 object with this exact base, one concise reason and an edits array. Each edit has control and value strings. Hold uses ms, threshold uses sensor units, side is low or high. Preserve the goals. Never send credentials or measurements.',
    observations:checkedF(f)?outcomeF(f.checked):null,hardware:false}
}
function filesF(f){
 const d=f.d,q=f.checked
 requireBG(checkedF(f)&&q.pass,'Run and pass the current simulation and geometry checks first.')
 const board=cardF(d)
 requireBG(board.passed&&stampF(board)===stampF(q.board),'Layout changed. Repeat the checks.')
 const net=board.pads.map(p=>p.key+'  '+p.net).join('\n')
 const table=verifyLogicF(d)
 requireBG(table.passed&&stampF(table)===stampF(q.logic),'The timing test changed. Run the checks again.')
 const doc=[
   'Ohmkind    /    '+d.name+'    /    Revision '+f.rev,'',
   'ENGINEERING DRAFT. Keep disconnected and unpowered. No manufacturing or hardware authorization. No mains.',
   '',sentenceF(d),'',
   'Scope',
   'The card contains only connectors, series resistors and shunt capacitors.',
   'Every input expects a virtual normalized 0–1 V source referenced to a common return.',
   'External sensors, power, protection, reference, ADC, processor, drivers and actuators are absent.',
   'The model includes a separate receiver load. Its input is outside the PCB boundary.',
   'The controller is host logic only, with no I/O or pin mapping.',
   '',
   'What was checked',
   table.total+' synthetic condition and tolerance cases. Response '+table.delay.join('–')+' ms. Maximum turn-off lag '+table.drop+' ms.',
   'The full pattern CSV is a personal example. Acceptance always uses separate standard tests.',
   'Routing was checked on a '+pitchF+' mm grid with '+trackF+' mm traces and '+gapF+' mm nominal copper clearance.',
   'Pad '+padF+' mm, hole '+holeF+' mm, mask opening 1.8 mm. PCB '+mmF(board.w)+' x '+mmF(board.h)+' x 1.6 mm.',
   'Coordinates in placement and KiCad are referenced to the top left. Artwork and drill use the lower left.',
   'Capacitor pin 1 is the output side. Check polarity in the parts list. Header pin 2 is common.',
   'Prices are rough passive-part allowances in USD. No board, tax, tooling, assembly, stock, labor or external parts included.',
   '',
   'Before physical use',
   'Have an engineer check transduction, limits, loads, settling, tolerance, contact, USB reference and protection.',
   'Confirm actual parts, pin numbering, polarities and package outlines with datasheets.',
   'Extract the entire archive. Open input-card.kicad_pro with the included project-local symbol and footprint libraries.',
   'KiCad prefixes the sheet label names with / on the board. Pin 1 on each header is the signal.',
   'Review the schematic in an EDA tool. Run ERC, DRC, schematic parity and manufacturer CAM checks.',
   'The artwork has no production legend. Review assembly markings before any order.',
   'The editable CAD is an exchange draft. Do not send this folder directly to a factory.',
   '',
   'Pin map',net,''
 ].join('\n')
 const data={
   'READ-ME-FIRST.txt':doc,'device.json':JSON.stringify(projectF(f),null,2)+'\n',
   'review.json':JSON.stringify({format:'Ohmkind-review-1',revision:f.rev,hardware:false,device:d,
      scope:q.scope,load:defaultLoad,card:board,logic:table,signals:q.signals},null,2)+'\n',
   'controller.hpp':hostF(d),'controller-test.cpp':runnerCppF(d),'pattern.csv':csvF(presetTraceF(d,'custom',f.pattern,[])),
   'parts.csv':bomF(d,board),'pin-map.txt':net+'\n',
   ...cadLibraryF(d,board),
   'clearance.scad':mechanicalF(board),'Plated.xnc':drillF(board)
 }
 for(let layer of ['F-Cu','B-Cu','F-Mask','B-Mask','Outline'])data[layer+'.gbr']=artworkF(board,layer)
 for(let i=0;i<d.lanes.length;i++)data['input-'+addressF(i)+'.cir']=deckF(d.lanes[i])
 data['card.svg']=printCardF(d,board)
 data['design.html']=paperF(f)
 return data
}
function runnerCppF(d){
 return [
 '// Example host test. Compile with c++ -std=c++17 controller-test.cpp -o test',
 '// Provide one whitespace-separated row of integer ADC codes per tick on stdin.',
 '#include "controller.hpp"','#include <iostream>','#include <sstream>','#include <string>',
 'int main() {',' Controller c; std::string row;',' while (std::getline(std::cin,row)) {',
 '   std::istringstream in(row); std::array<std::uint16_t,'+d.lanes.length+'> samples{};',
 '   for (auto &v : samples) { int n; if (!(in >> n) || n<0 || n>4095) return 2; v=static_cast<std::uint16_t>(n); }',
 '   std::string extra; if (in >> extra) return 2;',
 '   bool value=c.sample(samples); for (auto g : c.gate) std::cout << int(g) << " ";',
 '   std::cout << int(value) << "\\n";',' }',' return 0;','}',''
 ].join('\n')
}
function paperF(f){
 const d=f.d,b=boardForF(f),valid=checkedF(f),q=valid?f.checked:null
 const values=b.parts.map(t=>'<tr><th>'+t.ref+'</th><td>'+esc(t.value)+'</td><td>'+esc(t.detail)+'</td><td>'+t.pads.map(p=>p.net).join(' → ')+'</td><td>$'+t.cost.toFixed(2)+'</td></tr>').join('')
 return '<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta http-equiv="Content-Security-Policy" content="default-src '+String.fromCharCode(39)+'none'+String.fromCharCode(39)+'; style-src '+String.fromCharCode(39)+'unsafe-inline'+String.fromCharCode(39)+'"><title>Ohmkind · '+esc(d.name)+'</title><style>'+
 'body{max-width:860px;margin:5% auto;color:#153c35;font:16px/1.55 system-ui;padding:0 4%;overflow-wrap:anywhere}main{display:grid;grid-template-columns:1fr 1fr;gap:4%;align-items:center}th,td{padding:9px;text-align:left;border-bottom:1px solid #adcbc0}table{width:100%;border-collapse:collapse;font-size:14px}p,pre{white-space:pre-wrap}svg{width:100%;height:auto}section{overflow:auto}h1{font-size:2.5rem;line-height:1.1}header{color:#00685c;font-weight:650}article{break-inside:avoid;padding-top:10px} @media(max-width:650px){main{display:block}}@media print{body{margin:0;font-size:12px}td,th{font-size:11px}}</style>'+
 '<header>Ohmkind &nbsp; / &nbsp; Device record &nbsp; / &nbsp; Revision '+f.rev+'</header><main><div><h1>'+esc(d.name)+'</h1><p>'+esc(sentenceF(d))+'</p><strong>'+
 (q?q.pass?'Checks passed in simulation':'Checks need attention':'Fresh checks required')+'</strong><p>'+
 (q?esc(failReasonF(q.logic))+' '+q.logic.total+' sampled cases. '+(q.board.issues.map(esc).join(' ')):'Run the reference cases after opening or editing a project.')+
 '</p></div>'+printCardF(d,b)+'</main><article><h2>Passive input card</h2><section><table><tr><th>Ref</th><th>Value</th><th>Assumptions</th><th>Pin 1 → Pin 2</th><th>USD</th></tr>'+values+'</table></section>'+
 '<p>Estimated parts $'+b.cost.toFixed(2)+'. Excludes PCB, labor and all external modules. Sensor, ADC, power, protection, control and outputs are external. Keep this draft disconnected.</p></article>'+
 '<article><h2>Test goals</h2><p>Ignore '+timeF(d.noise)+' bursts. Respond by '+timeF(d.deadline)+'. Turn off within '+timeF(d.release)+'. Sample every 10 ms. Corners use ±1% resistance and ±10% capacitance. Only the cases shown were tested.</p>'+
 (q&&q.logic.delay?'<p>Observed response in the model '+q.logic.delay.join('–')+' ms. '+(q.logic.drop==null?'Release not established.':'Longest observed release '+q.logic.drop+' ms.')+'</p>':'')+
 (f.note?'<h2>Notes</h2><p>'+esc(f.note)+'</p>':'')+'</article><hr><p>Virtual device only. No live outputs. External readings, manufacturer checks, mechanical fit and human outcomes remain unverified.</p></html>\n'
}
function downloadF(f,id){
 const json=(file,data)=>({filename:file+'.json',mime:'application/json',body:JSON.stringify(data,null,2)+'\n'})
 const d=f.d
 switch(id){
    case 'project':return json('ohmkind-project',projectF(f))
    case 'brief':return json('ohmkind-brief',briefPacketF(f))
    case 'csv':return {filename:'signal.csv',mime:'text/csv',body:csvF(traceForF(f))}
    case 'bom':return {filename:'parts.csv',mime:'text/csv',body:bomF(d,boardForF(f))}
    case 'paper':return {filename:'ohmkind-record.html',mime:'text/html',body:paperF(f)}
    case 'code':return {filename:'controller.hpp',mime:'text/plain',body:hostF(d)}
    case 'zip':return {filename:'ohmkind-review-r'+f.rev+'.zip',mime:'application/zip',body:zipF(filesF(f))}
    case 'input':return {filename:'input-'+addressF(f.lane)+'.cir',mime:'text/plain',body:deckF(d.lanes[f.lane])}
    default:throw Error('Choose one of the download options.')
 }
}
