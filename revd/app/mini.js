// A second mechanical surface for people with only a generic 17 × 10 mini breadboard.
// The active region is the first 12 strips in the upper bank. All other holes are shown as reserve.
const miniPoint=(h,z=4.7)=>[17.78+(column(h)-1)*2.54,16.51+2.54*rowOf(h),z]
function miniModel(v,lit,k){
 const x=14,y=12,w=48,h=34
 v.block(x,y,-2.9,w,h,7.54,'#faf8ed','#b2b5ac')
 v.rect(x,28.6,4.7,w,5.2,'#c4cbc8')
 v.rect(x,29.22,4.72,w,3.86,'#dce0d9')
 for(let j=0;j<17;j++){
    const a=17.78+j*2.54
    const focus=j<12&&lit.some(h=>column(h)===j+1)
    if(focus)v.rect(a-1.22,15.17,4.65,2.44,12.9,'#a9e3d4')
    v.letter(String(j+1),a,13.75,4.72,j<9?1.24:1.04,j<12?'#334e4b':'#929e98')
    for(let r=0;r<10;r++){
       const b=16.51+(r+(r>=5?2:0))*2.54
       const tag='ABCDEFGHIJ'[r]+(j+1),on=lit.includes(tag),disabled=r>=5||j>=12
       if(!j)v.letter(tag[0],15.4,b,4.72,1.14,disabled?'#7a8a89':'#334e4b')
       v.rect(a-.8,b-.8,4.69,1.6,1.6,on?'#42be9f':disabled?'#d5d7cf':'#babeb7')
       v.rect(a-.53,b-.53,4.73,1.06,1.06,on?'#07463f':disabled?'#9fa8a3':'#454d4b')
       if(tag===k)v.disk(a,b,4.75,1.15,'none','#ca501f',Math.max(1,v.scale*.17))
    }
 }
 v.letter('RESERVE',38,45.1,4.7,.95,'#637471')
}
function distributeD(w,mini){
 const occupied=[...new Set(Object.values(w.plan.map).map(column))].sort((a,b)=>a-b)
 const labels=new Map()
 occupied.forEach((v,i)=>labels.set(v,mini?Math.round(1+11*i/(occupied.length-1)):v))
 const remaining=Array.from({length:12},(_,i)=>i+1).filter(i=>![...labels.values()].includes(i))
 for(let i=1;i<=12;i++)if(!labels.has(i))labels.set(i,remaining.shift())
 const transform=layout=>Object.fromEntries(Object.entries(layout).map(([key,v])=>[key,v[0]+labels.get(column(v))]))
 w.plan.map=transform(w.plan.map)
 w.placed=transform(w.placed);w.device.links=w.device.links.map(list=>list.map(c=>labels.get(c)))
 w.plan.span=mini?12:w.plan.span
 requireBG(provePlan(w.d,w.plan.map),'The mini-board plan is not equivalent.')
}
function changeSurface(s,surface){
 requireBG(!s.live,'Disconnect guide lights before changing surfaces.')
 requireBG(['guide','mini'].includes(surface),'Unknown surface.')
 if((s.w.surface||'guide')===surface)return
 const w=makeProject(s.w.d)
 const key=s.w.selected
 if(w.plan.keys.includes(key))w.selected=key
 if(surface==='mini')distributeD(w,true)
 w.surface=surface
 const drawing=s.drawing
 enter(s,w,s.kit);s.drawing=drawing;visit(s,'build');s.note='New practice layout. The previous project remains in Projects.'
}
function fitD(w){
 const mini=w.surface==='mini',pt=mini?miniPoint:site3D
 const issues=[]
 for(let p of w.plan.pieces){
    if(!'RLC'.includes(p.kind))continue
    const [a,b]=pinsOf(p).map(k=>pt(w.placed[k]||w.plan.map[k]))
    const span=Math.hypot(a[0]-b[0],a[1]-b[1])
    const minimum=p.kind==='R'?8:p.kind==='C'?2.5:7
    if(span<minimum)issues.push(p.ref+' spans '+span.toFixed(1)+' mm')
 }
 return issues
}
