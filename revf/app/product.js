// The terminal and its peripherals are rendered from scene/model.cpp. Half-frames
// share a camera, lights and connector position. Live labels sit on the real glass.
const photosF='@@PHOTOS@@'
function faceplateF(g,d,sample,x,y,w,i){
 const l=d.lanes[i],k=w/1160,cx=x+w*.67955,cy=y+w*.32291
 g.add('<g transform="matrix('+(.9869*k)+' '+(.06483*k)+' 0 '+(.91566*k)+' '+cx+' '+cy+')">')
 const color=sample.on?'#ffb35c':'#73f3bd',ink='#e0f7df',pending=sample.met&&!sample.on
 const label=pending?'WAIT':inputsF[l.id].short.toUpperCase()
 const read=pending?Math.max(0,d.wait-sample.held)+' ms':unitF(l,sample.drive[i])
 const micro=(u,v,txt,px,c,weight=500,anchor='middle')=>g.add('<text x="'+u+'" y="'+v+'" font-size="'+px+'" font-family="Menlo,Consolas,monospace" text-anchor="'+anchor+'" font-weight="'+weight+'" fill="'+c+'">'+esc(txt)+'</text>')
 g.rect(-119,-57,238,114,'#081c1f',4)
 micro(0,-26,label,20,color,600)
 const sz=read.length>6?34:read.length>5?40:48
 micro(-5,20,read,sz,ink,600)
 for(let j=0;j<23;j++){
    const v=pending?(sample.held/d.wait):sample.volts[i]
    g.rect(-91+j*8,35,5,10,(j+.4)/23<=v?color:'#2b4a4a',1)
 }
 g.circle(97,-34,6,sample.on?'#ffaa43':'#305150')
 endE(g)
}
function sceneF(g,d,q,x,y,w,h,selected=0,labels=false){
 const i=Math.min(d.lanes.length-1,selected),first=d.lanes[0],hi=Number(visualHighF(first,q.level??q.drive[0]))
 const left=first.id+hi,right=d.output+Number(d.output==='flag'&&q.pose!=null?q.pose>=8:q.on)
 const ww=w,hh=ww*.475,xx=x,yy=y+(h-hh)/2
 const dark=d.lanes.some((l,j)=>l.id==='light'&&!visualHighF(l,q.drive[j]))
 stageE(g,x,y,w,h)
 g.rect(x,y,w,h,'#dbe1d1')
 for(let [key,n] of [[left,0],[right,1]]){
    const asset=photosF[key]
    if(!asset)throw Error('Missing local rendering '+key)
    const destX=xx+n*ww/2
    const overlap=Math.min(.65,.002*ww)
    photoF(g,key,destX-(n?overlap:0),yy,ww*.5+overlap,hh)
 }
 sensorPoseF(g,first,q,xx,yy,w)
 insetF(g,d,q,xx,yy,w)
 if(dark){
    g.add('<rect x="'+x+'" y="'+y+'" width="'+w+'" height="'+h+'" fill="#102845" opacity="0.43"/>')
    if(d.output==='lamp'&&q.on){
       const id='halo'+(++g.seq),u=xx+w*.813,v=yy+w*.110
       g.add('<defs><radialGradient id="'+id+'"><stop offset=".32" stop-color="#fffcd8"/><stop offset=".46" stop-color="#ffed94" stop-opacity=".99"/><stop offset=".54" stop-color="#ffca63" stop-opacity=".3"/><stop offset="1" stop-color="#ffc455" stop-opacity="0"/></radialGradient></defs>')
       g.circle(u,v,w*.146,'url(#'+id+')')
    }
 }
 faceplateF(g,d,q,xx,yy,w,i)
 if(labels){
    const radius=w>=530?14:11
    // Tap targets extend over the object. Letters are visual landmarks only.
    const pin=(x,y,key,selected,c)=>{
       const z=selected?radius+2:radius
       g.circle(x,y,z+1.3,'#fffdf2')
       g.circle(x,y,z,c)
       g.mid(x,y,key,z<13?12:14,'#ffffff',600)
    }
    const [ah,ak,ph,pk]=({
        soil:[.423,.235,.353,.396],heat:[.102,.19,.191,.271],motion:[.099,.18,.125,.41],door:[.422,.208,.345,.285],
        sound:[.096,.19,.192,.327],level:[.098,.15,.223,.294],push:[.101,.173,.192,.393],light:[.127,.209,.199,.399]
    })[first.id]
    const ax=xx+w*ah,ay=yy+hh*ak
    const au=xx+w*ph,av=yy+hh*pk
    g.line(ax,ay,au,av,'#fffdf1',3);g.line(ax,ay,au,av,'#006a51',1.3)
    g.circle(au,av,3.4,'#00705b','#ffffff',1.2)
    pin(ax,ay,'A',i===0,'#026952')
    if(d.lanes.length===2){
       const bx=xx+w*.553,by=yy+hh*.185,u=xx+w*.612,v=yy+hh*.375
       g.line(bx,by,u,v,'#fffdf1',3);g.line(bx,by,u,v,'#45519b',1.3)
       g.circle(u,v,3.4,'#45519b','#ffffff',1.2)
       pin(bx,by,'B',i===1,'#3f5397')
    }
 }
 endE(g)
}
function productHitsF(g,f,x,y,w,h){
 const d=f.d,l=d.lanes[0],b=d.lanes[1]
 const current=pointNowF(f)
 const hint=(l,i)=>inputsF[l.id].title+' · '+unitF(l,current.drive[i])+'. '+toggleLabelF(l,current.drive[i])
 g.hit(x,y,w*.48,h,'f-hot:0',hint(l,0),12)
 const top=h*.455
 g.hit(x+w*.48,y,w*.52,top,b?'f-hot:1':'f-page:insight',b?hint(b,1):'Explain the output',12)
 g.hit(x+w*.48,y+top,w*.31,h-top,'f-page:insight','Explain this instant on the display',8)
 g.hit(x+w*.79,y+top,w*.21,h-top,'f-page:rule','Edit the rule and wait time',9)
}
function toggleLabelF(l,value){
 const hi=highLevelF(l,value)
 const labels={soil:['Water plant','Let soil dry'],light:['Turn on light','Dim light'],motion:['Move closer','Stand still'],
    heat:['Warm up','Cool down'],door:['Open door','Shut door'],sound:['Make noise','Go quiet'],level:['Fill tank','Drain tank'],push:['Press','Release']}
 return labels[l.id][+hi]
}
function waitInfoF(d,r){
 const index=r.gates.indexOf(false),q=index>=0?d.lanes[index]:d.lanes[0]
 if(r.on)return {title:currentlyF(d,r),detail:d.lanes.length===1?'The signal stayed active long enough.':d.logic==='any'?'One active input is enough.':'Both inputs stayed active long enough.'}
 if(r.met)return {title:'Counting down',detail:'The condition is true. '+timeF(Math.max(0,d.wait-r.held))+' left to wait.'}
 if(d.output==='flag'&&d.logic==='all'&&d.lanes[1]?.id==='light'&&d.lanes[0].id==='soil'&&d.lanes[0].side==='low'&&d.lanes[1].side==='high'){
    if(index===0&&r.drive[0]<=d.lanes[0].trip/100)return {title:'Soil is drying',detail:'The filter is still settling. Watch input A cross its threshold.'}
    if(index===0)return {title:'The soil is damp',detail:'The flag needs dry soil and daylight.'}
    if(r.drive[1]>=d.lanes[1].trip/100)return {title:'Light is changing',detail:'The filter is still settling. Watch input B.'}
    return {title:'Waiting for light',detail:'The soil is dry. Turn on the light to raise the flag.'}
 }
 return {title:outputsF[d.output].off,detail:d.logic==='any'?'Either input can start the timer.':'Waiting for '+describeLaneF(q,true).toLowerCase()+'.'}
}
function readDriveF(f){
 const sample=pointNowF(f)
 return f.d.lanes.map((l,i)=>+(l.side==='high'?sample.drive[i]>=l.trip/inputsF[l.id].max:sample.drive[i]<=l.trip/inputsF[l.id].max))
}
function respondF(f,i,bit,animate){
 requireBG(f.d.lanes[i]&&[0,1].includes(bit),'Choose a sensor state.')
 presentF(f,i,sourceF(f.d.lanes[i],bit),animate)
}
