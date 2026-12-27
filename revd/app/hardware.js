function metersD(r,hz,taps=1,extra=0){
 const p=KIT.scan.envelope_point,f=2*pi*hz
 const shunt=(g,c)=>[g,f*c*1e-12]
 const add=(a,b)=>[a[0]+b[0],a[1]+b[1]]
 const attenuation=(a,z)=>inv(add([1,0],times(a,[z,0])))
 const load=(a,z)=>times(a,attenuation(a,z))
 const ya=shunt(1/p.ad2_ohm,p.ad2_pf+p.cable_pf)
 const ym=add(shunt(0,p.common_pf),load(ya,p.series))
 const yp=add(shunt(0,p.branch_pf),load(ym,p.switch))
 const yi=shunt(1/p.rin,p.input_pf)
 const yt=add(shunt(0,p.tap_pf+extra),load(yi,p.guard))
 const phase=-f*p.skew_ns*1e-9
 const v=[[p.gain*Math.cos(phase),p.gain*Math.sin(phase)],inv([1,hz/p.gbw]),attenuation(yt,r*taps),attenuation(yi,p.guard),attenuation(yp,p.isol),attenuation(ym,p.switch),attenuation(ya,p.series)].reduce(times)
 const convert=z=>({db:20*Math.log10(mod(z)),phase:Math.atan2(z[1],z[0])*180/pi})
 const old=attenuation(shunt(1e-8,95),r+10100)
 const now=convert(v)
 return {now,old:convert(old),valid:r>=1000&&r<=100000&&taps===1&&extra===0&&tones.includes(hz)&&Math.abs(now.db)<=.5&&Math.abs(now.phase)<=5}
}
function hardwarePage(g,s,y){
 const m=s.margin,w=g.w-2*m,n=w<904,wide=n?w:w-370,x=n?m:m+wide+16,side=n?w:354
 const t=sectionTitle(g,s,m,y,w,'Hardware options','The studio runs on its own. Add an illuminated guide for assembly, then a separate receiver for a future instrumented bench.',true)
 const ly=t+orbitControl(g,s,m,t,wide,'Rev D guide','hardware')+16
 const b=n?ly:t,a=x+19,iw=side-38
 card(g,x,b,side,469)
 g.label(a,b+33,'Estimated materials',17,D.ink,600)
 const z=KIT.cost.tiers
 const options=[['Software only',z.software],['Stock mini board',z.stock],['Illuminated guide',z.guide],['Guide + receiver',z.with_receiver],['Full engineering set',z.engineering_set],['Including camera',z.with_camera]]
 options.forEach(([k,v],i)=>{
    const yy=b+76+i*37
    rowD(g,a,yy,iw,k,'$'+v.toFixed(2),i===2||i===3?D.accent:D.ink)
    divider(g,a,yy+11,iw)
 })
 g.para(a,b+312,iw,'Estimated USD. Laptop, AD2 and components assumed. The full set includes $160 for standards, supplies and unfinished safety provisions.',13.5,19,D.quiet,5)
 act(g,a,b+411,iw,40,'go:loading','Explore probe loading','mint','graph')
 let yy=n?b+485:ly
 const hh=wide<580?335:264
 card(g,m,yy,wide,hh)
 g.label(m+18,yy+33,'Compact guide  ·  60 sockets',17,D.ink,600)
 const desc='76.2 × 57.8 mm PCB. Standard 0.38–0.56 mm round leads fit the proposed socket range. No coded plugs. The 3D bodies are illustrative. Confirm actual fit.'
 g.para(m+18,yy+65,wide-36,desc,14,20,D.quiet,6)
 g.para(m+18,yy+hh-119,wide-36,'Keep the DUT unpowered and disconnected. Only lamp cues can be sent. Interlocks and physical performance remain unverified.',13.5,18,D.amber,4)
 act(g,m+17,yy+hh-58,(wide-43)/2,41,s.live?'disconnect':'connect',s.live?'Disconnect':'Link lamps','normal','usb')
 act(g,m+26+(wide-43)/2,yy+hh-58,(wide-43)/2,41,'go:camera','Camera','normal','camera')
 const ly2=n?yy+hh+14:b+483
 card(g,x,ly2,side,177)
 g.label(a,ly2+31,'Under the board',16,D.ink,600)
 segments(g,a,ly2+49,iw,[['scope','Receiver'],['cold','Cold test']],s.layer,'layer')
 g.para(a,ly2+113,iw,s.layer==='cold'?'Two selector cards support separate force and sense paths. A split pickup is needed for contact proof.':'Each strip has a dedicated buffer before selection. Both scope channels are captured together.',13,18,D.quiet,3)
 act(g,x,ly2+191,side,42,'go:station','Follow station records','mint','clock','arrow')
 return Math.max(yy+hh,ly2+233)
}
