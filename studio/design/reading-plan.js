// Planning a new observation is a different problem from fitting past ones.
// Keep each one-change family as an outer interval. Each pair is just one
// concrete example. Projecting AC onto magnitude deliberately ignores phase.
function readingOffers(v,skip=[]){
 const {bank:b,rows,answer:{groups},pairResult:{examples}}=v
 const used=new Set([...v.skip||[],...skip]),choices=[]
 const frequencies=[...new Set(b.tests.map(t=>t.hz))]
 const points=examples.map(e=>{
    const d=withValues(b.d,{...e.neighbors,...e.values})
    const columns=[fxCorner(d,b.nodes,b.load,frequencies)]
    return {bank:{...b,family:[{columns}]},boxes:[{family:0,bands:[]}]}
 })
 function offer(test,ranges){
    if(ranges.some(([l,h])=>!finite(l)||!finite(h)||h<l))return
    let margin=Infinity,worst=0
    const apart=[]
    for(let i=0;i<ranges.length;i++){
       const [a,b]=ranges[i]
       // Every nonempty intersection of closed intervals contains a left endpoint.
       worst=Math.max(worst,ranges.filter(([l,h])=>l<=a&&a<=h).length)
       for(let j=0;j<i;j++){
          const [l,h]=ranges[j],gap=Math.max(l-b,a-h)
          if(gap<=1e-5*Math.max(Math.abs(a),Math.abs(b),Math.abs(l),Math.abs(h),1e-16))continue
          apart.push([j,i])
          margin=Math.min(margin,gap/(h-l+b-a+1e-20))
       }
    }
    if(apart.length)choices.push({...test,ranges,worst,apart,margin})
 }
 for(const [k,t] of b.tests.entries()){
    if(used.has(fxKey(t))||rows.some(r=>r.test===k))continue
    const reference=fxDiscs(b,[{boxes:b.boxes.slice(0,1)}],k)
    if(reference.reason)continue
    const all=[fxDiscs(b,groups,k),...points.map(p=>fxDiscs(p.bank,[p],k))]
    if(all.some(a=>a.reason))continue
    const ranges=all.flatMap(a=>a.bands.map(discs=>{
       const x=discs.map(d=>t.hz?fxMag(d.at):d.at[0])
       const l=Math.min(...discs.map((d,j)=>x[j]-d.radius))
       return [t.hz?Math.max(l,0):l,Math.max(...discs.map((d,j)=>x[j]+d.radius))]
    }))
    const worst=key=>Math.max(...[reference,...all].map(a=>a.screen[key]))
    offer({...t,screen:{ohms:worst('ohms'),volts:worst('volts')}},ranges)
 }
 for(const p of passives(b.d)){
    if(used.has('part/'+p.ref)||rows.some(r=>r.part===p.ref))continue
    const ranges=fxFamilies(groups,p).map(a=>[Math.min(...a.map(d=>d.at[0]-d.radius)),Math.max(...a.map(d=>d.at[0]+d.radius))])
    for(const e of examples){
       const y=e.values[p.ref]??e.neighbors?.[p.ref]??p.value
       ranges.push([y/1.05,y/.95])
    }
    offer({part:p.ref},ranges)
 }
 return choices
}
// Exhaustively compare one or two saved checks. Never begin with a separate
// part value if a screened signal can distinguish even one pair of rows.
function readingPlan(v,skip=[]){
 const {answer:{groups},pairResult:s}=v
 const names=groups.map(g=>g.ref?g.ref+' alone':'Within tolerance').concat(s.examples.map(e=>Object.keys(e.values).join(' + ')))
 const sets=groups.map(g=>g.ref?[g.ref]:[]).concat(s.examples.map(e=>Object.keys(e.values)))
 const common=(sets[0]||[]).filter(ref=>sets.every(a=>a.includes(ref)))
 const n=names.length,total=n? n*(n-1)/2:0
 const report={names,common,total,steps:[],separated:0,screened:s.screened,exhaustive:false,hardwarePermit:false}
 if(n<2||s.screened)return report
 let offers
 try{offers=readingOffers(v,skip)}catch{return {...report,screened:true}}
 const signal=offers.some(t=>!t.part)
 const ids=offers.map(a=>new Set(a.apart.map(([i,j])=>i*n+j)))
 let best
 for(const [i,a] of offers.entries()){
    if(signal&&a.part)continue
    for(let j=-1;j<offers.length;j++){
       if(j===i)continue
       const b=offers[j],steps=b?[a,b]:[a]
       let separated=ids[i].size
       if(b)for(const key of ids[j])if(!ids[i].has(key))separated++
       const score=[separated,-steps.filter(t=>t.part).length,-steps.length,-a.worst,ids[i].size,
          -steps.filter(t=>t.hz).length,Math.min(...steps.map(t=>t.margin))]
       const diff=best?score.findIndex((x,k)=>x!==best[k]):-1
       if(best&&(diff<0||score[diff]<best[diff]))continue
       best=score
       Object.assign(report,{steps,separated})
    }
 }
 return report
}
