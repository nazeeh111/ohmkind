from boards import BOARDS
import sys,csv,zipfile,subprocess,math,collections
from pathlib import Path
base=Path(__file__).parent
def build(b):
    root=base/b.name
    root.mkdir(exist_ok=True)
    pads=[(x,y,n,r,i+1) for r,v,a in b.parts for i,(x,y,n) in enumerate(a)]
    assert len({(x,y) for x,y,*_ in pads})==len(pads)
    ids={n:i+1 for i,n in enumerate(sorted(set(t[2] for t in pads),key=lambda n:(n in ('G','V'),n)))}
    src=f'{b.w} {b.h}\n'+''.join(f'{ids[n]} {x} {y}\n' for x,y,n,r,i in pads)
    proc=subprocess.run([sys.argv[1]],input=src,capture_output=True,text=True)
    if proc.returncode: raise RuntimeError((b.name,proc.stderr,ids))
    def coord(i):return i%b.w,i//b.w%b.h,i//(b.w*b.h)
    via=set(); tracks=[[],[]]
    for line in proc.stdout.splitlines():
        n,*path=map(int,line.split())
        pts=list(map(coord,path))
        for (x,y,z),(u,v,w) in zip(pts,pts[1:]):
            if z!=w: via.add((x,y))
            else: tracks[z].append((x,y,u,v))
    def xy(x,y):return 'X%09dY%09d'%(round(x*635000),round((b.h-y)*635000))
    def draw(x,y,u,v):return xy(x,y)+'D02*\n'+xy(u,v)+'D01*\n'
    def flash(ps):return ''.join(xy(x,y)+'D03*\n' for x,y,*_ in ps)
    def layer(ext,dia,stuff):
        (root/(b.name+'.'+ext)).write_text('G04 BG-B '+b.name+'*\n%FSLAX36Y36*%\n%MOMM*%\n%ADD10C,'+dia+'*%\n%ADD11C,0.80*%\n%ADD12C,0.25*%\nG01*\nD10*\n'+stuff+'M02*\n')
    for j,f in enumerate('TB'):
        layer('G'+f+'L','1.600',flash(pads)+'D11*\n'+flash(sorted(via))+'D12*\n'+''.join(draw(*p) for p in tracks[j]))
        layer('G'+f+'S','1.720',flash(pads))
    layer('GKO','0.10',draw(0,0,b.w,0)+draw(b.w,0,b.w,b.h)+draw(b.w,b.h,0,b.h)+draw(0,b.h,0,0))
    legend='';svg=[f'<svg xmlns="http://www.w3.org/2000/svg" width="{b.w*7}" height="{b.h*7}" viewBox="0 0 {b.w} {b.h}"><rect width="100%" height="100%" fill="#123a38"/>']
    for x,y,n,r,i in pads:
        if i==1:legend+=draw(x-1,y-2,x+1,y-2)
    layer('GTO','0.16',legend)
    for r,v,p in b.parts:
        x,y,_=p[0];xx=max(i for i,j,n in p); yy=max(j for i,j,n in p)
        svg.append(f'<rect x="{x-1.6}" y="{y-1.6}" width="{xx-x+3.2}" height="{yy-y+3.2}" stroke="#8bb6a6" stroke-width=".22" fill="none"/><text font-family="monospace" font-size="2.2" fill="white" x="{x-1}" y="{y-2.3}">{r}</text>')
        for i,(u,w,n) in enumerate(p):
            color='#ffd475' if i==0 else '#bfddd8'
            svg.append(f'<circle cx="{u}" cy="{w}" r="1" fill="{color}"><title>{r}.{i+1} {n}</title></circle>')
    (root/'placement.svg').write_text(''.join(svg)+'</svg>')
    with (root/'pins.csv').open('w') as f:
        writer=csv.writer(f);writer.writerow(['ref','part','pin','net','x_mm','y_from_bottom_mm'])
        for r,v,a in b.parts:
            for i,(x,y,n) in enumerate(a,1):writer.writerow([r,v,i,n,round(x*.635,3),round((b.h-y)*.635,3)])
    drill='M48\nMETRIC\nT01C1.000\nT02C0.350\n%\nG90\n'
    for tool,points in [('T01',pads),('T02',sorted(via))]:
        drill+=tool+'\n'+''.join('X%.3fY%.3f\n'%(x*.635,(b.h-y)*.635) for x,y,*_ in points)
    (root/(b.name+'.drl')).write_text(drill+'M30\n')
    with zipfile.ZipFile(base/(b.name+'.zip'),'w',zipfile.ZIP_DEFLATED) as z:
        for p in sorted(root.glob(b.name+'.*')):z.write(p,p.name)
    print(b.name,len(pads),'pads',len(via),'vias',len(ids),'nets')
for board in BOARDS: build(board)
