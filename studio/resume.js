// Portable single-design working state. The only authority retained by a save
// is the proposed design. Rebuild, check and remeasure for a new session.
const resumeVersionBG='BenchGuide-workspace-1'
function saveDeskBG(f){
 const a=stateBG(f)
 const document={
   format:resumeVersionBG,design:snapshotProjectF(rememberF(f)),
   workspace:{tab:a.tab,scene:a.scene,labels:a.labels,scope:a.scope,window:a.window,caseGap:a.caseGap,
       buildView:a.buildView,view:{yaw:f.view.yaw,tilt:f.view.tilt,zoom:f.view.zoom}}
 }
 // A stress trial is explanatory and never exported as the observed drive.
 if(a.showStress&&a.beforeStress!=null)document.design.at=a.beforeStress
 const body=JSON.stringify(document,null,2)+'\n'
 requireBG(new TextEncoder().encode(body).length<=8e6,'Use a shorter input or save just the circuit.')
 openDeskBG(JSON.parse(body))
 return {filename:'benchguide-workspace.json',mime:'application/json',body}
}
function openDeskBG(saved){
 checkKeysF(saved,['format','design','workspace'],'workspace file')
 requireBG(saved.format===resumeVersionBG,'Choose a BenchGuide workspace file.')
 const v=saved.workspace
 checkKeysF(v,['tab','scene','labels','scope','window','caseGap','buildView','view'],'workspace view')
 checkKeysF(v.view,['yaw','tilt','zoom'],'view angle')
 const {yaw,tilt,zoom}=v.view
 requireBG([yaw,tilt,zoom].every(finite)&&Math.abs(yaw)<=360&&tilt>=19&&tilt<=90&&zoom>=.55&&zoom<=2.8,'The saved camera is out of range.')
 requireBG(tabsBG.some(([id])=>v.tab===id)&&['assembled','case','exploded','copper','front','back'].includes(v.scene)
    &&typeof v.labels==='boolean'&&['analog','logic'].includes(v.scope)&&[0,51].includes(v.window)&&[1,2].includes(v.caseGap)
    &&['plan','holes'].includes(v.buildView),'Choose a valid saved view.')
 const f=rebuildProjectF(saved.design)
 requireBG(partBG(f).i===f.lane,'The saved selection and input do not match.')
 f.view={yaw,tilt,zoom}
 const a=stateBG(f)
 for(const key of ['tab','scene','labels','scope','window','caseGap','buildView'])a[key]=v[key]
 a.resume=true
 return f
}
function restoreOfferBG(f,obj){
 const active=openDeskBG(obj)
 f.offer={type:'shelf',projects:[active]}
 goF(f,'load')
}
