// Visual input for the same small netlist compiler used by the workbench.
// Junctions are defined by terminals. A crossing alone is not a connection.
const sketchVersion='BenchGuide-drawing-1'
const toolsInk=[['V','Source','plus'],['R','Resistor','res'],['C','Capacitor','cap'],['L','Inductor','axis'],
    ['W','Wire','wire'],['G','Ground','down'],['P','Output','pin'],['X','Erase','minus']]
const namedDot=k=>'ABCDEFGHIJK'[k%11]+(1+Math.floor(k/11))
const drawValues={V:'1',R:'10k',C:'100n',L:'10m'}
function checkDrawing(doc){
 checkKeysF(doc,['name','pieces','ground','out'],'drawing')
 cleanTextF(doc.name,44,'the drawing name')
 requireBG([doc.out,doc.ground].every(k=>k===null||checkDot(k)),'Choose an output and a return on the grid.')
 requireBG(Array.isArray(doc.pieces)&&doc.pieces.length<=42,'A drawing can hold up to 42 lines.')
 const refs=new Set(),spans=new Set()
 for(const p of doc.pieces){
    requireBG(p&&typeof p.ref==='string'&&/^[VRCLW][1-9][0-9]?$/.test(p.ref)&&p.ref[0]===p.kind&&!refs.has(p.ref),'Check the part names in this drawing.')
    checkKeysF(p,['kind','ref','a','b',...(p.kind==='W'?[]:['value']),...(p.kind==='C'?['polar']:[])],'drawing part')
    const edge=[p.a,p.b].sort((a,b)=>a-b).join('/')
    requireBG(checkDot(p.a)&&checkDot(p.b)&&p.a!==p.b&&!spans.has(edge),'Use two different grid points. Check for a duplicate line.')
    refs.add(p.ref);spans.add(edge)
    if(p.kind==='W')continue
    requireBG(Math.hypot(...xyDot(p.a).map((n,i)=>n-xyDot(p.b)[i]))>=2,'Allow two grid spaces for a part body.')
    requireBG(finite(p.value)&&p.value>0&&(p.kind!=='V'||p.value<=3),'Use positive values. Limit a virtual source to 3 V.')
    if(p.kind==='C')requireBG(typeof p.polar==='boolean','Choose whether the capacitor has polarity.')
 }
 return doc
}
function readSketch(file){
 checkKeysF(file,['format','drawing'],'drawing file')
 requireBG(file.format===sketchVersion,'Unsupported drawing version.')
 return clone(checkDrawing(file.drawing))
}
function slotText(p){
 if(p.kind==='W')return ''
 if(p.kind==='R')return p.value>=1e6?round(p.value/1e6,7)+'meg':p.value>=1000?round(p.value/1e3,7)+'k':String(p.value)
 if(p.kind==='C')return p.value<1e-9?p.value*1e12+'p':p.value<1e-6?Number((p.value*1e9).toPrecision(10))+'n':Number((p.value*1e6).toPrecision(10))+'u'
 if(p.kind==='L'&&p.value>=.001&&p.value<1)return Number((p.value*1e3).toPrecision(10))+'m'
 return String(p.value)
}
function ink(u){
 if(!u.pad)u.pad={edit:{doc:exampleGrid(),tool:'R',first:null,focus:ptDot(2,1),value:'10k',undo:[],polar:false},redo:[],ref:'R1',preview:null}
 return u.pad
}
function drawingStatus(u){
 const pad=ink(u),doc=pad.edit.doc,stamp=stampF(doc)
 if(stamp===pad.preview?.stamp)return pad.preview
 let result
 try{
    checkDrawing(doc)
    // A dot on a body is not a terminal. Do not quietly compile a diagram
    // that presents an apparently joined wire at that location.
    const terminals=new Set(doc.pieces.flatMap(p=>[p.a,p.b]))
    for(const dot of [doc.out,doc.ground])if(dot!=null)terminals.add(dot)
    for(const p of doc.pieces.filter(p=>p.kind!=='W')){
       for(const k of terminals)if(k!==p.a&&k!==p.b&&containsDot(p.a,p.b,k))throw Error('Move '+namedDot(k)+' off '+p.ref+'. A connection needs one of its ends.')
    }
    const d=compileGrid(doc),plan=planLayout(d)
    requireBG(provePlan(d,plan.map),'Could not preserve the circuit on this board.')
    const model=prediction(d)
    result={stamp,d,plan,model,valid:true}
 }catch(e){result={stamp,valid:false,why:String(e.message||e)}}
 pad.preview=result;return result
}
function setInk(pad,letter,part=null){
 const e=pad.edit
 requireBG(toolsInk.some(t=>t[0]===letter),'Choose a drawing tool.')
 e.tool=letter;e.first=null;e.value=part?slotText(part):drawValues[letter]||''
 e.polar=!!part?.polar;pad.ref=part?.ref||''
 if(part)e.focus=part.a
}
function replaceDrawing(u,doc){
 const pad=ink(u),e=pad.edit
 const next=clone(checkDrawing(doc))
 e.undo=[...e.undo.slice(-39),clone(e.doc)];pad.redo=[]
 e.doc=next
 const part=next.pieces.find(p=>p.kind==='R')
 setInk(pad,part?.kind||'V',part)
}
function inkValue(e){
 let s=e.value.trim().replace(/[µμ]/g,'u').replace(/\s+/g,'')
 // The drawing uses explicit component units. Normalize common resistor
 // markings before passing the unambiguous scale to the SPICE reader.
 if(e.tool==='R')s=s.replace(/(?:Ω|ohms?)$/i,'').replace(/^(\d+)([kKMmR])(\d+)$/,(_,n,k,b)=>n+'.'+b+(k==='R'?'':k)).replace(/M$/,'meg')
 else if(e.tool==='C')s=s.replace(/F$/,'')
 else if(e.tool==='L')s=s.replace(/[Hh]$/,'')
 else if(e.tool==='V')s=s.replace(/[Vv]$/,'')
 requireBG(/^([+]?(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?)(meg|[tgkKmunpf]?)$/.test(s),'Use 10kΩ for resistance, 100nF for capacitance or 10mH for inductance.')
 const n=scalar(s)
 requireBG(n>0&&finite(n)&&(e.tool!=='V'||n<=3),'Enter a positive value. Limit the virtual source to 3 V.')
 // Match the eleven significant digits retained by the SPICE exporter.
 return Number(n.toPrecision(11))
}
function drawingOp(u,cmd,arg){
 const pad=ink(u),e=pad.edit,doc=e.doc
 u.running=false
 if(cmd==='show'){u.modal='sketch';return}
 requireBG(u.modal==='sketch','Open the drawing first.')
 if(cmd==='tool'){setInk(pad,arg);return}
 if(cmd==='cancel'){e.first=null;return}
 if(cmd==='blank'||cmd==='example'){replaceDrawing(u,cmd==='blank'?modelGrid():exampleGrid());return}
 if(cmd==='choose'){
    const p=doc.pieces.find(t=>t.ref===arg)
    requireBG(p,'Select a current part.');setInk(pad,p.kind,p);return
 }
 if(cmd==='polarity'){e.polar=!e.polar;return}
 if(cmd==='undo'||cmd==='redo'){
    if(e.first!=null){e.first=null;return}
    const from=cmd==='undo'?e.undo:pad.redo,to=cmd==='undo'?pad.redo:e.undo
    requireBG(from.length,'No drawing edit available.')
    to.push(clone(doc));e.doc=from.pop();setInk(pad,e.tool);return
 }
 if(cmd==='dot'){
    const before=clone(doc),n=Number(arg)
    let val=e.value
    if(e.first!=null&&e.first!==n&&Object.hasOwn(drawValues,e.tool))val=String(inkValue(e))
    const original=e.value
    try{e.value=val;gridClick(pad,n);checkDrawing(doc)}catch(err){e.doc=before;throw err}
    finally{e.value=original}
    if(stampF(before)!==stampF(doc)){
       pad.redo=[]
       pad.ref=doc.pieces.length>before.pieces.length?doc.pieces.at(-1).ref:''
    }
    return
 }
 if(cmd==='change'||cmd==='delete'){
    const p=doc.pieces.find(item=>item.ref===pad.ref)
    requireBG(p,'Choose a part in the list first.')
    const next=clone(doc),selected=next.pieces.find(item=>item.ref===pad.ref)
    if(cmd==='change'){
       requireBG(p.kind!=='W','Wires have no component value.')
       selected.value=inkValue(e)
       if(p.kind==='C')selected.polar=e.polar
    }else next.pieces=next.pieces.filter(v=>v!==selected)
    if(same(next,doc))return
    replaceDrawing(u,next)
    if(cmd==='change')setInk(pad,selected.kind,selected)
    return
 }
 if(cmd==='save'){
    const data=JSON.stringify({format:sketchVersion,drawing:checkDrawing(doc)},null,2)+'\n'
    return {file:{filename:'benchguide-drawing.json',body:data,mime:'application/json'}}
 }
 const state=drawingStatus(u)
 requireBG(state.valid,state.why||'Finish the drawing first.')
 const d=state.d
 if(cmd==='spice')return {file:{filename:'benchguide-drawing.cir',body:d.normalized+'\n.end\n',mime:'text/plain'}}
 if(cmd==='assemble'){
    // Keep separate sessions on edits, even if the file name is unchanged.
    const root=contextLab(u)
    const old=[...root.states.values()].find(q=>q.sketch&&same(q.sketch,doc))
    if(old){openStation(u,old);return}
    const core=createE(),project=initial()
    openFileD(project,d.source,'drawing.cir',d.out)
    requireBG(project.w.d.normalized===d.normalized&&provePlan(project.w.d,project.w.plan.map),'The drawing and placement plan disagree.')
    startBenchE(core,project)
    const entry=newStation('drawing-'+ ++root.seq,core,doc.name,'','Assemble')
    entry.sketch=clone(doc);core.drawing=clone(doc);openStation(u,entry);return
 }
 throw Error('Unknown drawing operation.')
}

function gridScene(doc,focus,first,selected,edit=true,live=null){
 const W=762,H=490,at=k=>[56+k%11*65,46+Math.floor(k/11)*66],g=new Canvas(W)
 const active=new Set(),terminals=new Map()
 const mark=(k,v)=>terminals.set(k,[...(terminals.get(k)||[]),v])
 const parts=doc.pieces
 for(const p of parts)for(const [n,k] of [p.a,p.b].entries()){
    mark(k,p.ref+'.'+(n+1));if(p.ref===selected)active.add(k)
 }
 g.rect(1,1,W-2,H-2,'#111820',12,'#34414e',1)
 if(edit)for(let n=0;n<77;n++){
   const [x,y]=at(n)
   if(n<11)g.mid(x,16,namedDot(n)[0],11,'#8298ad',580,true)
   if(n%11===0)g.mid(16,y,1+n/11,11,'#8298ad',580,true)
   g.circle(x,y,2,'#41505e')
 }
 for(const p of [...parts].sort((a,b)=>Number(b.kind==='W')-Number(a.kind==='W'))){
    const [x,y]=at(p.a),[u,v]=at(p.b),cx=(x+u)/2,cy=(y+v)/2,hot=p.ref===selected
    const col=hot?'#ffc06d':p.kind==='W'?'#9fb5c9':'#bbd3e8'
    g.line(x,y,u,v,col,hot?3:2)
    if(p.kind==='W')continue
    const vertical=Math.abs(y-v)>Math.abs(x-u)
    const theta=Math.atan2(v-y,u-x)*180/Math.PI
    g.add(`<g transform="translate(${cx} ${cy}) rotate(${theta})">`)
    g.rect(-34,-24,68,48,hot?'#352e25':'#111820',8,hot?'#705735':'#111820',1)
    if(p.kind==='R')g.path('M-35 0H-24l4 -10 8 20 8 -20 8 20 8 -20 8 20 4 -10H35',col,2.5)
    if(p.kind==='L')g.path('M-35 0h7a7 10 0 0 1 14 0a7 10 0 0 1 14 0a7 10 0 0 1 14 0a7 10 0 0 1 14 0h7',col,2.5)
    if(p.kind==='V'){
       g.line(-35,0,35,0,col,2);g.circle(0,0,20,'#111820',col,2.2)
       g.path('M-13 0h10m-5 -5v10M9 -5v10',col,2)
    }
    if(p.kind==='C'){
       g.path('M-35 0H-6M6 0H35M-6 -15V15M6 -15V15',col,2.6)
       if(p.polar)g.path('M-22 -10h10m-5 -5v10',orange,2)
    }
    endE(g)
    const val=partValue(p)
    const side=cx>W*.57||cx<98?'start':'end'
    const target=cx>W-112?'end':side
    const tx=cx+(target==='end'?-32:32)
    if(vertical){
       g.label(tx,cy-5,p.ref,15,col,650,target)
       g.label(tx,cy+16,val,14,'#b5c5d4',480,target,true)
    }else{
       const py=cy<85?cy+39:cy-33
       g.mid(cx,py,p.ref+'  '+val,15,col,580,true)
    }
 }
 if(doc.ground!=null){
    const [x,y]=at(doc.ground)
    g.path('M'+x+' '+y+'v11m-14 0h28m-23 5h18m-13 5h8','#c4d6e8',2.4)
    mark(doc.ground,'Ground')
 }
 if(doc.out!=null){
    const [x,y]=at(doc.out),right=x<W-94
    g.rect(x+(right?13:-67),y-34,54,24,'#294c43',6)
    g.mid(x+(right?40:-40),y-22,'OUT',13,green,650,true);mark(doc.out,'Output')
 }
 for(const [k] of terminals){
    const [x,y]=at(k)
    g.circle(x,y,active.has(k)?6:4.6,active.has(k)?orange:green,'#111820',1.2)
 }
 if(first!=null){const [x,y]=at(first);g.circle(x,y,12,'#ffb1643d',orange,2);g.circle(x,y,4,orange)}
 let hits=''
 if(edit)for(let k=0;k<77;k++){
    const [x,y]=at(k),msg=namedDot(k)+(terminals.has(k)?' · '+terminals.get(k).join(', '):'')
    hits+=`<button type="button" data-do="draft:dot:${k}" data-dot="${k}" title="${quote(msg)}" aria-label="${quote(msg)}" tabindex="${k===focus?0:-1}" style="left:${(x-26)/W*100}%;top:${(y-26)/H*100}%;width:${52/W*100}%;height:${52/H*100}%"></button>`
 }
 else for(const p of parts){
    if(p.kind==='W'||!live?.plan.keys.includes(p.ref+'.1'))continue
    const [x,y]=at(p.a),[u,v]=at(p.b)
    const label='Select '+p.ref+' on the plan'
    hits+=`<button type="button" data-do="lab:select:${p.ref}.1" aria-label="${label}" title="${label}" style="left:${((x+u)/2-40)/W*100}%;top:${((y+v)/2-40)/H*100}%;width:${80/W*100}%;height:${80/H*100}%"></button>`
 }
 return `<div class="sk-scene">${stage(g,W,H,'draw') }${hits}</div>`
}
function sketchView(u){
 const pad=ink(u),e=pad.edit,{doc,first,tool,focus}=e
 const picked=doc.pieces.find(p=>p.ref===pad.ref),result=drawingStatus(u)
 const adding=Object.hasOwn(drawValues,tool)
 const label=toolsInk.find(([t])=>tool===t)[1]
 const prompt=first!=null?label+' starts at '+namedDot(first)+'. Select the other end.':
   tool==='P'?'Select the point you want to observe.':tool==='G'?'Select the return point.':tool==='X'?'Select the endpoint to remove.':
   tool==='V'||tool==='C'&&e.polar?'Choose the positive pin first, then the negative pin.':
   'Select a start and an end for the '+label.toLowerCase()+'.'
 const controls=toolsInk.map(([t,k,icon])=>btn('draft:tool:'+t,k,icon,on(t===tool)).replace('<button ','<button aria-pressed="'+(t===tool)+'" ')).join('')
 const pieces=doc.pieces.map(p=>`<button type="button" data-do="draft:choose:${p.ref}" class="sk-line ${on(p.ref===pad.ref)}"><b>${esc(p.ref)}</b><span>${p.kind==='W'?'Wire':esc(partValue(p))}</span><em>${namedDot(p.a)} → ${namedDot(p.b)}</em></button>`).join('')
 return `<div class="sk-tools" role="group" aria-label="Drawing tools">${controls}</div>
 <div class="sk-layout">
   <div class="sk-left">
    <div class="sk-command"><span>${esc(prompt)}</span>${first!=null?btn('draft:cancel','Cancel','','dg-light'):''}
      ${mini('draft:undo','undo','Undo drawing edit','',first==null&&!e.undo.length)}${mini('draft:redo','redo','Redo drawing edit','',!pad.redo.length||first!=null)}</div>
    <div class="sk-points" data-scroll-x="drawing">${gridScene(doc,focus,first,pad.ref)}</div>
    <small>Start a wire on a junction to connect it. Two lines crossing without a dot stay separate. Arrow keys move the cursor. Enter places a point.</small>
    <div class="dg-actions">${btn('draft:blank','Clear drawing','minus','dg-light')}${btn('draft:example','Example','reset','dg-light')}${btn('draft:save','Save drawing','save','dg-out')}${btn('draft:spice','SPICE','code','dg-out',!result.valid)}</div>
   </div>
   <div class="sk-side">
    <div class="sk-form">
      ${line(picked?'Change '+picked.ref:label,adding?'tune':'edit')}
      ${adding?labeled('Value',inp('draftValue','Drawing value',e.value,'maxlength="20" spellcheck="false"')):''}
      ${tool==='C'?btn('draft:polarity',e.polar?'Polarized · + first':'Nonpolar','cap',on(e.polar)+' dg-out'):''}
      <div class="dg-actions">${picked&&adding?btn('draft:change','Apply to '+picked.ref,'check','dg-out'):''}
      ${picked?mini('draft:delete','minus','Remove '+picked.ref):''}</div>
      ${adding?'<small>'+({R:'10kΩ or 4M7',C:'100nF or 2.2uF',V:'Simulation only, up to 3 V',L:'10mH or 1H'})[tool]+'</small>':''}
    </div>
    <div class="sk-state ${result.valid?'ready':''}">
      ${line(result.valid?'Ready for placement':'Finish the circuit',result.valid?'check':'info')}
      ${result.valid?pairs([['Components',result.d.parts.length],['Networks',result.d.nets.length],['Modeled DC',si(result.model.dc[0],'V',4)],['Step at 1 ms',si(result.model.step[19],'V',4)]])
         :'<p>'+esc(result.why)+'</p>'}
      ${btn('draft:assemble','Open in bench','right','dg-primary',!result.valid)}
      ${result.valid&&canExplore(drawingStatus(u).d)?btn('compare:open:drawing','Try a value','graph','dg-out'):''}
      <small>The bench keeps its own layout and inspections.</small>
    </div>
    <div class="sk-lines">${pieces||'<p>Choose a source to begin.</p>'}</div>
   </div>
 </div>`
}
