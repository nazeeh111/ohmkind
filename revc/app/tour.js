// The same frame decoder and revision rules handle instrument packets and this training sequence.
function joinMeasured(w,decoded,reading){
 requireBG(decoded&&stableKey(decodeParts(decoded,w.inventory).leads)===stableKey(w.placed),'Placement changed since the measurement.')
 const {readings,contacts,pairs,load,samples}=reading
 const e={revision:w.rev,decoded,inventory:w.inventory,load,dt:50e-6,readings,contacts,pairs,profile:'replay'}
 if(samples)e.capture={id:'sensor-'+w.rev,basis:basis(w.d,e),samples,origin:'synthetic',simultaneous:true,sequential:true}
 w.evidence=e;w.report=assess(w.d,e)
 if(w.before){
   w.trace=verifyRepair(w.d,w.before,e)
   w.history.push(w.trace)
 }else if(isFault(w))w.before=e
 w.attempts.push({revision:w.rev,finding:w.report.finding,checks:w.report.checks})
 w.archive=[...(w.archive||[]),e]
}
const captions=[
 ['First lead detected','The tag identifies one end of R1 at B5. A second reading is still needed for contact.'],
 ['Resistor in place','The second lead arrived at B7. The resistor now spans two strips.'],
 ['Positive lead detected','C1 shares strip 7 with the end of R1. The two holes need no jumper.'],
 ['Stripe on strip 9','The marked negative end of C1 is at D9. The tag tells us orientation.'],
 ['Input lead detected','A5 and B5 share the input strip. The supply is disconnected.'],
 ['All tags present','Six adapters are present. This does not establish that current can pass through their contacts.'],
 ['Poor contact at B5','The four-wire reading is about 12 Ω. R1 is present, but its connection is unreliable.'],
 ['Lead removed','B5 is empty. The previous readings went stale as soon as the tag changed.'],
 ['Lead reinserted','The same tag returned. Its contact needs a fresh measurement.'],
 ['Repair rechecked','The new contact reading is within limits. Wiring, values, DC, step, magnitude and phase all pass in this replay.']
]
function tourAt(s,index){
 requireBG(index>=0&&index<captions.length,'End of replay.')
 const q={w:makeProject(parseDesign(KIT.decks.passive,'Sensor replay')),live:true},watch=new Watch()
 const w=q.w
 for(let i=0;i<=index;i++){
    for(const f of KIT.tour.frames[i])takeFrame(q,watch,f,f.ms)
    if(i===6||i===9)joinMeasured(w,watch.stable,i===6?KIT.tour.bad:KIT.tour.good)
 }
 if(index===9)requireBG(w.trace?.accepted,'Repair evidence incomplete.')
 w.readOnly=true
 w.selected=w.plan.keys[index<6?index:0]
 s.tourIndex=index;s.tourWork=w
}
function tourView(g,s,y){
 const i=s.tourIndex,work=s.tourWork,q={...s,w:work,live:true,probes:false,page:'tour',bank:null,asBuilt:!s.tourDesign}
 const m=s.margin,w=g.w-2*m,n=w<928,side=n?w:372,sw=n?w:w-392,bx=n?m:m+sw+20
 g.label(m,y+30,'Watch a contact fail',24,C.ink,600)
 const ty=g.para(m,y+60,w,'Simulated sensor replay. Follow one lead from insertion to an electrical fault and a verified repair.',14,20)+12
 const boardEnd=ty+boardPanel(g,q,m,ty,sw)
 const top=n?boardEnd+16:ty
 g.panel(bx,top,side,400)
 g.label(bx+20,top+36,'Event '+(i+1)+' of 10',14,C.quiet,550)
 g.label(bx+side-20,top+36,'Replay',13,C.green,550,'end')
 let l=(side-76)/10
 for(let j=0;j<10;j++)g.rect(bx+20+(l+4)*j,top+54,l,5,j<=i?C.green:C.shade,2)
 const [title,body]=captions[i]
 let a=g.para(bx+20,top+102,side-40,title,21,26,C.ink,2,600)
 g.para(bx+20,a+8,side-40,body,15,21,C.quiet,5)
 const status=work.report?.graph.status['R1.1']
 for(const [j,[k,v]] of [['Adapters',Object.keys(work.placed).length+' of 6'],['B5 contact',status?si(status.r,'Ω'):i===7?'Empty':'Unknown']].entries()){
    const yy=top+240+34*j
    g.line(bx+20,yy-22,bx+side-20,yy-22)
    g.label(bx+20,yy,k,14,C.quiet);g.label(bx+side-20,yy,v,14,i===6&&j===1?C.bad:C.ink,550,'end')
 }
 const aW=(side-48)/2
 g.button(bx+20,top+300,aW,40,'tour:prev','Previous',i?'basic':'off','back')
 g.button(bx+28+aW,top+300,aW,40,'tour:next',i===9?'Restart':'Next event','main','','arrow')
 g.button(bx+20,top+350,side-40,36,'tour:auto',s.playing?'Pause replay':'Play automatically','link',s.playing?'':'play')
 const chartY=n?top+416:boardEnd+16
 if(work.report?.model)return chartY+traces(g,q,m,chartY,sw,work.report.model,work.report.samples)
 return chartY+diagramPanel(g,q,m,chartY,sw)
}
