"""Export the five D designs. No CAM application, build service or hardware access required."""
from pathlib import Path
import csv,json,itertools,math,uuid,zipfile
from silk import make
from xml.sax.saxutils import escape
root=Path(__file__).parent
def fmt(v):return ('%.6f'%v).rstrip('0').rstrip('.') or '0'
def run(name):
    folder=root/name
    d=json.loads((folder/'design.json').read_text());step=d['pitch'];W,H=d['w'],d['h']
    pads=d['pads'];vias=d['vias'];traces=d['tracks'];holes=d['holes']
    def xy(x,y):return 'X%09dY%09d'%(round(x*step*1e6),round((H-y)*step*1e6))
    def ap(w,h=None):return 'C,'+fmt(w) if h is None else 'R,'+fmt(w)+'X'+fmt(h)
    def layer(ext,features):
        tools={z:10+i for i,z in enumerate(dict.fromkeys(q[0] for q in features))}
        text=['G04 BenchGuide D '+name+' '+ext+'*','%FSLAX36Y36*%','%MOMM*%','%LPD*%']
        text+=['%ADD'+str(n)+k+'*%' for k,n in tools.items()]+['G01*']
        prev=''
        for key,pts in features:
            if key!=prev:text.append('D'+str(tools[key])+'*');prev=key
            if len(pts)==2:text.append(xy(*pts)+'D03*')
            else:
                text.append(xy(*pts[:2])+'D02*')
                text.append(xy(*pts[2:])+'D01*')
        (folder/(name+'.'+ext)).write_text('\n'.join(text+['M02*','']))
    def lands(face,add=0,paste=False):
        return [(ap(p['w']+add,None if p['drill'] else p['h']+add),(p['x'],p['y'])) for p in pads if (p['drill'] and not paste) or (not p['drill'] and face=='T')]
    for f,k in [('T',0),('B',1)]:
        layer('G'+f+'L',lands(f)+[(ap(.65),(x,y)) for _,x,y in vias]+[(ap(.16),(x,y,a,b)) for _,l,x,y,a,b in traces if l==k])
        layer('G'+f+'S',lands(f,.1))
    layer('GTP',lands('T',-.06,True))
    edges=[(0,0,W,0),(W,0,W,H),(W,H,0,H),(0,H,0,0)]
    layer('GKO',[(ap(.10),e) for e in edges])
    legend=make(d,ap)
    layer('GTO',legend)
    def drill(ext,ps,plated):
        sizes=sorted({p[2] for p in ps})
        text=['M48',';TYPE='+('PLATED' if plated else 'NON_PLATED'),'METRIC']
        text+=['T%02dC%.4f'%(i+1,r) for i,r in enumerate(sizes)]+['%','G90']
        for i,r in enumerate(sizes):
            text+=['T%02d'%(i+1)]+['X%.6fY%.6f'%(x*step,(H-y)*step) for x,y,k in ps if k==r]
        (folder/(name+ext)).write_text('\n'.join(text+['M30','']))
    drill('-PTH.drl',[(p['x'],p['y'],p['drill']) for p in pads if p['drill']]+[(x,y,.30) for n,x,y in vias],True)
    drill('-NPTH.drl',[(x,y,2.7) for x,y in holes],False)
    with zipfile.ZipFile(root/(name+'-cam.zip'),'w',zipfile.ZIP_DEFLATED) as z:
        for path in sorted(folder.iterdir()):
            if path.suffix[1:].startswith('G') or path.suffix=='.drl':
                info=zipfile.ZipInfo(path.name,(2026,12,19,0,0,0))
                z.writestr(info,path.read_bytes(),compress_type=zipfile.ZIP_DEFLATED)
    # Board-only KiCad exchange copy. Pads and traces in top-view board coordinates.
    def at(x,y):return ' '.join(fmt(t*step) for t in (x,y))
    def token(t):return '(uuid '+str(uuid.uuid5(uuid.NAMESPACE_URL,'benchguide/D/'+name+'/'+t))+')'
    nets={v:i+1 for i,v in enumerate(sorted({p['net'] for p in pads}))}
    s=['(kicad_pcb (version 20240108) (generator "BenchGuide")',' (general (thickness 1.6)) (paper "A4")',
        ' (layers (0 "F.Cu" signal) (31 "B.Cu" signal) (35 "F.Paste" user "F.Paste") (37 "F.SilkS" user "F.Silkscreen") (38 "B.Mask" user) (39 "F.Mask" user) (44 "Edge.Cuts" user) (49 "F.Fab" user))',
        ' (setup (pad_to_mask_clearance 0.05))',' (net 0 "")']
    s+=[' (net %d "%s")'%(index,key) for key,index in nets.items()]
    svg=[f'<svg xmlns="http://www.w3.org/2000/svg" width="1440" height="1150" viewBox="-5 -8 {W+10} {H+21}"><rect x="-5" y="-8" width="{W+10}" height="{H+21}" fill="#edf1f0"/><rect width="{W}" height="{H}" rx="1" fill="#134442"/>']
    def txt(x,y,t,color='#fcfdfd',size=2.6):
        svg.append(f'<text x="{x}" y="{y}" fill="{color}" text-anchor="middle" font-family="Menlo,monospace" font-size="{size}">{escape(t)}</text>')
    txt(120,-2,'BenchGuide D    /    '+name+'    /    top view','#183a37',4.1)
    for i,(n,k,x,y,a,b) in enumerate(traces):
        side=['F.Cu','B.Cu'][k]
        s.append(f' (segment (start {at(x,y)}) (end {at(a,b)}) (width 0.16) (layer "{side}") (net {nets[n]}) {token("t"+str(i))})')
    for k in [1,0]:
        path=' '.join(f'M{x} {y}L{a} {b}' for n,l,x,y,a,b in traces if l==k)
        ink=['#368578','#2b5d61'][k]
        svg.append(f'<path d="{path}" stroke="{ink}" stroke-width=".51" fill="none"/>')
    for part in d['components']:
        ref=part['ref'];lst=[q for q in pads if q['ref']==ref];namepart=part['value']
        x,y=part['x'],part['y']
        s.append(f' (footprint "BenchGuide:{part["package"]}" (layer "F.Cu") (at {fmt(x)} {fmt(y)}) {token(ref)}')
        for i,(key,val) in enumerate([('Reference',ref),('Value',namepart)]):
            s.append(f' (property "{key}" "{val}" (at 0 {i*2-1} 0) (layer "F.Fab") {token(ref+key)} (effects (font (size 0.75 0.75) (thickness 0.12))))')
        a,b=min(q['x'] for q in lst),max(q['x'] for q in lst)
        c,f=min(q['y'] for q in lst),max(q['y'] for q in lst)
        svg.append(f'<rect x="{a-2.25}" y="{c-2.25}" width="{b-a+4.5}" height="{f-c+4.5}" stroke="#95b7af" stroke-width=".22" fill="none"/>')
        for q in lst:
            pin=q['pin'];net=q['net'];dr=q['drill']
            style='thru_hole circle' if dr else 'smd rect'
            layers='(drill '+fmt(dr)+') (layers "*.Cu" "*.Mask")' if dr else '(layers "F.Cu" "F.Paste" "F.Mask") (solder_paste_margin -0.03)'
            xx,yy=q['x'],q['y']
            s.append(f' (pad "{pin}" {style} (at {fmt(xx*step-x)} {fmt(yy*step-y)}) (size {fmt(q["w"])} {fmt(q["h"])}) {layers} (net {nets[net]} "{net}") {token(ref+"."+str(pin))})')
            color='#f3b54c' if pin==1 else '#bdd5cf'
            if dr:svg.append(f'<circle cx="{xx}" cy="{yy}" r="{q["w"]/2/step}" fill="{color}"/><circle cx="{xx}" cy="{yy}" r="{dr/2/step}" fill="#0a2d2c"/>')
            else:svg.append(f'<rect x="{xx-q["w"]/2/step}" y="{yy-q["h"]/2/step}" width="{q["w"]/step}" height="{q["h"]/step}" fill="{color}"/>')
        s.append(' )')
        if name=='guide' and ref.startswith('D'):txt((a+b)/2,c+3.3,ref[1:],'white',1.95)
        elif ref.startswith('U') or len(lst)>4 and a!=b and c!=f:txt(x/step,y/step,ref,'white',3.1)
        elif name=='guide' and ref.startswith('H'):txt(a,c-4,ref)
        else:txt((a+b)/2,c-3.1,ref,'white',2.3)
    for i,(x,y) in enumerate(holes):
        s.append(f' (footprint "BenchGuide:Mount" (layer "F.Cu") (at {at(x,y)}) {token("M"+str(i))} (pad "" np_thru_hole circle (at 0 0) (size 2.7 2.7) (drill 2.7) (layers "*.Cu" "*.Mask") {token("P"+str(i))}))')
        svg.append(f'<circle cx="{x}" cy="{y}" r="4.25" fill="#edf1f0"/>')
    for i,(n,x,y) in enumerate(vias):
        s.append(f' (via (at {at(x,y)}) (size 0.65) (drill 0.3) (layers "F.Cu" "B.Cu") (net {nets[n]}) {token("v"+str(i))})')
        svg.append(f'<circle cx="{x}" cy="{y}" r=".7" fill="#86a9a2"/>')
    for i,(pen,coords) in enumerate(legend):
        x,y=coords[:2]
        if len(coords)==4:
            a,b=coords[2:]
            s.append(f' (gr_line (start {at(x,y)}) (end {at(a,b)}) (stroke (width 0.18) (type solid)) (layer "F.SilkS") {token("text"+str(i))})')
            svg.append(f'<path d="M{x} {y}L{a} {b}" stroke="#edfcf6" stroke-width=".56" stroke-linecap="round"/>')
        else:
            s.append(f' (gr_circle (center {at(x,y)}) (end {fmt(x*step+.25)} {fmt(y*step)}) (stroke (width 0.02) (type solid)) (fill yes) (layer "F.SilkS") {token("dot"+str(i))})')
            svg.append(f'<circle cx="{x}" cy="{y}" r=".82" fill="#edfcf6"/>')
    for i,(x,y,a,b) in enumerate(edges):
        s.append(f' (gr_line (start {at(x,y)}) (end {at(a,b)}) (stroke (width 0.1) (type solid)) (layer "Edge.Cuts") {token("edge"+str(i))})')
    s.append(')')
    (folder/(name+'.kicad_pcb')).write_text('\n'.join(s)+'\n')
    txt(120,H+7,'Amber marks pad 1   /   PTH and SMD   /   mechanical fit unverified','#213d3c',3)
    (folder/'placement.svg').write_text(''.join(svg)+'</svg>')
if __name__=='__main__':
    for n in ['guide','scope','cold','cutoff','kelvin']:run(n)
