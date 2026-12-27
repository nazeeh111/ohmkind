"""Small stroke lettering and unambiguous IC pin 1 witnesses, in CAD grid coordinates."""
from math import hypot
from pathlib import Path
from collections import defaultdict
from itertools import product
# 4 x 6 integer grid for a readable 1.9 mm label.
alphabet={
 'B':['06003041423303','3344453606'], 'C':['40000105061446'], 'D':['00063645413000'],
 'E':['40000646','0333'],'F':['400006','0333'],'G':['400001051636454323'],
 'I':['0040','2026','0646'],'K':['0006','400346'],'L':['000646'],
 'N':['06004640'],'O':['103041453616050110'],'P':['06003041423303'],
 'R':['06003041423303','2346'],'S':['40100102133344453606'],
 'T':['0040','2026'],'U':['000516364540'],'V':['002640'],
 'A':['060110304146','0343'],'X':['0046','0640'],'Y':['002340','2326']}
def lettering(label,x,y):
    result=[]
    for letter in label:
        if letter!=' ':
            for line in alphabet[letter]:
                pts=[(x+int(u),y+int(v)) for u,v in zip(line[::2],line[1::2])]
                result.extend([(*a,*b) for a,b in zip(pts,pts[1:])])
        x+=6
    return result
def make(board,ap):
    name=board['name']
    ps=board['pads'];h=board['pitch']
    text='BG D   '+name.upper()+'   PROTO'
    lines=lettering(text,44,2)
    # The cutoff gap J2 is intentionally unpopulated. Mark it explicitly.
    if name=='cutoff':lines+=lettering('DNP',12,102)
    marks=[]
    for q in board['components']:
        if q['ref'][0] not in 'UK':continue
        p=next(v for v in ps if v['ref']==q['ref'] and v['pin']==1)
        x,y=p['x'],p['y']
        dx,dy=x-q['x']/h,y-q['y']/h
        pts=[]
        for a,b in product(range(x-7,x+8),range(y-7,y+8)):
            d=hypot(a-x,b-y)
            if not 4<=d<=7 or (a-x)*dx+(b-y)*dy<1:continue
            if not 3<a<board['w']-3 or not 3<b<board['h']-3:continue
            if any(hypot(a-i,b-j)<6.6 for i,j in board['holes']):continue
            if any(hypot(max(0,abs(a-i['x'])*h-i['w']/2),max(0,abs(b-i['y'])*h-i['h']/2))<.65 for i in ps):continue
            if any(hypot(a-i,b-j)*h<.67 for n,i,j in board['vias']):continue
            if any(i is not p and hypot(a-i['x'],b-i['y'])<=d+.5 for i in ps):continue
            pts.append((d,a,b))
        assert pts,'no pin 1 marker on '+q['ref']
        _,a,b=min(pts);marks.append((a,b))
    return [(ap(.18),p) for p in lines]+[(ap(.52),p) for p in marks]
