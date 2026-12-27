"""Contact sheets from the actual instrument viewBox, one panel per time sample."""
import argparse
import html
import json
from pathlib import Path
import re


def panels(folder,kind,times,title,width=420):
    rows={q['i']:q for q in json.loads((folder/'frames.json').read_text())['adjacent'] if q['id']==kind}
    side=width+20
    h=width*.475
    pieces=[]
    if times is None:times=range(min(rows),min(rows)+12)
    for j,i in enumerate(times):
        data=rows[i]
        svg=(folder/f'{kind}-{i}.svg').read_text()
        x,y,w,v=map(float,re.search(r'viewBox="([^"]+)"',svg)[1].split())
        sx=side*(j%3)+13
        sy=77+(j//3)*(h+62)
        body=svg[svg.index('>')+1:svg.rindex('</svg>')]
        for key in set(re.findall(r' id="([^"]+)"',body)):
            name=f'P{i}'+key
            body=body.replace('id="'+key+'"','id="'+name+'"').replace('url(#'+key+')','url(#'+name+')')
        pieces.append(f'<defs><clipPath id="bounds{i}"><rect width="{width}" height="{h}"/></clipPath></defs>')
        pieces.append(f'<g transform="translate({sx} {sy})"><g clip-path="url(#bounds{i})"><g transform="scale({width/w}) translate({-x} {-y})">{body}</g></g>')
        status='on' if data['on'] else 'off'
        info=f"{data['ms']} ms    {data['filtered'][0]:.3f} V    request {status}    pose {data['pose']}"
        pieces.append(f'<text x="0" y="{h+26}" font-family="Menlo,monospace" font-size="14" fill="#e0f5ed">{info}</text></g>')
    H=round(72+(h+62)*((len(pieces)//3+2)//3))
    doc=f'<svg width="{side*3+8}" height="{H}" xmlns="http://www.w3.org/2000/svg"><rect width="{side*3+8}" height="{H}" fill="#122b29"/>'
    doc+=f'<text x="15" y="44" font-family="Helvetica,Arial,sans-serif" font-weight="600" font-size="23" fill="#f6fbf5">{html.escape(title)}</text>'
    doc+=''.join(pieces)+'</svg>'
    (folder/(kind+'-strip.svg')).write_text(doc)


if __name__=='__main__':
    p=argparse.ArgumentParser()
    p.add_argument('folder',type=Path)
    args=p.parse_args()
    panels(args.folder,'rise',range(66,81),'Ohmkind    /    Flag travel at 10 ms intervals    /    Simulation')
    panels(args.folder,'fan',range(78,90),'Ohmkind    /    Rotor at 10 ms intervals    /    Simulation')
    panels(args.folder,'coast',None,'Ohmkind    /    Rotor slowing after shutoff    /    Simulation')
    panels(args.folder,'drop',range(49,64),'Ohmkind    /    Return at 10 ms intervals    /    Simulation')
