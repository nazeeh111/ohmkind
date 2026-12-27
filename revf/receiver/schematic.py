"""Editable single-sheet circuit for the 12-channel receiver experiment.

Use a separate routing table and explicit silicon pin maps. An exported
netlist must agree with the pad design including all twenty unused pins.
"""
from pathlib import Path
from collections import Counter
import itertools
import json
import re
import uuid
import xml.etree.ElementTree as ET

stroke='(stroke (width 0.254) (type default)) (fill (type none))'
wirepen='(stroke (width 0.254) (type solid))'
font='(effects (font (size 1.27 1.27)))'


def ident(key):
    return str(uuid.uuid5(uuid.NAMESPACE_URL,'ohmkind/lead/'+str(key)))


def need(test,why):
    if not test:raise ValueError(why)


def unit(k):return ('%.5f'%(1.27*k)).rstrip('0').rstrip('.')
def xy(p):return unit(p[0])+' '+unit(p[1])
def local(p):return xy((p[0],-p[1]))


def field(name,value,i,p,hide=False):
    return f'(property "{name}" "{value}" (id {i}) (at {xy(p)} 0) (effects (font (size 1.27 1.27))'+(' hide' if hide else '')+'))'


def rectangle(x,y,a,b):return f'(rectangle (start {local((x,y))}) (end {local((a,b))}) {stroke})'
def path(*pts):return '(polyline (pts '+' '.join('(xy '+local(pt)+')' for pt in pts)+') '+stroke+')'
def text(msg,x,y,sz=1.27):return f'(text "{msg}" (at {local((x,y))} 0) (effects (font (size {sz} {sz}))))'
def pin(i,x,y,angle=0,length=3,name='~',kind='passive'):
    return i,f'(pin {kind} line (at {local((x,y))} {angle}) (length {unit(length)}) (name "{name}" {font}) (number "{i}" {font}))'


