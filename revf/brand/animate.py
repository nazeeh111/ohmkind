"""Lossless, silent animated PNG from trusted raw sRGB frames, with full readback."""
from pathlib import Path
import argparse
import hashlib
import json
import re
import struct
import zlib

magic=b'\x89PNG\r\n\x1a\n'
W,H,rate=1600,900,24
def need(ok,why):
    if not ok:raise ValueError(why)
def sha(bytes_):return hashlib.sha256(bytes_).hexdigest()
def num(v):return struct.pack('>I',v)
def chunk(key,raw):return num(len(raw))+key+raw+num(zlib.crc32(key+raw))


def take(folder):
    film=json.loads((folder/'movie.json').read_text())
    need((film['width'],film['height'],film['fps'])==(W,H,rate),'Incorrect duration or dimensions')
    need(6<=len(film['frames'])<=696,'Empty or oversized storyboard')
    need({int(f['file'][5]) for f in film['frames']}==set(range(6)),'Missing chapter')
    need(sum(t['ticks'] for t in film['frames'])==696,'Incomplete 29 second film')
    return film['frames']


def frame(folder,shot):
    need(re.fullmatch('shot-[0-5]-[0-9]{3}[.]svg',shot['file']),'Unknown scene')
    src=(folder/shot['file']).with_suffix('.rgba')
    raw=src.read_bytes()
    need(len(raw)==W*H*4 and raw[3::4].count(255)==W*H,'Require full opaque frames')
    return raw


def span(previous,raw):
    if previous is None:return 0,0,W,H
    # Find the bounding rectangle of changed pixels using native bytes comparisons.
    size=W*4
    rows=[i for i in range(H) if previous[i*size:(i+1)*size]!=raw[i*size:(i+1)*size]]
    if not rows:return 0,0,1,1
    offset,stop=W,0
    for y in rows:
        origin=y*size
        a=previous[origin:origin+size];b=raw[origin:origin+size]
        if a[:offset*4]!=b[:offset*4]:
            l,r=0,offset
            while r-l>1:
                middle=(l+r)//2
                if a[:middle*4]==b[:middle*4]:l=middle
                else:r=middle
            offset=l
        if a[stop*4:]!=b[stop*4:]:
            l,r=stop,W
            while r-l>1:
                middle=(l+r)//2
                if a[middle*4:]==b[middle*4:]:r=middle
                else:l=middle
            stop=r
    need(offset<stop,'Missing changed pixels')
    return offset,rows[0],stop-offset,rows[-1]-rows[0]+1


def encode(folder,shots):
    content=bytearray(magic)
    content+=chunk(b'IHDR',struct.pack('>IIBBBBB',W,H,8,6,0,0,0))
    content+=chunk(b'sRGB',b'\x00')
    content+=chunk(b'acTL',num(len(shots))+num(1))
    seq=0
    prior=None
    for i,shot in enumerate(shots):
        raw=frame(folder,shot)
        # Each chapter starts with a full frame for direct seeking in the offline player.
        key=i==0 or shot['file'][:6]!=shots[i-1]['file'][:6]
        x,y,w,h=span(None if key else prior,raw)
        content+=chunk(b'fcTL',struct.pack('>IIIIIHHBB',seq,w,h,x,y,shot['ticks'],rate,0,0))
        seq+=1
        lines=b''.join(b'\x00'+raw[(j*W+x)*4:(j*W+x+w)*4] for j in range(y,y+h))
        data=zlib.compress(lines,6)
        if i:
            content+=chunk(b'fdAT',num(seq)+data)
            seq+=1
        else:content+=chunk(b'IDAT',data)
        prior=raw
    content+=chunk(b'IEND',b'')
    return bytes(content)


def decode(stream):
    """Decode this writer's subset, verifying all lengths, playback times, CRCs and pixels."""
    need(stream[:8]==magic,'PNG signature')
    cursor=8
    seq=0
    raster=bytearray(W*H*4)
    count=0
    pending=False
    frames=[]
    while cursor<len(stream):
        size,kind=struct.unpack_from('>I4s',stream,cursor)
        start=cursor+8;end=start+size
        need(end+4<=len(stream),'Truncated chunk')
        raw=stream[start:end]
        need(num(zlib.crc32(kind+raw))==stream[end:end+4],'Invalid checksum')
        cursor=end+4
        if kind==b'IHDR':need(raw==struct.pack('>IIBBBBB',W,H,8,6,0,0,0),'Bad header')
        elif kind==b'sRGB':need(raw==b'\0','Unexpected color profile')
        elif kind==b'acTL':
            count,loops=struct.unpack('>II',raw)
            need(6<=count<=696 and loops==1,'Bad play count')
        elif kind==b'fcTL':
            k,w,h,x,y,tick,den,disposal,blend=struct.unpack('>IIIIIHHBB',raw)
            need(not pending and k==seq and 0<w<=W-x and 0<h<=H-y and den==rate and tick>0 and not disposal and not blend,'Unexpected frame')
            pending=True;seq+=1
        elif kind in [b'IDAT',b'fdAT']:
            need(pending and (kind==b'IDAT')==(len(frames)==0),'Illegal image order')
            if kind==b'fdAT':
                need(raw[:4]==num(seq),'Invalid sequence')
                seq+=1;raw=raw[4:]
            else:need((w,h)==(W,H),'Incomplete first image')
            inflated=zlib.decompress(raw)
            step=1+4*w
            need(len(inflated)==step*h,'Incorrect data length')
            for j in range(h):
                addr=((j+y)*W+x)*4
                need(inflated[j*step]==0,'Unexpected PNG filtering')
                raster[addr:addr+4*w]=inflated[j*step+1:(j+1)*step]
            frames.append({'ticks':tick,'rgba':sha(raster)})
            pending=False
        elif kind==b'IEND':
            need(not pending and len(frames)==count and cursor==len(stream) and sum(f['ticks'] for f in frames)==696,'Bad trailer')
            return frames
        else:raise ValueError('Unexpected PNG block')
    raise ValueError('Missing trailer')


def export(folder,path,record=False):
    shots=take(folder)
    payload=encode(folder,shots)
    test=decode(payload)
    need(test==[dict(ticks=q['ticks'],rgba=sha(frame(folder,q))) for q in shots],'Frame timing or pixel mismatch')
    if path.exists():need(payload==path.read_bytes(),'Choose a new output file for a revised film')
    else:
        with path.open('xb') as f:f.write(payload)
    need(sha(path.read_bytes())==sha(payload),'Saved film changed')
    index=dict(dimensions=[W,H],ticks=696,rate=rate,seconds=29,audio=False,format='APNG',sha256=sha(payload),bytes=len(payload),frames=test)
    if record:Path(__file__).with_name('film-index.json').write_text(json.dumps(index,indent=2)+'\n')
    print(path.name,len(payload),'bytes,',len(test),'frames decoded and matched to the input pixels and timestamps.')


if __name__=='__main__':
    p=argparse.ArgumentParser()
    p.add_argument('folder',type=Path)
    p.add_argument('out',type=Path)
    p.add_argument('--record',action='store_true')
    a=p.parse_args()
    export(a.folder,a.out,a.record)
