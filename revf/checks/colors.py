"""Sample flat SVG text in paint order. The earlier rectangle-only test misses circular badges."""
from collections import Counter
from pathlib import Path
import json
import re
import sys
import xml.etree.ElementTree as ET

sys.path.insert(0,str(Path(__file__).resolve().parents[2]))
from revd.checks.contrast import ratio


def samples(elements):
    paints=[]
    for e in elements:
        a=e.attrib
        color=a.get('fill','')
        if a.get('transform') or a.get('opacity') or a.get('fill-opacity'):continue
        if not re.fullmatch(r'#[0-9a-fA-F]{3}(?:[0-9a-fA-F]{3})?|white|black',color):continue
        x=float(a.get('x',0))
        y=float(a.get('y',0))
        tag=e.tag.rsplit('}',1)[-1]
        if tag=='rect':
            w=float(a['width'])
            h=float(a['height'])
            if w>14 and h>10:paints.append((x,y,x+w,y+h,None,color))
        elif tag=='circle':
            u=float(a.get('cx',0))
            v=float(a.get('cy',0))
            r=float(a['r'])
            if r>5:paints.append((u-r,v-r,u+r,v+r,(u,v,r),color))
        elif tag=='text' and e.text:
            z=float(a.get('font-size',14))
            if z<10.5:continue
            x+={'start':7,'middle':0,'end':-7}[a.get('text-anchor','start')]
            y-=.34*z
            for left,top,right,bottom,disk,base in reversed(paints):
                if not (left<=x<=right and top<=y<=bottom):continue
                if disk:
                    u,v,r=disk
                    if (x-u)**2+(y-v)**2>r*r:continue
                yield color,base,ratio(color,base),z,e.text,bool(disk)
                break


def controls():
    root=ET.fromstring("""<svg>
      <rect width="100" height="80" fill="#fff"/>
      <circle cx="20" cy="20" r="10" fill="#000"/>
      <text x="20" y="24" font-size="12" text-anchor="middle" fill="#fff">good</text>
      <text x="29" y="33" font-size="12" text-anchor="middle" fill="#fff">corner</text>
      <circle cx="20" cy="20" r="10" fill="#eee"/>
      <text x="20" y="24" font-size="12" text-anchor="middle" fill="#fff">pale</text>
      <rect width="100" height="80" fill="#fff"/>
      <text x="20" y="24" font-size="12" text-anchor="middle" fill="#fff">covered</text>
    </svg>""")
    if [(text,disk,r>=4.5) for _,_,r,_,text,disk in samples(root)]!=[
        ('good',True,True),('corner',False,False),('pale',True,False),('covered',False,False)]:
        raise ValueError('Contrast control failed')


def check(folder):
    controls()
    files=sorted(Path(folder).glob('*.svg'))
    if not files:raise ValueError('Provide the directory of application SVGs')
    counts=Counter()
    failures=[]
    circles=0
    for p in files:
        for fg,bg,r,z,label,disk in samples(ET.parse(p).getroot()):
            counts[fg,bg,round(r,3)]+=1
            circles+=int(disk)
            if r<(3 if z>=24 else 4.5):
                failures.append(dict(file=p.name,foreground=fg,background=bg,ratio=round(r,3),text=label[:58]))
    pairs=[dict(foreground=f,background=b,ratio=r,count=n) for (f,b,r),n in sorted(counts.items())]
    return dict(scope='One sample per root text label at 10.5 px or above over solid rectangles and disks. No gradients, outlines, nested groups, photos or browser.',
                views=len(files),sampled_labels=sum(counts.values()),disks=circles,controls=4,
                flagged=len(failures),examples=failures[:24],pairs=pairs)


if __name__=='__main__':
    result=check(sys.argv[1])
    print(json.dumps(result,indent=2))
    if result['flagged'] or not result['sampled_labels']:raise SystemExit('Review the reported text colors.')
