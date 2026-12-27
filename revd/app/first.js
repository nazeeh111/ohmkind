// Optional beginner lesson. Each button uses the real edit, inspection or repair action.
// The lesson advances by inspecting the resulting state. Normal controls remain available.
function startFirst(s){
 requireBG(!s.live,'Disconnect the lamp guide to start this simulated lesson.')
 const q=projectD('passive')
 enter(s,q,'passive')
 selectPart(s,'C1');s.cursor=.2;s.hz=100;s.window=1;s.stepBase=null;s.baseline=clone(q.d)
 s.tutorial={phase:0,misses:0};s.asBuilt=false
}
function coachingD(s){
 const q=s.w,lesson=s.tutorial
 if(!lesson)return null
 if(!['studio','build','test','sweep','evidence','history'].includes(s.page))return null
 const k=q.report?.finding
 if(lesson.phase===0){
    const v=q.d.parts.find(p=>p.ref==='C1')?.value
    if(v>9e-7&&v<1.1e-6)return [2,'Watch the two curves','The dashed line is the original. The larger capacitor takes ten times as long to charge. Restore 100 nF for the build.','Restore & build','restore']
    return [1,'Change one part','C1 stores charge. Select C1 and drag its slider to 1 µF, or use the shortcut here. Watch the green output.','Try 1 µF','slower']
 }
 if(lesson.phase===1){
   if(q.conflict)return [3,'Follow the socket cue','This position changes a connection. Align the highlighted lead with its suggested strip.','Correct position','correct']
   if(pending(q).length)return [3,'Place the six leads','Place one end at a time with the socket map. A–E on the same number share copper. You can also fill the simulated layout.','Fill practice board','place']
   if(k==='healthy')return [4,'The reference build passes','Now try a hidden value change. Watch which signal checks fail and which one still passes.','Introduce fault','inject']
   return [3,'Probe the practice board','All six ends are in place. Inspect the contact readings, the wiring and the simulated signals.','Check build','inspect']
 }
 if(q.trace?.accepted)return [7,'Repair verified','The original failure and all functional checks passed again. Review the revisions or finish the lesson.','Finish lesson','finish']
 if(!q.report&&q.stage==='recheck')return [6,'Test the repair','The component changed, so the old measurements expired. Recheck the fault and all the other signals.','Repeat all checks','inspect']
 if(k==='capacitance'){
   if(s.page==='sweep')return [5,'Read the capacitor','The combined circuit and the individual capacitor have different impedances. Compare the part estimate to the 100 nF design.','Choose replacement','replace']
   if(s.repair)return [6,'Choose the matching value','Select the capacitor that matches the design, then fit your selection. You can try a wrong part and recheck it.','Fit selected value','fit',!s.choice]
   if(q.trace&&!q.trace.accepted)return [6,'This part still misses','The repeated check is still outside tolerance. Try another replacement and verify it again.','Try again','replace']
   return [5,'Why does DC pass?','A fully charged capacitor can hide a wrong value at DC. Look at the rise time, then try the simulated part tester.','Test C1 in place','measure']
 }
 return [5,'Review the evidence','Complete the simulated inspection to check which part is out of tolerance.','Inspect','inspect']
}
function coachPanel(g,s,y){
 const data=coachingD(s)
 if(!data)return y
 const [stage,title,copy,label,id,off]=data,m=s.margin,w=g.w-2*m,n=w<780
 const tx=m+16,iw=n?w-32:w-301
 const bodyY=y+(n?78:56),titleX=n?tx:tx+70
 const lines=wrap(copy,iw-4,14).length
 const h=(n?140:74)+lines*19
 card(g,m,y,w,h,'#e6f4ee','#b9dace',12)
 pill(g,tx,y+13,stage+' / 7',D.white,D.accent)
 g.label(titleX,y+(n?55:32),ellipsis(title,n?w-36:iw-67,17,true),17,D.ink,600)
 g.para(tx,bodyY,iw,copy,14,19,D.ink)
 act(g,m+w-43,y+10,34,33,'first-end','','link','close','','Leave the first lab')
 act(g,n?tx:m+w-254,n?y+h-58:y+h/2-21,n?w-32:201,42,'first:'+id,label,off?'off':'primary','','arrow')
 return y+h+12
}
function firstAction(s,id){
 const lesson=s.tutorial
 requireBG(lesson&&coachingD(s)?.[4]===id,'Refresh the current lesson first.')
 const act=k=>{handle(s,k);requireBG(!s.alert,s.alert)}
 switch(id){
 case 'slower':changePart(s,'C1',1e-6);selectPart(s,'C1');s.mode='step';visit(s,'studio');break
 case 'restore':
   changePart(s,'C1',1e-7);s.baseline=null;s.stepBase=null;lesson.phase=1;selectPart(s,'C1');visit(s,'build');break
 case 'place':act('assemble');break
 case 'correct':act('correct');break
 case 'inspect':act('inspect');break
 case 'inject':act('fault:capacitance');lesson.phase=2;s.tutorial=lesson;break
 case 'measure':selectPart(s,'C1');act('measure');break
 case 'replace':visit(s,'test');act('repair');break
 case 'fit':requireBG(s.choice,'Choose a replacement first.');act('repair-do');break
 case 'finish':s.tutorial=null;s.finishedLab=true;visit(s,'history');s.note='First lab complete. Download your notebook or try a mystery case.';break
 }
}
