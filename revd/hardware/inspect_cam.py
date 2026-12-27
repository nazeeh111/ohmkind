"""Independent archive reader for the emitted RS-274X and Excellon subset.
Its connectivity calculation starts from the manufacturing layers and the external pin list.
"""
import collections,io,math,csv,re,json,zipfile
from pathlib import Path
ROOT=Path(__file__).resolve().parent
h=.3175
def grid(v):
    u=round(v/h)
    assert abs(u*h-v)<.000001,(v,u)
    return u

def layer(txt):
    assert '%FSLAX36Y36*%' in txt and '%MOMM*%' in txt and txt.endswith('M02*\n')
    tools={};sel=None;start=None
    for line in txt.splitlines():
        mm=re.fullmatch(r'%ADD(\d+)([RC]),([\d.]+)(?:X([\d.]+))?\*%',line)
        if mm:
            tools[int(mm[1])]=(mm[2],float(mm[3]),float(mm[4] or mm[3]));continue
        mt=re.fullmatch(r'D(\d+)\*',line)
        if mt:sel=tools[int(mt[1])];continue
        rec=re.fullmatch(r'X(\d+)Y(\d+)D0([123])\*',line)
        if not rec:
            assert line.startswith(('%','G04','G01','M02')),line
            continue
        pt=grid(int(rec[1])/1e6),182-grid(int(rec[2])/1e6)
        if rec[3]=='3':yield sel,pt
        elif rec[3]=='2':start=pt
        else:
            assert start is not None
            yield sel,start+pt;start=pt

def dr(txt):
    assert 'METRIC' in txt
    dt={int(k):float(q) for k,q in re.findall(r'T(\d+)C([\d.]+)',txt)}
    hits={}
    for l in txt.splitlines():
        if re.fullmatch('T[0-9]+',l):dia=dt[int(l[1:])]
        elif l.startswith('X'):
            x,y=map(float,l[1:].split('Y'));k=grid(x),182-grid(y)
            assert k not in hits
            hits[k]=dia
    return hits
def inspect(name):
    path=ROOT/name
    z=zipfile.ZipFile(ROOT/(name+'-cam.zip'))
    assert z.testzip() is None and len(z.namelist())==9
    file=lambda ext:z.read(name+ext).decode()
    pins={}
    for row in csv.DictReader((path/'pins.csv').read_text().splitlines()):
        k=grid(float(row['x_mm'])),grid(float(row['y_mm']))
        assert k not in pins
        pins[k]=row['net'],float(row['width']),float(row['height']),float(row['drill_mm'])
    outline=[p for t,p in layer(file('.GKO'))]
    assert outline==[(0,0,240,0),(240,0,240,182),(240,182,0,182),(0,182,0,0)]
    drilled=dr(file('-PTH.drl'));mount=dr(file('-NPTH.drl'))
    assert mount=={(x,y):2.7 for x in [10,230] for y in [10,172]}
    vias={k for k,d in drilled.items() if d==.30}
    assert {k:v for k,v in drilled.items() if k not in vias}=={k:p[3] for k,p in pins.items() if p[3]}
    assert all((pins[k][1]-q)>=.29 if k in pins else .65-q>=.29 for k,q in drilled.items())
    # Determine connected components independently, requiring positive, center-reaching paths.
    links={};sizes={};count=0;lines=[]
    def find(k):
        if k not in links:links[k]=k
        while links[k]!=k:links[k]=links[links[k]];k=links[k]
        return k
    def join(a,b):
        a,b=find(a),find(b)
        if a!=b:links[b]=a
    for u,v in drilled:join((u,v,'T'),(u,v,'B'))
    for f in 'TB':
        expected={k:('C' if p[3] else 'R',p[1],p[2]) for k,p in pins.items() if f=='T' or p[3]}
        def readland(extension,pg,adjust):
            got={k:v for v,k in layer(file(extension))}
            assert got.keys()==pg.keys(),(name,extension)
            assert all(got[k][0]==p[0] and max(abs(got[k][i]-p[i]-adjust) for i in (1,2))<1e-6 for k,p in pg.items())
        readland('.G'+f+'S',expected,.1)
        if f=='T':readland('.GTP',{k:v for k,v in expected.items() if v[0]=='R'},-.06)
        flashes={**expected,**{k:('C',.65,.65) for k in vias}}
        for tool,pts in layer(file('.G'+f+'L')):
            a=pts[:2]+(f,)
            if len(pts)==2:
                assert flashes.pop(pts)==tool
                sizes[a]=tool
            else:
                assert tool==('C',.16,.16) and abs(pts[0]-pts[2])+abs(pts[1]-pts[3])==1
                b=pts[2:]+(f,);join(a,b);count+=1
                lines.append((a,b));sizes.setdefault(a,tool);sizes.setdefault(b,tool)
        assert not flashes
    roots={};nets={}
    for k,(n,*_) in pins.items():
        r=find(k+('T',))
        assert roots.setdefault(r,n)==n,('short',n,r)
        assert nets.setdefault(n,r)==r,('open',n,r)
    known={k:roots[find(k)] for k in sizes}
    route_lengths=collections.Counter()
    for k,t in lines:route_lengths[known[k]]+=h
    # Tracks run in unit steps along the grid. The nearest point to any other pad center or
    # parallel unit segment is therefore attained at a vertex on this common lattice.
    def radii(t):
        s,w,d=t
        return (0.,0.,w/2) if s=='C' else (w/2,d/2,0.)
    cells=collections.defaultdict(list);lo=100.;edge=200.;pair=None
    for (x,y,f),k in sizes.items():
        a,b,r=radii(k);net=known[x,y,f]
        edge=min(edge,h*min(x,240-x)-a-r,h*min(y,182-y)-b-r)
        for xx,yy in mount:
            assert math.hypot(max(abs(x-xx)*h-a,0),max(abs(y-yy)*h-b,0))-r>=2.39
        for i in range(x//8-1,x//8+2):
            for j in range(y//8-1,y//8+2):
                for xx,yy,n,c,d,s in cells.get((i,j,f),()):
                    if n==net:continue
                    dx=abs(x-xx)*h-a-c;dy=abs(y-yy)*h-b-d
                    if max(dx,dy)-r-s>lo:continue
                    gap=math.hypot(max(dx,0),max(dy,0))-r-s
                    if gap<lo:lo=gap;pair=(net,n)
        cells[x//8,y//8,f].append((x,y,net,a,b,r))
    assert lo>=.149999 and edge>=.45,(name,lo,pair,edge)
    kicad=(path/(name+'.kicad_pcb')).read_text()
    assert kicad.count(' (segment ')==count and kicad.count(' (pad ')==len(pins)+4 and kicad.count(' (via ')==len(vias)
    assert kicad.count('(')==kicad.count(')')
    summary=dict(pads=len(pins),mounts=len(mount),plated_pads=len(drilled)-len(vias),vias=len(vias),nets=len(nets),
        steps=count,clearance_mm=round(lo,5),edge_mm=round(edge,4),tightest=pair)
    if name=='scope':
        summary['input_path_mm']=[round(sum(route_lengths.get(n+str(i),0) for n in ['IN','T']),3) for i in range(1,13)]
    return summary
if __name__=='__main__':
    print(json.dumps({n:inspect(n) for n in ['guide','scope','cutoff','kelvin','cold']},indent=2))
