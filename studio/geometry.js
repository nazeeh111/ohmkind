// Parameterized, removable cover and recessed open tray. Nominal dimensions in
// millimetres. Rectangular clearance envelopes, no fastening or safety claim.
function heightBG(p,f){
 return p.type==='header'?13.32:p.type==='resistor'?4.8:f.d.lanes[p.i].polar?15:10
}
function caseBG(f){
 const b=boardForF(f),a=stateBG(f),gap=a.caseGap,wall=1.6,base=1.8,board=1.6
 const w=mmF(b.w),h=mmF(b.h),ox=wall+gap,oy=ox,outerW=w+2*ox,outerH=h+2*oy
 const posts=3,trayH=base+posts+board+1.25
 const holes=[],bodies=[],issues=[]
 const point=(p,room)=>({ref:p.ref,x:ox+mmF(p.mx)-mmF(p.w)/2-room,y:oy+mmF(p.my)-mmF(p.h)/2-room,
   w:mmF(p.w)+2*room,h:mmF(p.h)+2*room,z:heightBG(p,f)*pitchF})
 const distance=(p,r)=>Math.max(p.x-r.x-r.w,r.x-p.x-p.w,p.y-r.y-r.h,r.y-p.y-p.h)
 for(const p of b.parts){
    bodies.push(point(p,0))
    if(p.type==='header')holes.push(point(p,a.connectorRoom))
 }
 // Cap height sets the minimum ceiling. The lid is a removable, flat template:
 // it stands above the tall components and is not a mated connector model.
 const innerH=Math.max(...bodies.map(p=>p.z))+1.5
 const skirt=innerH-1.25,cover=1.6
 for(const q of holes){
    if(Math.min(q.x,q.y,outerW-q.x-q.w,outerH-q.y-q.h)<wall+.45)issues.push(q.ref+' opening is too close to a wall.')
    for(const r of bodies)if(r.ref!==q.ref&&distance(r,q)<.25)issues.push(q.ref+' opening overlaps '+r.ref+' clearance.')
    for(const r of holes)if(r.ref<q.ref&&distance(q,r)<1)issues.push(q.ref+' and '+r.ref+' leave a thin web.')
 }
 const ledge=.32
 const padMargin=Math.min(...b.pads.map(p=>Math.min(mmF(p.x),mmF(p.y),w-mmF(p.x),h-mmF(p.y))-padF/2))-ledge
 if(padMargin<.10)issues.push('A pad approaches the tray ledge.')
 if(!b.passed)issues.push('Resolve PCB issues before checking the fit.')
 return {units:'mm',model:'Nominal loose two-piece study. Lid supplied outside face down. Flip about X to assemble. No retention, cable, connector mating, print, lead or thermal validation.',
    gap,wall,base,posts,board,ox,oy,w,h,outerW,outerH,ledge,trayH,cover,skirt,innerH,total:trayH+cover+skirt,
    holes,bodies,padMargin,issues,verified:false}
}
function shellBG(g,b,f,m,front){
 const c=caseBG(f),p=pitchF,x=-c.ox/p,y=-c.oy/p,W=c.outerW/p,H=c.outerH/p
 const z0=-(c.base+c.posts+c.board)/p
 if(!front){
    prismBG(g,m,x,y,W,H,z0,c.base/p,['#c7d3dd','#8a9eb1','#788da3','#70869b'],.09)
    prismBG(g,m,x+.6,y+.6,W-1.2,H-1.2,z0+c.base/p,1.1,['#a6b9c9','#859aad','#7b91a6','#667e93'],.09)
 }
 const wall=c.wall/p
 const parts=[[x,y,W,wall],[x,y+H-wall,W,wall],[x,y+wall,wall,H-2*wall],[x+W-wall,y+wall,wall,H-2*wall]]
 for(const [u,v,w,h] of parts){
    const closer=m.depth(u+w/2,v+h/2)>m.depth(b.w/2,b.h/2)
    if(closer!==front)continue
    prismBG(g,m,u,v,w,h,z0+c.base/p,(c.trayH-c.base)/p,['#eff4f7','#b4c3d0','#95a9ba','#7795a9'],.08)
    shadeBG(g,front?.19:.27,()=>prismBG(g,m,u,v,w,h,1.25/p,c.skirt/p,['#f5fbfe','#8499ac','#668699','#5d8494'],.11))
 }
 if(front){
    const z=c.innerH/p
    shadeBG(g,.25,()=>prismBG(g,m,x,y,W,H,z,c.cover/p,['#e9f4f8','#93acbc','#8fa7bb','#6a93a4'],.19))
    m.plane(g,z+c.cover/p)
    for(const q of c.holes)g.rect(x+q.x/p,y+q.y/p,q.w/p,q.h/p,'none',.08,c.issues.some(t=>t.includes(q.ref))?'#fe7d2d':'#f6faff',.34)
    endE(g)
 }
}
// A single occupied-cell complex avoids coincident interior faces. Shared
// cuts subdivide every adjacent surface identically so each edge has two uses.
function housingSTLBG(c,lid){
 requireBG(!c.issues.length,'Resolve case clearances first.')
 const W=c.outerW,H=c.outerH,t=c.wall
 // The lid prints outside-face down. Flipping it around X to assemble
 // must put asymmetric connector openings above the matching tray holes.
 const openings=c.holes.map(q=>({...q,y:H-q.y-q.h}))
 const cuts=(list,max)=>[...new Set([0,t,max-t,max,...list].map(n=>+n.toFixed(6)))].sort((a,b)=>a-b)
 const xy=(side,span,max)=>cuts(lid?openings.flatMap(q=>[q[side],q[side]+q[span]]):[t+c.gap+c.ledge,max-t-c.gap-c.ledge],max)
 const xs=xy('x','w',W),ys=xy('y','h',H),zs=lid?[0,c.cover,c.cover+c.skirt]:[0,c.base,c.base+c.posts,c.trayH]
 const contains=(x,y,z)=>{
    const d=Math.min(x,y,W-x,H-y)
    if(d<t)return true
    if(lid)return z<c.cover&&!openings.some(q=>q.x<x&&x<q.x+q.w&&q.y<y&&y<q.y+q.h)
    return z<c.base||z<c.base+c.posts&&d<t+c.gap+c.ledge
 }
 const axes=[xs,ys,zs],indices=[]
 const solid=([i,j,k])=>[i,j,k].every((n,a)=>n>=0&&n<axes[a].length-1)&&contains(...[i,j,k].map((n,a)=>(axes[a][n]+axes[a][n+1])/2))
 for(let x=0;x<xs.length-1;x++)for(let y=0;y<ys.length-1;y++)for(let z=0;z<zs.length-1;z++)if(solid([x,y,z]))indices.push([x,y,z])
 const out=['solid BenchGuide']
 for(const q of indices)for(let d=0;d<3;d++)for(const dir of [-1,1]){
    const next=q.slice();next[d]+=dir
    if(solid(next))continue
    const a=(d+1)%3,b=(d+2)%3
    const face=[[0,0],[1,0],[1,1],[0,1]].map(([u,v])=>{
       const p=q.slice();p[d]+=+(dir===1);p[a]+=u;p[b]+=v
       return p.map((n,i)=>+axes[i][n].toFixed(6))
    })
    if(dir<0)face.reverse()
    const normal=[0,0,0];normal[d]=dir
    for(const tri of [[0,1,2],[0,2,3]]){
       out.push('facet normal '+normal.join(' '),'outer loop',...tri.map(i=>'vertex '+face[i].join(' ')),'endloop','endfacet')
    }
 }
 return out.join('\n')+'\nendsolid BenchGuide\n'
}
function copperBG(f){
 const b=boardForF(f)
 const nets=b.nets.map(net=>{
   const tracks=b.tracks.filter(t=>t.net===net)
   const length=tracks.reduce((sum,t)=>sum+mmF(Math.hypot(t.x1-t.x2,t.y1-t.y2)),0)
   const ohms=tracks.reduce((r,t)=>r+1.724e-8*mmF(Math.hypot(t.x1-t.x2,t.y1-t.y2))*1e-3/(t.width*1e-3*35e-6),0)
   // This is an upper bound for a single path on a tree. Branched lengths
   // must not be presented as the resistance between two unspecified nodes.
   return {net,lengthMM:length,sumMilliOhms:ohms*1000,upperDropMicroVAt1mA:ohms*1000}
 })
 return {nets,passedLayout:b.passed,assumptions:'Length sum including branches. 35 µm bulk copper, 1.724e-8 Ω m. Hypothetical 1 mA. No holes, contacts or temperature model. No drive rating.'}
}
function vcdBG(f,session=false){
 const held=session?null:shiftedPlotBG(f)
 const points=held?held.points:traceForF(f)
 const lines=['$version BenchGuide offline simulation $end','$timescale 1 ms $end','$scope module device $end']
 const signals=[['req',1,q=>+q.on],['met',1,q=>+q.met]]
 for(const [i] of f.d.lanes.entries())signals.push(['gate_'+addressF(i),1,q=>+q.gates[i]],['adc_'+addressF(i),12,q=>q.adc[i]])
 if(held)signals.push(['want',1,(_,i)=>held.target.rows[i].want])
 else if(f.mode==='recorded'&&f.csv?.want)signals.push(['want',1,(_,i)=>f.csv.rows[i].want])
 signals.forEach(([name,width],i)=>lines.push('$var wire '+width+' '+String.fromCharCode(65+i)+' '+name+' $end'))
 lines.push('$upscope $end','$enddefinitions $end')
 const last=[]
 for(const [i,q] of points.entries()){
    lines.push('#'+q.ms)
    signals.forEach(([,width,read],k)=>{
       const v=read(q,i)
       if(last[k]===v)return
       last[k]=v
       lines.push((width===1?v:'b'+v.toString(2).padStart(width,'0')+' ')+String.fromCharCode(65+k))
    })
 }
 return lines.join('\n')+'\n'
}
function dossierBG(f){
 const files=filesF(f),mechanical=caseBG(f)
 const json=t=>JSON.stringify(t,null,2)+'\n'
 const proof={revision:f.rev,model:'simulation',hardware:false,source:f.mode,load:defaultLoad,
    copper:copperBG(f),case:mechanical,selected:f.ref,atMS:pointNowF(f).ms,
    targetErrors:f.mode==='recorded'&&f.csv.want?recordResultF(f).errors.map(i=>10*(i+1)):null}
 files['review-context.json']=json(proof)
 files['reopen-workspace.json']=saveDeskBG(f).body
 files['session.csv']=csvF(traceForF(f));files['logic.vcd']=vcdBG(f,true)
 const stress=currentStressBG(f)
 if(stress&&stress.key===stampF(f.d))files['timing-check.csv']=stressCsvBG(f)
 if(f.mode==='recorded')files['stimulus.csv']=f.csv.text
 if(!mechanical.issues.length){
   files['tray-mm.stl']=housingSTLBG(mechanical,false)
   files['cover-mm.stl']=housingSTLBG(mechanical,true)
 }
 files['READ-ME-FIRST.txt']+='\nBENCHGUIDE WORKSPACE\nThe session and logic traces are simulated at 10 ms. Optional target mismatches are separate from standard tests. Use reopen-workspace.json to continue. See review-context.json for the simulation context. Case dimensions are illustrative in mm. Flip the printed lid around X before placing it over the tray. No retention, fit, insulation or print verification.\n'
 return files
}
function sendBG(f,kind){
 if(kind==='stress')return {filename:'benchguide-timing.csv',mime:'text/csv',body:stressCsvBG(f)}
 if(kind==='vcd')return {filename:'benchguide-signals.vcd',mime:'text/plain',body:vcdBG(f)}
 if(kind==='zip')return {filename:'benchguide-r'+f.rev+'.zip',mime:'application/zip',body:zipF(dossierBG(f))}
 if(kind==='tray'||kind==='cover'){
    return {filename:kind+'-mm.stl',mime:'model/stl',body:housingSTLBG(caseBG(f),kind==='cover')}
 }
 if(kind==='proposal'){
    const r=targetBG(f)?.report
    requireBG(r,'Compare a valid target first.')
    return {filename:'benchguide-fit.json',mime:'application/json',body:JSON.stringify(r,null,2)+'\n'}
 }
 throw Error('Select an export format.')
}
