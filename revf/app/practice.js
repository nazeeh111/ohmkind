// Reuse the existing hole planner, electrical equivalence proof, occupancy reducer,
// contact and probe tools for the exact stage a person is examining.
function practiceF(f){
 const id=f.lane,lane=f.d.lanes[id],deck=deckF(lane)
 if(!f.boards)f.boards=[]
 if(!f.boards[id]||f.boards[id].source!==deck){
    const d=parseBench(deck,'Device input '+addressF(id),'out')
    const u=createE()
    const lab=labE('lamp',d)
    lab.s.ohmPractice=true
    u.e.labs.lamp=lab
    changeTabE(u,'build')
    requireBG(provePlan(d,lab.s.w.plan.map),'Unable to prove the input circuit plan.')
    f.boards[id]={source:deck,u}
 }
 return f.boards[id].u
}
function assemblyF(g,s,z,y){
 const f=s.e.product,u=practiceF(f),l=currentE(u)
 const w=l.s.w
 let q=y
 if(f.d.lanes.length>1)q=laneRowF(g,z.x,q,z.main,f)
 const i=f.lane
 const context='Input '+addressF(i)+' · '+inputsF[f.d.lanes[i].id].title
 const count=w.plan.keys.length-pending(w).length
 q=titleBarF(g,z.x,q,z.main,context,count+' of 6')
 const param={x:z.x,split:z.main,r:z.split?z.side:0,rw:z.side,rx:z.rx}
 let h=workshopE(g,u,param,q)
 h=teeF(g,z.x,h+4,z.main,'The red + and dark − posts are virtual input and return markers. No power is connected.',14,450,toneF.muted,4)+6
 if(!w.conflict)h=actionButtonF(g,z.x,h+8,z.main,'f-page:debug','Practice a repair on this layout',w.report?'main':'normal','wrench')
 s.view={...u.view};s.sceneRegion=u.sceneRegion
 if(i===1){
    // Separate practice board. Its local SPICE file retains the RC reference labels.
    return teeF(g,z.x,h+14,z.iw,'Input B is a separate practice circuit. Its local R1 and C1 correspond to R2 and C2 on your PCB.',14,500,toneF.muted,4)
 }
 return h
}
function practiceActionF(s,id,arg){
 const f=s.e.product,u=practiceF(f),l=currentE(u)
 if(id==='e-bench:lab'){
    const copy=restoreD(clone(exportD(l.s)))
    startBenchE(s,copy)
    f.open=false
    s.note='Practice copy of input '+addressF(f.lane)+'. Physical contacts and power remain unverified.'
    return
 }
 if(id==='orbit'&&arg===null)return
 boardActionE(u,id,arg)
 s.note=u.note
}
function labReadingF(f){
 const u=practiceF(f),l=currentE(u),w=l.s.w
 const [label,prompt]=buildBriefE(l)
 let out='<h2>Virtual placement</h2><p>'+esc(label+' · '+prompt)+'</p><table><caption>Practice circuit '+addressF(f.lane)+'</caption><tr><th>Lead</th><th>Value</th><th>Pin</th><th>Target</th><th>Placed</th></tr>'
 for(const p of w.plan.pieces)for(let [i,k] of pinsOf(p).entries())out+='<tr><th>'+esc(k)+'</th><td>'+esc(partValue(p))+'</td><td>'+esc(pinRole(p,i))+'</td><td>'+esc(w.plan.map[k])+'</td><td>'+esc(w.placed[k]||'Empty')+'</td></tr>'
 out+='</table>'
 if(l.s.probes)out+='<p>Virtual probes for input, output and return respectively. '+esc(l.s.probeSites.join(', '))+'.</p>'
 if(f.lane===1)out+='<p>Local R1 and C1 represent R2 and C2 on the card.</p>'
 return out
}
function drawPlanF(g,f,x,y,w){
 const d=parseBench(deckF(f.d.lanes[f.lane]),'Preview input','out')
 // A stand-alone placement preview has no readings and cannot be inspected or saved.
 const u=initial()
 enter(u,makeProject(d))
 u.page='build';u.ohmPractice=true
 const saved=f.boards?.[f.lane]?.u
 if(saved){
    const plan=currentE(saved).s.w
    if(provePlan(d,plan.plan.map)){
       u.w.plan=clone(plan.plan)
       if(plan.surface)u.w.surface=plan.surface
    }
 }
 u.w.placed={...u.w.plan.map}
 u.view={yaw:-15,tilt:58,zoom:1.045}
 const h=clip(w*.61,216,408),before=g.buttons.length
 g.rect(x,y,w,h,'#e5ece6',13)
 modelView(g,u,x+2,y+2,w-4,h-4,'build')
 g.buttons.length=before
 g.hit(x,y,w,h,'f-page:practice','Open the guided input build',12)
 return y+h
}
function labPageF(g,s,z,y){
 const f=s.e.product,t=toneF,l=f.d.lanes[f.lane]
 return splitF(g,z,y,(x,y,w)=>{
    y=laneRowF(g,x,y,w,f)
    y=drawPlanF(g,f,x,y,w)+14
    y=titleBarF(g,x,y,w,'Suggested layout','Input '+addressF(f.lane))
    y=teeF(g,x,y,w,'Practice placing the '+fmtRF(l.r)+' resistor and '+fmtCF(l.c)+' capacitor. Pick another free hole on the same strip and follow the revised plan.',15,400,t.muted)+10
    y=actionButtonF(g,x,y,w,'f-page:practice','Guide me through the build','main','pinF')
    y=actionButtonF(g,x,y,w,'f-walk:to-card','Copy this filter to the bench','link','arrowF')
    return y
 },(x,y,w)=>{
    y=titleBarF(g,x,y,w,'Check a circuit')
    const status=hasSurveyF(s)?benchMessageE(s)[0]:'See a DC pass hide a faulty capacitor. Try the recorded AD2 or contact examples.'
    y=listChoiceF(g,x,y,w,'f-page:records','Compare bench records',status,'scope')
    y=listChoiceF(g,x,y,w,'f-page:probe','Probe lab','See when the probe itself causes the error. Try a reference comparison.','probe')
    y=listChoiceF(g,x,y,w,'f-page:debug','Find and fix a fault','Choose a symptom on a copy of this layout. Repair it and repeat the checks.','wrench')
    for(const [id,title,desc,ic] of [
       ['bench','My bench','Pin plans, part choices, contact and signal records.','pinF'],
       ['repair','Replay an AD2 repair','See the fault a steady voltage check misses.','probe'],
       ['intake','Import a circuit','LTspice, SPICE, KiCad netlists and Studio files.','folder'],
       ['studio','Advanced Studio','Schematic editor, system models and logic analyzer.','studio'],
       ['labs','Learning labs','A night light, a score button, cooling and water level.','labF'],
       ['tester','Read a part','Decode markings or try the impedance tester.','sliders']]){
       y=listChoiceF(g,x,y,w,'f-walk:'+id,title,desc,ic)
    }
    return noteF(g,x,y+12,w,'Practice only','The placement above is a plan. A real build needs independent observations. Keep all power off.')
 })
}

function terminalF(v,pt,negative){
 const [x,y,z]=pt,body=negative?'#1e3b41':'#b43619'
 v.cylinder(x,y,z,.34,1.4,'#c7b683')
 v.cylinder(x,y,z+1,.87,2.06,body)
 v.disk(x,y,z+3.12,1.02,body,'#f9f5e1',1.2)
 v.letter(negative?'−':'+',x,y,z+3.15,1.83,'#fff9e6')
}
