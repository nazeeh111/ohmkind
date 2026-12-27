// Deterministic draft exchange. KiCad geometry is mm, y down. Artwork uses y up.
// The card is a passive stage. Its paired headers are boundaries, not controllers.
function cadIdF(n){return '64bb2000-1010-4000-8000-'+Number(n).toString(16).padStart(12,'0')}
function footprintIdF(p){return 'Ohmkind:'+({capacitor:'Radial_P2.54',header:'Pins_1x02_P2.54',resistor:'Axial_P10.16'})[p.type]}
function valueCadF(d,p){
 const l=d.lanes[p.i]
 return p.type==='header'?p.value:p.type==='resistor'?String(l.r):String(l.c)+'nF'
}
function pcbF(d,b){
 const lines=['(kicad_pcb (version 20221018) (generator ohmkind)',
 '  (general (thickness 1.6))','  (paper "A4")','  (layers',
 '    (0 "F.Cu" signal)','    (31 "B.Cu" signal)','    (36 "B.SilkS" user "b.silkscreen")','    (37 "F.SilkS" user "f.silkscreen")',
 '    (38 "B.Mask" user)','    (39 "F.Mask" user)','    (44 "Edge.Cuts" user)','    (49 "F.Fab" user)','  )',
 '  (setup (pad_to_mask_clearance 0.05))','  (net 0 "")']
 const n=net=>b.nets.indexOf(net)+1
 let tick=1000
 for(let name of b.nets)lines.push('  (net '+n(name)+' "/'+name+'")')
 for(const [i,p] of b.parts.entries()){
    const footprint=footprintIdF(p)
    lines.push('  (footprint "'+footprint+'" (layer "F.Cu") (tstamp '+cadIdF(++tick)+')',
      '    (at '+mmF(p.x)+' '+mmF(p.y)+') (path "/'+cadIdF(100+i)+'") (attr through_hole)',
      '    (fp_text reference "'+p.ref+'" (at '+mmF(p.dx/2)+' -1.9) (layer "F.SilkS") (effects (font (size 0.90 0.90) (thickness 0.15))) (tstamp '+cadIdF(++tick)+'))',
      '    (fp_text value "'+valueCadF(d,p)+'" (at '+mmF(p.dx/2)+' '+mmF(p.dy/2)+') (layer "F.Fab") hide (effects (font (size 0.9 0.9) (thickness 0.15))) (tstamp '+cadIdF(++tick)+'))',
      '    (fp_rect (start '+mmF((p.dx-p.w)/2)+' '+mmF((p.dy-p.h)/2)+') (end '+mmF((p.dx+p.w)/2)+' '+mmF((p.dy+p.h)/2)+') (stroke (width 0.10) (type default)) (fill none) (layer "F.Fab") (tstamp '+cadIdF(++tick)+'))')
    for(const pad of p.pads){
       lines.push('    (pad "'+pad.no+'" thru_hole circle (at '+mmF(pad.x-p.x)+' '+mmF(pad.y-p.y)+') (size '+padF+' '+padF+') (drill '+holeF+') (layers "*.Cu" "*.Mask") (net '+n(pad.net)+' "/'+pad.net+'") (tstamp '+cadIdF(++tick)+'))')
    }
    lines.push('  )')
 }
 for(const t of b.tracks)lines.push('  (segment (start '+mmF(t.x1)+' '+mmF(t.y1)+') (end '+mmF(t.x2)+' '+mmF(t.y2)+') (width '+trackF+') (layer "'+(t.side?'B':'F')+'.Cu") (net '+n(t.net)+') (tstamp '+cadIdF(++tick)+'))')
 lines.push('  (gr_rect (start 0 0) (end '+mmF(b.w)+' '+mmF(b.h)+') (stroke (width 0.05) (type default)) (fill none) (layer "Edge.Cuts") (tstamp '+cadIdF(++tick)+'))',')','')
 return lines.join('\n')
}
// All electrical vertices lie on KiCad's 50 mil grid. Symbol pin coordinates
// use the upward local y axis, sheet coordinates the downward y axis.
function schematicCadF(d,b){
 const x=n=>Number((1.27*n).toFixed(4)),pair=(u,v)=>x(u)+' '+x(v)
 const font='(effects (font (size 1.27 1.27)))'
 const lines=['(kicad_sch (version 20230121) (generator ohmkind)','  (uuid '+cadIdF(1)+')','  (paper "A4")',
  '  (title_block (title "Ohmkind   /   Passive input card") (company "Engineering draft. Keep unpowered."))',
  '  (lib_symbols']
 let id=250
 function property(name,value,n,px,py,hide=false){
    return '(property "'+name+'" "'+value+'" (id '+n+') (at '+pair(px,py)+' 0) (effects (font (size 1.27 1.27))'+(hide?' hide':'')+'))'
 }
 const isLeft=p=>p.type==='header'&&p.pads[0].net.endsWith('_IN')
 const component=p=>{
    const y=46+p.i*47
    return p.type==='resistor'?[92,y,0,-3,0,3]:
       p.type==='capacitor'?[121,y+8,7,-1.65,7,1.65]:
       [isLeft(p)?49:181,y+2,0,-6,0,6]
 }
 for(let p of b.parts){
    const lib='Ohmkind:'+p.ref,ref=p.ref[0],cap=p.type==='capacitor',header=p.type==='header',left=isLeft(p)
    const [,,rx,ry,vx,vy]=component(p)
    lines.push('    (symbol "'+lib+'" (pin_names (offset 0) hide) '+(header?'':'(pin_numbers hide) ')+'(in_bom yes) (on_board yes)',
       '      '+property('Reference',ref,0,rx,-ry),'      '+property('Value',valueCadF(d,p),1,vx,-vy),
       '      '+property('Footprint',footprintIdF(p),2,0,0,true),'      '+property('Datasheet','',3,0,0,true),
       '      (symbol "'+p.ref+'_0_1"')
    const stroke='(stroke (width 0.254) (type default)) (fill (type none))'
    if(cap){
       for(const side of [-1,1]){
          const v=side*.635
          lines.push('        (polyline (pts (xy -2.54 '+v+') (xy 2.54 '+v+')) '+stroke+')')
       }
       if(d.lanes[p.i].polar)lines.push('        (text "+" (at -3.81 1.905 0) '+font+')')
    }else if(header){
       lines.push('        (rectangle (start -2.54 4.445) (end 2.54 -4.445) '+stroke+')')
       for(const v of [-2.54,2.54]){
          const side=left?1:-1
          lines.push('        (circle (center 0 '+v+') (radius 0.635) '+stroke+')',
            '        (polyline (pts (xy '+.635*side+' '+v+') (xy '+2.54*side+' '+v+')) '+stroke+')')
       }
    }else lines.push('        (rectangle (start -2.54 1.27) (end 2.54 -1.27) '+stroke+')')
    lines.push('      )','      (symbol "'+p.ref+'_1_1"')
    for(let j of [0,1]){
       const pos=cap?[0,j?-6:6,j?90:270]:header?[left?6:-6,j?-2:2,left?180:0]:[j?6:-6,0,j?180:0]
       lines.push('        (pin passive line (at '+pair(...pos)+' '+pos[2]+') (length '+(cap?6.985:5.08)+') (name "~" '+font+') (number "'+(j+1)+'" '+font+'))')
    }
    lines.push('      )','    )')
 }
 lines.push('  )')
 for(let [i,p] of b.parts.entries()){
    const [u,v,rx,ry,vx,vy]=component(p)
    lines.push('  (symbol (lib_id "Ohmkind:'+p.ref+'") (at '+pair(u,v)+' 0) (unit 1) (in_bom yes) (on_board yes) (uuid '+cadIdF(100+i)+')',
       '    '+property('Reference',p.ref,0,u+rx,v+ry),'    '+property('Value',valueCadF(d,p),1,u+vx,v+vy),
       '    '+property('Footprint',footprintIdF(p),2,u,v,true),'    '+property('Datasheet','',3,u,v,true),
       '    (pin "1" (uuid '+cadIdF(++id)+')) (pin "2" (uuid '+cadIdF(++id)+'))',
       '    (instances (project "input-card" (path "/'+cadIdF(1)+'" (reference "'+p.ref+'") (unit 1))))','  )')
 }
 const note=(msg,u,v,size)=>lines.push('  (text "'+msg+'" (at '+pair(u,v)+' 0) (effects (font (size '+size+' '+size+')) (justify left)) (uuid '+cadIdF(++id)+'))')
 const trace=(...chain)=>{
    for(let i=1;i<chain.length;i++)lines.push('  (wire (pts (xy '+pair(...chain[i-1])+') (xy '+pair(...chain[i])+')) (stroke (width 0.254) (type solid)) (uuid '+cadIdF(++id)+'))')
 }
 const label=(net,u,v)=>lines.push('  (label "'+net+'" (at '+pair(u,v)+' 0) (effects (font (size 1.27 1.27)) (justify left bottom)) (uuid '+cadIdF(++id)+'))')
 const joint=(u,v)=>lines.push('  (junction (at '+pair(u,v)+') (diameter 1.27) (color 0 0 0 0) (uuid '+cadIdF(++id)+'))')
 note('Ohmkind    /    Passive input card',34,16,3.048)
 note('SIMULATION DESIGN     /     0 to 1 V models     /     Common return     /     Keep unpowered',34,23,1.524)
 for(let [i,l] of d.lanes.entries()){
    const y=46+i*47
    note('INPUT  '+addressF(i)+'     /     '+inputsF[l.id].title,34,y-12,2.032)
    note('TO  ADC  '+addressF(i),165,y-12,1.778)
    trace([55,y],[70,y],[86,y])
    trace([98,y],[121,y],[150,y],[175,y])
    trace([121,y],[121,y+2])
    trace([121,y+14],[121,y+16])
    trace([55,y+4],[63,y+4],[63,y+16],[121,y+16],[167,y+16],[167,y+4],[175,y+4])
    joint(121,y);joint(121,y+16)
    label(netF(i,false),70,y);label(netF(i,true),150,y);label('GND',121,y+16)
 }
 note('Pin 1 carries the signal. Pin 2 is the return. Confirm polarized parts against their datasheets.',34,123,1.524)
 note('Sensor, protection, power, receiver and actuator are external. This drawing cannot authorize hardware use.',34,128,1.524)
 lines.push('  (sheet_instances (path "/" (page "1")))',')','')
 return lines.join('\n')
}
function artworkF(b,layer){
 const mask=layer.endsWith('Mask'),edge=layer==='Outline',back=layer.startsWith('B')
 const coord=(x,y)=>'X'+Math.round(mmF(x)*1e6)+'Y'+Math.round(mmF(b.h-y)*1e6)
 const rows=['G04 Ohmkind passive draft. Review only. '+layer+'*','%FSLAX46Y46*%','%MOMM*%','%LPD*%']
 rows.push('%ADD10C,'+(edge?'0.050':mask?'1.800':'1.700')+'*%')
 if(!edge&&!mask)rows.push('%ADD11C,0.300*%')
 rows.push('G01*','D10*')
 if(edge){
    for(const [i,[x,y]] of [[0,0],[b.w,0],[b.w,b.h],[0,b.h],[0,0]].entries())rows.push(coord(x,y)+(i?'D01*':'D02*'))
 }else{
    for(const p of b.pads)rows.push(coord(p.x,p.y)+'D03*')
    if(!mask){
       rows.push('D11*')
       for(let t of b.tracks)if(!!t.side===back)rows.push(coord(t.x1,t.y1)+'D02*',coord(t.x2,t.y2)+'D01*')
    }
 }
 rows.push('M02*','')
 return rows.join('\n')
}
function drillF(b){
 return ['M48','; Ohmkind draft plated holes','METRIC','T01C1.000','%','G05','T01',
   ...b.pads.map(p=>'X'+mmF(p.x).toFixed(4)+'Y'+mmF(b.h-p.y).toFixed(4)),'M30',''].join('\n')
}
function mechanicalF(b){
 const body=['// Concept clearance volumes only. Origin at lower left. Millimetres.',
 '$fn=40;','color([0.09,0.39,0.36]) difference(){',' cube(['+mmF(b.w)+','+mmF(b.h)+',1.6]);',
 ...b.pads.map(p=>' translate(['+mmF(p.x)+','+mmF(b.h-p.y)+',-1]) cylinder(d=1,h=4);'),'}']
 for(let p of b.parts){
    const x=mmF(p.mx),y=mmF(b.h-p.my)
    const shape=p.type==='capacitor'?'color("SlateBlue") cylinder(d=5,h=10);':p.type==='resistor'?'color("Wheat") translate([-3.2,-1.25,0]) cube([6.4,2.5,2.5]);':'color("DimGray") translate([-1.27,-2.54,0]) cube([2.54,5.08,8.5]);'
    body.push('// '+p.ref,'translate(['+x+','+y+',1.6]) '+shape)
 }
 return body.join('\n')+'\n'
}
function bomF(d,b){
 const row=values=>values.map(z=>'"'+String(z).replaceAll('"','""')+'"').join(',')
 return [row(['Reference','Value','Assumed geometry','USD planning only','Pin 1','Pin 2','Pin 1 X mm','Pin 1 Y down mm','Footprint']),
 ...b.parts.map(p=>row([p.ref,valueCadF(d,p),p.detail,p.cost.toFixed(2),p.pads[0].net,p.pads[1].net,mmF(p.x),mmF(p.y),footprintIdF(p)]))].join('\n')+'\n'
}

