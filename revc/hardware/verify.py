"""Reconstruct copper connectivity from manufacturing archive, independently of maze router."""
import csv,re,zipfile,json,math
from pathlib import Path
base=Path(__file__).parent

def verify(name):
    archive=zipfile.ZipFile(base/(name+'.zip'))
    def data(ext):return archive.read(name+'.'+ext).decode()
    assert not archive.testzip()
    def grid(v):
        n=round(v/.635)
        assert abs(n*.635-v)<.00001
        return n
    def points(ext):
        tool=None
        for line in data(ext).splitlines():
            if re.fullmatch(r'D1\d\*',line): tool=int(line[1:3])
            m=re.fullmatch(r'X(\d+)Y(\d+)D0(\d)\*',line)
            if m: yield (grid(int(m[1])/1e6),grid(int(m[2])/1e6)),tool,int(m[3])
    def drill(chunk):
        return {(grid(float(a)),grid(float(b))) for a,b in re.findall(r'X([\d.]+)Y([\d.]+)',chunk)}
    assert 'T01C1.100\nT02C0.350\n' in data('drl')
    holes,vias=map(drill,data('drl').split('T01\n')[1].split('T02\n'))
    pins={(grid(float(r['x_mm'])),grid(float(r['y_from_bottom_mm']))):r['net'] for r in csv.DictReader((base/name/'pins.csv').read_text().splitlines())}
    assert holes==pins.keys() and holes.isdisjoint(vias)
    nodes={}; edges=set();parent={}
    def find(p):
        while p in parent:
            if parent[p] in parent:parent[p]=parent[parent[p]]
            p=parent[p]
        return p
    def join(u,v):
        a,b=find(u),find(v)
        if a!=b:parent[a]=b
    for x,y in holes|vias:join((x,y,'T'),(x,y,'B'))
    for face in 'TB':
        assert {p for p,t,c in points('G'+face+'S') if c==3}==holes
        copper='G'+face+'L'
        assert all(x in data(copper) for x in ['D10C,1.600','D11C,0.80','D12C,0.25'])
        assert {p for p,t,c in points(copper) if c==3 and t==10}==holes
        assert {p for p,t,c in points(copper) if c==3 and t==11}==vias
        for (x,y),tool,op in points(copper):
            p=x,y,face
            if op==3:nodes[p]=.8 if tool==10 else .4
            elif op==2:start=p
            else:
                assert op==1 and tool==12 and math.dist(p[:2],start[:2])==1
                nodes.setdefault(start,.125);nodes.setdefault(p,.125)
                join(start,p);edges.add((start,p))
    mapping={}; roots={}
    for (x,y),n in pins.items():
        key=find((x,y,'T'))
        assert mapping.setdefault(key,n)==n,('short',n,mapping[key])
        assert roots.setdefault(n,key)==key,('open',n)
    clearance=math.inf
    for (x,y,z),radius in nodes.items():
        key=find((x,y,z))
        assert key in mapping
        for i in range(x-6,x+7):
            for j in range(y-6,y+7):
                q=i,j,z
                if q in nodes and find(q)!=key:
                    gap=math.hypot(i-x,j-y)*.635-radius-nodes[q]
                    clearance=min(gap,clearance)
                    assert gap>=.2-1e-8,(name,mapping[key],mapping[find(q)],gap)
    assert math.isfinite(clearance)
    outline=list(points('GKO'))
    xmax=max(x for (x,y),_,_ in outline); ymax=max(y for (x,y),_,_ in outline)
    edges_mm=min(.635*min(x,y,xmax-x,ymax-y)-r for (x,y,z),r in nodes.items())
    assert edges_mm>=.5,edges_mm
    return dict(edge_mm=round(edges_mm,3),holes=len(holes),vias=len(vias),nets=len(mapping),segments=len(edges),min_clearance_mm=round(clearance,4))

if __name__=='__main__':
    result={n:verify(n) for n in ('column','lead','hub','selector')}
    print(json.dumps(result,indent=2))
