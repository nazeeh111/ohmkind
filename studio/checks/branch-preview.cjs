'use strict'
// A figure drawn from the shipped app at two assignments of the same record.
const fs=require('node:fs'),path=require('node:path'),A=require('node:assert/strict')
const api=require('../api.cjs'),x=api.DockBG,u=x.fresh(api.start())
const act=(...ids)=>ids.forEach(k=>x.action(u,k))
act('tone:twins','tone:sampleAt:0')
const v=x.fxSession(u),p=v.tone.answer
const chart=x.render(u).split('class="tn-trace"')[1].match(/<svg [\s\S]*?<\/svg>/)[0]
A.equal(p.hz,300)
A.equal(v.tone.locator.report.possibilities[0].node,'gold')
const peak=Math.round(1000*p.input.peak)
const graph=chart.replace(/^<svg[^>]*>/,'').replace(/<\/svg>$/,'')
act('tone:reviewPoint')
const choices=v.tone.locator.trial.options
const idx=choices.findIndex(a=>a.ref==='C1'&&a.node==='blue')
A(idx>0&&Math.abs(choices[idx].value-220e-9)<1e-11)
function picture(i,prefix,point){
 act('tone:tryPoint:'+i)
 const html=x.render(u)
 const svg=html.split('class="rs-surface"')[1].match(/<svg [\s\S]*?<\/svg>/)[0]
 const hole=html.match(/CH1 · (blue|gold) · ([A-E]\d+)/)
 A.equal(hole[1],point)
 const body=svg.replace(/^<svg[^>]*>/,'').replace(/<\/svg>$/,'')
   .replace(/id="([^"]+)"/g,'id="'+prefix+'-$1"').replaceAll('url(#','url(#'+prefix+'-')
 return {body,hole:hole[2]}
}
const a=picture(0,'left','gold'),b=picture(idx,'right','blue')
A.notEqual(a.hole,b.hole)
const cap=x.readingSites(v,{part:'C1'}).rows.map(r=>r.available[0])
const pos=hole=>[86+(+hole.slice(1)-1)*51,81+(hole.charCodeAt(0)-65)*46]
const [start,end]=cap.map(pos)
A.equal(start[1],end[1])
const cx=(start[0]+end[0])/2,cy=start[1]
const highlight=`<rect x="${cx-28}" y="${cy-20}" width="56" height="40" fill="none" stroke="#bb591e" stroke-width="3" rx="9"/>
<path d="M${cx} ${cy+20}v17" stroke="#bb591e" stroke-width="3"/>
<rect x="${cx-20}" y="${cy+29}" width="40" height="28" fill="#9b4516" rx="7"/>
<text x="${cx}" y="${cy+50}" font-size="21" font-weight="700" fill="#fff" text-anchor="middle">C1</text>`
const columns=[[a,'Gold','C1 at 100 nF','As drawn'],[b,'Blue','C1 at 220 nF','A changed capacitor']]
const plates=columns.map(([map,name,value,caption],i)=>`<g transform="translate(${26+442*i} 257)">
<rect width="424" height="288" rx="13" fill="#e5ede7"/>
<text x="17" y="33" font-size="21" font-weight="600" fill="#19392e">${name} · ${map.hole}</text>
<text x="405" y="32" text-anchor="end" font-size="16" fill="#345d51">${value}</text>
<g transform="translate(7 41) scale(.558)">${map.body}${i?highlight:''}</g>
<path d="M18 238H406" stroke="#bacfc3"/>
<circle cx="26" cy="262" r="6" fill="${i?'#bc6427':'#207958'}"/>
<text x="42" y="269" font-size="17" fill="#244938">${caption}</text>
<text x="405" y="269" text-anchor="end" font-size="17" font-weight="600" fill="#244938">${peak} mV</text>
</g>`).join('')
const svg=`<svg xmlns="http://www.w3.org/2000/svg" width="920" height="573" viewBox="0 0 920 573" role="img" aria-labelledby="name why">
<title id="name">Which branch produced the trace?</title>
<desc id="why">At 300 Hz, the modeled output on gold at ${a.hole} with the marked components can also occur on blue at ${b.hole} after replacing C1 with 220 nF. The synthetic recording used blue. The voltage alone cannot establish the location.</desc>
<rect width="920" height="573" rx="18" fill="#162126"/>
<g font-family="Arial, sans-serif">
<text x="32" y="43" font-size="27" font-weight="600" fill="#f1f6f4">Which branch produced the trace?</text>
<text x="885" y="41" text-anchor="end" font-size="16" fill="#b8c9c9">BenchGuide  /  Simulation</text>
<rect x="26" y="67" width="868" height="171" rx="13" fill="#0c171c"/>
<g transform="translate(34 76) scale(1.025 .90)">${graph}</g>
<path d="M598 83V222" stroke="#3d4f59"/>
<g transform="translate(622 0)">
<text y="112" font-size="21" fill="#f3f6f6" font-weight="600">${p.hz} Hz</text>
<path d="M0 148H32" stroke="#86ecc0" stroke-width="3"/>
<text x="45" y="154" font-size="17" fill="#adf3d8">CH1 · ${peak} mV peak</text>
<path d="M0 187H32" stroke="#ffc277" stroke-width="3" stroke-dasharray="7 4"/>
<text x="45" y="193" font-size="17" fill="#ffd199">CH2 · ${+p.output.peak.toPrecision(3)} V peak</text>
</g>${plates}
</g></svg>
`
A(!/NaN|undefined|<script|javascript:|data-aim=|href=|\bon\w+=/i.test(svg))
const ids=Array.from(svg.matchAll(/\bid="([^"]+)"/g),m=>m[1])
A.equal(ids.length,new Set(ids).size)
for(const [,key] of svg.matchAll(/url\(#([^)]+)\)/g))A(ids.includes(key))
const file=path.join(__dirname,'../preview/branches.svg')
if(process.argv[2]==='--record')fs.writeFileSync(file,svg,{flag:'wx'})
else A.equal(process.argv[2],'--check')
A.equal(fs.readFileSync(file,'utf8'),svg)
console.log(JSON.stringify({holes:[a.hole,b.hole],hz:p.hz,mV:peak,physical:false}))
