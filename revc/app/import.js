// Bounded, nonexecuting readers. Device models and unknown commands are never guessed.
function requireBG(ok,why){if(!ok)throw Error(why)}
function fields(s){return s.trim().split(/\s+/)}
const values={p:1e-12,n:1e-9,u:1e-6,m:1e-3,k:1e3,meg:1e6,g:1e9,t:1e12,f:1e-15,'':1}
function scalar(token){
  const s=String(token).trim().replace(/[μµ]/g,'u').replace(/Ω$/,'').replace(/^(.*?\d)([kmunp])([0-9]+)$/i,'$1.$3$2')
  const match=/^([+-]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?)(meg|[tgkmunpf]?)(?:ohms?|hz|farads?|henry|[fvh])?$/i.exec(s)
  requireBG(match && Number.isFinite(Number(match[1])), 'Unresolved value “'+token+'”. Use a number such as 10k or 100n.')
  return Number(match[1])*values[match[2].toLowerCase()]
}
function si(n,unit='',digits=3){
  if(!Number.isFinite(n))return 'Unknown'
  if(n===0)return '0'+(unit?' '+unit:'')
  let scale=Math.max(-5,Math.min(4,Math.floor((Math.log10(Math.abs(n))+1e-10)/3)))
  let mant=Number((n/10**(scale*3)).toPrecision(digits))
  if(Math.abs(mant)>=1000&&scale<4){mant/=1000;scale++}
  return (mant+' '+['f','p','n','µ','m','','k','M','G','T'][scale+5]+unit).trim()
}
const NAMES={R:'Resistor',L:'Inductor',C:'Capacitor',V:'Source',E:'Ideal buffer',W:'Jumper'}
const UNITS={R:'Ω',L:'H',C:'F',V:'V',E:'V/V'}
const partValue=p=>p.kind==='W'?'Wire':si(p.value,UNITS[p.kind],4)+(p.acOnly?' AC':'')
function nodeName(token){
 const n=String(token).toLowerCase().replace(/^\/+/, '')
 requireBG(/^[a-z0-9_+./():-]{1,48}$/.test(n),'Unsupported or missing node “'+token+'”.')
 return ['gnd','ground','0'].includes(n)?'0':n
}
function safeRef(r){
 r=r.toUpperCase()
 requireBG(/^[A-Z][A-Z0-9_]{0,15}$/.test(r),'Invalid reference “'+r+'”.')
 return r
}
function numericPart(ref,nets,label,format,extra={}){
 ref=safeRef(ref);const kind=ref[0]
 requireBG('RLCVE'.includes(kind),'Unresolved model '+ref+'. Export a reviewed linear equivalent. No simulation was started.')
 requireBG(nets.length===(kind==='E'?4:2),'Check the pin count of '+ref+'.')
 let unitLabel=label
 if(format!=='SPICE'){
    unitLabel=label.replace(/(Ω|ohm|V|F|H)$/,'').replace(/M$/,'meg').replace(/^(\d+)R(\d*)$/i,'$1.$2')
 }
 const value=scalar(unitLabel)
 requireBG(Number.isFinite(value)&&Math.abs(value)>=1e-15&&Math.abs(value)<=1e12&&(value>0||kind==='E'),'Unsupported range for '+ref+'.')
 const ns=nets.map(nodeName)
 requireBG(ns[0]!==ns[1],ref+' connects back to the same net. Check the wiring.')
 requireBG(kind!=='V'||value<=3,'BenchGuide only models positive DC sources up to 3 V. Outputs remain locked.')
 return {ref,kind,nets:ns,value,polar:kind==='V'||kind==='E'||kind==='C',tol:({R:.01,L:.05,C:.05,E:.02,V:0})[kind],...extra}
}
// Parse only the documented KiCad export tree. No external entities or file resolution.
function kicadTree(text){
 const max=50000
 let root=[],stack=[root],count=0
 const tokens=text.match(/"(?:[^"\\]|\\.)*"|\(|\)|[^\s()"]+/g)||[]
 for(const tok of tokens){
   requireBG(++count<max&&stack.length<=48,'KiCad export too large or deeply nested.')
   if(tok==='('){let x=[];stack.at(-1).push(x);stack.push(x)}
   else if(tok===')'){requireBG(stack.length>1,'Mismatched KiCad parenthesis.');stack.pop()}
   else stack.at(-1).push(tok.startsWith('"')?JSON.parse(tok):tok)
 }
 requireBG(stack.length===1&&root.length===1&&root[0][0]==='export','Use KiCad’s netlist export. A raw .kicad_sch drawing needs export first.')
 return root[0]
}
function kicadParts(text,xml){
 const nodes=[],components=[]
 if(xml){
   requireBG(!/<!DOCTYPE|<!ENTITY|<\?xml-stylesheet/i.test(text),'Only standalone KiCad export XML is supported.')
   const section=(src,n)=>Array.from(src.matchAll(new RegExp('<'+n+'\\b([^>]*)>([\\s\\S]*?)</'+n+'>','g')))
   const attr=(s,k)=>{
     const m=new RegExp('(?:^|\\s)'+k+'\\s*=\\s*["\']([^"\']+)["\']').exec(s)
     requireBG(m,'Missing KiCad '+k+'.');return m[1]
   }
   requireBG(/<export\b/.test(text)&&/<\/export>/.test(text),'Use a KiCad netlist export.')
   for(let [,a,s] of section(text,'comp'))components.push([attr(a,'ref'),section(s,'value')[0]?.[2]])
   for(let [,a,s] of section(text,'net')){
     let name=attr(a,'name')
     for(let [,c] of s.matchAll(/<node\b([^>]+)\/?\s*>/g))nodes.push([name,attr(c,'ref'),attr(c,'pin')])
   }
 }else{
   const t=kicadTree(text)
   const all=(a,k)=>a.filter(x=>Array.isArray(x)&&x[0]===k)
   const one=(a,k)=>{const hits=all(a,k);requireBG(hits.length===1,'Missing or duplicate '+k+' in KiCad export.');return hits[0]}
   const val=(a,k)=>one(a,k)[1]
   for(const c of all(one(t,'components'),'comp'))components.push([val(c,'ref'),val(c,'value')])
   for(const n of all(one(t,'nets'),'net'))for(const p of all(n,'node'))nodes.push([val(n,'name'),val(p,'ref'),val(p,'pin')])
 }
 const pins=new Map()
 for(let [ref,v] of components){requireBG(ref&&v&&!pins.has(ref),'Check for missing or duplicate KiCad references or values.');pins.set(ref,new Map())}
 for(const [name,ref,pin] of nodes){
   requireBG(pins.has(ref)&&!pins.get(ref).has(pin),'Unresolved or repeated pin '+ref+'.'+pin)
   pins.get(ref).set(pin,name)
 }
 return components.map(([r,v])=>{
    const net=pins.get(r),count=r[0].toUpperCase()==='E'?4:2
    const ns=Array.from({length:count},(_,i)=>net.get(String(i+1)))
    requireBG(ns.every(Boolean)&&net.size===count,'Unresolved package or unconnected terminal on '+r+'.')
    return numericPart(r,ns,v,'KiCad')
 })
}
function parseDesign(source,title='Imported circuit',target=''){
 requireBG(typeof source==='string'&&source.length<=240000,'Input is empty or over 240 kB.')
 let src=source.replace(/^\uFEFF/,'').trim()
 let format='SPICE',parts=[]
 const hints={}
 if(/^\(kicad_sch\b/i.test(src))throw Error('Use KiCad → Export Netlist → KiCad or XML. A drawing alone does not supply this pin map.')
 if(/^\(export\b/i.test(src)||/^<\?xml|^<export\b/i.test(src)){
   format='KiCad';parts=kicadParts(src,src[0]==='<')
 }else{
   if(/^version /i.test(src)){
     requireBG(src.split('\n').length<=600,'Schematic too large for the carrier.')
     format='LTspice'
     const filtered=src.split(/\r?\n/).filter(l=>!/^TEXT\s.*!\.(?:ac|op|tran)\b/i.test(l)).join('\n')
     src=ascToDeck(filtered,hints)
   }
   for(let l of src.split(/\r?\n/)){
     let line=l.split(';')[0].trim()
     if(!line||line[0]==='*')continue
     let w=fields(line),ref=w.shift().toUpperCase()
     if(ref==='.END')break
     if(['.TITLE','.TRAN','.AC','.OP'].includes(ref))continue
     requireBG('RLCVE'.includes(ref[0]),'Unresolved model or directive “'+ref+'”. Linear R, L, C, V and E are supported.')
     if(ref[0]==='C'&&/;\s*nonpolar\s*$/i.test(l))hints[ref]={polar:false}
     if(ref[0]==='V'){
        if(w[2]?.toLowerCase()==='dc')w.splice(2,1)
        if(/^0(?:\.0+)?$/.test(w[2])&&w[3]?.toLowerCase()==='ac')w.splice(2,1)
        if(w[2]?.toLowerCase()==='ac'){
           w.splice(2,1)
           if(w.length===4&&w[3]==='0')w.pop()
           hints[ref]={acOnly:true}
        }
     }
     requireBG(w.length===(ref[0]==='E'?5:3),'Review '+ref+'. Use one value per device, with no unresolved model names.')
     const value=w.pop()
     parts.push(numericPart(ref,w,value,format==='LTspice'?'SPICE':format,hints[ref]))
   }
 }
 const nets=[...new Set(parts.flatMap(p=>p.nets))]
 requireBG(parts.length>0&&nets.includes('0'),'Add a return node labelled 0 or GND.')
 requireBG(new Set(parts.map(p=>p.ref)).size===parts.length,'Duplicate part reference. Give each part a unique name.')
 requireBG(nets.length<=12,'This design needs more than twelve independent strips.')
 const inputs=parts.filter(p=>p.kind==='V')
 const out=target?nodeName(target):nets.includes('out')?'out':nets.filter(n=>n!=='0'&&!inputs.some(p=>p.nets[0]===n)).at(-1)
 requireBG(!target||nets.includes(out),'Output node “'+target+'” is absent from this netlist.')
 const normalized=parts.map(netlistLine).join('\n')
 const canSim=inputs.length===1&&inputs[0].nets[1]==='0'&&out&&out!=='0'&&out!==inputs[0].nets[0]
 return {acPractice:inputs.some(p=>p.acOnly),name:title.slice(0,60),source,format,parts,nets,out:out||null,normalized,canSim:!!canSim,modelOnly:parts.some(p=>p.kind==='E')}
}

function netlistLine(p){
 return [p.ref,...p.nets,...(p.acOnly?['AC']:[]),p.value.toExponential(10)].join(' ')+(p.kind==='C'&&p.polar===false?' ; nonpolar':'')
}
