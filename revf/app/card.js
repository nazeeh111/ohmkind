// Editable, two-layer passive signal card. Coordinates are integer grid steps.
// No supply, MCU, sensor or actuator is present on this board.
const pitchF=.635, trackF=.30, padF=1.70, holeF=1, gapF=.25
function mmF(v){return +(v*pitchF).toFixed(4)}
function netF(i,port){return addressF(i)+'_'+(port?'OUT':'IN')}
function makeCardF(d){
 validDeviceF(d)
 const sx=d.size==='wide'?8:0,sy=sx?4:0
 const w=48+sx,h=d.lanes.length===1?24+sy:44+sy
 const parts=[],pads=[]
 function add(ref,type,value,i,x,y,dx,dy,rawW,rawH,nets,detail,cost){
   const [a,b]=d.moves[ref]||[0,0]
   const p={ref,type,i,value,detail,cost,x:x+a,y:y+b,dx,dy,w:rawW,h:rawH,locked:d.locked.includes(ref),pads:[]}
   p.mx=p.x+dx/2;p.my=p.y+dy/2
   for(let j=0;j<2;j++){
      const pin={key:ref+'.'+(j+1),ref,no:j+1,net:nets[j],x:p.x+j*dx,y:p.y+j*dy}
      p.pads.push(pin);pads.push(pin)
   }
   parts.push(p)
 }
 for(let [i,l] of d.lanes.entries()){
   const y=10+20*i+sy/2,z=i+1,inn=netF(i,false),out=netF(i,true)
   add('J'+(2*i+1),'header','Input '+addressF(i),i,5,y,0,4,4,8,[inn,'GND'],'2-pin header, 2.54 mm',.18)
   add('R'+z,'resistor',fmtRF(l.r),i,11+sx/2,y,16,0,18,5,[inn,out],'Axial, 10.16 mm pitch, 1%',.06)
   add('C'+z,'capacitor',fmtCF(l.c),i,34+sx/2,y,0,4,8,8,[out,'GND'],'Radial, 2.54 mm pitch, 10%, '+(l.polar?'positive pin 1':'nonpolar'),.24)
   add('J'+(2*i+2),'header','Output '+addressF(i),i,w-5,y,0,4,4,8,[out,'GND'],'2-pin header, 2.54 mm',.18)
 }
 return {w,h,parts,pads,tracks:[],nets:[...new Set(pads.map(p=>p.net))]}
}
function padProblemsF(b){
 const out=[]
 for(let [i,p] of b.parts.entries()){
    const free=Math.min(p.mx-p.w/2,b.w-p.mx-p.w/2,p.my-p.h/2,b.h-p.my-p.h/2)
    if(mmF(free)<.5)out.push(p.ref+' extends too close to the edge.')
    for(let q of b.parts.slice(0,i)){
       const x=Math.abs(p.mx-q.mx)-(p.w+q.w)/2,y=Math.abs(p.my-q.my)-(p.h+q.h)/2
       if(mmF(Math.max(x,y))<.5)out.push(q.ref+' and '+p.ref+' need more room.')
    }
 }
 for(let [i,p] of b.pads.entries()){
   const border=mmF(Math.min(p.x,b.w-p.x,p.y,b.h-p.y))-padF/2
   if(border<.5)out.push(p.key+' is too close to the outline.')
   for(let q of b.pads.slice(0,i)){
      const space=Math.hypot(p.x-q.x,p.y-q.y)*pitchF-padF
      if(space<gapF)out.push(p.key+' overlaps the clearance of '+q.key+'.')
   }
 }
 return out
}
function cellsOfF(t){
 const n=Math.abs(t.x1-t.x2)+Math.abs(t.y1-t.y2)
 if(!n||n>200||t.x1!==t.x2&&t.y1!==t.y2)return []
 return Array.from({length:n+1},(_,i)=>[t.x1+i*Math.sign(t.x2-t.x1),t.y1+i*Math.sign(t.y2-t.y1)])
}
function branchF(b,net,side,start,targets){
 const size=b.w*b.h,at=(x,y)=>y*b.w+x,blocked=new Uint8Array(size)
 for(const p of b.pads)if(p.net!==net){
    // The nearest allowed pad-to-track center distance is 2 grid steps.
    for(let dx=-1;dx<=1;dx++)for(let dy=-1;dy<=1;dy++)blocked[at(p.x+dx,p.y+dy)]=1
 }
 for(const t of b.tracks)if(t.side===side&&t.net!==net)
    for(const [x,y] of cellsOfF(t))blocked[at(x,y)]=1
 // Try an obstacle-free shortest path first. This is also the optimal
 // Manhattan distance lower bound for the general grid search below.
 let nearest=Infinity,quick=null
 for(const q of targets){
    const len=Math.abs(q.x-start.x)+Math.abs(q.y-start.y)
    if(len>nearest)continue
    if(len<nearest){quick=null;nearest=len}
    for(const mid of [{x:q.x,y:start.y},{x:start.x,y:q.y}]){
       const points=[start,mid,q],tracks=[],path=[]
       let clear=true
       for(let j=0;j<2;j++){
          const a=points[j],v=points[j+1]
          if(a.x===v.x&&a.y===v.y)continue
          const t={net,side,x1:a.x,y1:a.y,x2:v.x,y2:v.y,width:trackF}
          tracks.push(t)
          for(let [x,y] of cellsOfF(t)){
             if(blocked[at(x,y)]){clear=false;break}
             if(!path.length||path.at(-1).x!==x||path.at(-1).y!==y)path.push({x,y})
          }
          if(!clear)break
       }
       if(clear&&(!quick||quick.tracks.length>tracks.length))quick={path,tracks}
    }
 }
 if(quick)return quick
 const visited=new Int32Array(size).fill(-1),dir=new Int32Array(size),queue=new Int32Array(size)
 const source=at(start.x,start.y),ends=new Set(targets.map(p=>at(p.x,p.y)))
 let head=0,end=1
 queue[0]=source;visited[source]=source
 while(head<end){
    const n=queue[head++]
    if(ends.has(n)){
       const path=[]
       for(let v=n;;v=visited[v]){
          path.push({x:v%b.w,y:Math.floor(v/b.w)})
          if(v===source)break
       }
       const tracks=[]
       let a=0
       for(let i=1;i<path.length;i++){
          const q=path[i],start=path[a],next=path[i+1]
          if(next&&(start.x===next.x||start.y===next.y))continue
          tracks.push({net,side,x1:start.x,y1:start.y,x2:q.x,y2:q.y,width:trackF})
          a=i
       }
       return {path,tracks}
    }
    for(let off of [dir[n],1,-1,b.w,-b.w]){
       const q=n+off,x=q%b.w,y=Math.floor(q/b.w)
       if(x<2||x>b.w-2||y<2||y>b.h-2||blocked[q]||visited[q]!==-1)continue
       visited[q]=n;dir[q]=off;queue[end++]=q
    }
 }
 return null
}
function routeNetF(b,net,side){
 const [first,...other]=b.pads.filter(p=>p.net===net)
 const tree=[first]
 while(other.length){
    // Pick the next terminal with the shortest unobstructed lattice path.
    let best=null
    for(const [i,p] of other.entries()){
       const r=branchF(b,net,side,p,tree)
       if(r&&(!best||r.path.length<best.path.length))best={...r,i}
    }
    if(!best)return false
    b.tracks.push(...best.tracks);tree.push(...best.path);other.splice(best.i,1)
 }
 return true
}
function copperF(b){
 // Rebuild copper regions without trusting the declared track net. All plated holes
 // bridge both layers. Orthogonal tracks on this grid intersect on grid vertices.
 const issues=[],roots=new Map(),labels=new Map(),sites=new Map()
 const point=(x,y,s)=>s+'/'+x+'/'+y
 function root(q){
   if(!roots.has(q))roots.set(q,q)
   let p=q
   while(roots.get(p)!==p)p=roots.get(p)
   while(q!==p){const p0=roots.get(q);roots.set(q,p);q=p0}
   return p
 }
 function union(a,b){roots.set(root(a),root(b))}
 for(let p of b.pads){
    const a=point(p.x,p.y,0)
    union(a,point(p.x,p.y,1));sites.set(p.key,a)
 }
 for(let t of b.tracks){
    if(!b.nets.includes(t.net)||![0,1].includes(t.side)||t.width!==trackF||
       ![t.x1,t.y1,t.x2,t.y2].every(Number.isInteger)){
       issues.push('Unknown layer, trace width, coordinate or net.');continue
    }
    const cells=cellsOfF(t)
    if(!cells.length){issues.push('Invalid segment on '+t.net+'.');continue}
    const a=point(t.x1,t.y1,t.side)
    for(const [x,y] of cells){
       const v=point(x,y,t.side)
       union(a,v)
       if(mmF(Math.min(x,b.w-x,y,b.h-y))-trackF/2<.5)issues.push('Move '+t.net+' away from the board edge.')
       for(const q of b.pads)if(q.net!==t.net&&Math.hypot(q.x-x,q.y-y)*pitchF<(padF+trackF)/2+gapF-1e-8)
          issues.push(t.net+' crosses the clearance of '+q.key+'.')
    }
 }
 for(let p of b.pads){
    const a=root(sites.get(p.key))
    if(labels.has(a)&&labels.get(a)!==p.net)issues.push('Copper joins '+labels.get(a)+' and '+p.net+'.')
    labels.set(a,p.net)
 }
 for(const net of b.nets){
    const components=new Set(b.pads.filter(p=>p.net===net).map(p=>root(sites.get(p.key))))
    if(components.size!==1)issues.push('Missing connection on '+net+'.')
 }
 for(const t of b.tracks)if(labels.get(root(point(t.x1,t.y1,t.side)))!==t.net)
    issues.push('Check the copper assigned to '+t.net+'.')
 // Any separate orthogonal trace pair on distinct grid lines has >=.635-.30 mm clearance.
 return [...new Set(issues)]
}
function checkCardF(d,b){
 const ref=makeCardF(d)
 const errs=padProblemsF(b)
 if(b.w!==ref.w||b.h!==ref.h||stampF(b.pads)!==stampF(ref.pads)||stampF(b.parts)!==stampF(ref.parts)||stampF(b.nets)!==stampF(ref.nets))
    errs.push('This board no longer matches the current project.')
 if(!errs.length)errs.push(...copperF(b))
 return errs
}
function cardF(d){
 const b=makeCardF(d)
 let issues=padProblemsF(b)
 if(!issues.length){
    for(const n of b.nets){
       const start=b.tracks.length,side=n==='GND'?1:0
       if(!routeNetF(b,n,side)){
          b.tracks.length=start
          if(!routeNetF(b,n,1-side)){b.tracks.length=start;issues.push('No clear route for '+n+'.')}
       }
    }
    issues.push(...checkCardF(d,b))
 }
 const length=mmF(b.tracks.reduce((s,t)=>s+Math.abs(t.x2-t.x1)+Math.abs(t.y2-t.y1),0))
 const cost=b.parts.reduce((z,p)=>z+p.cost,0)
 return {...b,issues:[...new Set(issues)],passed:!issues.length,length,cost:Math.round(cost*100)/100}
}
function shiftedF(d,ref,dx,dy){
 const q=copyF(d)
 requireBG(!q.locked.includes(ref),'Unlock '+ref+' before moving it.')
 const p=q.moves[ref]||[0,0],v=[p[0]+dx,p[1]+dy]
 if(v[0]||v[1])q.moves[ref]=v
 else delete q.moves[ref]
 const b=makeCardF(q),errors=padProblemsF(b)
 requireBG(!errors.length,errors[0]||'Choose another position.')
 return q
}
function wireEstimateF(b){
 // Rectilinear spanning-tree length over the pads of each net.
 let length=0
 for(let net of b.nets){
    const left=b.pads.filter(p=>p.net===net),tree=[left.pop()]
    while(left.length){
       let i=0,min=Infinity
       for(let k=0;k<left.length;k++)for(let dst of tree){
          const d=Math.abs(dst.x-left[k].x)+Math.abs(dst.y-left[k].y)
          if(d<min){i=k;min=d}
       }
       length+=min;tree.push(...left.splice(i,1))
    }
 }
 return length
}
function autoCardF(d){
 // A short local search ranks placements, then checks real copper before adoption.
 const base=copyF(d),old=cardF(d)
 for(let k of Object.keys(base.moves))if(!d.locked.includes(k))delete base.moves[k]
 const rank=q=>{const b=makeCardF(q);return padProblemsF(b).length?Infinity:wireEstimateF(b)}
 let best=copyF(d),value=rank(best),next=rank(base)
 if(next<value){best=base;value=next}
 for(let round=0;round<2;round++)for(let r of refsF(d)){
    if(d.locked.includes(r))continue
    const prior=best
    for(let [x,y] of [[0,2],[0,-2],[2,0],[-2,0],[1,0],[-1,0],[0,1],[0,-1]]){
       const q=copyF(prior),[a,b]=q.moves[r]||[0,0]
       if(Math.abs(a+x)>64||Math.abs(b+y)>64)continue
       if(!a&&!b&&!x&&!y)continue
       if(a+x||b+y)q.moves[r]=[a+x,b+y]
       else delete q.moves[r]
       const cost=rank(q)
       if(cost<value){best=q;value=cost}
    }
 }
 const b=cardF(best)
 if(b.passed&&(!old.passed||b.length<old.length))return best
 if(!old.passed&&cardF(base).passed)return base
 return d
}
