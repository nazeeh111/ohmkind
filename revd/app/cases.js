const lessonBank=[
 ['Read a strip','In this board A5 through E5 share a conductor. B5 and B6 sit beside each other on separate conductors.','Which hole shares copper with B5?',['A6','D5','B4'],1,'The number identifies the strip. Pick an unused letter on that same number.','go:build'],
 ['Read a filter','A 10 kΩ resistor and a 100 nF capacitor take about 1 ms to reach 63% of the final voltage. This is one time constant.','What happens with 1 µF instead?',['Charges faster','Same speed','Charges more slowly'],2,'The time constant is R × C. A tenfold increase in capacitance takes ten times longer.','kit:passive'],
 ['Choose a probe','A measurement adds resistance and capacitance. A large source resistance and a long lead can alter fast signals.','Why put a buffer before the switches?',['Reduce input loading','Add power','Route a larger current'],0,'The buffer drives the switching and cable capacitance from its low-impedance output.','go:loading'],
 ['Observe a contact','A camera can see a leg at a socket. An independent measurement is needed to determine whether the electrical joint is sound.','A visible lead measures 12 Ω at the joint. What next?',['Assume it works','Increase the drive','Review and reseat cold'],2,'Keep sources disconnected. Confirm isolation and investigate the contact before collecting fresh evidence.','go:tour'],
 ['Build a controller','Two switching thresholds can prevent chatter. A virtual lamp turns on above 0.85 V and off below 0.65 V.','The lamp is on. Its input falls to 0.75 V. What happens?',['It stays on','It switches off','It flashes'],0,'Between the two levels the controller remembers its previous state. This behavior is called hysteresis.','go:program'],
 ['Know the limit','A meter across two unknown parallel resistors reports only a combined value. Many pairs produce the same result.','What can you conclude?',['Each is half the reading','The individual values are unknown','Both are faulty'],1,'You need independent information about a branch or an isolated measurement.','go:sweep']
]
function learnPage(g,s,y){
 const m=s.margin,w=g.w-2*m,n=w<846,left=n?w:320,x=n?m:m+left+16,wide=n?w:w-left-16
 const t=sectionTitle(g,s,m,y,w,'Learn by testing','Predict what will happen, check the result and try it in the same simulator.',true)
 const i=s.lesson||0,[title,body,question,answers,correct,explain,follow]=lessonBank[i]
 const a=m+17,iw=left-34
 card(g,m,t,left,449)
 g.label(a,t+33,'Lessons',17,D.ink,600)
 g.label(a+iw,t+33,(s.mastery||[]).length+' / '+lessonBank.length,13,D.quiet,500,'end',true)
 lessonBank.forEach(([t0],j)=>act(g,a,t+58+48*j,iw,41,'lesson:'+j,t0,i===j?'mint':'normal',s.mastery?.includes(j)?'checkD':'book'))
 segments(g,a,t+381,iw,[['basic','Beginner'],['tech','Technical']],s.technical?'tech':'basic','level',false,41)
 const b=n?t+464:t,ix=x+20,ww=wide-40
 const size=(txt,z=15,b=false)=>wrap(txt,ww-4,z,b).length
 const h=418+size(body)*22+size(question,16,true)*23+(s.answer!=null?size(explain,14)*20+66:0)
 card(g,x,b,wide,h)
 pill(g,ix,b+19,'Lesson '+(i+1))
 g.label(ix,b+83,ellipsis(title,ww,23,true),23,D.ink,600)
 let cy=g.para(ix,b+117,ww,body,15,22,D.quiet)
 cy=g.para(ix,cy+19,ww,question,16,23,D.ink,4,600)
 answers.forEach((v,j)=>act(g,ix,cy+9+j*49,ww,40,'answer:'+j,v,s.answer===j?correct===j?'mint':'hot':'normal',s.answer===j?correct===j?'check':'refresh':''))
 cy+=165
 if(s.answer!=null){
    g.label(ix,cy+13,s.answer===correct?'Correct':'Try again',15,s.answer===correct?D.accent:D.amber,600)
    g.para(ix,cy+37,ww,explain,14,20,D.quiet)
 }
 const cw=(ww-9)/2
 act(g,ix,b+h-102,cw,40,follow,'Try it','primary','play')
 act(g,ix+cw+9,b+h-102,cw,40,'lesson:'+((i+1)%lessonBank.length),'Next lesson','normal','','arrow')
 act(g,ix,b+h-53,ww,38,'go:challenge','Mystery diagnosis','link','wrench')
 return Math.max(b+h,t+449)
}
const mysteryList=['contact','wiring','capacitance','polarity','short','performance']
function newMystery(s,index){
 const which=index??Math.floor(Math.random()*mysteryList.length)
 const w=exercise(projectD('passive').d,mysteryList[which])
 inspectD(w)
 s.mystery={w,index:which,revealed:[],guesses:[],won:false}
}
function mysteryPage(g,s,y){
 const m=s.margin,w=g.w-2*m,n=w<913,ww=n?w:Math.round(w*.56),x=n?m:m+ww+16,sw=n?w:w-ww-16
 let top=sectionTitle(g,s,m,y,w,'Mystery diagnosis','A 10 kΩ, 100 nF low-pass filter has one hidden fault. Choose a low-risk observation before making a diagnosis.',true)
 const play=s.mystery,r=play.w.report
 const q={...s,w:play.w,page:'challenge',probes:false}
 const clues=[
   ['Inspect the wiring',({wiring:'One end of R1 is on strip '+column(play.w.placed['R1.1'])+' away from the input.',short:'The supply and return strips share a conducting path.',polarity:'The negative marking on C1 faces the output.'})[r.finding]||'The occupied strips and the polarity match the plan.'],
   ['Read component markings',r.finding==='capacitance'?'C1 is marked 1 µF. The plan specifies 100 nF.':'The part values agree with the plan.'],
   ['Review contact evidence',r.finding==='contact'?'The resistor lead is visible, yet the recorded contact is 12.4 Ω.':'No excessive contact resistance in these records.'],
   ['Compare recorded signals',r.checks.dc?(r.checks.dc.pass?'DC passes. The step rises too slowly.':'DC and AC are both attenuated.'): 'The response is withheld because a structural check failed.']]
 let h=118
 for(let j=0;j<clues.length;j++)h+=52+(play.revealed.includes(j)?wrap(clues[j][1],ww-57,14).length*20+13:0)
 card(g,m,top,ww,h)
 g.label(m+19,top+34,'Collect evidence',17,D.ink,600)
 g.label(m+ww-19,top+34,play.revealed.length+' checks',13,D.accent,500,'end')
 let cy=top+56
 clues.forEach(([label,copy],i)=>{
    const on=play.revealed.includes(i)
    act(g,m+18,cy,ww-36,40,'clue:'+i,label,on?'mint':'normal',on?'check':'probe')
    cy+=52
    if(on)cy=g.para(m+24,cy+5,ww-49,copy,14,20,D.quiet)+8
 })
 act(g,m+18,top+h-54,ww-36,40,'mystery','Different case','link','refresh')
 const b=n?top+h+14:top
 card(g,x,b,sw,514)
 g.label(x+19,b+34,'Your diagnosis',17,D.ink,600)
 mysteryList.forEach((v,j)=>act(g,x+18,b+55+45*j,sw-36,38,'guess:'+v,gatesD[v],!play.revealed.length?'off':play.guesses.includes(v)?(v===r.finding?'mint':'hot'):'normal'))
 const msg=play.won?'Correct. Use the evidence to guide a repair, then repeat the full set of checks.':play.guesses.length?'That explanation does not fit every observation. Try another check.':'Your choices use existing records. No physical test is started.'
 g.para(x+19,b+361,sw-38,msg,14,21,D.quiet)
 act(g,x+18,b+452,sw-36,42,'open-mystery','Repair this circuit',play.won?'primary':'off','wrench')
 return Math.max(top+h,b+514)
}
const stagesD=[
 ['First end','The camera sees a change at B5. A visible lead still needs an identity.'],
 ['Resistor seated','B7 changed next. The two observations are consistent with R1 after checking its marking.'],
 ['Shared strip','The positive lead of C1 shares the output strip. The other end is still missing.'],
 ['Orientation','The observed stripe belongs at the return. Keep the input disconnected.'],
 ['Input lead','The first disconnected test lead is on A5.'],
 ['All leads visible','Occupancy is complete. None of the contact readings has arrived yet.'],
 ['A weak joint','B5 is occupied. A separate four-wire record shows about 12.4 Ω across its contact.'],
 ['Removed','The lead left B5. The earlier measurements are now stale.'],
 ['Reinserted','B5 is occupied again. Electrical contact has yet to be rechecked.'],
 ['Verified in replay','A fresh reading passes at B5. The RC response and all earlier checks also pass.']]
