// Explicit, portable save. Only input data and plans travel in this file.
// Build fresh workspaces on review. No DOM, connected device or verdict survives.
const folderVersionF='Ohmkind-shelf-1'
function snapshotPracticeF(entry){
 if(!entry)return null
 const q=currentE(entry.u).s.w
 return {surface:q.surface||'guide',variant:q.variant,plan:copyF(q.plan.map),placed:copyF(q.placed),pin:q.selected}
}
function snapshotManualF(m){
 if(!m)return null
 const edges=m.edges||[{at:50,drive:m.after}]
 return {before:m.before,edges,angle:m.angle??null,...(edges[0].at<50?{early:true}:{})}
}
function snapshotProjectF(p){
 return {project:p.doc,lane:p.lane,ref:p.ref,at:p.at,mode:p.mode,inside:!!p.inside,states:p.states,prior:p.start??null,
         manual:snapshotManualF(p.manual),csv:p.csv?.text??null,practice:p.doc.device.lanes.map((_,i)=>snapshotPracticeF(p.boards?.[i]))}
}
function shelfFileF(f){
 const projects=[snapshotProjectF(rememberF(f)),...f.scratch.slice().reverse().map(snapshotProjectF)]
 const obj={format:folderVersionF,projects}
 const body=JSON.stringify(obj,null,2)+'\n'
 requireBG(new TextEncoder().encode(body).length<=8e6,'These inputs exceed 8 MB. Save each editable project separately.')
 // Read our own document before offering a download.
 reviewFolderF(JSON.parse(body))
 return {filename:'ohmkind-shelf.json',mime:'application/json',body}
}
function rebuildDriveF(record,lanes){
 if(record===null)return null
 const early=record?.early===true
 checkKeysF(record,early?['before','edges','angle','early']:['before','edges','angle'],'manual signal')
 const levels=v=>Array.isArray(v)&&v.length===lanes&&v.every(n=>finite(n)&&n>=0&&n<=1)
 requireBG(levels(record.before)&&Array.isArray(record.edges)&&record.edges.length>=1&&record.edges.length<=(early?399:350)&&
       (record.angle===null||finite(record.angle)&&record.angle>=0&&record.angle<1),'Invalid starting signal.')
 let previous=early?0:49
 for(let p of record.edges){
    checkKeysF(p,['at','drive'],'signal step')
    requireBG(integerF(p.at,previous+1,399)&&levels(p.drive),'Signal steps must advance and stay within the simulated range.')
    previous=p.at
 }
 requireBG(early?record.edges[0].at<50:record.edges[0].at===50,'Check the first input time and starting condition.')
 return {...copyF(record),after:record.edges.at(-1).drive.slice()}
}
function rebuildPracticeF(f,i,state){
 if(state===null)return
 checkKeysF(state,['surface','variant','plan','placed','pin'],'practice layout')
 const u=practiceF(f),lab=currentE(u),initial=exportD(lab.s),w=lab.s.w
 const valid=v=>v&&typeof v==='object'&&!Array.isArray(v)&&Object.values(v).every(h=>typeof h==='string'&&sockets.includes(h))
 requireBG(['guide','mini'].includes(state.surface)&&valid(state.plan)&&valid(state.placed)&&w.plan.keys.includes(state.pin),'Choose a valid practice board and pin.')
 checkKeysF(state.plan,w.plan.keys,'planned holes')
 requireBG(provePlan(w.d,state.plan),'The saved holes no longer match the input circuit.')
 const clean=restoreD({...initial,surface:state.surface,variant:state.variant,selection:state.pin,placed:state.placed,plan:state.plan,
    revision:1,events:[],surveys:[],readOnly:false})
 requireBG(!clean.w.report&&!clean.w.observed?.length,'Practice observations must be repeated.')
 clean.ohmPractice=true
 lab.s=clean
}
function rebuildProjectF(entry){
 checkKeysF(entry,['project','lane','ref','at','mode','inside','states','prior','manual','csv','practice'],'saved view')
 const p=validateBookF(entry.project),f=makeWorkF(p.device),n=p.device.lanes.length
 const mask=x=>Array.isArray(x)&&x.length===n&&x.every(v=>[0,1].includes(v))
 requireBG(integerF(entry.at,0,399)&&integerF(entry.lane,0,n-1)&&refsF(p.device).includes(entry.ref)&&
    ['hands','sweep','pulse','custom','recorded'].includes(entry.mode)&&typeof entry.inside==='boolean'&&
    mask(entry.states)&&(entry.prior===null||mask(entry.prior)),'The saved device view is incomplete.')
 requireBG(Array.isArray(entry.practice)&&entry.practice.length===n,'One layout slot is required per sensor.')
 if(entry.csv!==null){
    const csv=parseDriveF(entry.csv,p.device)
    f.csv={...csv,label:'Restored sensor sequence',text:entry.csv}
 }
 requireBG(entry.mode!=='recorded'||f.csv,'The recorded signal is missing.')
 Object.assign(f,{rev:p.revision,past:p.history,note:p.note,pattern:p.pattern,states:entry.states.slice(),start:entry.prior?.slice(),
    ref:entry.ref,at:entry.at,mode:entry.mode,inside:entry.inside,manual:rebuildDriveF(entry.manual,n)})
 for(let i=0;i<n;i++){f.lane=i;rebuildPracticeF(f,i,entry.practice[i])}
 f.lane=entry.lane
 requireBG(traceForF(f).length===400&&!checkedF(f),'Incomplete replay.')
 return f
}
function reviewFolderF(obj){
 checkKeysF(obj,['format','projects'],'shelf file')
 requireBG(obj.format===folderVersionF&&Array.isArray(obj.projects)&&integerF(obj.projects.length,1,9),'A shelf file holds one to nine projects.')
 const projects=obj.projects.map(rebuildProjectF)
 return {type:'shelf',projects}
}
function defaultShelfF(f){
 return !f.scratch.length&&!f.past.length&&!f.checked&&!f.lesson&&!f.manual&&!f.boards?.some(Boolean)&&!f.csv&&
    f.at===155&&!f.inside&&f.mode==='hands'&&f.idea===presetsF[0][2]&&stampF(projectF(f))===stampF(projectF(makeWorkF()))
}
function importShelfF(s,which){
 const previous=s.e.product,offer=previous.offer
 requireBG(previous.page==='load'&&offer?.type==='shelf','Review a shelf file first.')
 const all=which==='all',i=all?0:Number(which),count=offer.projects.length
 requireBG(integerF(i,0,count-1)&&(all||String(i)===which),'Pick a project to open.')
 const current=rememberF(previous)
 const incoming=all?offer.projects.slice(1).reverse().map(rememberF):[]
 const prior=all&&count===9&&defaultShelfF(previous)?[]:[...previous.scratch,current]
 // Never silently throw away an existing project to import a whole shelf.
 requireBG(!all||prior.length+incoming.length<=8,'There is room for eight other projects. Open one copy at a time.')
 const next=offer.projects[i]
 next.scratch=[...prior,...incoming].slice(-8)
 next.epoch=previous.epoch+1
 s.e.product=next
 s.note='Restored a paused simulation. Run fresh checks. Practice observations were cleared.'
}
function folderPreviewF(g,f,z,y,projects){
 const n=projects.length,space=defaultShelfF(f)?9:8-f.scratch.length
 return splitF(g,z,y,(x,y,w)=>{
    y=titleBarF(g,x,y,w,'Open a project',n+' saved')
    for(let i=0;i<n;i++){
       const p=projects[i],r=pointNowF(p)
       y=shelfPictureF(g,x,y,w,p.d,r,p.lane,'f-resume:'+i,'Rev '+p.rev+' · '+timeF(r.ms))
       if(i<n-1)y=ruleLineF(g,x,y,w,7)
    }
    return y
 },(x,y,w)=>{
    y=titleBarF(g,x,y,w,'What comes back')
    y=teeF(g,x,y,w,'Your edits, notes, sensor sequences, playback position and practice placements. The latest project is first.',15,420,toneF.muted,6)+4
    if(n>1&&space>=n)y=actionButtonF(g,x,y,w,'f-resume:all','Open all '+n+' projects','main','folder')+10
    else if(n>1)y=teeF(g,x,y,w,'These projects would fill the shelf. Select one to reopen. The other copies stay in the file.',14,480,toneF.muted,8)+8
    y=noteF(g,x,y,w,'Repeat the checks','This save contains no inspection, calibration, physical measurements or approval. All outcomes are recalculated from the input data.')
    return y
 })
}
