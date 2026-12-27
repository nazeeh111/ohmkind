// Deliberately independent of the fitted stimulus. Reproduce the two-input
// holdout schedule in revf/checks/tune.py and retain every disagreement.
// Only offer this comparison for the defined Fern experiment.
const startsBG=[-160,-50,0,50,160],endsBG=[-200,-70,0,70,200]
function fernInputBG(f){
 if(!f.csv?.want||f.d.lanes.length!==2||f.d.logic!=='all')return false
 const d=presetF()
 if(!d.lanes.every((l,i)=>['id','side','trip'].every(k=>f.d.lanes[i][k]===l[k])))return false
 const builtin=starterCsvF(d)
 return f.csv.text.trim()===builtin.trim()
}
function shiftedInputBG(start,end){
 const rise=800+Math.max(0,start)+200,fall=2300+Math.min(0,end)+20
 const rows=Array.from({length:400},(_,j)=>{
    const ms=(j+1)*10
    return {ms,input:[ms>=800&&ms<2300?.02:.58,ms>=800+start&&ms<2300+end?.63:.07],want:+(ms>=rise&&ms<fall)}
 })
 return {rows,rise,fall}
}
function testShiftBG(d){
 const corners=combinationsF(d)
 const cells=[],rows=[]
 let exact=0,within=0,worst=0,missed=0
 for(const start of startsBG)for(const end of endsBG){
    const target=shiftedInputBG(start,end),input=target.rows
    let count=0,selected=0,score=-1
    for(const [i,corner] of corners.entries()){
       const points=simulationF(d,400,(lane,j)=>input[j].input[lane],corner,true)
       const edges=[],errors=[]
       for(const [j,r] of points.entries()){
          if(r.on!==!!points[j-1]?.on)edges.push(r.ms)
          if(+r.on!==input[j].want)errors.push(j)
       }
       if(!errors.length){exact++;count++}
       missed+=errors.length
       const both=edges.length===2
       const delta=both?Math.max(Math.abs(edges[0]-target.rise),Math.abs(edges[1]-target.fall)):null
       if(delta!=null&&delta<=tickF)within++
       if(delta===null)worst=null
       else if(worst!==null)worst=Math.max(worst,delta)
       if(errors.length>score){score=errors.length;selected=i}
       rows.push([start,end,i,target.rise,target.fall,both?edges[0]:null,both?edges[1]:null,errors.length])
    }
    cells.push({start,end,count,selected,score})
 }
 return {units:'ms',key:stampF(d),corners,columns:['startOffsetB_ms','endOffsetB_ms','corner','expectedOn_ms','expectedOff_ms','modeledOn_ms','modeledOff_ms','wrongSamples'],
    cells,rows,exact,within,missed,worst,total:rows.length,hardware:false}
}
function currentStressBG(f){
 const a=stateBG(f)
 if(!a.stress||!fernInputBG(f))return null
 const design=targetBG(f)?.proposal||f.d
 return a.stress.key===stampF(design)?a.stress:null
}
function stressViewBG(f){
 requireBG(fernInputBG(f),'This test belongs to the two-sensor Fern example.')
 const a=stateBG(f),d=targetBG(f)?.proposal||f.d
 if(!currentStressBG(f))a.stress=testShiftBG(d)
 const cells=a.stress.cells
 const worst=cells.reduce((best,q,i)=>q.count<cells[best].count?i:best,0)
 a.showStress=true
 stressPickBG(f,worst)
}
function stressPickBG(f,i){
 const a=stateBG(f),report=currentStressBG(f),d=targetBG(f)?.proposal||f.d
 requireBG(report&&report.cells[i],'Select a tested timing pair.')
 const item=report.cells[i],target=shiftedInputBG(item.start,item.end)
 const points=simulationF(d,400,(lane,j)=>target.rows[j].input[lane],report.corners[item.selected],true)
 const errors=[]
 for(const [j,p] of points.entries())if(+p.on!==target.rows[j].want)errors.push(j)
 report.active={i,target,points,errors}
 a.window=51;a.scope='logic'
 setAtF(f,errors[0]??target.rise/10-1);a.anchor=f.at
}
function shiftedPlotBG(f){
 const a=stateBG(f)
 return a.tab==='test'&&a.showStress&&f.page==='bench'?currentStressBG(f)?.active:null
}
function stressAdvanceBG(f){
 const trial=shiftedPlotBG(f)
 requireBG(trial,'Choose a timing test first.')
 const events=trial.errors.length>1?trial.errors:[trial.target.rise/10-1,trial.target.fall/10-1]
 setAtF(f,events.find(j=>j>f.at)??events[0]);stateBG(f).anchor=f.at
}
function stressCsvBG(f){
 const q=currentStressBG(f)
 requireBG(q,'Run the separate timing check first.')
 return [q.columns,...q.rows].map(v=>v.join(',')).join('\n')+'\n'
}
function drawStressBG(g,f,x,y,w,h){
 const t=inkBG,v=currentStressBG(f),a=stateBG(f),trial=v.active,cell=v.cells[trial.i]
 const mobile=w<430,left=x+(mobile?12:20),wide=w-2*(left-x),label=targetBG(f)?.proposal?'Proposed values':'Current values'
 g.label(left,y+27,'Timing variation',mobile?17:20,t.ink,600)
 g.label(left+wide,y+26,label,12.5,t.quiet,500,'end')
 const line=v.exact+'/'+v.total+' exact   ·   '+v.within+' within 10 ms'
 g.label(left,y+53,line,mobile?13:14,t.ink,550)
 g.label(left,y+77,'Exact runs out of 17 for each input pair',13,t.quiet)
 const top=y+111,span=Math.min((wide-39)/5,99),rowH=clip((h-203)/5,28,44),start=left+39
 const code=n=>n>0?'+'+n:String(n)
 for(const [i,v] of endsBG.entries())g.mid(start+span*(i+.5),top-13,code(v),12,t.quiet,500,true)
 for(const [i,v] of startsBG.entries())g.label(start-6,top+rowH*(i+.5)+4,code(v),12,t.quiet,500,'end',true)
 for(const [index,item] of v.cells.entries()){
    const u=start+span*(index%5),z=top+rowH*Math.floor(index/5),active=index===trial.i
    g.rect(u+2,z+2,span-4,rowH-4,active?t.deep:item.count===17?'#d1eee5':item.count>=10?'#dce6fa':'#ffead0',5)
    g.mid(u+span/2,z+rowH/2,item.count,14,active?'white':t.ink,600,true)
    g.hit(u,z,span,rowH,'bg:stress-example:'+index,'B starts '+item.start+' ms and ends '+item.end+' ms relative to A. '+item.count+' exact runs.')
    g.buttons.at(-1).pressed=active
 }
 const end=top+rowH*5+21
 g.label(left,end,'Rows vary start. Columns vary end. Units in ms.',mobile?11.5:13,t.quiet)
 btnBG(g,left,end+11,wide*.50-2,39,'bg:stress-close','Back','leftF','white')
 btnBG(g,left+wide*.5+3,end+11,wide*.50-3,39,'bg:grab:stress','Save CSV','exportBG','white')
}
function shiftPanelBG(g,f,x,y,w){
 const t=inkBG,report=currentStressBG(f),trial=report.active,q=report.cells[trial.i]
 const corner=report.corners[q.selected]
 const values=p=>(p[0]===1?'+1':p[0]===-1?'−1':'0')+'% / '+(p[1]===1?'+10':p[1]===-1?'−10':'0')+'%'
 y=panelTitleBG(g,x,y,w,'Separate test','clockF')
 y=panelNoteBG(g,x,y,w,'Both sensors must agree for 200 ms. Allow 20 ms to turn off. These 25 input patterns were left out of the search.',6)
 for(const [k,z] of [['B starts',q.start+' ms'],['B ends',q.end+' ms'],['A · R / C',values(corner[0])],['B · R / C',values(corner[1])]]){
    keyValueBG(g,x,y+16,w,k,z);y+=26
 }
 y=panelNoteBG(g,x,y+8,w,'Scope shows the setting with the most differences in this cell. '+trial.errors.length+' of 400 samples differ.',5)
 return panelButtonBG(g,x,y,w,'bg:stress-zoom',trial.errors.length>1?'Next difference':'Next target edge','nextG')
}
