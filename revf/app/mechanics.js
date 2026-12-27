// Visual motion only. The logic and tests observe the command, independently
// of how an assumed mechanism might move after receiving it.
const flagPosesF=Object.keys(photosF).filter(key=>key.startsWith('flag-smooth-')).map(key=>[Number(key.split('-').at(-1))/1e5,key])
for(let i=0;i<=8;i++)flagPosesF.push([i/8,i===0||i===8?'':'flag-at-'+i])
flagPosesF.sort((a,b)=>a[0]-b[0])
function moveToF(position){
 let lo=0,hi=flagPosesF.length-1
 while(hi-lo>1){
    const mid=(lo+hi)>>1
    if(flagPosesF[mid][0]<position)lo=mid
    else hi=mid
 }
 return Math.abs(flagPosesF[hi][0]-position)<Math.abs(flagPosesF[lo][0]-position)?flagPosesF[hi]:flagPosesF[lo]
}
function motionF(d,trace,m=null){
 if(!trace.length||trace[0].pose!=null)return trace
 let position=+trace[0].on,v=0,speed=+trace[0].on
 const dt=tickF/1000,omega=30,decay=Math.exp(-omega*dt)
 const tau=.12,settle=1-Math.exp(-dt/tau),turns=1.05
 // Phase repeats after one fifth turn. For a new manual run, align the
 // last sample before the input change with the rotor the user just saw.
 let angle=m?.angle!=null?m.angle-speed*turns*50*dt:0
 const source=d.lanes[0].id
 let prev=trace[0].drive[0],start=prev,origin=0,travel=prev
 const steps=({door:8,motion:6,soil:8,push:4})[source]
 for(let i=0;i<trace.length;i++){
    const q=trace[i],last=+trace[Math.max(0,i-1)].on
    const x=position-last,c=v+omega*x
    position=last+(x+c*dt)*decay
    v=(v-omega*c*dt)*decay
    angle=(angle+turns*(last*dt+(speed-last)*tau*settle)+1)%1
    speed+=(last-speed)*settle
    const rotor=Math.round(160*angle)%32
    q.pose=0
    if(d.output==='flag'){
       const [place,key]=moveToF(clip(position,0,1))
       q.pose=+(8*place).toFixed(5)
       q.inset=key
    }else if(d.output==='fan'){
       q.rotation=angle
       q.motor=speed
       q.pose=rotor/4
       q.inset=q.on?(rotor%4?'fan-smooth-'+rotor:rotor?'fan-at-'+rotor/4:''):'coast-'+rotor
    }
    q.travel=d.output==='flag'?position:null
    // The illustrative movement never feeds the ADC or its clock.
    if(steps){
       const goal=+visualHighF(d.lanes[0],q.drive[0])
       if(i===0)travel=start=prev=goal
       if(prev!==goal){origin=i;start=travel;prev=goal}
       const progress=clip((i-origin+1)/steps,0,1)
       travel=start+(prev-start)*progress
       q.level=travel
    }else q.level=q.drive[0]
 }
 return trace
}
function visualHighF(l,value){
 return value>=inputsF[l.id].trip/inputsF[l.id].max
}
function photoF(g,key,x,y,w,h){
 const img=photosF[key]
 if(!img)throw Error('Unknown illustrated state '+key)
 if(photoLibraryF)g.add('<use xmlns:xlink="http://www.w3.org/1999/xlink" xlink:href="#ohm-sample-'+key+'" transform="translate('+x+' '+y+') scale('+w+' '+h+')"/>')
 else g.add('<image xmlns:xlink="http://www.w3.org/1999/xlink" x="'+x+'" y="'+y+'" width="'+w+'" height="'+h+'" preserveAspectRatio="none" xlink:href="'+img.data+'"/>')
}
function sensorPoseF(g,l,q,x,y,w){
 const id=l.id,a=photosF[id+'-point-1']
 if(!a?.crop)return
 const [u,v,p,h,n]=a.crop
 const key=id+'-point-'+Math.round(n*(q.level??q.drive[0]))
 if(photosF[key])photoF(g,key,x+w*u/1600,y+w*v/1600,w*p/1600,w*h/1600)
}
function insetF(g,d,q,x,y,w){
 if(q.inset&&photosF[q.inset])photoF(g,q.inset,x+w*.64,y,w*.36,w*.22)
}
