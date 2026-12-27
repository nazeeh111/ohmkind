"""Generate the untested opaque shroud and thin legend. All dimensions in millimetres."""
import math,struct,csv,itertools,collections,json,re
from pathlib import Path
here=Path(__file__).resolve().parent
folder=here/'mechanical';folder.mkdir(exist_ok=True)
X=2.85;Y=7.9;W=70.45;H=15.95
zmin=0;gap=1.25;top=4.28
ports=[(row+str(col+1),round(7.62+5.08*col-X,4),round(10.795+2.54*j-Y,4)) for col in range(12) for j,row in enumerate('ABCDE')]
slots=[(x-1.42,y-1.43,x+1.42,y+11.59) for h,x,y in ports if h[0]=='A']
channels=[(x+1.84,y-.68,x+3.24,y+.68) for h,x,y in ports]
# The bottom is one open relief. Narrow ribs between LEDs and socket bodies are deliberately omitted.
underside=[(3.05,1.19,64.80,14.78)]
def fmt(x):return ('%.5f'%x).rstrip('0').rstrip('.') if abs(x)>1e-8 else '0'
def sign(x):return (x>0)-(x<0)
def volume():
    cuts=slots+channels+underside
    grids=[[0,W],[0,H],[0,gap,top]]
    for i in [0,1]:
        grids[i]=sorted({round(v,5) for l in cuts for v in [l[i],l[i+2]]}|set(grids[i]))
    cells=set()
    for i,j in itertools.product(range(len(grids[0])-1),range(len(grids[1])-1)):
        x=(grids[0][i]+grids[0][i+1])/2
        y=(grids[1][j]+grids[1][j+1])/2
        for k in [0,1]:
            if not any(a<x<c and b<y<d for a,b,c,d in (slots+channels if k else underside)):cells.add((i,j,k))
    faces=[]
    for key in sorted(cells):
        for axis,step in itertools.product(range(3),[-1,1]):
            other=list(key);other[axis]+=step
            if tuple(other) in cells:continue
            normal=[0]*3;normal[axis]=step
            corners=[]
            for u,v in [(0,0),(1,0),(1,1),(0,1)]:
                pos=list(key);pos[axis]+=int(step>0);pos[(axis+1)%3]+=u;pos[(axis+2)%3]+=v
                corners.append(tuple(g[a] for g,a in zip(grids,pos)))
            if step<0:corners.reverse()
            for i in (1,2):faces.append([normal,corners[0],corners[i],corners[i+1]])
    f=folder/'light-shroud.stl'
    with f.open('wb') as b:
        b.write(b'BenchGuide D draft optical shroud in mm'.ljust(80,b' '));b.write(struct.pack('<I',len(faces)))
        for normal,p,q,r in faces:b.write(struct.pack('<12fH',*normal,*p,*q,*r,0))
    return f

