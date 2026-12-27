// A live introduction, using the same device, inputs and component models as the editor.
// The demo has its own copy until the visitor explicitly takes it into the studio.
function previewActionF(f){
 if(!f.forecast){
    const before=f.d.lanes.map((l,i)=>sourceF(l,f.states[i])),after=before.slice()
    after[0]=sourceF(f.d.lanes[0],!f.states[0])
    f.forecast=manualTraceF(f.d,{before,after})
 }
 return f.forecast
}
function introF(s){
 const f=s.e.product
 if(!f.demo)f.demo=makeWorkF()
 return f.demo
}
function demoActionF(s,key,v){
 const f=s.e.product,m=introF(s)
 if(key==='f-demo-pick'){
    requireBG(['fern','path','desk'].includes(v),'Choose an example.')
    f.demo=makeWorkF(presetF(v))
 }else if(key==='f-demo-toggle'){
    requireBG([0,1].includes(+v),'Select a sensor.')
    respondF(m,+v,1-readDriveF(m)[+v],!s.reader&&!s.e.reduce)
    m.played=true
 }else if(key==='f-demo-start'){
    const next=makeWorkF(m.d)
    next.states=[...m.states];next.start=m.start?.slice()
    Object.assign(next,{manual:m.manual,at:m.at,lane:m.lane,ref:m.ref,replay:m.replay,event:m.event,stopAt:m.stopAt})
    next.scratch=[...f.scratch]
    if(f.past.length||f.rev>1||f.note||f.csv||f.boards?.some(Boolean)||f.manual||f.d.name!==m.d.name||stampF(f.d)!==stampF(presetF())||checkedF(f)||stampF(f.pattern)!==stampF(defaultPatternF(f.d)))
        next.scratch=[...f.scratch.slice(-7),rememberF(f)]
    next.epoch=f.epoch+1
    s.e.product=next
    if(v==='card')goF(next,'card')
    if(v==='check'){testWorkF(next);goF(next,'check')}
 }else goF(f,'home')
}
function heroTypeF(g,x,y,rows,sz,c=toneF.ink,lh=1.03){
 for(let row of rows){
    g.add('<text x="'+x+'" y="'+(y+sz*.8)+'" font-size="'+sz+'" font-weight="600" font-family="Helvetica Neue,Helvetica,Arial,sans-serif" fill="'+c+'" letter-spacing="'+(-sz*.047)+'">'+esc(row)+'</text>')
    y+=sz*lh
 }
 return y
}
function welcomeF(s,width,sim){
 const g=new Canvas(clip(Math.round(width),320,1640)),t=toneF,m=introF(s),d=m.d,r=pointNowF(m)
 const w=g.w,wide=w>=960,compact=w<720,pad=compact?17:Math.round(w*.061),iw=w-pad*2
 const gap=wide?Math.round(iw*.047):0,main=wide?Math.floor(iw*.395):iw,other=wide?iw-main-gap:iw,rx=wide?pad+main+gap:pad
 s.scopeRegion=s.sceneRegion=s.gridRegion=s.valueRegion=s.cameraBox=null
 s.count=1;s.cursorText=null
 const navY=compact?11:19,interacted=!!m.played
 wordmarkF(g,pad,navY+2,compact?.86:1.1)
 if(!compact){
    buttonF(g,w-pad-427,navY,128,'f-page:new','Examples','quiet')
    buttonF(g,w-pad-291,navY,118,'f-page:lab','BenchGuide','quiet')
 }
 buttonF(g,w-pad-(compact?137:154),navY,compact?137:154,'f-demo-resume','Studio','link','arrowF','Return to the studio')
 const top=compact?78:wide?131:94
 const size=compact?clip(iw*.138,38,66):wide?clip(main*.154,53,87):76
 let y=heroTypeF(g,pad,top,['Give your idea'],size,t.deep)
 y=heroTypeF(g,pad,y,['a circuit.'],size,t.teal)
 const intro='Try an idea in a working simulation. See why it reacts, then take the controller code and a draft input board with you.'
 y=teeF(g,pad,y+(compact?13:22),main,intro,compact?17:wide&&w>=1220?21:18,420,t.muted,7)+19
 const primary=(y)=>{
   buttonF(g,pad,y,Math.min(main,239),'f-demo-start:home','Open this design',interacted?'main':'normal','arrowF','Open the pictured simulation in the studio',55)
   return y+60
 }
 const what=d.output==='flag'?'Let the soil dry. Watch the flag lift after the 150 ms wait.':d.output==='fan'?'Warm the room or press the button. Watch the fan start.':'Move the cat past the sensor. Watch the light come on in the dark.'
 if(wide){
   y=teeF(g,pad,y+3,main,what,17,550,t.deep,4)+12
   y=primary(y+4)
 }
 const start=wide?top-15:y-2
 const height=other*.475
 sceneF(g,d,r,rx,start,other,height)
 let b=start+height+15
 const label=currentlyF(d,r)
 g.label(rx,b+21,d.name,17,t.deep,600)
 g.label(rx+other,b+21,label,14,r.on?t.teal:t.muted,600,'end')
 b+=34
 for(let i of [0,1]){
   const l=d.lanes[i],q=inputsF[l.id],high=highLevelF(l,r.drive[i])
   const span=(other-7)/2,x=rx+i*(span+7)
   const title=toggleLabelF(l,r.drive[i])
   const icon=({soil:'dropF',heat:'pulseG',motion:'liveG',light:high?'moonG':'sunF',push:'holdG'})[l.id]||'sliders'
   buttonF(g,x,b,span,'f-demo-toggle:'+i,title,i||interacted?'normal':'orange',span>177?icon:'',title+'. '+q.title+' is '+(high?q.high:q.low).toLowerCase(),50)
   pressE(g,r.gates[i])
 }
 b=miniSignalF(g,m,rx,b+56,other)
 const guidance=wide?promiseF(d):!interacted?what:promiseF(d)
 g.para(rx,b+21,other-5,guidance,14,19,t.muted,3)
 b+=wide?50:49
 if(!wide)y=primary(b+5)
 const end=Math.max(y,b)+(compact?25:48)
 g.line(pad,end,w-pad,end,t.edge)
 let cy=end+(compact?25:44)
 cy=teeF(g,pad,cy,iw,'What’s inside the device?',compact?23:31,600,t.deep)-9
 const pwidth=wide?main:iw
 cy=teeF(g,pad,cy,pwidth,'Switch examples to see the rule and input card.',16,420,t.muted)+17
 const items=[['fern','Plant'],['path','Path light'],['desk','Fan']]
 const active=d.lanes[0].id==='soil'?'fern':d.lanes[0].id==='motion'?'path':'desk'
 cy=tabsBarF(g,pad,cy,pwidth,items.map(([id,title])=>['f-demo-pick:'+id,title]),'f-demo-pick:'+active)+19
 const card=boardForF(m)
 const copy=[
   ['01','Set the rule',sentenceF(d)],
   ['02','Test the timing','Will a '+timeF(d.noise)+' flicker fool the device? Try the reference tests or bring your own sensor CSV.'],
   ['03','Take the design with you','Keep the project, controller logic and a draft KiCad design for the passive input card.']
 ]
 let yy=cy
 for(const [no,title,words] of copy){
    g.label(pad,yy+19,no,14,t.teal,600,'start',true)
    yy=teeF(g,pad+42,yy,pwidth-42,title,18,600,t.ink)-9
    yy=teeF(g,pad+42,yy,pwidth-42,words,15,400,t.muted)+19
 }
 let cardY=wide?cy-122:yy
 const boardHeight=clip(other*.51,255,375)
 drawBoardF(g,card,{view:{tilt:43,yaw:-26},exploded:true,face:'3d',layer:'both',ref:'',d},rx,cardY,other,boardHeight)
 cardY+=boardHeight+8
 cardY=tabsBarF(g,rx,cardY,other,[['f-demo-start:card','Explore PCB','pcbF'],['f-demo-start:check','Run tests','testsF']])
 yy=Math.max(yy,cardY)+32
 g.line(pad,yy,w-pad,yy,t.edge)
 yy=teeF(g,pad,yy+21,iw,'Runs offline. All examples are simulated. Review hardware, component fit and fabrication independently.',14,420,t.muted,6)+11
 const n=Math.min(iw/2,177)
 buttonF(g,pad,yy,n,'f-page:lab','BenchGuide','link','pinF')
 buttonF(g,w-pad-n,yy,n,'reader',s.reader?'Show graphics':'Text view','quiet','textE')
 const h=Math.ceil(yy+74)
 const body=g.body;g.body='';g.rect(0,0,w,h,'#fcfcf6')
 if(wide){
    g.path('M'+(w*.77)+' 0H'+w+'V'+end+'H'+(w*.85)+'Q'+(w*.63)+' '+(end*.51)+' '+(w*.77)+' 0Z','none',0,'#f0f5e9')
 }
 g.add(body)
 return {w,h,svg:g.svg(h,sim),buttons:g.buttons,fields:g.fields,texts:g.texts}
}
