"""Tighten the pinned circuit readers without changing archived applications."""


def apply(text):
    def edit(old, new):
        nonlocal text
        if text.count(old) != 1:
            raise ValueError(f'Review the parent circuit reader near {old[:72]!r}')
        text = text.replace(old, new)

    # Only KiCad's root-sheet prefix is a display convention. In a SPICE
    # deck, /out and out are distinct nodes, as are ground and 0.
    edit(r"""function nodeName(token){
 const n=String(token).toLowerCase().replace(/^\/+/, '')""",
         r"""function nodeName(token,format){
 const raw=String(token).toLowerCase()
 const n=format==='KiCad'?raw.replace(/^\/+/, ''):raw""")
    edit("['gnd','ground','0'].includes(n)", "['gnd','0'].includes(n)")
    edit("const ns=nets.map(nodeName)", "const ns=nets.map(n=>nodeName(n,format))")
    edit("const out=target?nodeName(target):", "const out=target?nodeName(target,format):")

    # KiCad's RKM notation is case-sensitive. SPICE uses M for milli.
    edit(" const value=scalar(unitLabel)", r""" if(format==='KiCad'){
    unitLabel=unitLabel.replace(/^(\d+)M(\d+)$/,'$1.$2meg')
    requireBG(!/P/.test(unitLabel),'Unsupported KiCad peta prefix on '+ref+'.')
 }
 const value=scalar(unitLabel)""")
    edit(" const nodes=[],components=[]", r""" const nodes=[],components=[],netNames=new Set()
 function recordNet(name){
   const key=nodeName(name,'KiCad')
   requireBG(!netNames.has(key),'Separate KiCad nets would merge as “'+key+'”. Rename one before importing.')
   netNames.add(key)
   return name
 }
 function component(ref,value,fields,library,part){
   for(const name of fields)requireBG(!/^(?:sim[._]|spice|exclude_from_sim)/i.test(name),
     'Unresolved KiCad model or pin assignment on '+ref+'. Export a reviewed linear SPICE equivalent.')
   const extra={}
   if(library!==undefined||part!==undefined){
     const kind=ref[0].toUpperCase()
     const passive=library==='Device'&&/^(?:R|L|C|C_Polarized)(?:_Small)?(?:_US)?$/.test(part)&&part[0]===kind
     const source=library==='Simulation_SPICE'&&part==='VDC'&&kind==='V'
     requireBG(passive||source,'Unresolved KiCad symbol '+library+':'+part+' on '+ref+'. Check its model and pin order.')
     if(kind==='C')extra.polar=part.startsWith('C_Polarized')
   }
   components.push([ref,value,extra])
 }""")
    edit("   for(let [,a,s] of section(text,'comp'))components.push([attr(a,'ref'),section(s,'value')[0]?.[2]])",
         r"""   for(const [,a,s] of section(text,'comp')){
     const libs=Array.from(s.matchAll(/<libsource\b([^>]*)>/g))
     requireBG(libs.length<=1,'Duplicate KiCad symbol entry.')
     const fields=Array.from(s.matchAll(/<(?:field|property)\b([^>]*)>/g),m=>attr(m[1],'name'))
     const lib=libs[0]?.[1]
     component(attr(a,'ref'),section(s,'value')[0]?.[2],fields,
       lib===undefined?undefined:attr(lib,'lib'),lib===undefined?undefined:attr(lib,'part'))
   }""")
    edit("let name=attr(a,'name')", "const name=recordNet(attr(a,'name'))")
    edit("""   for(const c of all(one(t,'components'),'comp'))components.push([val(c,'ref'),val(c,'value')])
   for(const n of all(one(t,'nets'),'net'))for(const p of all(n,'node'))nodes.push([val(n,'name'),val(p,'ref'),val(p,'pin')])""",
         """   for(const c of all(one(t,'components'),'comp')){
     const libs=all(c,'libsource')
     requireBG(libs.length<=1,'Duplicate KiCad symbol entry.')
     const fields=all(c,'fields').flatMap(f=>all(f,'field')).concat(all(c,'property'))
     component(val(c,'ref'),val(c,'value'),fields.map(f=>val(f,'name')),
       libs[0]&&val(libs[0],'lib'),libs[0]&&val(libs[0],'part'))
   }
   for(const n of all(one(t,'nets'),'net')){
     const name=recordNet(val(n,'name'))
     for(const p of all(n,'node'))nodes.push([name,val(p,'ref'),val(p,'pin')])
   }""")
    edit("return components.map(([r,v])=>{", "return components.map(([r,v,extra])=>{")
    edit("return numericPart(r,ns,v,'KiCad')", "return numericPart(r,ns,v,'KiCad',extra)")

    # An LTspice TEXT record can contain several logical lines. Never drop
    # the entire block based on its first command.
    edit(r"""     const filtered=src.split(/\r?\n/).filter(l=>!/^TEXT\s.*!\.(?:ac|op|tran)\b/i.test(l)).join('\n')
     src=ascToDeck(filtered,hints)""", """     src=ascToDeck(src,hints)""")
    edit("    case 'TEXT':if(line.includes('!'))bad(line);break\n    case 'VERSION':case 'SHEET':",
         r"""    case 'TEXT':{
     if(!line.includes('!'))break
     const block=/^TEXT\s+-?\d+\s+-?\d+\s+\w+\s+\d+\s+!(.*)$/i.exec(line.trim())
     if(!block)bad(line)
     for(const command of block[1].split('\\n')){
       if(!/^\.(?:ac|op|tran)(?:\s+[^!\\]*)?$/i.test(command.trim()))bad(command)
     }
     break
    }
    case 'VERSION':
     if(a!=='4'||b)bad(line)
     break
    case 'SHEET':""")
    return text