def legend():
    # A narrow dielectric adhesive mask rests on the 4.44 mm nominal socket tops.
    data=['0','SECTION','2','HEADER','9','$INSUNITS','70','4','0','ENDSEC','0','SECTION','2','ENTITIES']
    svg=[f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {W} {H}" width="{W}mm" height="{H}mm">']
    def circle(x,y,r,layer):
        data.extend(['0','CIRCLE','8',layer,'10',fmt(x),'20',fmt(H-y),'40',fmt(r)])
        svg.append(f'<circle cx="{fmt(x)}" cy="{fmt(y)}" r="{fmt(r)}" fill="white" stroke="#d73f20" stroke-width=".045"/>')
    def label(x,y,t):
        svg.append(f'<text x="{fmt(x)}" y="{fmt(y)}" font-family="Helvetica,Arial,sans-serif" font-size="1.38" font-weight="600" text-anchor="middle" fill="#163b3e">{t}</text>')
    ps=[(0,0),(W,0),(W,H),(0,H)]
    for j,(x,y) in enumerate(ps):
        x2,y2=ps[(j+1)%4]
        data.extend(['0','LINE','8','EDGE','10',fmt(x),'20',fmt(H-y),'11',fmt(x2),'21',fmt(H-y2)])
    svg.append(f'<rect x=".025" y=".025" width="{W-.05}" height="{H-.05}" rx=".15" fill="#f4f5ed" stroke="#173437" stroke-width=".05"/>')
    for h,x,y in ports:
        if h[0]=='A':
            label(x,1.46,h[1:])
            svg.append(f'<rect x="{fmt(x-1.12)}" y="1.7" width="2.24" height="12.57" rx=".5" fill="#d5e6dc"/>')
        if h[1:]=='1':label(1.65,y+.45,h[0]);label(W-1.85,y+.45,h[0])
        circle(x,y,.925,'SOCKET');circle(x+2.54,y,.64,'LIGHT')
    data.extend(['0','ENDSEC','0','EOF'])
    svg.append('</svg>')
    (folder/'face-cut.dxf').write_text('\n'.join(data)+'\n')
    (folder/'face-print.svg').write_text('\n'.join(svg)+'\n')
    with (folder/'registration.csv').open('w',newline='') as f:
        writer=csv.writer(f);writer.writerow(['hole','x_pcb_mm','y_pcb_mm','lamp_x_mm','lamp_y_mm'])
        writer.writerows([[h,fmt(x+X),fmt(y+Y),fmt(x+X+2.54),fmt(y+Y)] for h,x,y in ports])

def verify(mesh):
    b=mesh.read_bytes();nf=struct.unpack('<I',b[80:84])[0]
    assert len(b)==84+nf*50
    edges=collections.Counter();v=0;verts=set()
    def cross(a,b):return [a[i-2]*b[i-1]-a[i-1]*b[i-2] for i in range(3)]
    for r in struct.iter_unpack('<12fH',b[84:]):
        n,x,y,z=r[:3],r[3:6],r[6:9],r[9:12]
        for a,q in [(x,y),(y,z),(z,x)]:edges[a,q]+=1
        verts.update((x,y,z))
        c=cross([u-v for u,v in zip(y,x)],[u-v for u,v in zip(z,x)])
        assert tuple(map(sign,c))==n
        v+=sum(u*v for u,v in zip(x,cross(y,z)))/6
    assert all(q==1 and edges[b,a]==1 for (a,b),q in edges.items())
    assert len(verts)-len(edges)//2+nf==2-2*72
    def volume_mm(boxes):return sum((d-b)*(c-a) for a,b,c,d in boxes)
    truth=W*H*top-volume_mm(slots+channels)*(top-gap)-volume_mm(underside)*gap
    assert abs(v-truth)<.001
    code=(folder/'face-cut.dxf').read_text()
    mach=re.findall(r'CIRCLE\n8\n(\w+)\n10\n([0-9.]+)\n20\n([0-9.]+)\n40\n([0-9.]+)',code)
    assert len(mach)==120
    rows=list(csv.DictReader((here/'guide/pins.csv').read_text().splitlines()))
    holes={};light={}
    for p in rows:
        ref=p['ref']
        pt=[float(p[k]) for k in ['x_mm','y_mm']]
        if ref[0]=='H':holes['ABCDE'[int(p['pad'])-1]+ref[1:]]=pt
        if ref[0]=='D':light.setdefault(ref[1:],[]).append(pt)
    assert len(holes)==len(light)==60
    lamps=[[sum(a)/2 for a in zip(*v)] for v in light.values()]
    for role,x,y,rad in mach:
        point=[X+float(x),Y+H-float(y)]
        assert sum(math.dist(point,p)<1e-5 for p in (holes.values() if role=='SOCKET' else lamps))==1
    drill=(here/'guide/guide-PTH.drl').read_text()
    drills=[[float(x),57.785-float(y)] for x,y in re.findall(r'X([0-9.]+)Y([0-9.]+)',drill)]
    for hole,p in holes.items():assert any(math.dist(d,p)<.0001 for d in drills),hole
    return dict(enclosure='draft',origin_mm=[X,Y,0],outline_mm=[W,H,top],triangles=nf,signed_mm3=v,
        through_slots=len(slots),light_pipes=len(channels),vents=120,faceplate_thickness_mm=.2,plate_z_mm=4.44,
        openings_checked=120,sockets_matched=60,shroud_wall_min_mm=.42,top_wall_mm=.42,
        lamp_body_assumed_mm=[1.6,.8,.7],body_clearance_side_mm=.47,slot_body_clearance_mm=.15,
        interference_checks='nominal only, before shrinkage, bond, tolerance and alignment',
        pitch_mm=[5.08,2.54],physical_fit=False)
if __name__=='__main__':
    legend();stats=verify(volume());(here.parent/'data/mechanics.json').write_text(json.dumps(stats,indent=2)+'\n')
    print(stats)
