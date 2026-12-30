#!/usr/bin/env python3
"""Regenerate the diagnostic figure from a public, scored synthetic case."""
from pathlib import Path
import hashlib
import json
import subprocess
import sys
import xml.etree.ElementTree as ET

LAB=Path(__file__).resolve().parent.parent
sys.path.insert(0,str(LAB))
from inspection_report import INK, MUTED, PAPER, RUST, TEAL, RULE, rule, text

TARGET=LAB/'preview/reading.svg'
FIXTURE=LAB/'examples/recheck'
MINT='#a9f4d3'
LIGHT='#c1d4ca'
COPPER='#ffb786'
DARK='#132e29'


def check(value,reason):
    if not value:
        raise ValueError(reason)


def figure():
    data=json.loads((LAB/'pair-rows.json').read_text())
    case=data['cases'][30]
    first=(FIXTURE/'ladder.txt').read_text().strip()
    check(first==case['notes'] and case['family']=='ladder','Check the selected case')
    check((FIXTURE/'ladder.cir').read_text().splitlines()[1:]==[
        'V09 tap 0 1','R17 tap link 3300','C47 link 0 220n','R42 link ear 6800','C09 ear 0 82n','.end'],
        'Practice circuit changed')
    def fit(notes):
        cmd=['node','studio/cli.cjs','isolate','--circuit','studio/examples/recheck/ladder.cir',
             '--node','ear','--readings','-','--two-parts','--json']
        p=subprocess.run(cmd,cwd=LAB.parent,text=True,input=notes,capture_output=True,check=True)
        response=json.loads(p.stdout)
        check(response['physical'] is False and not response['hardwarePermit'],'Simulation only')
        return response
    a=fit(first)
    b=fit(first+'\npart,C47,92nF')
    check(len(a['rows'])==8 and a['status']=='isolated' and a['candidates'][0]['ref']=='R17',
          'One-change result changed')
    check(b['status']=='unexplained' and len(b['twoParts']['examples'])==1,'Ninth reading changed')
    example=a['twoParts']['examples'][0]
    check(set(example['values'])=={'R17','C47'},'Check components')
    bands=example['comparison']
    check(bands['part']=='C47','Check selected reading')
    aim=[v*1e9 for v in bands['aim']]
    other=[v*1e9 for v in bands['other']]
    check(0<aim[0]<92<aim[1]<other[0]<other[1]<250,'Check chart scale')
    svg=['<svg xmlns="http://www.w3.org/2000/svg" width="1440" height="816" viewBox="0 0 1440 816" role="img" aria-labelledby="title desc">',
         '<title id="title">One measurement tells the two models apart</title>',
         '<desc id="desc">A two-stage RC filter with R17, C47, R42 and C09. A separate example reading of 92 nanofarads falls inside the two-part range for C47. A change in R17 alone cannot explain all nine readings.</desc>']
    def rect(x,y,w,h,fill,r=0):
        svg.append(f'<rect x="{x}" y="{y}" width="{w}" height="{h}" rx="{r}" fill="{fill}"/>')
    def dot(x,y,r,color):
        svg.append(f'<circle cx="{x}" cy="{y}" r="{r}" fill="{color}"/>')
    def label(x,y,s,size=21,color=INK,weight=500,anchor='start',mono=False):
        svg.append(text(x,y,s,size,color,weight,anchor,mono))
    def line(x,y,u,v,color=INK,width=3,dash=''):
        svg.append(rule(x,y,u,v,color,width,dash))
    def component(x,y,s,value,col):
        label(x,y,s,23,col,700,'middle',True)
        label(x,y+29,value,21,MUTED,500,'middle')
    rect(0,0,1440,816,PAPER,24)
    svg.append('<path d="M65 84V47H85a9 9 0 1 1 0 18h-9m9 0a10 10 0 1 1 0 20h-8" fill="none" stroke="#086044" stroke-width="5.5" stroke-linecap="round"/>')
    dot(65,84,5,RUST)
    label(112,76,'BenchGuide',28,INK,700)
    label(1374,73,'TRIAL 31   /   SIMULATED',19,MUTED,600,'end',True)
    line(62,108,1378,108,RULE,2)
    svg.append('<text x="62" y="180" fill="'+INK+'" font-size="57" font-weight="500" font-family="Georgia,serif">Eight readings still leave two answers.</text>')
    label(64,227,'R17 alone could explain the voltage readings. A change in both R17 and C47 also fits.',26,MUTED)
    rect(670,275,708,391,DARK,20)
    label(65,321,'01',20,TEAL,700,'start',True)
    label(113,321,'The original design',27,INK,700)
    # One source, two series resistors and two shunt capacitors. Shared
    # return and internal node labels match the actual imported netlist.
    for x,u in [(121,191),(285,409),(503,580)]:
        line(x,456,u,456)
    dot(121,456,6,INK)
    label(121,421,'tap',19,MUTED,500,'middle',True)
    label(121,495,'1 V in',20,INK,600,'middle')
    for x,key,val,color in [(191,'R17','3.3 kΩ',RUST),(409,'R42','6.8 kΩ',INK)]:
        svg.append(f'<path d="M{x} 456l9 -13 15 26 15 -26 15 26 15 -26 15 26 10 -13" fill="none" stroke="{color}" stroke-width="4" stroke-linejoin="round"/>')
        component(x+47,380,key,val,color)
    for x,key,val,color in [(347,'C47','220 nF',RUST),(554,'C09','82 nF',INK)]:
        dot(x,456,6,INK)
        line(x,456,x,524)
        for y in (524,540):
            line(x-24,y,x+24,y,color,5)
        line(x,540,x,607)
        component(x-80,522,key,val,color)
        label(x,421,'link' if x==347 else 'ear',19,MUTED,500,'middle',True)
    line(347,607,554,607)
    line(450,607,450,626)
    for k in range(3):
        line(431+6*k,626+k*7,469-6*k,626+k*7)
    dot(580,456,5,INK)
    label(598,493,'Output',19,MUTED,500,'middle')
    label(710,321,'02',20,MINT,700,'start',True)
    label(758,321,'Possible readings for C47 (nF)',27,'#ffffff',650)
    def x(n):
        return round(718+2.43*n,3)
    for n in range(0,251,50):
        line(x(n),380,x(n),593,'#35514b',1.4)
        label(x(n),626,str(n),18,LIGHT,500,'middle',True)
    for y,title,span,color in [(430,'R17 only',other,COPPER),(540,'R17 + C47',aim,MINT)]:
        label(718,y-34,title,22,color,650)
        label(1330,y-34,f'{span[0]:.1f} to {span[1]:.1f} nF',20,color,600,'end',True)
        line(x(0),y,x(250),y,'#53716b',2)
        rect(x(span[0]),y-10,round(x(span[1])-x(span[0]),3),20,color,5)
    line(x(92),366,x(92),587,'#ffffff',2,'5 5')
    dot(x(92),540,6,DARK)
    dot(x(92),540,3.5,'white')
    rect(x(92)-48,555,96,32,'#ffffff',8)
    label(x(92),578,'92 nF',18,DARK,700,'middle',True)
    line(62,702,1378,702,RULE,2)
    label(64,753,'A separate 92 nF reading rules out R17 alone.',27,TEAL,650)
    label(65,787,'Illustrative ninth reading added after scoring. Other explanations may still fit.',20,MUTED)
    svg.append('</svg>')
    raw='\n'.join(svg)+'\n'
    ET.fromstring(raw)
    return raw


def main():
    body=figure().encode('utf-8')
    if sys.argv[1:]==['--create']:
        with TARGET.open('xb') as f:
            f.write(body)
    elif sys.argv[1:]!=['--check']:
        raise SystemExit('Use --create once or --check to verify the figure.')
    check(TARGET.read_bytes()==body,'The published drawing and rechecked observations disagree.')
    print(hashlib.sha256(body).hexdigest())


if __name__=='__main__':
    main()