// Ship matching, project-local libraries. KiCad gives root sheet local labels
// the leading / in its netlist. The same path is required on pad assignments.
function cadLibraryF(d,b){
 const table=(kind,suffix)=>'('+kind+'_lib_table\n  (version 7)\n  (lib (name "Ohmkind")(type "KiCad")(uri "'+'$'+'{KIPRJMOD}/Ohmkind.'+suffix+'")(options "")(descr "Passive filter draft"))\n)\n'
 const sch=schematicCadF(d,b),pcb=pcbF(d,b)
 const symbols=sch.split('  (lib_symbols\n')[1].split('\n  )\n')[0].replaceAll('(symbol "Ohmkind:','(symbol "')
 const files={
   'input-card.kicad_sch':sch,'input-card.kicad_pcb':pcb,
   'input-card.kicad_pro':JSON.stringify({meta:{filename:'input-card.kicad_pro',version:1},
      net_settings:{classes:[{name:'Default',clearance:gapF,track_width:trackF}],meta:{version:3}}},null,2)+'\n',
   'sym-lib-table':table('sym','kicad_sym'),'fp-lib-table':table('fp','pretty'),
   'Ohmkind.kicad_sym':'(kicad_symbol_lib (version 20220914) (generator ohmkind)\n'+symbols+'\n)\n'
 }
 for(let obj of pcb.split('\n  (footprint "Ohmkind:').slice(1)){
    const name=obj.split('"')[0]
    const body=obj.slice(name.length+1).split('\n  )')[0]
      .replace(/ \(tstamp [a-f0-9-]+\)/g,'')
      .replace(/\(at [\d.]+ [\d.]+\) \(path "[^"]+"\) /,'')
      .replace(/ \(net \d+ "[^"]+"\)/g,'')
      .replace(/fp_text reference "[^"]*"/,'fp_text reference "REF**"')
      .replace(/fp_text value "[^"]*"/,'fp_text value "'+name+'"')
    const key='Ohmkind.pretty/'+name+'.kicad_mod'
    const library='(footprint "'+name+'" (version 20221018) (generator ohmkind)'+body+'\n)\n'
    requireBG(!files[key]||files[key]===library,'The footprint names conflict.')
    files[key]=library
 }
 return files
}
