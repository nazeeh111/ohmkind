"""Read registered grayscale marker patches without using the desired board layout.
Input axis follows the printed sheet. A cell is 0.525 mm on an actual-size print.
"""
from pathlib import Path
import argparse,json,statistics,itertools,math
from revb.optical import pgm
root=Path(__file__).resolve().parent
WORDS=[19377,44227,29130,44806,38737,37771,29447,1523,44198,59506,
       42581,56074,22403,64017,54822,30765,22758,53575,30260,26996]
SITES=[l+str(n) for n in range(1,13) for l in 'ABCDE']
def squares(word):
    def black(x,y):
        if min(x,y)==0 or max(x,y)==7:return False
        if min(x,y)==1 or max(x,y)==6:return True
        return (word>>((y-2)*4+x-2))&1
    return [[bool(black(x,y)) for x in range(8)] for y in range(8)]

def artwork():
    body=['<svg xmlns="http://www.w3.org/2000/svg" width="210mm" height="148mm" viewBox="0 0 210 148">',
          '<rect width="210" height="148" fill="white"/>']
    def text(x,y,t,sz=3.3):
        body.append(f'<text x="{x}" y="{y}" font-family="Helvetica,Arial,sans-serif" font-size="{sz}" fill="#173a39">{t}</text>')
    text(10,15,'BenchGuide    /    Lead identification',6)
    text(10,24,'Print at actual size. Use a matte finish and inspect the black and white squares under magnification.')
    for i,word in enumerate(WORDS):
        x=11+i%5*38;y=36+i//5*18
        text(x,y-3,'Tag '+str(i+1))
        body.append(f'<rect x="{x-.2}" y="{y-.2}" width="4.6" height="4.6" fill="white" stroke="#888" stroke-width=".07"/>')
        for v,row in enumerate(squares(word)):
            for u,on in enumerate(row):
                if on:body.append(f'<rect x="{x+.525*u:.3f}" y="{y+.525*v:.3f}" width=".525" height=".525" fill="black"/>')
        text(x+7,y+3,'↑ to P1',2.9)
    text(10,110,'Keep the full white border. Center at x 10.1, y 6.5 mm from the upper left on the adapter’s top face.')
    text(10,118,'The label and resistor identify the adapter only. Check the part, its orientation and the lead cup separately.')
    body.append('<rect x="10" y="129" width="100" height=".5" fill="black"/>')
    text(10,137,'100 mm scale check')
    (root/'hardware'/'optical-codes.svg').write_text(''.join(body)+'</svg>')
    (root/'hardware'/'optical-codes.json').write_text(json.dumps(WORDS)+'\n')
def values(img,x,y,pitch):
    w,h,px=img
    if not all(math.isfinite(t) for t in (x,y,pitch)) or not 4<=pitch<=60:raise ValueError('nominal cell needs 4 to 60 pixels')
    result=[]
    for j,i in itertools.product(range(8),repeat=2):
        a=round(x+(i-3.5)*pitch);b=round(y+(j-3.5)*pitch)
        if not (1<=a<w-1 and 1<=b<h-1):raise ValueError('marker window outside frame')
        result.append(statistics.median(px[w*(b+v)+a+u] for u,v in itertools.product((-1,0,1),repeat=2)))
    return result

def extract(src,empty):
    if max(abs(a-b) for a,b in zip(src,empty))<=18:return 0
    rim=lambda k:min(k%8,k//8,7-k%8,7-k//8)
    dark=statistics.median(v for k,v in enumerate(src) if rim(k)==1)
    white=statistics.median(v for k,v in enumerate(src) if not rim(k))
    if white-dark<90:return -1
    bits=0
    for k,v in enumerate(src):
        f=(v-dark)/(white-dark)
        if .25<f<.75:return -1
        on=f<=.25
        if rim(k)<2:
            if on!=(rim(k)==1):return -1
        elif on:bits|=1<<((k//8-2)*4+k%8-2)
    return bits if bits in WORDS else -1

def read(cal,blank,frames,seq,revision):
    if len(frames)!=3 or any(im[:2]!=blank[:2] for im in frames):raise ValueError('three registered P5 frames required')
    if seq<3 or revision<1:raise ValueError('missing station binding')
    coords=cal['centers']
    if set(coords)!=set(SITES) or not cal.get('fixture'):raise ValueError('full 60-site registration required')
    result={};uncertain=[];used=set()
    for h in SITES:
        if len(coords[h])!=3:raise ValueError('registration coordinates')
        pos=tuple(coords[h])
        if pos[:2] in used:raise ValueError('repeated marker window')
        used.add(pos[:2])
        empty=values(blank,*pos)
        ids=[extract(values(im,*pos),empty) for im in frames]
        if ids==[0,0,0]:continue
        if min(ids)<1 or len(set(ids))!=1:uncertain.append(h)
        else:result[h]=ids[0]
    return dict(format='BenchGuide-C-optical',fixture=cal['fixture'],boardSeq=seq,boardRevision=revision,
                samples=3,codes=result,uncertain=uncertain)
def synthetic(found,seq,rev):
    return dict(format='BenchGuide-C-optical',fixture='synthetic marker simulation',boardSeq=seq,boardRevision=rev,
                samples=3,codes={hole:WORDS[int(i)-1] for i,hole in found.items()},uncertain=[])
if __name__=='__main__':
    p=argparse.ArgumentParser()
    p.add_argument('--artwork',action='store_true');p.add_argument('--seq',type=int);p.add_argument('--revision',type=int)
    p.add_argument('paths',type=Path,nargs='*')
    args=p.parse_args()
    if args.artwork:artwork()
    else:
        if len(args.paths)!=5 or not args.seq or not args.revision:p.error('supply --seq and --revision, registration JSON, empty and three P5 files')
        reg,blank,*images=args.paths
        print(json.dumps(read(json.loads(reg.read_text()),pgm(blank),list(map(pgm,images)),args.seq,args.revision)))
