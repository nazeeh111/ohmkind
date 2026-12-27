"""Per-socket optical evidence from registered P5 grayscale captures.
A jig supplies the per-hole center list, blank and occupied references.
"""
import sys,json,statistics
from pathlib import Path
def pgm(path):
    with open(path,'rb') as f:
        if f.readline().strip()!=b'P5':raise ValueError('expected binary PGM')
        line=f.readline()
        while line.startswith(b'#'):line=f.readline()
        w,h=map(int,line.split())
        if int(f.readline())!=255 or not 1<=w*h<=20000000:raise ValueError('8-bit PGM required')
        pixels=f.read()
        if len(pixels)!=w*h:raise ValueError('truncated image')
        return w,h,pixels
def evidence(centers,blank,full,frames):
    def mean(img,x,y):
        w,h,px=img
        if not 2<=x<w-2 or not 2<=y<h-2:raise ValueError('outside frame')
        return statistics.mean(px[(y+j)*w+x+i] for i in range(-2,3) for j in range(-2,3))
    if any(img[:2]!=blank[:2] for img in [full,*frames]) or len(frames)<3:raise ValueError('registration')
    out={}
    for hole,(x,y) in centers.items():
        lo=mean(blank,x,y);span=mean(full,x,y)-lo
        out[hole]=[min(1,max(0,(mean(f,x,y)-lo)/span)) for f in frames] if abs(span)>=30 else []
    return out
if __name__=='__main__':print(json.dumps(evidence(json.loads(Path(sys.argv[1]).read_text()),pgm(sys.argv[2]),pgm(sys.argv[3]),list(map(pgm,sys.argv[4:])))))
