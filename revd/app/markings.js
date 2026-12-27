const bandInk=['#24292e','#784127','#c43c29','#de731e','#f8ca39','#218052','#296bb5','#8857af','#92989c','#fffef5','#b48b37','#c2c7c8']
const bandText=['Black','Brown','Red','Orange','Yellow','Green','Blue','Violet','Gray','White','Gold','Silver']
const tolerancesD={1:1,2:2,5:.5,6:.25,7:.1,8:.05,10:5,11:10}
function bandReadingD(q){
 requireBG(Array.isArray(q)&&[4,5].includes(q.length)&&q.every(x=>Number.isInteger(x)&&x>=0&&x<12),'Select four or five bands.')
 const digits=q.slice(0,-2),mult=q.at(-2),tol=tolerancesD[q.at(-1)]
 requireBG(digits[0]!==0&&digits.every(v=>v<10)&&tol,'Check the first band, digits and tolerance.')
 const scale=mult===10?-1:mult===11?-2:mult
 const n=Number(digits.join(''))
 return {kind:'R',value:n*10**scale,tol,explanation:n+' × '+10**scale+' Ω',bands:q}
}
function stripeNumbersD(value,count=0){
 const tol=1
 for(const n of count?[count]:[4,5]){
   const scale=Math.floor(Math.log10(value)+1e-10)-(n-3)
   const whole=Math.round(value/10**scale)
   if(String(whole).length!==n-2||scale< -2||scale>9||Math.abs(whole*10**scale/value-1)>1e-8)continue
   return [...String(whole)].map(Number).concat([scale===-1?10:scale===-2?11:scale,tol])
 }
 return []
}
const stripeColorsD=value=>stripeNumbersD(value).map(k=>bandInk[k])
function markingD(text,kind){
 const match=/^([1-9]\d)([0-7])([FJKM]?)$/.exec(text.trim().toUpperCase())
 requireBG(match&&['R','C'].includes(kind)&&!(kind==='R'&&match[3]),'Use a three-digit marking such as 104. For capacitors an optional F, J, K or M suffix indicates tolerance.')
 const n=Number(match[1]),mult=10**Number(match[2]),tol=({F:1,J:5,K:10,M:20})[match[3]]
 return {kind,value:n*mult*(kind==='R'?1:1e-12),tol,explanation:n+' × '+mult+(kind==='C'?' pF':' Ω')}
}
function readingD(s){
 return s.markerMode==='cap'||s.markerMode==='chip'?markingD(s.markCode,s.markerMode==='cap'?'C':'R'):bandReadingD(s.bandValues)
}
function markingModeD(s,mode){
 let p=activePart(s.w)
 if(p.kind!=='R')p=s.w.d.parts.find(p=>p.kind==='R')||{value:10000}
 s.markerMode=mode;s.bandAt=0
 if(['four','five'].includes(mode)){
    const n=mode==='four'?4:5
    s.bandValues=stripeNumbersD(p.value,n)
    if(!s.bandValues.length)s.bandValues=stripeNumbersD(10000,n)
 }else s.markCode=mode==='cap'?'104':'103'
 s.confirmedCode=null
}
function markPartD(s,r){
 const list=s.w.d.parts.filter(p=>p.kind===r.kind)
 return list.find(p=>p.ref===pinName(s.w.selected))||list[0]
}
function markingPage(g,s,y){
 const m=s.margin,w=g.w-2*m,n=w<912,side=n?w:342,left=n?w:w-side-15,x=n?m:m+left+15
 const t=sectionTitle(g,s,m,y,w,'Read a part','Choose a marking style. Read from the end farthest from the separated tolerance band. Confirm the actual part family and orientation first.',true)
 const mode=s.markerMode,chip=mode==='cap'||mode==='chip',small=left<540
 const a=m+17,lw=left-34,sw=side-34
 const options=[['four','4 bands'],['five','5 bands'],['chip',small?'SMD R':'Chip resistor'],['cap',small?'Cap code':'Capacitor']]
 const ph=chip?356:small?545:422
 card(g,m,t,left,ph)
 segments(g,a,t+15,lw,options,mode,'mark-mode',false,40)
 let r,error
 try{r=readingD(s)}catch(e){error=e.message}
 if(!chip){
    const bands=s.bandValues,cx=m+left/2,width=Math.min(lw*.70,386),xx=cx-width/2,cy=t+118
    g.line(a,cy,a+lw,cy,'#829395',5);g.line(a,cy-1,a+lw,cy-1,'#d7dedb',1.8)
    g.rect(xx,cy-29,width,58,'#e5c38e',21,'#976239')
    const start=xx+.17*width,dx=.4*width/(bands.length-2)
    bands.forEach((b,j)=>{
       const v=j===bands.length-1?xx+width*.82:start+dx*j
       g.rect(v-5.6,cy-29,11.2,58,bandInk[b],1)
       if(s.bandAt===j){
         g.path('M'+(v-6)+' '+(cy-45)+'h12l-6 9Z','none',0,D.accent)
         g.rect(v-9,cy-32,18,64,'none',4,D.accent,1.7)
       }
    })
    g.add('<g opacity=".3">');g.rect(xx+8,cy-19,width-16,6,D.paper,3);g.add('</g>')
    const span=(lw-(bands.length-1)*5)/bands.length
    bands.forEach((b,i)=>{
       const pt=a+(span+5)*i,detail=i===bands.length-1?'± %':i===bands.length-2?'×':'D'+(i+1)
       g.mid(pt+span/2,cy+55,detail,12,D.quiet)
       act(g,pt,cy+66,span,36,'band-index:'+i,bandText[b],s.bandAt===i?'mint':'normal','','','Band '+(i+1)+' '+bandText[b])
    })
    const cols=small?3:6,bw=(lw-6*(cols-1))/cols
    g.label(a,t+254,'Select the color for band '+(s.bandAt+1),15,D.ink,550)
    bandText.forEach((name,i)=>{
       const on=s.bandAt===bands.length-1?!!tolerancesD[i]:s.bandAt===bands.length-2||i<10&&(s.bandAt!==0||i!==0)
       const px=a+i%cols*(bw+6),py=t+273+Math.floor(i/cols)*51
       g.rect(px,py,bw,43,on?D.paper:D.page,8,on?D.stroke:D.light)
       g.circle(px+13,py+21,6.6,bandInk[i],'#60706a',.65)
       g.label(px+24,py+26,ellipsis(name,bw-25,12),12,on?D.ink:D.quiet,on?550:400)
       if(on)g.hit(px,py,bw,43,'band-color:'+i,name)
    })
    g.para(a,t+285+51*(12/cols),lw,'The last band gives tolerance. Four bands encode two digits and five bands encode three.',13,17,D.quiet,3)
 }else{
    const tx=m+left/2
    if(mode==='cap'){
       g.line(tx-21,t+148,tx-21,t+198,'#788887',4);g.line(tx+21,t+148,tx+21,t+198,'#788887',4)
       g.rect(tx-55,t+85,110,80,'#dc9b43',12,'#91602a')
       g.rect(tx-47,t+91,94,8,'#f0bd6d',4)
    }else{
       g.rect(tx-79,t+89,158,74,'#a5b2ac',6)
       g.rect(tx-55,t+89,110,74,D.ink,3)
    }
    g.mid(tx,t+127,ellipsis(s.markCode,90,19,true),19,mode==='cap'?'#422f16':D.white,600,true)
    g.label(a,t+231,'Printed marking',14,D.quiet,500)
    fieldD(g,a,t+248,lw-102,43,'markCode','Three-digit marking',s.markCode)
    act(g,a+lw-93,t+248,93,43,'read-code','Read','primary')
    g.para(a,t+317,lw,'The first two digits give the number. The last digit adds zeros.',13,17,D.quiet)
 }
 const b=n?t+ph+14:t,u=x+17,sh=395
 card(g,x,b,side,sh)
 pill(g,u,b+16,'Marking estimate')
 if(!r)g.para(u,b+78,sw,error,15,22)
 else{
   g.label(u,b+85,si(r.value,UNITS[r.kind],5),27,D.ink,600)
   const p=markPartD(s,r)
   g.label(u,b+116,r.explanation,15,D.accent,500)
   rowD(g,u,b+157,sw,'Tolerance',r.tol?'±'+r.tol+'%':'Unknown')
   rowD(g,u,b+189,sw,p?p.ref+' in design':'Design match',p?partValue(p):'None')
   const matches=p&&Math.abs(r.value/p.value-1)<1e-9
   const copy=!p?'Choose a design with a matching part type.':matches?'The nominal value matches. Confirm the tolerance separately.':'The nominal value differs. Try it in a practice copy to compare the response.'
   g.para(u,b+227,sw,copy,14,20,D.quiet)
   act(g,u,b+294,sw,42,'mark-try','Try a practice copy',p?'mint':'off','play')
 }
 act(g,u,b+345,sw,35,'go:sweep','Compare a measured sweep','link','tester')
 const py=Math.max(b+sh,t+ph)+16
 return g.para(m+4,py+16,w-8,'A label cannot prove a connection or identify an unmarked component. Check the manufacturer’s coding scheme before relying on it.',13,19,D.quiet)+7
}
