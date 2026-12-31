'use strict'
// Draw a linked example from the shipped board, path, and 400-point trace.
const fs=require('node:fs'),path=require('node:path'),A=require('node:assert/strict')
const api=require('../api.cjs'),x=api.DockBG
const u=x.fresh(api.start('fern'))
x.action(u,'cu:example:A')
x.action(u,'cu:peak')
const {f,pins,path:route}=x.cuInfo(u),{trace,values,peak,value}=x.cuSignal(u)
A.deepEqual(pins.map(p=>p.key),['J1.1','J2.1'])
A.deepEqual(route.refs,['R1'])
A(!route.physical&&values.length===400)
A.equal(peak,f.at)
u.width=920;u.height=432
const scene=x.artwork(u).replace(/^<svg[^>]*>/,'').replace(/<\/svg>$/,'')
  .replace(/ data-aim="[^"]+" style="cursor:pointer"/g,'')
const h=trace[peak].ms,v=+(value*1000).toFixed(1),label=h+' ms · '+v+' mV'
const left=52,right=868
const time=i=>+(left+(right-left)*trace[i].ms/4000).toFixed(2)
const y=i=>+(555-36*values[i]/Math.abs(value)).toFixed(2)
const step=trace.map((_,i)=>i?'H'+time(i)+'V'+y(i):'M'+time(i)+' '+y(i)).join('')
const tag=Math.max(140,Math.min(780,time(peak)))
const svg=`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 920 622" width="920" height="622" role="img" aria-labelledby="name about">
<title id="name">Follow J1.1 through R1 to J2.1</title>
<desc id="about">At ${h} milliseconds the simulated voltage difference peaks at ${v} millivolts. The path includes ${route.mm} mm of copper. It does not establish physical continuity.</desc>
<defs><pattern id="grid" width="18" height="18" patternUnits="userSpaceOnUse"><circle cx="9" cy="9" r=".75" fill="#3b4951"/></pattern></defs>
<rect width="920" height="622" rx="14" fill="#121b21"/>
<rect width="920" height="458" rx="14" fill="url(#grid)"/>
<g transform="translate(0 13)">${scene}</g>
<path d="M0 458H920" stroke="#31414a"/>
<g font-family="system-ui, sans-serif">
<text x="36" y="489" font-size="17" font-weight="600" fill="#edf5f3">Across R1</text>
<text x="884" y="489" text-anchor="end" font-size="15" fill="#bdcace">${route.mm} mm of copper · Simulated</text>
<path d="M52 555H868 M256 523V590 M460 523V590 M664 523V590" stroke="#475862" stroke-dasharray="4 4"/>
<path d="${step}" fill="none" stroke="#82ebc6" stroke-width="2.2" stroke-linejoin="round"/>
<path d="M${time(peak)} 507V591" stroke="#ffd197"/>
<circle cx="${time(peak)}" cy="${y(peak)}" r="5.4" fill="#ffd197" stroke="#11231f" stroke-width="2"/>
<rect x="${tag-89}" y="484" width="178" height="28" rx="6" fill="#ffcf90"/>
<text x="${tag}" y="503" font-weight="600" text-anchor="middle" font-size="15" fill="#1b2428">${label}</text>
${Array.from({length:5},(_,i)=>`<text x="${52+204*i}" y="607" font-size="14" text-anchor="middle" fill="#adbdc8">${i} s</text>`).join('')}
</g></svg>
`
A(!/NaN|undefined|<script|javascript:|data-aim=|href=/i.test(svg))
const file=path.join(__dirname,'../preview/pads.svg')
if(process.argv[2]==='--record')fs.writeFileSync(file,svg,{flag:'wx'})
else A.equal(process.argv[2],'--check')
A.equal(fs.readFileSync(file,'utf8'),svg)
console.log(JSON.stringify({peakMs:h,millivolts:v,mm:route.mm,physical:false}))
