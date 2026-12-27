'use strict'
// Use the complete exported worksheet, including the CSP hash and native UI bindings.
const fs=require('node:fs'),path=require('node:path'),A=require('node:assert/strict'),vm=require('node:vm'),crypto=require('node:crypto')
const file=process.argv.find((k,i)=>i>=2&&k.endsWith('.html'))||path.resolve(__dirname,'../../Ohmkind-Trace.html')
const html=fs.readFileSync(file,'utf8')
const code=html.split('<script>')[1].split('</script>')[0]
const sum=b=>crypto.createHash('sha256').update(b)
A(html.includes("script-src 'sha256-"+sum(code).digest('base64')+"'"))
A(!/href="https?:|<iframe|fetch\(|<script src|<img |<object|<form/i.test(html))
const rows=decodeURIComponent(html.match(/href="data:text\/csv;charset=utf-8,([^"]+)"/)[1]).trim().split('\r\n')
A.equal(rows.length,76)
const set=rows.slice(1).map(row=>row.split(','))
const before=require('../../reve/examples/before.json').raw.capture.samples
const after=require('../../reve/examples/after.json').raw.capture.samples
const ng=require('../receiver/native/readback.json').bench.simulations
const modes=['dc','step','db','phase']
for(const m of modes){
 const group=set.filter(q=>q[0]===m)
 A.equal(group.length,before[m].length)
 for(const [j,r] of group.entries()){
    A.deepEqual(r.slice(6,10).map(Number),[before[m][j],ng.before[m][j],after[m][j],ng.after[m][j]])
    let models=['reference','corner0','corner1','corner2','corner3'].map(k=>ng[k][m][j])
    let pad={dc:.02,step:.05,db:.5,phase:5}[m]
    A.equal(+r[4],Math.min(...models)-pad)
    A.equal(+r[5],Math.max(...models)+pad)
    A.equal(r[10],String(+r[4]<=+r[6]&&+r[6]<=+r[5]))
    A.equal(r[11],'true')
    A.equal(r[12],'false')
 }
}
const nodes={}
for(const m of html.matchAll(/ id="([^"]+)"/g)){
 A(!Object.hasOwn(nodes,m[1]))
 nodes[m[1]]={id:m[1],textContent:'',clientWidth:768,setAttribute(k,v){this[k]=v},getBoundingClientRect(){return {width:this.clientWidth,left:27}},setPointerCapture(n){this.ptr=n}}
}
const events={}
const doc={getElementById(id){A(nodes[id],id);return nodes[id]}}
const box=vm.createContext({document:doc,window:{addEventListener(k,cb){events[k]=cb}}})
vm.runInContext(code,box)
const data=JSON.parse(code.slice(code.lastIndexOf('runTrace(document,window,')+'runTrace(document,window,'.length).trim().slice(0,-1))
const tool=box.traceView(data)
A.equal(nodes.chart.innerHTML,html.split('id="chart">')[1].split('</div>')[0])
A.equal(nodes['before-value'].textContent,'0.096 V')
A.equal(nodes['after-value'].textContent,'0.637 V')
A.equal(nodes.time.textContent,'1 ms')
A.equal(nodes['before-status'].textContent,'Outside range')
const widths=[266,274,319,355,379,380,429,475,476,539,540,654,812,908,1190]
const dir=process.argv.find(k=>k.startsWith('--export='))?.slice(9)
if(dir)fs.mkdirSync(dir,{recursive:false})
let count=0
const failures=[]
for(const width of widths){
 nodes.chart.clientWidth=width;events.resize()
 for(const m of tool.modes){
    nodes[m].onclick()
    A.equal(nodes[m]['aria-pressed'],'true')
    for(const diff of [false,true]){
       if(diff)nodes.delta.onclick()
       A.equal(nodes.band.hidden,diff)
       for(let index=0;index<data[m].length;index++){
          nodes.cursor.value=String(index);nodes.cursor.oninput()
          const draw=tool.draw(m,index,diff,width)
          A.equal(nodes.chart.innerHTML,draw.svg)
          A.equal(nodes.prev.disabled,index===0)
          A.equal(nodes.next.disabled,index===data[m].length-1)
          A.equal(nodes.time.textContent,draw.view.moment)
          A.equal(nodes['cursor']['aria-valuetext'],draw.view.moment)
          A(!/NaN|Infinity|undefined|…/.test(draw.svg))
          const [l,r,t,b]=draw.limits
          for(const [x,y] of draw.coords){
             A.equal(draw.at(x/width),index)
             if(y<t-1||y>b+1||x<l||x>r)failures.push([width,m,index,diff,x,y,'bounds'])
          }
          for(const q of draw.view.readings){
             A.equal(nodes[q.side+'-value'].textContent,q.shown)
             const y=diff?(q.side==='before'?before:after)[m][index]-ng[q.side][m][index]:(q.side==='before'?before:after)[m][index]
             A.equal(q.value,y*(m==='step'&&diff?1000:1))
             A.equal(nodes[q.side+'-status'].className.includes('good'),q.status)
          }
          const axis=[]
          for(const hit of draw.svg.matchAll(/<text x="([^"]+)" y="([^"]+)" text-anchor="(\w+)" [^>]*font-size="(\d+)" [^>]*>([^<]+)<\/text>/g)){
             const w=hit[5].length*Number(hit[4])*.605
             const x=Number(hit[1])-(hit[3]==='middle'?.5:hit[3]==='end'?1:0)*w, y=Number(hit[2])
             if(x<0||x+w>width+.1)failures.push([width,m,index,hit[5],x,w,'edge'])
             for(let label of axis)if(Math.abs(label.y-y)<11&&Math.min(label.end,x+w)-Math.max(label.x,x)>-2)failures.push([width,m,index,label.title,hit[5],'near'])
             axis.push({title:hit[5],x,y,end:x+w})
          }
          if(dir&&[274,812].includes(width)&&index===(m==='step'?19:4))fs.writeFileSync(path.join(dir,m+'-'+(diff?'delta':'signal')+'-'+width+'.svg'),draw.svg)
          count++
       }
       if(diff)nodes.delta.onclick()
    }
    nodes.chart.onpointerdown({isPrimary:true,button:0,pointerId:4,clientX:12})
    A.equal(+nodes.cursor.value,0)
    nodes.chart.onpointermove({pointerId:3,clientX:width+28})
    A.equal(+nodes.cursor.value,0)
    nodes.chart.onpointermove({pointerId:4,clientX:width+28})
    A.equal(+nodes.cursor.value,data[m].length-1)
    nodes.chart.onpointercancel()
    nodes.chart.onpointermove({pointerId:4,clientX:20})
    A.equal(+nodes.cursor.value,data[m].length-1)
    nodes.prev.onclick();nodes.next.onclick()
    A.equal(+nodes.cursor.value,data[m].length-1)
 }
}
nodes.step.onclick()
nodes.cursor.value='19';nodes.cursor.oninput()
nodes.db.onclick()
nodes.cursor.value='3';nodes.cursor.oninput()
nodes.phase.onclick()
A.equal(nodes.time.textContent,'300 Hz')
nodes.step.onclick()
A.equal(nodes.time.textContent,'1 ms')
A.equal(failures.length,0,JSON.stringify(failures.slice(0,8)))
const result={sha256:sum(html).digest('hex'),modes:tool.modes,widths,plotted:count,csvRows:set.length,issues:failures.length,browser:false,hardware:false}
if(process.argv.includes('--record'))fs.writeFileSync(path.join(__dirname,'../data/trace.json'),JSON.stringify(result,null,2)+'\n')
console.log('Checked',count,'cursor positions, exact data, six plots, resizing, gesture cancellation and',set.length,'CSV rows.')
