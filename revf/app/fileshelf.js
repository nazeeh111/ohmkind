// A shelf picture is the paused view. Reopening still requires fresh tests.
function shelfPictureF(g,x,y,w,d,r,channel,action,caption){
 const t=toneF,narrow=w<422,art=Math.min(242,Math.floor(w*.31)),h=art*.475
 const block=narrow?w:w-art-20,left=narrow?x:x+art+20
 const n=wrap(d.name,block-36,17,true).length,k=wrap(promiseF(d),block-32,14).length
 const size=narrow?Math.min(w,465):art
 const rowH=16+n*22+k*20+28+(narrow?size*.475+9:0)
 const high=Math.max(h+12,rowH)
 const moveY=narrow?y:y+(high-h)/2
 sceneF(g,d,r,narrow?x+(w-size)/2:x,moveY,size,size*.475,channel)
 let top=narrow?moveY+size*.475+7:y+5
 g.para(left,top+19,block-34,d.name,17,22,t.ink,n+1,600)
 top+=n*22
 g.para(left,top+16,block-30,promiseF(d),14,20,t.muted,k+1)
 top+=k*20+6
 g.label(left,top+16,caption,13,t.teal,550)
 g.icon('nextF',x+w-12,narrow?top+7:y+high/2,18,t.muted)
 g.hit(x,y,w,high,action,'Open '+d.name+'. '+caption+'. '+promiseF(d),9)
 return y+high
}
function boardThumbnailF(g,d,b,x,y,w){
 const h=clip(w*.54,190,247),old=g.buttons.length
 drawBoardF(g,b,{view:{tilt:45,yaw:-28},face:'3d',layer:'both',exploded:false,ref:'',d},x,y,w,h)
 g.buttons.length=old
 g.hit(x,y,w,h,'f-page:card','Inspect the passive card in 3D',11)
 return y+h+9
}
function planPreviewF(g,u,x,y,w){
 const h=clip(w*.48,190,334),b=g.buttons.length
 const draft={...u,w:{...u.w,placed:{}},view:{tilt:55,yaw:-14,zoom:1.03},mark:null,asBuilt:false,explode:false,probes:false,ohmPractice:true}
 g.rect(x,y,w,h,'#e7eeea',12)
 modelView(g,draft,x+3,y+3,w-6,h-6,'design')
 g.buttons.length=b
 return teeF(g,x,y+h+7,w,'Planned pin layout. The positions shown here do not count as observed connections.',14,450,toneF.muted,5)+1
}
const sampleDesignsF='@@EXAMPLES@@'
function openExampleF(s,k){
 const f=s.e.product
 requireBG(f.page==='open'&&['passive','ladder','scope'].includes(k),'Choose a sample on the Open page.')
 const scope=k==='scope'
 f.filename=scope?'before.json':sampleDesignsF[k].name
 f.text=scope?JSON.stringify(recordingsE.before):sampleDesignsF[k].content
 f.node='';f.offer=null
 consumeF(s)
}
function exampleFilesF(g,x,y,w){
 y=titleBarF(g,x,y,w,'Try a sample file')
 for(const [id,title,body,icon] of [
   ['passive','A filter from LTspice','Read an .asc drawing and try its parts on an input.','schematicF'],
   ['ladder','Two stages in SPICE','Follow a filter with two resistors and two capacitors.','pathK'],
   ['scope','A failed AD2 check','Find the simulated fault a DC check misses.','scope']])
    y=listChoiceF(g,x,y,w,'f-file:'+id,title,body,icon)
 return y
}
function variantViewF(g,x,y,w,current,next){
 const t=toneF,space=w<450?8:17,ww=(w-space)/2
 if(ww<185)return y
 const scenes=[current,next]
 // On a rule change, display a combination where the two versions disagree.
 const related=current.lanes.length===next.lanes.length&&current.lanes.every((l,i)=>l.id===next.lanes[i].id&&l.trip===next.lanes[i].trip)
 const opposite=related?Array.from({length:1<<current.lanes.length},(_,i)=>i).find(i=>exampleRuleF(current,i)!==exampleRuleF(next,i)):undefined
 const drive=opposite==null?null:exampleLevelsF(current,opposite)
 if(!drive&&current.output===next.output&&current.lanes[0].id===next.lanes[0].id)return y
 for(let i=0;i<2;i++){
   const d=scenes[i],row=drive?lessonSampleF(d,drive):thumbnailF(d)
   const a=x+i*(ww+space)
   g.label(a,y+17,i?'Proposed':'Current',15,t.ink,600)
   g.label(a+ww,y+17,currentlyF(d,row),13,t.muted,540,'end')
   sceneF(g,d,row,a,y+29,ww,ww*.475)
 }
 y+=29+ww*.475+8
 return teeF(g,x,y,w,drive?'After settling at '+drive.map((v,i)=>inputsF[current.lanes[i].id].short+' '+unitF(current.lanes[i],v)).join(' and ')+'.':'Each illustration shows its own example input.',14,440,t.muted,4)+8
}
