"""Generate a passive socket carrier with independently wired pilot lamps. mm."""
from pathlib import Path
import csv,math,zipfile
root=Path(__file__).resolve().parent
fab=root/'gerbers'
fab.mkdir(exist_ok=True)
pads=[]; traces=[]
for j in range(12):
    x=8+7.62*j
    net='S'+str(j+1)
    for i,letter in enumerate('ABCDE'):
        pads.append((letter+str(j+1),x,26-2.54*i,net))
    pads.append(('T'+str(j+1),x,8,net))
    traces.append(('F',x,8,x,26,net))
    pads.extend([('D%d+'%(j+1),x,35,'LED'+str(j+1)),('D%d-'%(j+1),x+2.54,35,'COM'),
                 ('J%d'%(j+1),x,41,'LED'+str(j+1))])
    traces.extend([('F',x,35,x,41,'LED'+str(j+1)),('B',x+2.54,35,x+2.54,32,'COM')])
pads.append(('K',97,41,'COM'))
traces.extend([('B',10.54,32,97,32,'COM'),('B',97,32,97,41,'COM')])
def distance(x,y,a,b,c,d):
    t=max(0,min(1,((x-a)*(c-a)+(y-b)*(d-b))/((c-a)**2+(d-b)**2)))
    return math.hypot(x-a-t*(c-a),y-b-t*(d-b))
for _,x,y,n in pads:
    assert 2<x<100 and 2<y<44
    assert any(net==n and distance(x,y,a,b,c,d)<1e-6 for _,a,b,c,d,net in traces)
    for _,a,b,c,d,net in traces:
        if n!=net: assert distance(x,y,a,b,c,d)>1.5
    for _,a,b,net in pads:
        if n!=net: assert math.hypot(x-a,y-b)>2.1
def xy(x,y): return 'X%09dY%09d'%(round(x*1e6),round(y*1e6))
def layer(name,body,diam):
    (fab/('BG-A.'+name)).write_text('G04 BenchGuide A mm*\n%FSLAX36Y36*%\n%MOMM*%\n%ADD10C,'+diam+'*%\n%ADD11C,0.400*%\nG01*\nD10*\n'+body+'M02*\n')
def line(a,b,c,d): return xy(a,b)+'D02*\n'+xy(c,d)+'D01*\n'
flashes=''.join(xy(x,y)+'D03*\n' for _,x,y,n in pads)
for face in 'FB':
    layer('G'+('T' if face=='F' else 'B')+'L',flashes+'D11*\n'+''.join(line(a,b,c,d) for s,a,b,c,d,n in traces if s==face),'1.800')
    layer('G'+('T' if face=='F' else 'B')+'S',flashes,'1.960')
layer('GKO',line(0,0,102,0)+line(102,0,102,46)+line(102,46,0,46)+line(0,46,0,0),'0.100')
digits=['abcdef','bc','abdeg','abcdg','bcfg','acdfg','acdefg','abc','abcdefg','abcdfg']
segments=dict(zip('abcdefg',[(0,2,1,2),(1,2,1,1),(1,1,1,0),(1,0,0,0),(0,0,0,1),(0,1,0,2),(0,1,1,1)]))
silk=''
for j in range(12):
    x=8+7.62*j
    for k,ch in enumerate(str(j+1)):
        for seg in digits[int(ch)]:
            a,b,c,d=segments[seg]
            silk+=line(x-1+k*1.7+a,10.6+b,x-1+k*1.7+c,10.6+d)
    silk+=line(x-2.5,35,x-1.5,35)+line(x-2,34.5,x-2,35.5)
for i in range(5):
    y=26-2.54*i
    for k in range(i+1): silk+=line(2+k*.75,y-.4,2+k*.75,y+.4)
layer('GTO',silk,'0.200')
(fab/'BG-A.drl').write_text('M48\nMETRIC\nT01C1.000\n%\nG90\nT01\n'+''.join('X%.3fY%.3f\n'%(x,y) for _,x,y,n in pads)+'M30\n')
with (root/'pads.csv').open('w') as f:
    w=csv.writer(f); w.writerow(['position','x_mm','y_mm','net'])
    w.writerows((p,round(x,3),round(y,3),n) for p,x,y,n in pads)
with zipfile.ZipFile(root/'carrier-A.zip','w',zipfile.ZIP_DEFLATED) as archive:
    for path in sorted(fab.glob('BG-A.*')): archive.write(path,path.name)
print(len(pads),'plated holes,',len(traces),'segments')
