"""Top-entry five-socket keyed cap. Nominal geometry for fit coupons only.
All dimensions in mm. Coordinate inputs are from the top-left of a column.
Binary STL has +Y toward row A and +Z toward the person using the board.
"""
from pathlib import Path
import csv,math,struct,itertools,collections,json
root=Path(__file__).resolve().parent
def pins(name):
    r=csv.DictReader((root/name/'pins.csv').read_text().splitlines())
    return {(a['ref'],int(a['pin'])):(float(a['x_mm']),float(a['y_from_bottom_mm'])) for a in r}
points=pins('column')
rows='ABCDE'
# Keep the left skirt long enough to intercept even a reversed, overhanging two-post insertion.
left,right=-2.,25.
top,bottom=4.1,51.76
lip,roof=2.,1.2
half=.67
zmax=lip+roof
holes=[];pockets=[];leds=[]
for r,c in enumerate(rows):
    row=[points['J'+c,i] for i in range(1,7)]
    xs=[a for a,b in row]
    y=round(152.4-row[0][1],4)
    for i,x in enumerate(xs):
        if i!=2:holes.append((x-half,y-half,x+half,y+half))
    pockets.append((xs[0]-1.44,y-1.44,xs[-1]+1.44,y+1.44))
    xx=sum(points['D'+str(r+1),i][0] for i in (1,2))/2
    leds.append((xx-2.28,y-2.28,xx+2.28,y+2.28))
body=(left,top,right,bottom)
tab=(.2,.6,4.2,top)
def inside(x,y,b):return b[0]<x<b[2] and b[1]<y<b[3]
def intervals():
    rects=[body,tab]+holes+pockets+leds
    for i in (0,1):yield sorted({round(b[k],4) for b in rects for k in (i,2+i)})
    yield [0.,lip,zmax]
def mesh():
    coords=list(intervals())
    def vertex(cell):return tuple(d[i] for i,d in zip(cell,coords))
    solid=set()
    for cell in itertools.product(*(range(len(a)-1) for a in coords)):
        x,y,z=[(d[i]+d[i+1])/2 for i,d in zip(cell,coords)]
        if not (inside(x,y,body) or inside(x,y,tab)):continue
        if any(inside(x,y,b) for b in (holes if z>lip else pockets+leds)):continue
        solid.add(cell)
    for cell in sorted(solid):
        for i in range(3):
            for face,sign in [(0,-1),(1,1)]:
                adjacent=list(cell);adjacent[i]+=sign
                if tuple(adjacent) in solid:continue
                verts=[]
                for u,v in [(0,0),(1,0),(1,1),(0,1)]:
                    ndx=list(cell);ndx[i]+=face;ndx[(i+1)%3]+=u;ndx[(i+2)%3]+=v
                    x,y,z=vertex(ndx);verts.append((x-left,bottom-y,z))
                if sign==1:verts.reverse() # reflect drawing Y
                normal=[0,0,0];normal[i]=sign*(-1 if i==1 else 1)
                for a,b,c in [(0,1,2),(2,3,0)]:
                    yield struct.pack('<12fH',*normal,*verts[a],*verts[b],*verts[c],0)
def write():
    triangles=list(mesh())
    data=struct.pack('<80sI',b'BenchGuide C | socket guard | mm | prototype fit only',len(triangles))+b''.join(triangles)
    (root/'socket-guard.stl').write_bytes(data)
    # R12 closed polylines. Two-level nominal drawing, no tool or kerf allowance.
    text=['0','SECTION','2','ENTITIES']
    for layer,rects in [('OPEN',[*holes]),('UNDERSIDE',[*pockets,*leds]),('PROFILE',[body])]:
        for x,y,u,v in rects:
            poly=[(x,y),(x,v),(u,v),(u,y)]
            if layer=='PROFILE':poly.extend([(tab[2],y),(tab[2],tab[1]),(tab[0],tab[1]),(tab[0],y)])
            text+=['0','POLYLINE','8',layer,'66','1','70','1']
            for a,b in poly:text+=['0','VERTEX','8',layer,'10',f'{a-left:.4f}','20',f'{bottom-b:.4f}','30','0']
            text+=['0','SEQEND']
    (root/'socket-guard.dxf').write_text('\n'.join(text+['0','ENDSEC','0','EOF'])+'\n')
if __name__=='__main__':write()
