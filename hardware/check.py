"""Read back Gerber flashes, copper segments and Excellon hits against the socket contract."""
from pathlib import Path
import re,math,itertools
base=Path(__file__).resolve().parent/'gerbers'
def data(ext):return (base/('BG-A.'+ext)).read_text()
expected={}
for j in range(12):
    x=8000+7620*j
    for y in (8000,15840,18380,20920,23460,26000):
        expected[x,y]='S'+str(j+1)
    expected[x,35000]=expected[x,41000]='LED'+str(j+1)
    expected[x+2540,35000]='COM'
expected[97000,41000]='COM'
def read(ext):
    for a,b,c in re.findall(r'X(\d+)Y(\d+)D0([123])\*',data(ext)):
        yield (int(a)//1000,int(b)//1000),int(c)
hits=[(round(float(a)*1000),round(float(b)*1000)) for a,b in re.findall(r'X([\d.]+)Y([\d.]+)',data('drl'))]
assert len(hits)==len(expected) and set(hits)==set(expected)
for ext in ('GTL','GBL','GTS','GBS'):
    assert set(p for p,d in read(ext) if d==3)==set(hits)
adj={p:set() for p in hits}
for ext in ('GTL','GBL'):
    segments=[]
    for p,d in read(ext):
        if d==2: start=p
        if d==1: segments.append((start,p))
    points=set(hits)|{p for seg in segments for p in seg}
    for a,b in segments:
        assert a[0]==b[0] or a[1]==b[1]
        group={p for p in points if all(min(s,t)<=x<=max(s,t) for x,s,t in zip(p,a,b))}
        for p in group: adj.setdefault(p,set()).update(group)
    for (a,b),(c,d) in itertools.combinations(segments,2):
        if a[1]==b[1]: a,b,c,d=c,d,a,b
        if a[0]==b[0] and c[1]==d[1] and min(a[1],b[1])<=c[1]<=max(a[1],b[1]) and min(c[0],d[0])<=a[0]<=max(c[0],d[0]):
            adj[a].add(c);adj[c].add(a)
for p,net in expected.items():
    seen=set(); todo=[p]
    while todo:
        q=todo.pop()
        if q not in seen: seen.add(q);todo.extend(adj[q]-seen)
    assert seen.intersection(expected)=={q for q,n in expected.items() if n==net},net
print('Verified 109 holes, both mask layers and 25 copper nets by centerline readback. No CAM certification.')
