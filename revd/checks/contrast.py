"""Limited desktop/mobile SVG palette check. Ignores transforms, paths, photos,
transparency and native browser widgets. Also check real assistive technology.
"""
import sys,collections,xml.etree.ElementTree as ET,json,re
from pathlib import Path
from functools import lru_cache
@lru_cache(None)
def lum(color):
 c=color.replace('white','#fff').replace('black','#000').lstrip('#')
 if len(c)==3:c=''.join(k*2 for k in c)
 def linear(s):
    t=int(s,16)/255
    return t/12.92 if t<=.04045 else ((t+.055)/1.055)**2.4
 return sum(weight*linear(c[j:j+2]) for j,weight in [(0,.2126),(2,.7152),(4,.0722)])
def ratio(a,b):return (max(lum(a),lum(b))+.05)/(min(lum(a),lum(b))+.05)
def scene(p):
 root=ET.parse(p).getroot()
 rect=[]
 for e in root:
    if e.attrib.get('transform') or e.attrib.get('opacity') or e.attrib.get('fill','none')=='none':continue
    f=e.attrib['fill']
    if not re.fullmatch('#[0-9A-Fa-f]{3}(?:[0-9A-Fa-f]{3})?|white|black',f):continue
    x=float(e.attrib.get('x','0'));y=float(e.attrib.get('y','0'))
    if e.tag.endswith('}rect'):
        w=float(e.attrib['width']);h=float(e.attrib['height'])
        if w>14 and h>10:rect.append((x,y,x+w,y+h,f))
    if e.tag.endswith('}text') and e.text:
        z=float(e.attrib.get('font-size',14))
        if z<10.5:continue
        pad={'start':7,'middle':0,'end':-7}[e.attrib.get('text-anchor','start')]
        a=x+pad;b=y-z*.34
        back=next((f0 for l,t,r,h,f0 in reversed(rect) if l<=a<=r and t<=b<=h),None)
        if not back:continue
        yield f,back,ratio(f,back),z,p.name,e.text

def check(folder):
 files=sorted(Path(folder).glob('*.svg'))
 if not files:raise ValueError('Render the views first with node revd/checks/screens.cjs DIRECTORY')
 records=[v for p in files for v in scene(p)]
 cases=collections.Counter((f,b,round(r,3)) for f,b,r,z,file,line in records)
 flags=[dict(file=file,foreground=f,background=b,ratio=round(r,3),text=line[:58]) for f,b,r,z,file,line in records if r<(3 if z>=24 else 4.5)]
 return dict(scope='Root text at 10.5 px or above over solid untransformed rectangles. Estimates from program SVG. No browser or screen reader.',views=len(files),sampled_labels=len(records),flagged=len(flags),examples=flags[:24],pairs=[dict(foreground=f,background=b,ratio=r,count=count) for (f,b,r),count in sorted(cases.items())])
if __name__=='__main__':
 result=check(sys.argv[1])
 print(json.dumps(result,indent=2))
 if result['flagged'] or not result['sampled_labels']:raise SystemExit('Review the reported text colors.')
