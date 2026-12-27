"""Simulated registered camera, printed code and ADC association tests."""
import json,gzip,itertools,random,sys,tempfile
from pathlib import Path
from xml.etree import ElementTree as ET
base=Path(__file__).resolve().parents[2]
sys.path.insert(0,str(base))
from revc.markers import WORDS,SITES,squares,pgm,read,root
tree=ET.parse(root/'hardware/optical-codes.svg')
cells=[n for n in tree.getroot() if n.get('width')=='.525']
groups={}
for c in cells:
    x=float(c.get('x'))-11;y=float(c.get('y'))-36
    i=int(x//38)+5*int(y//18)
    groups.setdefault(i,set()).add((round((x%38)/.525),round((y%18)/.525)))
def word(cells):return sum(1<<((y-2)*4+x-2) for x,y in cells if 2<=x<=5 and 2<=y<=5)
table=[]
for i in range(20):
    g=groups[i]
    assert word(g)==WORDS[i] and len(g)==28
    for flip in range(2):
        for t in range(4):
            table.append(word(g))
            g={(y,7-x) for x,y in g}
        g={(7-x,y) for x,y in g}
dmin=min((a^b).bit_count() for a,b in itertools.combinations(table,2))
assert dmin>=4
W,H=3840,520
cal=dict(fixture='generated 3840 x 520 rectified crop',centers={h:[100+(i//5)*320,50+(i%5)*100,5] for i,h in enumerate(SITES)})
def draw(markers,seed,mode=''):
    rng=random.Random(seed)
    im=bytearray([156]*(W*H))
    for n,(site,idx) in enumerate(markers.items()):
        cx,cy,p=cal['centers'][site]
        g=groups[idx-1]
        if n==0 and mode=='rotated':g={(7-y,x) for x,y in g}
        if n==0 and mode=='flip':g=g.symmetric_difference({(3,3)})
        for x,y in itertools.product(range(8),repeat=2):
            v=24 if (x,y) in g else 233
            if n==0 and mode=='dim':v=92 if (x,y) in g else 132
            px=round(cx+(x-3.5)*p);py=round(cy+(y-3.5)*p)
            for u,vv in itertools.product(range(-2,3),repeat=2):
                im[W*(py+vv)+px+u]=v+rng.randint(-9,9)
    return f'P5\n{W} {H}\n255\n'.encode()+bytes(im)
with tempfile.TemporaryDirectory() as temp:
    folder=Path(temp)
    def save(name,data):
        f=folder/name;f.write_bytes(data);return pgm(f)
    empty=save('blank.pgm',draw({},0))
    for j in range(3):
        assignment={h:i+1 for i,h in enumerate(SITES[j*20:j*20+20])}
        frames=[save('marker.pgm',draw(assignment,r+1)) for r in range(3)]
        actual=read(cal,empty,frames,21,7)
        assert actual['codes']=={h:WORDS[i-1] for h,i in assignment.items()} and not actual['uncertain']
    sample=dict(zip(['B5','B7','D7','D9','A5','A9'],range(1,7)))
    frames=[]
    for r in range(3):
        frame=draw(sample,r+20)
        frames.append(save('marker.pgm',frame))
        (root/'data'/f'optical-{r+1}.pgm.gz').write_bytes(gzip.compress(frame,mtime=0))
    (root/'data'/'optical-empty.pgm.gz').write_bytes(gzip.compress(draw({},0),mtime=0))
    (root/'data'/'optical-registration.json').write_text(json.dumps(cal,indent=2)+'\n')
    record=read(cal,empty,frames,21,7)
    assert record['codes']['B5']==WORDS[0] and not record['uncertain']
    (root/'data'/'optical-packet.json').write_text(json.dumps(record)+'\n')
    for mode in ('rotated','flip','dim'):
        changed=save('mutant.pgm',draw(sample,123,mode))
        assert 'B5' in read(cal,empty,[changed]*3,21,7)['uncertain']
    assert 'B5' in read(cal,empty,[empty,*frames[:2]],21,7)['uncertain']
print('20 printed adapter codes, 60 sites, 160 orientations, minimum distance',dmin,'and four optical refusals passed.')
