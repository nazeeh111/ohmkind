// The overlay asks what would happen at the top of the assumed loading range.
// It never changes a calibrated measurement or grants a permit.
function loadingBudgetD(r=100000,hz=10000,taps=1,extra=0){
 requireBG(finite(r)&&r>=1000&&r<=1e6&&finite(hz)&&hz>=1&&hz<=1e4&&[1,2,3].includes(taps)&&finite(extra)&&extra>=0&&extra<=50,'Use 1 kΩ to 1 MΩ, 1 Hz to 10 kHz, 1–3 strips and 0–50 pF.')
 const q=metersD(r,hz,taps,extra)
 const inside=(f,p)=>{const m=metersD(r,f,taps,p).now;return Math.abs(m.db)<=.5&&Math.abs(m.phase)<=5}
 function lastPass(lo,hi,pass){
    if(!pass(lo))return null
    if(pass(hi))return hi
    for(let i=0;i<27;i++){const v=(lo+hi)/2;if(pass(v))lo=v;else hi=v}
    return lo
 }
 const testedTone=tones.some(f=>Math.abs(hz-f)<1e-8)
 const nominalProfile=r<=100000&&taps===1&&!extra&&testedTone
 const highest=lastPass(1,1e4,f=>inside(f,extra))
 const extraLimit=lastPass(0,50,v=>inside(hz,v))
 const within=inside(hz,extra)
 const sampled=tones.filter(f=>inside(f,extra)).at(-1)||null
 return {resistance_ohm:r,hz,taps,extra_per_strip_pf:extra,phase_deg:q.now.phase,gain_db:q.now.db,
    revC_phase_deg:q.old.phase,revC_gain_db:q.old.db,phase_margin_deg:5-Math.abs(q.now.phase),
    within_signal_target:within,within_reference_assumptions:within&&nominalProfile,
    max_hz_in_plot:highest,highest_passing_test_hz:sampled,max_added_pf_in_range:extraLimit,physical_qualification:false}
}
function budgetTextD(p){
 const delta=Math.abs(p.phase_margin_deg).toFixed(3)
 const slack=p.phase_margin_deg>=0?delta+'° left before the 5° phase limit.':delta+'° beyond the 5° phase limit.'
 const cap=p.max_added_pf_in_range
 const line=cap==null?'The base path already misses at this frequency.':cap>=50?'The predicted allowance reaches the 50 pF sweep limit.':
     'The predicted limit is +'+cap.toFixed(3)+' pF per strip at '+si(p.hz,'Hz',4)+'.'
 let why=''
 if(p.taps>1)why='Each extra strip loads the signal again. Single-strip calibration no longer applies.'
 else if(p.resistance_ohm>1e5)why='Sources above 100 kΩ fall outside the receiver profile. A low-frequency prediction cannot qualify them.'
 else if(p.extra_per_strip_pf>0)why='This is beyond the assumed tap load. The original calibration cannot be applied just because a lower frequency passes.'
 else why='The receiver buffers each strip before the selector. This path still needs a measured load, a separate reference and a valid return.'
 return [slack+' '+line,why]
}
function budgetCSVD(s){
 const header='source_ohm,frequency_hz,taps,extra_pf_per_strip,revC_phase_deg,revD_phase_deg,revC_db,revD_db,within_signal_target,physical_qualification'
 return [header,...Array.from({length:121},(_,i)=>{
    const r=s.loadR||1e5,f=10**(i/30),n=s.taps||1,e=s.extraPF||0,q=metersD(r,f,n,e)
    return [r,f,n,e,q.old.phase,q.now.phase,q.old.db,q.now.db,Math.abs(q.now.phase)<=5&&Math.abs(q.now.db)<=.5,false].join(',')
 })].join('\n')+'\n'
}
function loadingPage(g,s,y){
 const m=s.margin,w=g.w-2*m,n=w<910,left=n?w:w-361,x=n?m:m+left+16,side=n?w:345
 const t=sectionTitle(g,s,m,y,w,'Probe loading','A probe changes the signal it reads. Try adding 1 pF to a 100 kΩ source at 10 kHz. The 5° limit is close.',true)
 const r=s.loadR||100000,taps=s.taps||1,hz=s.loadHz||10000,e=s.extraPF||0
 const mode=s.loadMode||'phase',z=loadingBudgetD(r,hz,taps,e)
 const curve=Array.from({length:121},(_,i)=>10**(i/30))
 const results=curve.map(v=>metersD(r,v,taps,e))
 const series={kind:mode,time:false,x:curve,input:results.map(v=>v.old[mode]),y:results.map(v=>v.now[mode])}
 const end=t+scopeD(g,s,m,t,left,series,{title:'Probe error',labels:['Rev C','Rev D'],action:'load-mode',entries:[['phase','Phase'],['db','Gain']],h:left<550?344:315,precision:3,limit:mode==='phase'?-5:-.5,read:mode==='phase'?'Limit −5°':'Limit −0.5 dB'})
 const b=n?end+15:t,a=x+18,iw=side-36
 card(g,x,b,side,534)
 g.label(a,b+34,'Source resistance',16,D.ink,600)
 segments(g,a,b+50,iw,[['1000','1k'],['10000','10k'],['100000','100k'],['1000000','1M']],String(r),'source-ohms')
 g.label(a,b+114,'Connected strips',14,D.quiet,550)
 segments(g,a,b+128,iw,[['1','One'],['2','Two'],['3','Three']],String(taps),'taps')
 g.label(a,b+192,'Extra per strip · pF',14,D.quiet,550)
 segments(g,a,b+206,iw,[['0','0'],['0.5','0.5'],['1','1'],['2','2'],['5','5'],['10','10']],String(e),'extra-pf')
 rowD(g,a,b+272,iw,'Frequency',si(hz,'Hz',4))
 segments(g,a,b+286,iw,[['100','100 Hz'],['1000','1 kHz'],['10000','10 kHz']],String(hz),'load-hz')
 const label=v=>v.toFixed(3)
 rowD(g,a,b+356,iw,'C phase error',label(z.revC_phase_deg)+'°')
 rowD(g,a,b+386,iw,'D phase error',label(z.phase_deg)+'°',Math.abs(z.phase_deg)>5?D.red:D.accent)
 rowD(g,a,b+416,iw,'D gain error',label(z.gain_db)+' dB',Math.abs(z.gain_db)>.5?D.red:D.accent)
 const within=z.within_signal_target
 pill(g,a,b+438,within?'Meets signal targets':'Misses signal targets',within?D.accent:D.amber,within?D.mint:D.sand)
 g.label(a,b+496,z.within_reference_assumptions?'Inside reference model':'Outside reference model',14,D.ink,550)
 g.label(a,b+517,'Simulation only · no hardware approval',12.5,D.quiet)
 const cy=n?b+548:end+14,uw=left-38
 const why=budgetTextD(z)
 const ht=166+why.reduce((sum,q)=>sum+wrap(q,uw-4,14).length*20,0)
 card(g,m,cy,left,ht)
 const xx=m+19
 g.label(xx,cy+33,'How much room is left?',16,D.ink,600)
 let k=g.para(xx,cy+62,uw,why[0],14,20,D.quiet)
 k=g.para(xx,k+10,uw,why[1],14,20,D.quiet)
 divider(g,xx,k+6,uw)
 rowD(g,xx,k+33,uw,'Highest passing tone',z.highest_passing_test_hz?si(z.highest_passing_test_hz,'Hz'):'None')
 rowD(g,xx,k+65,uw,'Upper limit in plot',z.max_hz_in_plot==null?'Below 1 Hz':si(z.max_hz_in_plot,'Hz',4))
 const tail=Math.max(b+548,cy+ht+14)
 act(g,m,tail,(w-10)/2,40,'reset-loading','Reset model','normal','reset')
 act(g,m+(w+10)/2,tail,(w-10)/2,40,'file:loading','Curve CSV','mint','save')
 return tail+42
}