function replayD(index){
 const w=projectD('passive')
 for(let i=0;i<=index;i++){
    if(i<6){
       const k=w.plan.keys[i];place(w,k,w.plan.map[k])
    }
    if(i===6){w.device.poor=['R1.1'];inspectD(w)}
    if(i===7)removeLead(w,'R1.1')
    if(i===8){w.device.poor=[];place(w,'R1.1','B5')}
    if(i===9)inspectD(w)
 }
 w.selected=w.plan.keys[index<6?index:0]
 return w
}
function tourPage(g,s,y){
 const m=s.margin,w=g.w-2*m,n=w<940,left=n?w:w-363,x=n?m:m+left+16,sw=n?w:347
 const t=sectionTitle(g,s,m,y,w,'Follow one lead','A simulated insertion, a poor electrical joint and the measurements required to verify the repair.',true)
 const i=s.eventStep||0,[title,body]=stagesD[i],q={...s,w:replayD(i),probes:false}
 let u=t+orbitControl(g,q,m,t,left,'Ordinary leads','build')
 s.sceneRegion=q.sceneRegion
 const b=n?u+14:t,a=x+18,iw=sw-36
 card(g,x,b,sw,421)
 g.label(a,b+34,'Event '+(i+1)+' of 10',14,D.accent,550)
 g.rect(a,b+50,iw,5,D.light,2);g.rect(a,b+50,iw*(i+1)/10,5,D.accent,2)
 g.label(a,b+95,title,20,D.ink,600)
 g.para(a,b+128,iw,body,15,21,D.quiet)
 rowD(g,a,b+246,iw,'Visible leads',Object.keys(q.w.placed).length+' of 6')
 rowD(g,a,b+279,iw,'B5 contact',i===7?'Missing':i===6?'Poor':i===9?'Pass':'Unknown',i===6?D.red:D.accent)
 const half=(iw-7)/2
 act(g,a,b+311,half,41,'tour-prev','Previous',i?'normal':'off','back')
 act(g,a+half+7,b+311,half,41,'tour-next',i===9?'Restart':'Next','primary','','arrow')
 act(g,a,b+365,iw,39,'tour-play',s.tourPlaying?'Pause':'Auto play','link',s.tourPlaying?'pause':'play')
 const bottom=(n?b+421:u)+15
 return Math.max(b+421,bottom+precision(g,q,m,bottom,left,true))
}
