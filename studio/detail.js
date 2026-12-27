// The selector carries the same reference and lane across all views.
// Reuse the calibrated-model transfer function from the component matcher.
function cutoffTextBG(hz){
 return hz>=1000?Number((hz/1000).toPrecision(4))+' kHz':Number(hz.toPrecision(4))+' Hz'
}
function effectPanelBG(g,f,x,y,w){
 const a=stateBG(f),t=inkBG,l=f.d.lanes[f.lane],p=partBG(f),i=f.lane
 const pass=passbandF(l.r,l.c),ideal=1/(2*Math.PI*l.r*l.c*1e-9)
 const response=responseF(l.r,l.c),corners=[]
 for(const r of [.99,1.01])for(const c of [.90,1.10])corners.push(responseF(r*l.r,c*l.c))
 const frequency=pass.hz*(a.ratio||1)
 y=panelTitleBG(g,x,y,w,'Input '+addressF(i)+' response','traceBG')
 const left=x+27,right=x+w-6,span=right-left,top=y+5,H=86
 const py=v=>top+clip(-v/32,0,1)*H,px=v=>left+span*(Math.log10(v)+1.5)/3
 const path=q=>'M'+q.map(p=>p.map(n=>n.toFixed(2)).join(' ')).join('L')
 for(const n of [0,-10,-20,-30]){
    g.line(left,py(n),right,py(n),t.line)
    g.label(x,py(n)+4,n,11,t.quiet,500,'start',true)
 }
 const mid=[],lo=[],hi=[]
 for(let j=0;j<=96;j++){
    const u=10**(-1.5+3*j/96),v=u*pass.hz
    const q=corners.map(r=>r.db(v))
    mid.push([px(u),py(response.db(v))])
    lo.push([px(u),py(Math.min(...q))])
    hi.push([px(u),py(Math.max(...q))])
 }
 g.path(path([...lo,...hi.reverse()])+'Z','none',0,'#bee5de')
 g.path(path(mid),t.accent,2)
 const marker=px(a.ratio||1)
 g.line(marker,top,marker,top+H,t.quiet,1,'3 3')
 g.circle(marker,py(response.db(frequency)),4.5,t.orange,'#fff',1.5)
 g.label(left,top+H+14,'dB vs DC',11.5,t.quiet)
 g.label(right,top+H+14,'log frequency',11.5,t.quiet,450,'end')
 y+=116
 segmentsBG(g,x,y,w,[['bg:ratio:0.1','0.1×'],['bg:ratio:1','Cutoff'],['bg:ratio:10','10×']],'bg:ratio:'+(a.ratio||1))
 y+=55
 for(const [k,v] of [[cutoffTextBG(frequency),response.db(frequency).toFixed(2)+' dB'],['Ideal RC',cutoffTextBG(ideal)],['Loaded',cutoffTextBG(pass.hz)]]){
    keyValueBG(g,x,y,w,k,v);y+=23
 }
 const band=cutoffTextBG(pass.lo)+' to '+cutoffTextBG(pass.hi)
 y=panelNoteBG(g,x,y-7,w,'The shaded band uses ±1% R and ±10% C. Cutoff ranges from '+band+'.',5)
 y=panelButtonBG(g,x,y,w,'f-page:receiver','Inspect the load','probeBG','white')
 return panelButtonBG(g,x,y,w,'bg:panel:effect','Back to '+p.ref,'leftF','teal')
}
function routingPanelBG(g,f,x,y,w){
 const p=partBG(f),a=stateBG(f),t=inkBG,study=copperBG(f)
 y=panelTitleBG(g,x,y,w,p.ref+' connections','routeBG')
 y=panelNoteBG(g,x,y,w,'The highlighted traces carry this part’s signal. The back layer is seen from above.',5)
 for(const [i,pin] of p.pads.entries()){
    const net=study.nets.find(n=>n.net===pin.net)
    lineBG(g,x,y+3,w)
    keyValueBG(g,x,y+23,w,pin.key,pin.net,t.accent)
    keyValueBG(g,x,y+45,w,'All branches',net.lengthMM.toFixed(2)+' mm')
    keyValueBG(g,x,y+67,w,'Copper sum',net.sumMilliOhms.toFixed(2)+' mΩ')
    y+=82
 }
 y=panelNoteBG(g,x,y,w,study.passedLayout?'Assumes 35 µm copper. These sums exclude contact and hole resistance.':'Routing incomplete. Resolve layout issues before using these estimates.',5)
 y=panelButtonBG(g,x,y,w,'f-page:card','Routing details','pcbF')
 return panelButtonBG(g,x,y,w,'bg:panel:layout','Move '+p.ref,'routeBG','teal')
}
function syncedStoryBG(f){
 const a=stateBG(f),pending=a.impact?.rev===f.rev&&!checkedF(f)
 if(!pending)return null
 if(a.impact.lanes.length)return 'Input '+a.impact.lanes.map(addressF).join(' and ')+' changed. Check the new values.'
 if(a.impact.geometry)return 'Placement changed. Recheck the route.'
 return 'Revision '+f.rev+' needs a fresh check.'
}
const extraToolsBG=[
 ['bg:mode:assembled','Inspect the PCB in 3D','cube','pcb board rotate components parts'],
 ['bg:tab:circuit','Trace a part on the schematic','schematicF','schematic diagram wires pins'],
 ['bg:mode:copper','Inspect copper and nets','routeBG','tracks top layer back resistance length'],
 ['bg:mode:case','Design a tray and lid','lidBG','case enclosure stl print cover box mechanical fit'],
 ['bg:tab:test','Compare timing and run checks','targetBG','logic timing csv hold goal target resistor test'],
 ['bg:tab:code','Read the controller at this instant','codeF','controller c++ sample timer adc'],
 ['bg:tab:device','Play with the device','deviceF','sensor action scene device virtual'],
 ['bg:tab:build','Find a part on the board','boardBG','breadboard planned hole map lead polarity']
]
destinationsF.push(...extraToolsBG)
