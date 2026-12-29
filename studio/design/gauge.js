// A dimensional screen for one axial resistor, separate from the
// simulation, component identity, contact and the layout optimizer.
// Source drawings and the meaning of each reference are in RESEARCH.md.
const packageNumbers={mrs16:['0.50','5'],mrs25:['0.60','10']}
function sizingData(a){
 const w=a.q.core.w,map=a.options[a.index].map,mini=w.surface==='mini'
 const bars=w.plan.pieces.filter(p=>p.kind==='R').map(part=>{
    const [h,k]=pinsOf(part).map(id=>map[id])
    const distance=2.54*Math.hypot((column(h)-column(k))*(mini?1:2),rowOf(h)-rowOf(k))
    return {part,h,k,distance}
 }).sort((a,b)=>a.distance-b.distance)
 if(!bars.length)return null
 const pin=bars.find(v=>v.part.ref===a.focus)||bars[0]
 const range=mini?[.40,.70]:[.38,.56]
 const profile=a.rulers?.get(pin.part.ref)?.current||{model:'mine',lead:'',pitch:''}
 function read(s){
    if(s.trim()==='')return null
    const n=Number(s.trim().replace(',','.'))
    return /^(?:\d+(?:[.,]\d*)?|[.,]\d+)$/.test(s.trim())&&finite(n)&&n>0?n:false
 }
 const dia=read(profile.lead),gap=read(profile.pitch)
 const leadOk=dia===false||dia==null?null:dia>=range[0]&&dia<=range[1]
 const spanOk=gap===false||gap==null?null:pin.distance+1e-10>=gap
 return {...pin,profile,mini,range,dia,gap,leadOk,spanOk,error:dia===false||gap===false}
}
function sizingLimit(a){
 const info=sizingData(a)
 if(!info||!info.gap||info.error||info.leadOk===false||info.spanOk!==false)return null
 return resistorLimits.find(n=>n>=info.gap&&n>=a.min)||null
}
function sizingTable(a){
 const item=sizingData(a)
 if(!item)return ''
 const {part,h,k,distance,mini,range,dia,gap,leadOk,spanOk,error}=item
 const ref=mini?'BB170 example':'SS-105-T-2'
 const needed=sizingLimit(a)
 const label=ref+' · '+range.map(n=>n.toFixed(2)).join('–')+' mm'
 const result=error?'Use positive millimeters, for example 0.5 or 10.':leadOk===false?'The lead is outside the listed diameter range. Do not force it.':
    spanOk===false?'The holes are too close for this spacing. Try a wider layout.':
    leadOk&&spanOk?'Both dimensions are within the listed limits. Body clearance and grip need separate checks.':
    'Check a lead diameter and the minimum distance between bends, or choose an example.'
 const state=error||leadOk===false||spanOk===false?'fg-warn':''
 const mark=ok=>ok==null?'Unchecked':ok?'In range':'Outside'
 return `<div class="fg-line"><span>${esc(label)}</span><b>${mark(leadOk)}</b></div>
 <div class="fg-line"><span>${esc(part.ref+' · '+h+' to '+k)} · ${distance.toFixed(2)} mm</span><b>${spanOk==null?'Unchecked':spanOk?'Enough space':'Too short'}</b></div>
 <p class="fg-note ${state}">${esc(result)}</p>
 ${needed?btn('arrange:room','Look for '+needed+' mm spacing','grid','dg-out'):''}`
}
function sizingPanel(a){
 const item=sizingData(a)
 if(!item)return ''
 const {part,profile,mini}=item
 const g=new Canvas(362),mat=materialsBG(g)
 g.rect(0,0,362,109,'#e4eee8',11)
 g.path('M63 71V34Q63 27 70 27H292Q299 27 299 34V71','#405860',5.3)
 g.path('M62 70V34Q62 26 70 26H292Q298 26 298 34V70','#ccdde1',1.3)
 resistorBG(g,181,27,0,191,30,part.value,mat)
 g.path('M63 77V97 M299 77V97 M63 88H114 M248 88H299 M69 84L63 88L69 92 M293 84L299 88L293 92','#1c5849',1.5)
 g.mid(181,88,'Bend spacing',14,'#164438',620)
 g.path('M93 57H85L69 57M76 53L69 57L76 61 M46 57H57M50 53L57 57L50 61','#1c5849',1.4)
 g.label(99,62,'Lead diameter',14,'#164438',600)
 return `<details class="fg-box">
    <summary>Check the leads on ${esc(part.ref)}</summary>
    <div class="fg-body">
      ${stage(g,362,109,'fit-guide')}
      <p>Axial resistor with a lead at each end. Enter your dimensions in millimeters or try an example.</p>
      <div role="group" aria-label="Example package dimensions">${[['mine','My part'],['mrs16','MRS16'],['mrs25','MRS25']].map(([id,title])=>`<button type="button" data-do="arrange:package:${id}" aria-pressed="${profile.model===id}" class="dg-b dg-out">${title}</button>`).join('')}</div>
      <div class="fg-fields">
        ${labeled('Lead diameter',inp('fitLead','Lead diameter in mm',profile.lead,'inputmode="decimal" maxlength="12" placeholder="mm"'))}
        ${labeled('Min. spacing',inp('fitPitch','Minimum spacing in mm',profile.pitch,'inputmode="decimal" maxlength="12" placeholder="mm"'))}
      </div>
      <div class="fg-status" role="status">${sizingTable(a)}</div>
      <small>${mini?'BusBoard BB170 wire range shown as an example. Check the actual board markings.':'Samtec SS socket range for round leads.'} Vishay MRS examples use nominal diameters and minimum mounting distances. This drawing is illustrative. Only the plan changes when you choose a layout.</small>
    </div></details>`
}
function sizingChoose(a,model){
 const info=sizingData(a)
 requireBG(info&&(model==='mine'||Object.hasOwn(packageNumbers,model)),'Choose a resistor example.')
 const code=info.part.ref,manual=a.rulers.get(code)?.manual||{model:'mine',lead:'',pitch:''}
 const [lead,pitch]=packageNumbers[model]||[]
 a.rulers.set(code,{manual,current:model==='mine'?manual:{model,lead,pitch}})
}
function sizingEdit(u,field,value){
 requireBG(arrangeValid(u),'Reopen the layout comparison.')
 const a=u.arrange,info=sizingData(a)
 requireBG(info&&['fitLead','fitPitch'].includes(field)&&typeof value==='string'&&value.length<=12,'Check the requested measurement.')
 const manual={...info.profile,model:'mine',[field==='fitLead'?'lead':'pitch']:value}
 a.rulers.set(info.part.ref,{manual,current:manual})
}
