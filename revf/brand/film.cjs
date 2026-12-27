'use strict'
// Produce editorial frames using live solver samples, the project's actual card
// geometry and the two saved, simulated WaveForms acquisitions.
const a=require('../index.cjs'),fs=require('node:fs'),path=require('node:path'),A=require('node:assert/strict')
const base=process.argv[2],tiny=process.argv.includes('--sample'),save=process.argv.includes('--record')
if(!base||fs.existsSync(base)&&fs.readdirSync(base).length)throw Error('Choose an empty render directory.')
fs.mkdirSync(base,{recursive:true})
const out=(name,data)=>fs.writeFileSync(path.join(base,name),data)
const raw=n=>JSON.parse(fs.readFileSync(path.join(__dirname,'../../reve/examples/'+n+'.json'))).raw.capture.samples
const before=raw('before'),after=raw('after'),d=a.presetF('fern'),c=a.cardF(d),bad={...d,wait:0}
const earlier=a.verifyLogicF(bad),current=a.verifyLogicF(d)
A(earlier.problems>0&&current.passed)
A.equal(before.dc[0],after.dc[0])
const manual=(o,masks,prior)=>a.motionF(o,a.presetTraceF(o,'hands',null,masks,prior))
const day=manual(d,[1,1],[0,1]),night=manual(d,[1,0],[1,1]),damp=manual(d,[0,1],[0,1]),bright=manual(d,[1,1],[1,0])
A.deepEqual(a.firstTimingF(day).map(q=>day[q.at].ms),[510,520,670])
const blip=[bad,d].map(q=>a.presetTraceF(q,'pulse',null,[]))
const w=1600,h=900,fps=24,frames=[],captions=[]
const t={deep:'#113e39',ink:'#1a3533',teal:'#006859',accent:'#e87d38',muted:'#466860',paper:'#fcfcf6',sky:'#285c99'}
let g,at=0,index=0
const format=ms=>String(Math.floor(ms/3600000)).padStart(2,'0')+':'+String(Math.floor(ms/60000)%60).padStart(2,'0')+':'+String(Math.floor(ms/1000)%60).padStart(2,'0')+','+String(ms%1000).padStart(3,'0')
function begin(k,name){
 g=new a.Canvas(w)
 g.rect(0,0,w,h,t.paper)
 a.wordmarkF(g,77,56,1.5)
 g.label(w-77,99,name,25,t.muted,520,'end')
 for(let i=0;i<6;i++)g.rect(78+242*i,818,226,5,i<k?t.teal:i===k?t.accent:'#d3e2db',2)
 g.label(78,769,'Simulation   /   No hardware connected',22,t.muted,450)
}
function head(text,y=251,sz=75,c=t.deep,x=76){
 g.add('<text x="'+x+'" y="'+y+'" font-size="'+sz+'" letter-spacing="-2.5" font-weight="600" fill="'+c+'" font-family="Helvetica Neue, Helvetica, Arial, sans-serif">'+text+'</text>')
}
const sub=(str,x,y,z=30)=>g.label(x,y,str,z,t.muted,420)
const field=(x,y,w,h)=>g.rect(x,y,w,h,'#e7f2e9',16)
function flagStatus(row){return row.on?(row.pose===8?'Flag raised':'Raising flag'):(row.pose?'Lowering flag':row.met?'Counting down':'Flag down')}
function travel(scene,rows,until){
 for(let i=50;i<=until;i++)scene(rows[i],1)
}
function plate(id,label,ticks,build){
 begin(id,label);build()
 const file='shot-'+id+'-'+String(index++).padStart(3,'0')+'.svg'
 out(file,g.svg(h,true))
 frames.push({file,ticks});at+=ticks
}
function beat(text,duration,builder){
 const count=duration*fps,start=at
 builder(count)
 A.equal(at-start,count)
 captions.push(String(captions.length+1)+'\n'+format(Math.round(start*1000/fps))+' --> '+format(Math.round(at*1000/fps))+'\n'+text+'\n')
}
function pill(x,y,label,on=true){
 const wid=Math.max(155,Math.ceil(a.widthOf(label,24,true))+51)
 g.rect(x,y,wid,58,on?t.teal:'#e4ede7',14)
 g.mid(x+wid/2,y+29,label,24,on?'#ffffff':t.deep,550)
 return x+wid+12
}
function demo(x,y,width,q){
 a.sceneF(g,d,q,x,y,width,width*.475)
}
function plot(data,x,y,width,height,end,sets){
 field(x-30,y-35,width+60,height+96)
 const n=data[0].length
 for(let i of [0,.5,1]){
    g.line(x,y+height*(1-i),x+width,y+height*(1-i),'#b5ccc2',1.9)
    g.label(x+8,y+height*(1-i)+(i?-9:30),i+' V',18,t.muted,500)
 }
 for(const [j,set] of data.entries()){
    const line=set.slice(0,end+1).map((val,i)=>{
       const a=(x+width*i/(n-1)).toFixed(1),b=(y+height*(1-val)).toFixed(1)
       return j===1&&set.length===50&&i?'H'+a+'V'+b:(i?'L':'M')+a+' '+b
    }).join('')
    if(end>0)g.path(line,sets[j],5)
    g.circle(x+width*end/(n-1),y+height*(1-set[end]),6.5,'#fff',sets[j],4)
 }
}
beat('Can a plant ask for water? Let the soil dry. The flag rises after a 150 ms wait.',4,ticks=>{
 const scene=(q,span)=>plate(0,'01   /   Fern friend',span,()=>{
   head('Can a plant',316,75);head('ask for water?',399,75,t.teal)
   sub('Let the soil dry.',80,469,31)
   sub('Watch the flag.',80,512,31)
   demo(632,218,894,q)
   const x=pill(633,666,q.drive[0]<.3?'Dry soil':'Damp soil',q.drive[0]<.3)
   pill(x,666,flagStatus(q),q.on)
 })
 if(tiny){scene(damp[250],28);scene(day[51],10);scene(day[165],ticks-38)}
 else{scene(damp[250],23);travel(scene,day,89);scene(day[165],ticks-63)}
})
beat('Dim the light and the flag falls. Restore daylight and the timer starts again.',4,ticks=>{
 const show=(q,n)=>plate(1,'02   /   Set a rule',n,()=>{
   demo(77,202,848,q)
   head('Only in',296,66,t.deep,985);head('daylight.',369,66,t.teal,985)
   sub('When the soil is dry',986,446)
   sub('and the room is bright,',986,487)
   sub('raise the flag.',986,528)
   const x=pill(80,625,q.drive[1]<.35?'Night':'Day',q.drive[1]>=.35)
   pill(x,625,flagStatus(q),q.on)
 })
 if(tiny){show(night[150],45);show(bright[200],ticks-45)}
 else{travel(show,night,74);show(night[150],15);travel(show,bright,89);show(bright[200],ticks-80)}
})
beat('A 100 ms pulse fools the fast controller. A 150 ms wait keeps the flag down.',6,ticks=>{
 for(let r of [0,1]){
    const model=r?current:earlier,data=blip[r].slice(40,90)
    const show=(end,n)=>plate(2,'03   /   Test a 100 ms pulse',n,()=>{
       head(r?'Make it wait.':'Too quick?',275,70)
       head((r?d.wait:0)+' ms',372,88,t.teal)
       sub(r?'The flag stays down.':'A false request.',79,449)
       sub(r?'Long signals still work.':'That pulse was enough.',79,492)
       sub((model.total-model.problems)+' / '+model.total+' checks passed',80,614,30)
       plot([data.map(q=>q.volts[1]),data.map(q=>q.on?.95:.05)],720,268,765,335,end,[t.teal,t.accent])
       const gx=j=>720+765*j/49
       for(const j of [9,19])g.line(gx(j),242,gx(j),605,t.muted,1.4,'4 5')
       g.mid((gx(9)+gx(19))/2,227,'100 ms',20,t.deep,550)
       g.line(729,705,764,705,t.teal,6);g.label(784,713,'Filtered light',24,t.ink,550)
       g.line(995,705,1030,705,t.accent,6);g.label(1050,713,'Flag request',24,t.ink,550)
    })
    if(tiny)show(49,ticks/2)
    else{
       for(let i=0;i<24;i++)show(Math.round(49*i/23),2)
       show(49,ticks/2-48)
    }
 }
})
beat('Lift the parts. Follow the copper. Take a draft KiCad card and controller code.',5,ticks=>{
 const count=tiny?2:60
 for(let j=0;j<count;j++)plate(3,'04   /   Explore the layout',ticks/count,()=>{
    const p=j/(count-1),h=(1-Math.cos(Math.PI*p))/2
    a.drawBoardF(g,c,{view:{yaw:-42+72*h,tilt:52-11*h},lift:5*h,face:'3d',layer:'both',lane:0,ref:'R1',d},76,165,801,555)
    head('Lift the parts.',280,66,t.deep,923);head('See the route.',354,66,t.teal,923)
    sub('Editable KiCad drafts',925,440)
    sub('for the passive filters.',925,484)
    sub('Controller logic included.',925,554)
    g.label(925,642,'Engineering review required',24,t.muted,500)
 })
})
beat('Both circuits read one volt at rest. At one millisecond, the repair is visible.',6,ticks=>{
 const show=(end,n)=>plate(4,'05   /   BenchGuide  ·  Simulated AD2 replay',n,()=>{
    head('Same voltage.',265,69)
    head('Different story.',343,69,t.teal)
    sub('Both settle at 1 V.',82,423)
    sub('One millisecond in',82,504)
    g.label(82,568,before.step[19].toFixed(3)+' V   before',34,'#a04720',600)
    g.label(82,626,after.step[19].toFixed(3)+' V   after',34,t.teal,600)
    plot([before.step,after.step],730,246,751,365,end,['#b45728',t.teal])
    const x=730+751*19/59
    g.line(x,224,x,627,t.deep,2,'5 6')
    g.mid(x,645,'1 ms',21,t.ink,550)
    for(let [i,data] of [before,after].entries())if(end>=19)g.circle(x,246+365*(1-data.step[19]),8,t.paper,i?t.teal:'#b45728',4)
 })
 if(tiny)show(59,ticks)
 else{
    for(let j=0;j<30;j++)show(Math.round(j*59/29),2)
    show(59,ticks-60)
 }
})
beat('Ohmkind. Give your idea a circuit. Try the offline studio.',4,ticks=>{
 plate(5,'06   /   Try it offline',ticks,()=>{
   head('Give your idea',303,74);head('a circuit.',391,74,t.teal)
   sub('Open Ohmkind.html',80,493,33);sub('and try Fern friend.',80,539,33)
   demo(654,224,860,day[320])
 })
})
A.equal(at,29*fps)
out('movie.json',JSON.stringify({width:w,height:h,fps,frames},null,2)+'\n')
out('ohmkind.srt',captions.join('\n'))
if(save){
 const write=(name,src)=>fs.writeFileSync(path.join(__dirname,name),src)
 write('Ohmkind.srt',captions.join('\n'))
 write('story.json',JSON.stringify({ticks:at,seconds:at/fps,frameRate:fps,width:w,height:h,scenes:frames.length,simulated:true,before:before.step[19],after:after.step[19],failed:earlier.problems,total:current.total},null,2)+'\n')
 g=new a.Canvas(w);g.rect(0,0,w,h,t.paper);a.wordmarkF(g,77,70,1.55)
 head('Give your idea',338,76);head('a circuit.',430,76,t.teal);sub('An offline electronics studio.',81,532,33)
 demo(655,230,870,day[280])
 g.line(78,763,1522,763,'#c2d6c9',2);g.label(78,821,'Ohmkind   /   Fern friend',24,t.deep,550)
 g.label(1522,821,'Interactive simulation',24,t.teal,500,'end')
 write('social.svg',g.svg(h,true))
 const logo=(full)=>
    {const art=new a.Canvas(full?327:84);a.wordmarkF(art,3,0,2,full);return art.svg(84).replace(/<rect width="[^"]+" height="[^"]+" fill="[^"]+"\/>/,'')}
 write('mark.svg',logo(false));write('wordmark.svg',logo(true))
}
console.log('Prepared',frames.length,'different scenes for',at,'frames at',fps,'fps.')

