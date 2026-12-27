// Strict local LTspice reader for supported symbols. Resolve junctions before naming nodes.
function ascToDeck(src,meta={}){
 const defs={res:['R',16,16,96],res2:['R',16,0,64],ind2:['L',16,16,96],cap:['C',16,0,64],polcap:['C',16,0,64],ind:['L',16,16,96],voltage:['V',0,16,96]}
 const parent=new Map(),coords=new Map(),symbols=[],wires=[],flags=[],names=new Map()
 const point=(x,y)=>{if(!Number.isInteger(x)||!Number.isInteger(y))throw Error('Invalid coordinate')
   const key=x+','+y;coords.set(key,[x,y]);return key}
 function root(x){while(parent.has(x))x=parent.get(x);return x}
 function join(a,b){a=root(a);b=root(b);if(a!=b)parent.set(b,a)}
 const bad=line=>{throw Error('Unsupported model or schematic record: '+line)}
 for(const line of src.split(/\r?\n/)){
   const [cmd,a,b,c,d,...extra]=line.trim().split(/\s+/)
   switch(cmd.toUpperCase()){
    case 'WIRE':wires.push([point(+a,+b),point(+c,+d)]);break
    case 'FLAG':flags.push([point(+a,+b),c.toLowerCase()]);break
    case 'SYMBOL':{
     const def=defs[a.toLowerCase()]
     if(!Array.isArray(def)||!/^[RM](0|90|180|270)$/.test(d))bad(line)
     symbols.push({plain:a.toLowerCase()==='cap',kind:def[0],ends:def.slice(2).map(y=>{let x=def[1];for(let j=0;j<+d.slice(1);j+=90)[x,y]=[-y,x]
     if(d[0]==='M')x=-x
     return point(+b+x,+c+y)})});break}
    case 'SYMATTR':{
     const item=symbols.at(-1),value=[b,c,d,...extra].filter(v=>v!==undefined).join(' ')
     if(!item||!['InstName','Value'].includes(a)||item[a]||!b)bad(line)
     if(c&&!(a==='Value'&&item.kind==='V'&&/^(?:(?:dc )?0(?:\.0+)? )?ac [^ ]+(?: 0)?$|^dc [^ ]+$/i.test(value)))bad(line)
     item[a]=value;break}
    case 'TEXT':if(line.includes('!'))bad(line);break
    case 'VERSION':case 'SHEET':case 'WINDOW':case 'LINE':case 'CIRCLE':case 'RECTANGLE':case '':break
    default:bad(line)
   }
 }
 for(const [u,v] of wires){
  const [a,b]=coords.get(u),[c,d]=coords.get(v)
  for(const [key,[x,y]] of coords)if((x-a)*(x-c)<=0&&(y-b)*(y-d)<=0&&(x-a)*(d-b)==(y-b)*(c-a))join(u,key)
 }
 for(const [k,n] of flags)join('net:'+n,k)
 for(const [k,n] of flags){if(names.has(root(k))&&names.get(root(k))!==n)bad('conflicting flags');names.set(root(k),n)}
 const name=k=>{let x=root(k),n='n_auto_'+names.size;while([...names.values()].includes(n))n+='_'
 if(!names.has(x))names.set(x,n);return names.get(x)}
 return symbols.map(s=>{if(s.InstName?.[0].toUpperCase()!=s.kind||!s.Value)bad(s.kind);if(s.plain)meta[s.InstName.toUpperCase()]={polar:false};return [s.InstName,...s.ends.map(name),s.Value].join(' ')}).join('\n')
}
