// First reconstruct the graph from the unlabelled bodies and measurements. Then,
// when the producer explicitly supplies local body IDs, look for ONE mapping.
// Nothing about the requested hole plan or insertion order enters this search.
function alignedLeadsD(w,r){
 if(r.assignment?.status==='unresolved')return {}
 return Object.fromEntries(Object.entries(r.graph.leads).filter(([id])=>w.plan.keys.includes(id)))
}
function assignBodiesD(d,e,raw){
 const g=reconstructEvidence(e)
 const fail=why=>({status:'unresolved',why,graph:g})
 if(!g.full||g.unnamed.length||raw.bodies.some(p=>p.ends.some(h=>!h))||
    Object.values(g.status).some(q=>q.state!=='good'))return fail('Confirm all endpoints and contacts before inferring labels.')
 if(d.parts.length!==raw.bodies.length||raw.bodies.length>12||raw.bodies.some(p=>p.kind==='W')||groupPins(d).jumpers.length)
    return fail('Automatic labels support up to twelve complete bodies, without jumpers.')
 const order=d.parts.slice()
 const matches=order.map(p=>raw.bodies.filter(b=>b.kind===p.kind))
 if(matches.some(line=>!line.length))return fail('The observed component types differ from the design.')
 // Keep all structural assignments. Values can break ties only when each
 // independently measured component is inside exactly one complete solution.
 const refs={},nodes={},used=new Set()
 let visited=0,count=0,exact=0,first,exactLabels,over=false
 function visit(i){
    if(over||exact>1)return
    if(++visited>8000){over=true;return}
    if(i===order.length){
       if(!mapNets(order,nodes))return
       count++
       const result=Object.fromEntries(Object.entries(refs).map(([plan,b])=>[b,plan]))
       first=first||result
       if(order.every(p=>finite(e.readings[refs[p.ref]])&&Math.abs(e.readings[refs[p.ref]]/p.value-1)<=p.tol+1e-9)){
          exact++;exactLabels=result
       }
       return
    }
    const p=order[i]
    for(let b of matches[i]){
       if(used.has(b.ref))continue
       used.add(b.ref);refs[p.ref]=b.ref
       for(let k=0;k<b.ends.length;k++)nodes[tagKey(p.ref,k)]=g.nodes[tagKey(b.ref,k)]
       if(mapNets(order.slice(0,i+1),nodes))visit(i+1)
       used.delete(b.ref)
    }
 }
 visit(0)
 if(over)return fail('The possible label assignments exceed the search budget. Confirm body markings separately.')
 if(!count)return fail('No full assignment reproduces the observed connections. Check the physical paths first.')
 if(count!==1&&exact!==1)return fail('Multiple labels fit these observations. The electrical readings do not identify each body uniquely.')
 const labels=count===1?first:exactLabels
 e.inventory=e.inventory.map(p=>({...p,ref:labels[p.ref]}))
 e.readings=Object.fromEntries(Object.entries(e.readings).map(([id,x])=>[labels[id],x]))
 e.profile.localLabels=labels
 return {status:'matched',labels,by:count===1?'topology and observed types':'topology, types and independent values',visited}
}
function observedDeck(w){
 const g=w.report?.graph
 requireBG(g&&w.rev===w.report.revision&&w.evidence?.profile?.cold&&g.full&&!g.unnamed.length,'Inspect the current electrical network first.')
 requireBG(w.report.finding!=='short'&&w.report.finding!=='possible-short','A supply bridge must be resolved first.')
 const names=new Set(),lines=[]
 const items=Object.entries(g.parts)
 requireBG(items.length&&w.evidence.inventory.length===Object.keys(g.leads).length,'Some leads have no independent observation.')
 const supply=items.filter(([,p])=>p.kind==='V')
 requireBG(supply.length===1&&supply[0][1].pins[2]?.node!=null,'A unique measured return is needed.')
 const ground=supply[0][1].pins[2].node
 for(let [id,p] of items){
    const count=p.kind==='E'?4:2
    const pins=Array.from({length:count},(_,i)=>p.pins[i+1])
    requireBG(pins.every(p=>p?.contact==='good'&&p.node!=null),'An endpoint is unconfirmed on '+id+'.')
    const ns=pins.map(z=>z.node===ground?'0':'N'+z.node)
    if(p.kind==='W'){requireBG(ns[0]===ns[1],'Broken jumper.');continue}
    requireBG(ns[0]!==ns[1]&&finite(p.value),'Missing value or bypassed part '+id+'.')
    const ref=(id[0]===p.kind?id:p.kind+'_'+id)
    requireBG(!names.has(ref)&&ref.length<=16,'The measured references need explicit renaming.')
    names.add(ref)
    lines.push(ref+' '+ns.join(' ')+' '+p.value.toExponential(12))
 }
 return ['* BenchGuide D observed connectivity, revision '+w.rev,
    '* '+(w.observed?.at(-1)?.origin==='external'?'Unverified external record':'Simulated readings')+'. N numbers are measured conductor groups.',
    '* Return is the independently reported negative supply terminal.'].concat(lines,['.end','']).join('\n')
}
function matchDemoD(s){
 const w=exercise(projectD('multistage').d),raw=makeRawD(w)
 raw.bodies.forEach((q,i)=>{q.ref='P'+[4,1,5,3,2][i]})
 raw.bodies.reverse();raw.anonymous=true
 raw.capture.binding=bindingD(w.d,raw)
 return importedSurvey({w:{readOnly:false}},{source:w.d.source,title:'Blind labels · two stages',out:w.d.out,raw})
}