class Drawing:
    def __init__(self,folder):
        self.out=folder
        self.parts=json.loads((folder/'design.json').read_text())['components']
        self.values={p['ref']:p['value'] for p in self.parts}
        self.pcb=(folder/'lead.kicad_pcb').read_text()
        self.fps={v:k for k,v in re.findall(r'\(footprint "(Ohmkind:[^"]+)"[^\n]+\n \(property "Reference" "(\w+)"',self.pcb)}
        need(set(self.values)==set(self.fps),'Exchange part list')
        self.wires=[]
        self.library=[]
        self.placed=set()
        self.symbols=[]
        self.no={}
        self.count=itertools.count()
    def uid(self):
        return '(uuid '+ident('sch'+str(next(self.count)))+')'
    def sym(self,name,x,y,outline,pins,refpos,valpos,number=True,hidden=False):
        need(name not in self.placed,name)
        ref=name[0]
        self.placed.add(name)
        value=self.values[name];lib='Ohmkind:'+name
        fp=self.fps[name]
        numbers='' if number else '(pin_numbers hide)'
        def props(X,Y,flip):
            def pos(p):return (X+p[0],Y+flip*p[1])
            return '\n   '.join([field('Reference',ref if flip<0 else name,0,pos(refpos)),
                field('Value',value,1,pos(valpos),hidden),
                field('Footprint',fp,2,(X,Y),True),field('Datasheet','',3,(X,Y),True)])
        self.library.append(f'  (symbol "{lib}" (pin_names (offset 0) hide) {numbers} (in_bom yes) (on_board yes)\n   '+
             props(0,0,-1)+'\n   (symbol "'+name+'_0_1"\n    '+'\n    '.join(outline)+')\n   (symbol "'+name+'_1_1"\n    '+
             '\n    '.join(v for _,v in pins)+'))')
        self.symbols.append(f'  (symbol (lib_id "{lib}") (at {xy((x,y))} 0) (unit 1) (in_bom yes) (on_board yes) (uuid {ident(name)})\n   '+
           props(x,y,1)+'\n   '+' '.join('(pin "'+str(n)+'" '+self.uid()+')' for n,_ in pins)+
            f'\n   (instances (project "lead" (path "/{ident("root")}" (reference "{name}") (unit 1)))))')
    def wire(self,*pts):
        for a,b in zip(pts,pts[1:]):
            need(a!=b and (a[0]==b[0] or a[1]==b[1]),(a,b))
            self.wires.append(f'  (wire (pts (xy {xy(a)}) (xy {xy(b)})) {wirepen} {self.uid()})')
    def join(self,*pts):
        for pt in pts:self.wires.append(f'  (junction (at {xy(pt)}) (diameter 1.016) (color 0 0 0 0) {self.uid()})')
    def mark(self,name,x,y):
        self.wires.append(f'  (label "{name}" (at {xy((x,y))} 0) (effects (font (size 1.27 1.27)) (justify left bottom)) {self.uid()})')
    def nc(self,ref,n,x,y,pin_name='~'):
        self.wires.append(f'  (no_connect (at {xy((x,y))}) {self.uid()})')
        self.no[(ref,str(n))]=pin_name
    def note(self,x,y,msg,sz=1.524):
        self.wires.append(f'  (text "{msg}" (at {xy((x,y))} 0) (effects (font (size {sz} {sz})) (justify left)) {self.uid()})')
    def chip(self,ref,x,y,flip=False):
        cap=ref.startswith('C')
        outline=[path((s,-1.9),(s,1.9)) for s in (-.5,.5)] if cap else [rectangle(-2,-1,2,1)]
        pins=[pin(2 if flip else 1,-5,0,0,4.5 if cap else 3),pin(1 if flip else 2,5,0,180,4.5 if cap else 3)]
        self.sym(ref,x,y,outline,pins,(0,-3.2),(0,3.5),False)
    def tap(self,k,x,y):
        ref='J'+str(k)
        self.sym(ref,x+3,y+2,[rectangle(-1.6,-4,1.6,4),text('F',0,-2),text('S',0,2)],
            [pin(1,5,-2,180,3.4),pin(2,5,2,180,3.4)],(0,-6),(0,6),True,True)
        self.nc(ref,2,x+8,y+4)
        self.chip('RI'+str(k),x+21,y)
        self.wire((x+8,y),(x+16,y))
        self.mark('T'+str(k),x+11,y)
        self.wire((x+26,y),(x+33,y),(x+74,y))
        self.mark('IN'+str(k),x+58,y)
        self.join((x+33,y))
        self.wire((x+33,y),(x+33,y+6))
        # BAV199 pin 3 is the junction. Pin 1 is the lower anode.
        self.sym('D'+str(k),x+33,y+11,[rectangle(-5,-3,4,7),
            path((0,-3),(0,2),(-2,2)),path((-5,0),(-4,0),(-4,-2),(-2,-2),(-2,-1.6)),
            path((-3.4,-1.6),(-.6,-1.6)),path((-3.4,.8),(-2,-1.6),(-.6,.8),(-3.4,.8)),
            path((-2,.8),(-2,2),(-2,3.2)),path((-3.4,3.2),(-.6,3.2)),
            path((-3.4,5.6),(-2,3.2),(-.6,5.6),(-3.4,5.6)),path((-2,5.6),(-2,6),(-4,6),(-4,4),(-5,4)),
            text('K2',2,.1),text('A1',2,4)],
            [pin(1,-8,4),pin(2,-8,0),pin(3,0,-5,270,2)],(0,9.1),(0,11.3))
        for net,off in [('V',11),('G',15)]:
            self.wire((x+19,y+off),(x+25,y+off));self.mark(net,x+19,y+off)
        self.chip('RF'+str(k),x+84,y+14,k%4 in (1,0))
        self.chip('RG'+str(k),x+62,y+14,k%4 in (2,3))
        self.chip('CF'+str(k),x+47,y+14,k%4 in (1,0))
        self.wire((x+38,y+14),(x+42,y+14));self.mark('G',x+38,y+14)
        self.wire((x+52,y+14),(x+57,y+14));self.mark('LC'+str(k),x+53,y+14)
        self.wire((x+67,y+14),(x+70,y+14),(x+79,y+14))
        self.wire((x+70,y+14),(x+70,y+4),(x+74,y+4))
        self.mark('FB'+str(k),x+70,y+10)
        self.join((x+70,y+14))
        self.wire((x+89,y+14),(x+100,y+14),(x+100,y+2))
        self.wire((x+94,y+2),(x+100,y+2),(x+109,y+2))
        self.mark('BUF'+str(k),x+100,y+9)
        self.join((x+100,y+2))
        self.chip('RO'+str(k),x+114,y+2)
        self.wire((x+119,y+2),(x+131,y+2));self.mark('P'+str(k),x+131,y+2)
    def group(self,j,x):
        self.note(x,27,'STRIPS  '+str(4*j+1)+' - '+str(4*j+4),2.032)
        y=48
        pins=[pin(4,-10,-9),pin(11,10,-9,180)]
        body=[rectangle(-7,-11,7,-7),text('V',-4,-9),text('G',4,-9)]
        for i,(p,m,o) in enumerate([(12,13,14),(3,2,1),(5,6,7),(10,9,8)]):
            v=i*32
            pins.extend([pin(p,-10,v,kind='input'),pin(m,-10,v+4,kind='input'),pin(o,10,v+2,180,3,kind='output')])
            body.extend([path((-7,v-4),(7,v+2),(-7,v+8),(-7,v-4)),text('+',-5,v),text('-',-5,v+4),text('DABC'[i],-1,v+2,1.524)])
            self.tap(j*4+i+1,x,y+v)
        self.sym('U'+str(j+1),x+84,y,body,pins,(0,-20),(0,-17.3))
        for a,b,n in [(67,74,'V'),(94,101,'G')]:
            self.wire((x+a,39),(x+b,39));self.mark(n,x+(a if n=='V' else b),39)
        self.chip('C'+str(j+1),x+114,35)
        self.wire((x+102,35),(x+109,35));self.mark('V',x+102,35)
        self.wire((x+119,35),(x+126,35));self.mark('G',x+126,35)
    def selector(self,x,bank,idno):
        y=226
        self.note(x-26,y-48,'CHANNEL  '+bank,2.032)
        ref='U'+str(idno)
        body=[rectangle(-11,-33,11,33)]
        pins=[]
        for i in range(16):
            yy=-30+i*4
            index=9-i if i<8 else 31-i
            pins.append(pin(index,-14,yy,name='I'+str(i)))
            body.append(text('I'+str(i),-8,yy))
            if i>=12:self.nc(ref,index,x-14,y+yy,'I'+str(i))
            else:
                self.wire((x-26,y+yy),(x-14,y+yy))
                self.mark('P'+str(1+i),x-26,y+yy)
        for i,v,short,net,kind in [(1,-28,'COM','OM'+bank,'passive'),(24,-17,'VCC','V','power_in'),
              (10,-6,'S0',bank+'0','input'),(11,-2,'S1',bank+'1','input'),(14,2,'S2',bank+'2','input'),(13,6,'S3',bank+'3','input'),
              (15,17,'DIS','DIS','input'),(12,27,'GND','G','power_in')]:
            pins.append(pin(i,14,v,180,3,short,kind))
            body.append(text(short,7,v))
            self.wire((x+14,y+v),(x+27,y+v))
            self.mark(net,x+(20 if i in (1,24) else 27),y+v)
        self.sym(ref,x,y,body,pins,(0,-40),(0,-37))
        self.chip('RJ'+str(idno-3),x+32,y-28)
        self.wire((x+37,y-28),(x+49,y-28))
        self.mark('CH'+str(idno-3),x+49,y-28)
        self.chip('CM'+str(idno),x+37,y-17)
        self.wire((x+27,y-17),(x+32,y-17))
        self.wire((x+42,y-17),(x+49,y-17));self.mark('G',x+49,y-17)
        self.note(x-26,y+41,'I12 to I15 left open.')
    def port(self,x,y,ref,nets):
        n=len(nets)
        body=[rectangle(-5,-4,5,4*n)]
        pins=[]
        for i,name in enumerate(nets):
            kind='passive'
            if ref=='JC1':kind='power_out' if i<2 else 'output'
            pins.append(pin(i+1,8,4*i,180,3,name,kind))
            body.append(text(name,0,4*i))
            self.wire((x+8,y+4*i),(x+18,y+4*i))
            self.mark(name,x+18,y+4*i)
        self.sym(ref,x,y,body,pins,(0,-7),(0,4*n+4),True,True)
    def generate(self):
        self.note(18,14,'Ohmkind   /   Phase lead receiver   /   Prototype',3.048)
        self.note(18,20,'One protected input per strip. Each amplifier group is one physical TLV9064 package. Keep disconnected.',1.778)
        for i in range(3):self.group(i,18+147*i)
        self.selector(44,'A',4);self.selector(145,'B',5)
        self.note(222,178,'CONTROLLER  /  EXTERNAL',2.032)
        self.port(230,201,'JC1',['V','G','DIS','A0','A1','A2','A3','B0','B1','B2','B3'])
        self.note(222,259,'V and G are external supply declarations.')
        self.note(222,264,'The controller supplies DIS and the address bits.')
        self.note(222,269,'DIS is active high. Both channels share the disable.')
        self.note(292,178,'BIAS',2.032)
        for idx,ref in enumerate(['RE1']+['RP'+str(i) for i in range(1,9)]):
            x=298+(idx//5)*34;y=192+idx%5*13
            self.chip(ref,x,y)
            self.wire((x-12,y),(x-5,y))
            self.wire((x+5,y),(x+12,y))
            net='DIS' if idx==0 else 'AB'[(idx-1)//4]+str((idx-1)%4)
            self.mark(net,x-12,y)
            self.mark('G' if idx else 'V',x+12,y)
        self.chip('CB1',332,244)
        self.wire((320,244),(327,244));self.mark('V',320,244)
        self.wire((337,244),(344,244));self.mark('G',344,244)
        self.note(384,178,'READOUT',2.032)
        self.port(392,201,'JS1',['CH1','G','CH2','G'])
        self.note(375,227,'Analog channels share a common return.')
        self.note(375,232,'No isolation or power authorization.')
        self.note(375,237,'Bench performance remains unverified.')
        self.note(18,286,'SIGNAL PATH',1.905)
        self.note(18,293,'F senses the strip. S is reserved for a separate cold fixture and is unused on this card. RI limits the input path. D steers toward the rails.')
        self.note(18,299,'RF, RG and CF shape the feedback. RO and RJ isolate the output loads. P1 to P12 feed both multiplexers. No active stimulus is generated by this drawing.')
        self.note(18,305,'For design review only. Verify footprints, protection, rail absorption, common mode, settling, timing and loop stability before considering a physical build.')
        need(self.placed==set(self.values),('Missing components',set(self.values)-self.placed))
        need(len(self.no)==20,'Unused pin count')
        names='\n'.join(self.library)
        text='\n'.join(['(kicad_sch (version 20230121) (generator ohmkind)',' (uuid '+ident('root')+')',' (paper "A2")',
            ' (title_block (title "Phase lead receiver") (company "Ohmkind   /   Keep unpowered") (rev "D study"))',
            ' (lib_symbols',names,' )',*self.symbols,*self.wires,' (sheet_instances (path "/" (page "1")))',')',''])
        (self.out/'lead.kicad_sch').write_text(text)
        (self.out/'Ohmkind.kicad_sym').write_text('(kicad_symbol_lib (version 20220914) (generator ohmkind)\n'+names.replace('(symbol "Ohmkind:','(symbol "')+'\n)\n')
        table='(sym_lib_table\n (version 7)\n (lib (name "Ohmkind")(type "KiCad")(uri "$'+'{KIPRJMOD}/Ohmkind.kicad_sym")(options "")(descr "Proposed receiver symbols"))\n)\n'
        (self.out/'sym-lib-table').write_text(table)
    def bind(self):
        obj=json.loads((self.out/'design.json').read_text())
        mapping={}
        for p in obj['pads']:
            name=p['net']
            ref,k=p['ref'],str(p['pin'])
            if (ref,k) in self.no:
                unused=self.no[ref,k]
                marker='' if unused=='~' else unused+'-'
                value=f'unconnected-({ref}-{marker}Pad{k})'
            else:value='/'+name
            need(mapping.setdefault(name,value)==value,'Conflicting pin identity')
        def put(m):
            a,b=m.groups()
            return '(net '+a+' "'+mapping.get(b,b)+'")'
        pcb=re.sub(r'\(net (\d+) "([^"]*)"\)',put,self.pcb)
        lines=pcb.splitlines()
        for i,t in enumerate(lines):
            if not t.startswith(' (footprint '):continue
            if ':Mount_' in t:
                lines[i]=t.replace(' (pad ""',' (attr board_only exclude_from_pos_files exclude_from_bom) (pad ""')
            else:
                ref=re.search(r'"Reference" "([^"]+)"',lines[i+1]).group(1)
                lines[i]=t+' (path "/'+ident(ref)+'")'
        (self.out/'lead.kicad_pcb').write_text('\n'.join(lines)+'\n')


def add_sheet(folder):
    d=Drawing(folder)
    d.generate()
    d.bind()
    print('Schematic',len(d.placed),'components,',len(d.no),'explicitly unused pins.',flush=True)
