// The registered camera path retains only optical scores and manual labels.
// It does not make a contact, identity or continuity decision from placement order.
function cameraCorners(corners,width,height){
 requireBG(corners.length===4&&width>0&&height>0,'Choose A1, A12, E12 and E1.')
 const a=table(8),b=zeros(8)
 const xy=[[0,0],[1,0],[1,1],[0,1]]
 let area=0
 corners.forEach(([x,y],i)=>{
    const [u,v]=xy[i]
    requireBG([x,y].every(finite)&&x>=0&&y>=0&&x<width&&y<height,'Corner is outside the image.')
    const c=corners[(i+1)%4],d=corners[(i+2)%4],cross=(c[0]-x)*(d[1]-c[1])-(c[1]-y)*(d[0]-c[0])
    requireBG(cross>100,'Choose the four corner holes clockwise, starting at A1.')
    area+=cross
    a[2*i].set([u,v,1,0,0,0,-x*u,-x*v]);a[2*i+1].set([0,0,0,u,v,1,-y*u,-y*v])
    b[2*i]=x;b[2*i+1]=y
 })
 let q=factor(a)(b)
 const map={}
 for(let k of sockets){
   const u=(column(k)-1)/11,v=rowOf(k)/4,den=q[6]*u+q[7]*v+1
   const x=(q[0]*u+q[1]*v+q[2])/den,y=(q[3]*u+q[4]*v+q[5])/den
   requireBG(finite(x)&&finite(y)&&Math.min(x,y,width-x,height-y)>=7,'Leave a border around the full grid.')
   map[k]=[Math.round(x),Math.round(y)]
 }
 for(let [i,k] of sockets.entries())for(const l of sockets.slice(0,i)){
   requireBG(Math.hypot(map[k][0]-map[l][0],map[k][1]-map[l][1])>=14,'Move closer. Adjacent holes need 14 pixels of separation.')
 }
 return map
}
function measurePixels(image,centers){
 const {data,width,height}=image
 const stride=data.length===width*height?1:4
 requireBG(data.length===width*height*stride,'Unexpected image format.')
 let patches=[]
 for(const key of sockets){
    const [x,y]=centers[key]
    const patch=[]
    for(let j=-3;j<=3;j++)for(let i=-3;i<=3;i++){
       requireBG(x+i>=0&&y+j>=0&&x+i<width&&y+j<height,'Camera registration changed.')
       const off=((y+j)*width+x+i)*stride
       patch.push(stride===1?data[off]:Math.round((data[off]*3+data[off+1]*6+data[off+2])/10))
    }
    patches.push(patch)
 }
 return patches
}
function cameraDelta(reference,current){
 requireBG(reference.length===60&&current.length===60,'A complete reference is required.')
 const differences=current.map((a,i)=>a.map((v,j)=>v-reference[i][j]))
 const bias=median(differences.map(p=>median(p)))
 requireBG(Math.abs(bias)<23,'Light or camera position changed. Capture an empty reference again.')
 return differences.map(p=>{
   const changes=p.map(v=>Math.abs(v-bias))
   const active=changes.filter(v=>v>=38).length
   return clip((active-1)/15,0,1)
 })
}
function startOptical(){
 return {corners:[],seq:0,revision:0,frames:[],transitions:[],mapping:{},running:false,stale:true}
}
function clearOptical(c,reason){
 c.frames=[];c.state=null;c.stale=true;c.selection=null;c.mapping={};c.plan=null;c.stable=null;c.message=reason
}
function cameraTick(c,scores,now){
 if(!Number.isSafeInteger(now)||now<0||!Array.isArray(scores)||scores.length!==60||!scores.every(x=>finite(x)&&x>=0&&x<=1)){
    clearOptical(c,'Invalid observation.');throw Error(c.message)
 }
 if(c.last!=null&&(now<=c.last||now-c.last>250))clearOptical(c,'Frame gap. Recheck each lead.')
 c.last=now
 const previous=c.state,seq=++c.seq
 c.frames=[...c.frames,{seq,ms:now,scores,revision:1}].slice(-3)
 if(c.frames.length<3)return false
 const next=snapshotD(c.frames,1)
 if(next.uncertain.length){
   for(const [k,h] of Object.entries(c.mapping))if(next.uncertain.includes(h)||!next.occupied[h])delete c.mapping[k]
   c.stale=true;c.plan=null;c.message='Waiting for stable holes. Unclear positions are marked in amber.'
   c.selection=null;c.state=next
   return true
 }
 if(Object.keys(next.occupied).length>36){
    clearOptical(c,'Too many changed sites. Remove obstructions and repeat registration.');return true
 }
 const prior=c.stable||{}
 const entered=Object.keys(next.occupied).filter(k=>!prior[k]),left=Object.keys(prior).filter(k=>!next.occupied[k])
 const changed=!previous||c.stale||entered.length||left.length
 c.stable=clone(next.occupied);c.stale=false;c.state=next
 if(!changed)return false
 c.revision++
 for(let [k,h] of Object.entries(c.mapping))if(!next.occupied[h])delete c.mapping[k]
 c.selection=entered.length===1?entered[0]:null
 c.message=entered.length||left.length?[entered.length?'Appeared '+entered.join(', '):'',left.length?'Removed '+left.join(', '):''].filter(Boolean).join('. '):Object.keys(next.occupied).length+' stable changes from empty.'
 c.transitions=[...c.transitions,{revision:c.revision,ms:now,seq,entered,left}].slice(-80)
 return true
}
function cameraRecord(s){
 const c=s.camera
 requireBG(c?.state&&!c.stale&&c.frames.length===3,'Wait for a stable camera reading.')
 const frames=c.frames.map(f=>({...f,revision:c.revision}))
 return {format:'BenchGuide-D-vision',revision:c.revision,frames,mapping:c.mapping,
    source:s.w.d.source,out:s.w.d.out,title:s.w.d.name,transitions:c.transitions,origin:c.replay?'synthetic':'camera'}
}
function inspectOptical(s,record){
 const d=parseBench(record.source,record.title||'Camera view',record.out)
 const w=makeProject(d),c=startOptical()
 requireBG(Number.isSafeInteger(record.revision)&&record.revision>=1,'Optical revision missing.')
 const q=snapshotD(record.frames,record.revision)
 requireBG(!q.uncertain.length&&Object.entries(record.mapping).every(([k,v])=>w.plan.keys.includes(k)&&q.occupied[v])&&new Set(Object.values(record.mapping)).size===Object.keys(record.mapping).length,'Lead labels do not match the image.')
 Object.assign(c,{revision:record.revision,frames:record.frames,state:q,stale:false,stable:q.occupied,mapping:clone(record.mapping),saved:true,replay:record.origin==='synthetic',message:'Recorded position changes. No contact information.'})
 enter(s,w);s.camera=c;visit(s,'camera')
}
function optMap(s,hole){
 const c=s.camera
 requireBG(c&&!c.stale&&c.state?.occupied?.[hole],'Choose a changed, stable hole.')
 c.selection=hole
}
function confirmLead(s){
 const c=s.camera,w=s.w
 const key=w.selected,h=c?.selection
 requireBG(!c?.saved&&c?.state&&!c.stale&&c.state.occupied[h]&&!c.state.uncertain.includes(h),'Choose a visible, unlabelled site.')
 requireBG(!Object.values(c.mapping).includes(h),'That hole already has a label.')
 const map={...c.mapping,[key]:h}
 let suggested,error=''
 try{suggested=adapt(w.d,map,w.plan)}
 catch(e){error='Possible misplacement at '+h+'. '+e.message}
 c.mapping=map;c.selection=null;c.revision++
 c.message=error||key+' marked at '+h+'. Electrical contact remains unknown.'
 c.plan=suggested
 const same=w.plan.keys.find(k=>!map[k]);if(same&&!error)selectLead(s,same)
}
function cameraPage(g,s,y){
 const m=s.margin,w=g.w-2*m,c=s.camera||startOptical(),n=w<900,side=n?w:356,left=n?w:w-side-15,x=n?m:m+left+15
 const t=sectionTitle(g,s,m,y,w,'Optical monitor','Register an empty 12 × 5 grid under a fixed camera. Only position changes are detected. Confirm lead names independently.',true)
 const h=clip(left*.53,235,430)
 card(g,m,t,left,h,D.dark,D.dark)
 const copy={...s,w:{...s.w,placed:c.mapping,plan:c.plan||s.w.plan,report:null,conflict:null},probes:false}
 if(!c.running){
   pill(g,m+14,t+12,c.saved?'Recorded positions':c.replay?'Synthetic camera':'Camera off',D.white,'#254452','camera')
   modelView(g,copy,m+6,t+37,left-12,h-68,'build')
   s.sceneRegion=copy.sceneRegion
   const count=Object.keys(c.state?.occupied||{}).length
   g.mid(m+left/2,t+h-17,count+' changed    /    '+Object.keys(c.mapping).length+' labelled',13,D.white,500,true)
 }else{
   s.cameraBox={x:m+7,y:t+7,w:left-14,h:h-14}
   g.hit(m+7,t+7,left-14,h-14,'mark-corner','Click corner centers clockwise beginning with A1')
 }
 let b=n?t+h+15:t,a=x+18,iw=side-36
 card(g,x,b,side,500)
 g.label(a,b+32,'Registration',17,D.ink,600)
 const note=c.running?(c.corners.length<4?'Select the center of '+['A1','A12','E12','E1'][c.corners.length]+' on the empty board.':c.reference?'Comparing with the empty board. A ring marks each registered site. Keep the camera still.':'Capture the empty board in steady light. Turn the LEDs off.'):'The camera is optional. It runs locally and the app keeps numeric scores. No image upload.'
 g.para(a,b+65,iw,note,14,20,D.quiet,4)
 act(g,a,b+150,iw,41,c.running?'camera-stop':'camera-start',c.running?'Stop camera':'Use camera','primary','camera')
 act(g,a,b+201,iw,39,c.running?'camera-blank':'camera-demo',c.running?'Capture empty reference':'Simulate an insertion',c.running&&c.corners.length!==4?'off':'normal',c.running?'checkD':'play')
 const msg=c.message||'Use a fixed view. Check all lead positions and exclude shadows.'
 g.para(a,b+270,iw,msg,14,19,c.stale?D.amber:D.ink,4)
 const k=s.w.selected
 act(g,a,b+353,iw,35,'confirm-lead','Label '+(c.selection||'hole')+' as '+k,c.selection&&!c.saved&&!c.stale?'mint':'off')
 act(g,a,b+395,iw,35,'file:camera','Save position data',c.state&&!c.stale?'link':'off','save')
 act(g,a,b+441,iw,41,'camera-twin','Open position snapshot',c.state&&!c.stale?'primary':'off','cube')
 const bottom=n?b+515:t+h+15
 const end=bottom+precision(g,copy,m,bottom,left)
 g.para(m+4,end+32,left-8,'Amber means the opening changed. Choose a changed hole to label it. Shadows, blocked holes and motion can give false readings.',13,19,D.quiet)
 const tt=n?end+99:b+515
 return Math.max(end+85,tt+partsList(g,copy,x,tt,side))
}
function positionSurvey(s){
 const record=cameraRecord(s),c=s.camera
 const bodies=s.w.plan.pieces.filter(p=>pinsOf(p).some(k=>c.mapping[k])).map(p=>({
   ref:p.ref,kind:p.kind,ends:pinsOf(p).map(k=>c.mapping[k]||null),value:null,orientation:true,
   revision:c.revision,source:'inspection'
 }))
 return {format:'BenchGuide-D-survey',source:record.source,title:record.title,out:record.out,raw:{
    fixture:'Unverified optical registration',origin:c.replay?'simulated':'external',positionOnly:true,
    frames:record.frames,bodies,revision:c.revision,load:{...defaultLoad},dt:50e-6,
    cold:null,pairs:null,contacts:{}}}
}
function overlayDots(s,vw,vh){
 const b=s.cameraBox,c=s.camera
 if(!b||!vw||!vh||!c.running)return ''
 const scale=Math.min(b.w/vw,b.h/vh),dx=(b.w-scale*vw)/2,dy=(b.h-scale*vh)/2
 const dots=(c.map&&c.corners.length===4?Object.entries(c.map):c.corners.map((point,i)=>[['A1','A12','E12','E1'][i],point])).map(([h,[x,y]])=>{
   const color=c.state?.uncertain.includes(h)?D.gold:c.state?.occupied[h]?D.aqua:'#f5ffff'
   return '<circle cx="'+(x*scale+dx)+'" cy="'+(y*scale+dy)+'" r="4" fill="none" stroke="#142a32" stroke-width="3"/><circle cx="'+(x*scale+dx)+'" cy="'+(y*scale+dy)+'" r="4" fill="none" stroke="'+color+'" stroke-width="1.7"/>'
 }).join('')
 return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 '+b.w+' '+b.h+'">'+dots+'</svg>'
}
