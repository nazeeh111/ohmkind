const safe=s=>String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;')
const xy=h=>[75+55*(Number(h.slice(1))-1),103+33*'ABCDE'.indexOf(h[0])]
const point=h=>xy(h).join(',')
const signs=(r,i)=>({V:['+','−'],C:['+','−'],E:['Out +','Out −','In +','In −']}[r[0]]||[])[i]||''
function board(v,ref,pin,probe,stage){
 const plan=v.plan,keys=Object.keys(plan),focus=plan[ref][pin],obs=v.case?.obs.parts
 const actual=stage?obs?.[ref]?.pins[pin]?.hole:null
 const target=v.case?.out||v.output||'out'
 let s='<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 760 336" role="group" aria-label="Solderless socket map"><defs><pattern id="dots" width="16" height="16" patternUnits="userSpaceOnUse"><circle cx="8" cy="8" r=".75" fill="#38393e"/></pattern><g id="socket"><rect x="-10" y="-10" width="20" height="20" rx="4" fill="#fcfcf9"/><path d="M-9 -9h18L5 -5H-5L-9 9Z" fill="#a19f99"/><rect x="-5.5" y="-5.5" width="11" height="11" rx="2" fill="#343338"/><path d="M-3 3V-2H3V3" fill="none" stroke="#8b7961" stroke-width="1.4"/></g></defs><rect width="760" height="336" fill="url(#dots)"/><rect x="13" y="36" width="734" height="268" rx="19" fill="#989997"/><rect x="13" y="30" width="734" height="266" rx="19" fill="#e7e6df"/><rect x="25" y="40" width="710" height="40" rx="10" fill="#35373a"/>'
 const text=(x,y,t,c='#55565a',size=13)=>'<text x="'+x+'" y="'+y+'" text-anchor="middle" font-size="'+size+'" font-weight="600" font-family="Menlo, monospace" fill="'+c+'">'+safe(t)+'</text>'
 const circle=(x,y,r,col)=>'<circle cx="'+x+'" cy="'+y+'" r="'+r+'" fill="'+col+'"/>'
 for(let j=1;j<=12;j++){
  const x=75+55*(j-1),on=+focus.slice(1)==j
  s+=circle(x,60,8,'#17181a')+circle(x,60,5,on?'#93f4d7':'#525558')
  s+='<rect x="'+(x-20)+'" y="87" width="40" height="166" rx="8" fill="'+(on?'#a9cbed':'#d8d7d1')+'"/>'
  s+=text(x,278,String(j).padStart(2,'0'),on?'#003e86':'#484846',15)
  for(const [i,l] of [...'ABCDE'].entries()){
   const y=103+i*33
   if(j==1||j==12)s+=text(j==1?36:719,y+5,l)
   s+='<use href="#socket" x="'+x+'" y="'+y+'"/>'
  }
 }
 const line=(x,y,a,b,color,w)=>'<path d="M'+x+' '+y+'L'+a+' '+b+'" fill="none" stroke="'+color+'" stroke-width="'+w+'" stroke-linecap="round"/>'
 const ring=(h,c)=>'<circle cx="'+xy(h)[0]+'" cy="'+xy(h)[1]+'" r="15" fill="none" stroke="'+c+'" stroke-width="3"/>'
 const item=r=>{
  const holes=plan[r],[[x,y],[a,b]]=holes.map(xy),kind=r[0]
  let s='<g data-part="'+safe(r)+'" role="button" aria-label="Select '+safe(r)+'" tabindex="0">'
  const wire=(X,Y,A,B,color)=>line(X+1,Y+2,A+1,B+2,'#94948f',5)+line(X,Y,A,B,color,4)
  if(kind=='V'){
    for(const [i,h] of holes.entries()){
      const [u,v]=xy(h),co=i?'#292d36':'#b33a30'
      s+=wire(u,v,u,15,co)+circle(u,15,11,co)+text(u,20,i?'−':'+','white',15)
    }
  }else if(kind=='E'){
    const cx=(x+a)/2,cy=169
    for(let [i,h] of holes.entries()){const [u,v]=xy(h);s+=wire(u,v,cx-26+(i%2)*52,cy+(i<2?-10:10),'#62666e')}
    s+='<rect x="'+(cx-28)+'" y="'+(cy-17)+'" width="56" height="34" rx="5" fill="#28282c"/>'+text(cx,174,r,'white')
  }else{
    s+=wire(x,y,a,b,'#6e7175')
    const theta=Math.atan2(b-y,a-x)*180/Math.PI,scale=Math.min(1,Math.hypot(a-x,b-y)/76)
    s+='<g transform="translate('+((x+a)/2)+' '+((y+b)/2)+') rotate('+theta+') scale('+scale+')">'
    if(kind=='R'){
      s+='<rect x="-29" y="-11" width="58" height="22" rx="7" fill="#cea375" stroke="#926f4c"/>'
      const bands=v.parts[r].label==='10k'?['#7e381d','#19191a','#e9671d','#fff0ab']:['#63503c','#63503c']
      bands.forEach((color,i)=>s+=line(-18+i*11,-9,-18+i*11,9,color,4))
    }else if(kind=='C'){
      s+='<rect x="-24" y="-15" width="48" height="30" rx="6" fill="#21497b" stroke="#1d3753"/><rect x="9" y="-15" width="10" height="30" fill="#c5ccd2"/>'+text(14,5,'−','#26354a',13)+text(-12,5,'+','#fff',15)
    }else s+='<path d="M-25 0q5-24 10 0t10 0t10 0t10 0t10 0" stroke="#a35a2e" stroke-width="6" fill="none"/>'
    s+='</g>'
  }
  for(let [i,h] of holes.entries()){
   const [u,vv]=xy(h),obsPin=obs?.[r]?.pins[i]
   if(stage&&obsPin?.occupied===false){s+=ring(h,'#af3b19');continue}
   s+=circle(u,vv,6,'#242930')+circle(u,vv,3,'#f5edcf')
  }
  return s+'</g>'
 }
 for(const r of keys.filter(k=>k!=ref).concat(ref))s+=item(r)
 s+=ring(focus,'#075ab6')
 if(actual&&actual!==focus&&/^[A-E]([1-9]|1[0-2])$/.test(actual))s+=ring(actual,'#bf4618')
 const [x,y]=xy(focus)
 const lx=x<610?x+21:x-95
 s+='<rect x="'+lx+'" y="'+(y-14)+'" width="74" height="27" rx="5" fill="#102e54"/>'+text(lx+37,y+4,ref.slice(0,4)+' '+focus,'#f6fbff',12)
 if(probe){
   const marks=[]
   for(const [r,p] of Object.entries(v.parts))p.nets.forEach((n,i)=>{
    let name=n==target?'OUT':n=='0'?'REF':r[0]=='V'&&i==0?'IN':''
    if(!name||marks.includes(name))return
    marks.push(name)
    const h=plan[r][i],[x]=xy(h)
    s+=line(x,290,x,307,'#93dcca',2)+text(x,323,name,'#93dcca',13)
   })
 }
 return s+'</svg>'
}
function chart(v,mode){
 if(!v.nominal)return '<p class="quiet">No current measurement. Resolve structural checks before comparing responses.</p>'
 let a=v.case.capture.samples[mode],b=v.nominal[mode],bounds=v.bounds[mode],vals=[...a,...bounds.flat()]
 const lo=Math.min(...vals),hi=Math.max(...vals),step=mode=='step',unit={step:'V',db:'dBV',phase:'°'}[mode]
 const x=i=>65+640*(step?i/(a.length-1):Math.log10(v.frequencies[i]/10)/3), y=z=>15+146*(hi-z)/(hi-lo||1)
 const pts=row=>row.map((t,i)=>x(i)+','+y(t))
 let s='<svg viewBox="0 0 760 205" role="img" aria-label="Measured and simulated '+mode+'"><g fill="#b5b5bf" font-family="monospace" font-size="12">'
 for(let i=0;i<=4;i++){
    let u=15+i*36.5
    s+='<path d="M65 '+u+'H705" stroke="#313136"/><text x="56" y="'+(u+4)+'" text-anchor="end">'+(hi-(hi-lo)*i/4).toFixed(step?2:1)+'</text>'
 }
 for(const i of (step?[0,9,19,29,39,49,59]:[0,1,2,3,4,5,6]))s+='<text x="'+x(i)+'" y="190" text-anchor="middle">'+(step?((i+1)*v.dt*1000).toFixed(2)+' ms':v.frequencies[i]+' Hz')+'</text>'
 s+='</g><polygon fill="#53545c" opacity=".58" points="'+pts(bounds.map(r=>r[0])).concat(pts(bounds.map(r=>r[1])).reverse()).join(' ')+'"/>'
 s+='<polyline stroke="#dddde2" stroke-width="2" stroke-dasharray="6 4" fill="none" points="'+pts(b).join(' ')+'"/><polyline stroke="#81d9c6" stroke-width="2.7" fill="none" points="'+pts(a).join(' ')+'"/>'
 a.forEach((z,i)=>{const fail=z<bounds[i][0]||z>bounds[i][1]
 s+='<circle data-point="'+i+'" cx="'+x(i)+'" cy="'+y(z)+'" r="'+(step?2:4)+'" fill="'+(fail?'#ffbd75':'#81d9c6')+'"><title>'+z.toFixed(4)+' '+unit+'</title></circle>'})
 return s+'</svg>'
}
