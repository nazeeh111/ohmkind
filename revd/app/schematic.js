// A small schematic editor. Wire endpoints and explicit junctions connect, crossings alone do not.
const TOOLS=[['V','Source'],['R','Resistor'],['C','Capacitor'],['L','Inductor'],['W','Wire'],['G','Ground'],['P','Output'],['X','Erase']]
const defaults={V:'1',R:'10k',C:'100n',L:'10m'}
const modelGrid=()=>({name:'Untitled circuit',pieces:[],ground:null,out:null})
function checkDot(k){return Number.isInteger(k)&&k>=0&&k<77}
function xyDot(k){return [k%11,Math.floor(k/11)]}
const ptDot=(x,y)=>x+11*y
function containsDot(a,b,k){
 const [x1,y1]=xyDot(a),[x2,y2]=xyDot(b),[x,y]=xyDot(k)
 return (x1-x)*(y2-y)===(y1-y)*(x2-x)&&(x-x1)*(x-x2)<=0&&(y-y1)*(y-y2)<=0
}
function compileGrid(doc){
 requireBG(doc&&Array.isArray(doc.pieces)&&doc.pieces.length>0&&doc.pieces.length<=42,'Add a source and at least one component.')
 requireBG(checkDot(doc.ground)&&checkDot(doc.out),'Mark the return with Ground, then mark the Output.')
 const uf=unionFind(),points=new Set([doc.ground,doc.out]),edges=[]
 for(let p of doc.pieces){
    requireBG(p&&['V','R','C','L','W'].includes(p.kind)&&checkDot(p.a)&&checkDot(p.b)&&p.a!==p.b,'Invalid connection in the drawing.')
    points.add(p.a);points.add(p.b)
    if(p.kind==='W')uf.link(p.a,p.b)
    else{
       requireBG(p.ref&&p.ref[0]===p.kind&&finite(p.value)&&p.value>0,'Use a positive component value.')
       edges.push(p)
    }
 }
 for(let p of doc.pieces.filter(q=>q.kind==='W'))for(let q of points)if(containsDot(p.a,p.b,q))uf.link(p.a,q)
 requireBG(edges.filter(p=>p.kind==='V').length===1,'Place a single DC input, starting at its positive terminal.')
 const src=edges.find(p=>p.kind==='V')
 const na=uf.find(src.a),ng=uf.find(doc.ground),no=uf.find(doc.out)
 requireBG(na!==ng&&uf.find(src.b)===ng,'The minus end of the source must share Ground. Keep plus and minus separate.')
 requireBG(no!==ng&&no!==na,'Choose an output distinct from the source and ground.')
 const label=k=>{const v=uf.find(k);return v===na?'in':v===ng?'0':v===no?'out':'n'+v}
 const counts={}
 const parts=edges.map(p=>{
   const nets=[label(p.a),label(p.b)]
   for(let n of nets)counts[n]=(counts[n]||0)+1
   return {ref:p.ref,kind:p.kind,nets,value:p.value,polar:p.kind==='V'||p.polar===true}
 })
 requireBG(counts.out&&Object.values(counts).every(v=>v>=2),'Every node needs two component leads. Check for a gap or an unconnected output.')
 const d=parseBench(writeDesign(parts),String(doc.name||'My circuit').slice(0,44),'out')
 planLayout(d);prediction(d)
 return d
}
function exampleGrid(){
 return {name:'My filter',pieces:[
   {kind:'V',ref:'V1',a:ptDot(2,1),b:ptDot(2,5),value:1},
   {kind:'R',ref:'R1',a:ptDot(2,1),b:ptDot(8,1),value:1e4},
   {kind:'C',ref:'C1',a:ptDot(8,1),b:ptDot(8,5),value:1e-7,polar:false},
   {kind:'W',ref:'W1',a:ptDot(8,5),b:ptDot(2,5)}],ground:ptDot(2,5),out:ptDot(8,1)}
}
function startGrid(s,doc=modelGrid()){
 s.edit={doc:clone(doc),tool:'V',first:null,value:'1',undo:[],focus:ptDot(2,1),polar:false}
 s.editName=s.edit.doc.name;visit(s,'draw')
}
function gridClick(s,dot){
 const e=s.edit,{tool,doc}=e
 requireBG(checkDot(dot),'Choose a grid intersection.')
 e.focus=dot
 const checkpoint=()=>{e.undo=[...e.undo.slice(-39),clone(doc)]}
 if(tool==='P'||tool==='G'){checkpoint();doc[tool==='P'?'out':'ground']=dot;return}
 if(tool==='X'){
    checkpoint()
    if(doc.out===dot)doc.out=null
    else if(doc.ground===dot)doc.ground=null
    else{
       const i=doc.pieces.findLastIndex(p=>p.a===dot||p.b===dot)
       requireBG(i>=0,'Choose one end of a component to remove it.')
       doc.pieces.splice(i,1)
    }
    return
 }
 if(e.first==null){e.first=dot;return}
 if(e.first===dot){e.first=null;return}
 requireBG(doc.pieces.length<42,'This drawing is full.')
 const a=e.first,b=dot
 requireBG(!doc.pieces.some(p=>p.a===a&&p.b===b||p.a===b&&p.b===a),'Those two points are already joined. Add a parallel branch using wires.')
 if(tool!=='W')requireBG(Math.hypot(...xyDot(a).map((t,j)=>t-xyDot(b)[j]))>=2,'Allow two grid spaces for a part body.')
 let n=1
 while(doc.pieces.some(p=>p.ref===tool+n))n++
 const p={ref:tool+n,kind:tool,a,b}
 if(tool!=='W'){
    p.value=scalar(e.value)
    requireBG(p.value>0&&finite(p.value)&&(tool!=='V'||p.value<=3),'Use a positive value. Simulated sources are limited to 3 V.')
    if(tool==='C')p.polar=e.polar
 }
 checkpoint();doc.pieces.push(p);e.first=null
}
function drawingSurface(g,doc,x,y,w,h,options={}){
 const preview=options.preview,dx=(w-36)/10,dy=(h-56)/6,xx=x+18,yy=y+26
 const pt=k=>[xx+dx*xyDot(k)[0],yy+dy*xyDot(k)[1]]
 const terminals=new Set()
 if(!preview){
    for(let j=0;j<7;j++)for(let i=0;i<11;i++){
       let k=ptDot(i,j),[a,b]=pt(k)
       g.circle(a,b,options.first===k?6:2.4,options.first===k?D.orange:'#91a6a8')
    }
 }
 for(let p of doc.pieces){
    terminals.add(p.a);terminals.add(p.b)
    const [u,v]=pt(p.a),[a,b]=pt(p.b),col=p.ref===options.focus?D.accent:'#3e565d'
    g.line(u,v,a,b,col,p.kind==='W'?1.7:2)
    if(p.kind!=='W'){
       const cx=(u+a)/2,cy=(v+b)/2,t=Math.atan2(b-v,a-u)*180/pi
       symbol(g,p,cx,cy,t,Math.min(1,Math.hypot(a-u,b-v)/76),col)
       const vertical=Math.abs(v-b)>Math.abs(u-a)
       const tx=vertical?cx+(cx>x+w*.62?-23:23):cx,ty=vertical?cy-2:cy-17
       const side=vertical?(tx<cx?'end':'start'):'middle'
       g.label(tx,ty,ellipsis(p.ref+' '+partValue(p),Math.max(56,2*dx),12),12,col,600,side)
       if(preview)g.hit(cx-18,cy-15,36,30,'part:'+p.ref,'Select '+p.ref)
    }
 }
 for(let k of terminals){let [a,b]=pt(k);g.circle(a,b,3.7,D.accent)}
 if(doc.ground!=null){
    const [u,v]=pt(doc.ground)
    g.path('M'+u+' '+v+'v7m-8 0h16m-13 4h10m-7 4h4',D.ink,2)
 }
 if(doc.out!=null){
    const [u,v]=pt(doc.out)
    g.circle(u,v,7,'none',D.orange,2)
    g.mid(u,v-15,'OUT',11,D.amber,600,true)
 }
 if(!preview&&options.first!=null){
    const [u,v]=pt(options.first);g.circle(u,v,10,'none',D.orange,1.6)
 }
 if(!preview){
    if(options.focus!=null){const [fx,fy]=pt(options.focus);g.rect(fx-9,fy-9,18,18,'none',4,D.navy,1.6)}
    g.hit(x,y,w,h,'drawing-grid','Circuit editor. Arrow keys move. Enter selects an endpoint.')
 }
 return {xx,yy,dx,dy}
}
function editorPage(g,s,y){
 const m=s.margin,w=g.w-2*m,n=w<860,left=n?w:w-344,x=n?m:m+left+16,side=n?w:328
 const t=sectionTitle(g,s,m,y,w,'Edit circuit','Edit values and connections as text, or use the drawing grid to make a new circuit.',true)
 card(g,m,t,left,493)
 g.label(m+20,t+34,'SPICE netlist',17,D.ink,600)
 fieldD(g,m+18,t+52,left-36,232,'deck','Editable circuit netlist',s.deck,'textarea')
 g.label(m+18,t+313,'Project name',13,D.quiet,550)
 fieldD(g,m+18,t+324,left-36,41,'editTitle','Project name',s.editTitle)
 g.label(m+18,t+393,'Output node',13,D.quiet,550)
 fieldD(g,m+18,t+406,left-189,42,'editOut','Output net',s.editOut)
 act(g,m+left-161,t+406,143,42,'apply-editor','Check & open','primary')
 const top=n?t+509:t
 card(g,x,top,side,493)
 g.label(x+20,top+34,'Start visually',17,D.ink,600)
 const ex=s.drawing||exampleGrid()
 drawingSurface(g,ex,x+12,top+49,side-24,143,{preview:true})
 // This is the preview of a drawing, not an active editor.
 g.buttons=g.buttons.filter(b=>!b.id.startsWith('part:'))
 act(g,x+18,top+205,side-36,41,s.drawing?'draw-current':'draw-example',s.drawing?'Continue drawing':'Edit sample drawing','mint','edit')
 act(g,x+18,top+256,side-36,41,'draw-new','Blank canvas','normal','new')
 divider(g,x+18,top+321,side-36)
 g.para(x+18,top+350,side-36,'Each line names a part, the nodes it connects and its value. Use node 0 for ground. R1 in out 10k connects a 10 kΩ resistor between in and out.',14,21,D.quiet,6)
 act(g,x+18,top+436,side-36,38,'file:netlist','Export current design','link','save')
 return top+493
}
function drawPage(g,s,y){
 const m=s.margin,w=g.w-2*m,e=s.edit
 const start=sectionTitle(g,s,m,y,w,'Draw a circuit','Choose a part, then select its two endpoints. Make a junction by ending a wire on another wire.',true)
 const cols=w<630?4:8,bw=(w-(cols-1)*7)/cols
 TOOLS.forEach(([k,title],i)=>act(g,m+(i%cols)*(bw+7),start+43*Math.floor(i/cols),bw,36,'draw-tool:'+k,w<365&&i<5?k:title,k===e.tool?'primary':'normal'))
 let t=start+43*(8/cols)+5
 const mini=w<550
 const val=Object.hasOwn(defaults,e.tool)
 if(val){
   fieldD(g,m,t,Math.min(w*.45,182),40,'drawVal','Component value',e.value)
   const dx=m+Math.min(w*.45,182)+9
   if(e.tool==='C')act(g,dx,t,Math.min(w*.46,180),40,'draw-polar',e.polar?'Polarized':'Nonpolar','mint','switch')
   else g.label(dx,t+25,UNITS[e.tool]+'   ·   '+(e.tool==='V'?'Positive end first':'Either end first'),13,D.quiet,500)
   t+=54
 }
 const body=clip(w*.42,272,426)
 card(g,m,t,w,body)
 s.gridRegion=drawingSurface(g,e.doc,m+10,t+8,w-20,body-16,e)
 let below=t+body+12
 g.label(m,below+22,ellipsis(e.first==null?'Select a point':'Select the other end',mini?w-152:280,14,true),14,D.accent,600)
 act(g,m+w-139,below,66,36,'draw-undo','Undo',e.undo.length||e.first!=null?'normal':'off')
 act(g,m+w-66,below,66,36,'draw-clear','Clear','normal')
 below+=48
 fieldD(g,m,below,mini?w:w-209,43,'drawName','Drawing name',s.editName)
 act(g,mini?m:m+w-196,below+(mini?55:0),mini?w:196,43,'draw-apply','Simulate drawing','primary','play')
 below+=mini?116:62
 const out=e.doc.out==null?'Output needed':'Output set',ret=e.doc.ground==null?'Ground needed':'Ground set'
 return g.para(m,below+8,w,e.doc.pieces.length+' parts and wires   /   '+ret+'   /   '+out+'. Crossings alone do not connect. Select a junction to mark ground or output.',13,20,D.quiet)+8
}
