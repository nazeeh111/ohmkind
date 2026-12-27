"""Read STL triangles and copper pin list independently. No slicer or CAD kernel needed."""
import csv,collections,itertools,json,math,struct
from pathlib import Path
root=Path(__file__).resolve().parents[1]/'hardware'
data=(root/'socket-guard.stl').read_bytes()
n,=struct.unpack_from('<I',data,80)
assert len(data)==84+50*n
def sub(a,b):return tuple(x-y for x,y in zip(a,b))
def cross(a,b):return tuple(a[(i+1)%3]*b[(i+2)%3]-a[(i+2)%3]*b[(i+1)%3] for i in range(3))
def dot(a,b):return sum(x*y for x,y in zip(a,b))
edges=collections.Counter();adj=collections.defaultdict(set);vol=0.;walls=[]
for t in struct.iter_unpack('<12fH',data[84:]):
    normal=t[:3];a,b,c=t[3:6],t[6:9],t[9:12]
    assert dot(normal,cross(sub(b,a),sub(c,a)))>1e-9
    for x,y in ((a,b),(b,c),(c,a)):edges[x,y]+=1;adj[x].add(y)
    vol+=dot(a,cross(b,c))/6
    if normal[2]>0:
        walls.append(tuple(f(x) for f in (min,max) for x in zip(a,b,c)))
assert all(v==edges[y,x]==1 for (x,y),v in edges.items())
seen=set();stack=[a]
while stack:
    q=stack.pop()
    if q not in seen:seen.add(q);stack.extend(adj[q]-seen)
assert len(seen)==len(adj)
assert len(adj)-len(edges)//2+n==2-2*25  # one closed connected shell with 25 openings
assert abs(vol-((27*47.66+4*3.5)*3.2-5*(15.58*2.88+4.56**2)*2-25*1.34**2*1.2))<.01,vol
# Horizontal triangles form *pairs* on grid-aligned rectangles. Use their union.
def open_at(x,y):
    return not any(x0-.00001<=x<=x1+.00001 and y0-.00001<=y<=y1+.00001 for x0,y0,z0,x1,y1,z1 in walls)
def pins(name):
    return {(v['ref'],int(v['pin'])):(float(v['x_mm']),float(v['y_from_bottom_mm'])) for v in csv.DictReader((root/name/'pins.csv').read_text().splitlines())}
plug=pins('lead');board=pins('column')
seen_bad=0;allowed=0
for row in 'ABCDE':
    pts=[board['J'+row,i] for i in range(1,7)]
    for i,(x,y) in enumerate(pts,1):
        assert x==plug['P1',i][0]
        assert open_at(x+2,51.76-152.4+y)==(i!=3)
    for reverse,dx in itertools.product([False,True],range(-5,6)):
        pins=[(pts[5-j if reverse else j][0]+2.54*dx+2,51.76-152.4+pts[j][1]) for j in (0,1,3,4,5)]
        if not any(5.8<x<18.52 for x,y in pins):continue
        # Four corners for 0.64 mm posts at each extreme of a ±0.15 mm registration trial.
        for driftx,drifty in itertools.product((-.15,.15),repeat=2):
            fits=all(open_at(x+driftx+i,y+drifty+j) for x,y in pins for i,j in itertools.product((-.32,.32),repeat=2))
            assert fits==(not reverse and not dx),(row,reverse,dx,driftx,drifty)
            if fits:allowed+=1
            else:seen_bad+=1
    center=(board['D'+str(1+'ABCDE'.index(row)),1][0]+board['D'+str(1+'ABCDE'.index(row)),2][0])/2
    assert not open_at(center+2,51.76-152.4+pts[0][1])
assert 3.68<5.842-1.2<6.35
print(json.dumps(dict(triangles=n,vertices=len(adj),components=1,passages=25,volume_mm3=round(vol,3),nominal_depth_mm=4.642,aligned_checks=allowed,blocked_pose_checks=seen_bad,scope='Nominal rigid geometry only. No retention, optical, tolerance or safety qualification.'),indent=2))
