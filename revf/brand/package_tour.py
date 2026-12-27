"""Bind playback controls and captions to the verified animated PNG."""
import base64
import html
import json
import re
import argparse
import struct
from pathlib import Path

from animate import decode,magic,need,chunk,sha


def poster(raw):
    blocks=[magic]
    cursor=8
    while cursor<len(raw):
        size,key=struct.unpack_from('>I4s',raw,cursor)
        stop=cursor+size+12
        if key in [b'IHDR',b'sRGB',b'IDAT']:blocks.append(raw[cursor:stop])
        cursor=stop
        if key==b'IDAT':return b''.join(blocks)+chunk(b'IEND',b'')
    raise ValueError('Missing poster frame')


def b64(raw):return base64.b64encode(raw).decode('ascii')


def compose(animation,cc):
    shots=decode(animation)
    times=set()
    t=0
    for row in shots:
        times.add(t);t+=row['ticks']
    chapters=[]
    for label,number,sec,desc in zip(['The plant','Daylight','Timing','PCB','Repair','Try it'],range(1,7),[0,4,8,14,19,25],cc.strip().split('\n\n'),strict=True):
        lines=desc.splitlines()
        need(lines[0]==str(number) and lines[1].startswith('00:00:%02d,000 '%sec) and sec*24 in times,'Incorrect chapter')
        chapters.append(dict(label=label,at=sec*24,text=' '.join(lines[2:])))
    base=Path(__file__).parent
    page=(base/'tour.html').read_text()
    parts={'TRANSCRIPT':''.join('<li>'+html.escape(chapter['text'])+'</li>' for chapter in chapters),
           'STORY':json.dumps(dict(poster=b64(poster(animation)),chapters=chapters),separators=(',',':')).replace('<',r'\u003c'),
           'DATA':b64(animation),'SCRIPT':(base/'tour.js').read_text()}
    for key,data in parts.items():
        marker='+'+key+'+'
        need(page.count(marker)==1,'Expected one '+marker)
        page=page.replace(marker,data)
    return page.encode('utf8')


if __name__=='__main__':
    p=argparse.ArgumentParser()
    p.add_argument('apng',type=Path)
    p.add_argument('captions',type=Path)
    p.add_argument('out',type=Path)
    args=p.parse_args()
    raw=compose(args.apng.read_bytes(),args.captions.read_text())
    if args.out.exists():need(args.out.read_bytes()==raw,'Use a fresh destination')
    else:
        with args.out.open('xb') as f:f.write(raw)
    print(args.out.name,len(raw),'bytes',sha(raw))
