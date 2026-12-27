// Keep native buttons mounted while a scene plays. Replacing the focused node
// between pointerdown and click can silently swallow the pause action.
function frameUpdateE(s,view,root,imageBox,controls,reader){
 if(s.reader||view.fields.length)return null
 const next=renderE(s,root.clientWidth)
 if(view.w!==next.w||view.h!==next.h||view.buttons.length!==next.buttons.length)return null
 for(let i=0;i<next.buttons.length;i++){
    const b=next.buttons[i],old=view.buttons[i]
    if(b.id!==old.id||['x','y','w','h'].some(k=>b[k]!==old[k]))return null
 }
 for(const node of controls.children){
    const id=node.dataset?.key
    if(!['cursor','e-play','e-menu:moment'].includes(id))continue
    const item=next.buttons.filter(b=>b.id===id)[Number(node.dataset.idx)]
    if(!item)continue
    node.title=item.label
    node.setAttribute('aria-label',item.label)
    if(id==='cursor'){
       node.setAttribute('aria-valuenow',String(Math.round(s.cursor*(s.count-1))))
       node.setAttribute('aria-valuetext',s.cursorText)
    }
 }
 imageBox.innerHTML=next.svg
 if(!liveE(s))reader.innerHTML=a11yE(s,next)
 return next
}
// The Studio and labs share a responsive viewport, never a cursor or camera position.
const viewNamesE=['cursor','count','cursorText','view','explode','scopeRegion','gridRegion','valueRegion','sceneRegion','cameraBox','margin']
function holdViewE(s){
 if(!s.e.savedView)s.e.savedView=Object.fromEntries(viewNamesE.map(k=>[k,s[k]]))
}
function restoreViewE(s){
 if(!s.e.savedView)return
 Object.assign(s,s.e.savedView)
 s.e.savedView=null
}
function fileReadE(s,bytes,name){
 if(s.e.menu==='bench'){
   addSurveyE(s,decodeInput(bytes,name))
   return
 }
 if(s.e.menu!=='open')return
 s.e.input=decodeInput(bytes,name);s.e.filename=name;s.e.node='';s.alert=''
 s.note='Loaded '+name.slice(0,64)+'. Choose Open to check it.'
}
