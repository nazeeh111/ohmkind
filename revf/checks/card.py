"""Independent file readback. Checks the subset written here. No KiCad runtime required."""
import csv
import io
import itertools
import json
import math
import re
import zipfile
from pathlib import Path


def require(test, message):
    if not test:
        raise ValueError(message)


def parse_cad(text):
    root=[]
    stack=[root]
    for token in re.findall(r'"(?:\\.|[^"\\])*"|[()]|[^\s()"]+',text):
        if token=='(':
            obj=[]
            stack[-1].append(obj)
            stack.append(obj)
        elif token==')':
            require(len(stack)>1,'Too many closing parentheses')
            stack.pop()
        else:
            stack[-1].append(token.strip('"'))
    require(len(root)==1 and len(stack)==1,'Unbalanced CAD file')
    return root[0]


def children(obj,name):
    return [x for x in obj if isinstance(x,list) and x and x[0]==name]


def one(obj,name):
    a=children(obj,name)
    require(len(a)==1,'Expected one '+name)
    return a[0]


def coords(node):
    return tuple(round(float(n)*1e6) for n in node[1:3])


def values(d):
    pins={}
    for i,l in enumerate(d['lanes']):
        label='AB'[i]
        for key,ns in [
            ('J'+str(i*2+1),[label+'_IN','GND']),
            ('J'+str(i*2+2),[label+'_OUT','GND']),
            ('R'+str(i+1),[label+'_IN',label+'_OUT']),
            ('C'+str(i+1),[label+'_OUT','GND'])]:
            for j,n in enumerate(ns,1):
                pins[key+'.'+str(j)]=n
    return pins


def read_board(text,pins):
    tree=parse_cad(text)
    require(tree[0]=='kicad_pcb','Missing PCB')
    edge=one(tree,'gr_rect')
    require(one(edge,'layer')[1]=='Edge.Cuts' and coords(one(edge,'start'))==(0,0),'Board outline')
    w,h=coords(one(edge,'end'))
    names={n[1]:n[2] for n in children(tree,'net')}
    require(set(names.values())=={''}|{'/'+v for v in pins.values()},'Nonlocal board net name')
    points={}
    body={}
    refs={}
    for part in children(tree,'footprint'):
        ref=next(a[2] for a in children(part,'fp_text') if a[1]=='reference')
        refs[ref]=(one(part,'path')[1].split('/')[-1],part[1],next(a[2] for a in children(part,'fp_text') if a[1]=='value'))
        x,y=coords(one(part,'at'))
        rect=one(part,'fp_rect')
        left,top=coords(one(rect,'start'))
        right,bottom=coords(one(rect,'end'))
        body[ref]=(x+left,y+top,x+right,y+bottom)
        for p in children(part,'pad'):
            key=ref+'.'+p[1]
            dx,dy=coords(one(p,'at'))
            n=one(p,'net')
            require(key in pins and '/'+pins[key]==names[n[1]]==n[2] and key not in points,'PCB net assignment '+key)
            require(p[2:4]==['thru_hole','circle'] and coords(one(p,'size'))==(1700000,1700000),'Copper pad')
            require(float(one(p,'drill')[1])==1 and set(one(p,'layers')[1:])=={'*.Cu','*.Mask'},'Hole and mask')
            points[key]=(x+dx,h-y-dy)
    require(set(points)==set(pins) and len(set(points.values()))==len(points),'Part count, missing or stacked pads')
    for x,y,r,b in body.values():
        require(500000<=x<r<=w-500000 and 500000<=y<b<=h-500000,'Body crosses enclosure allowance')
    for a,b in itertools.combinations(body.values(),2):
        require(max(a[0]-b[2],b[0]-a[2],a[1]-b[3],b[1]-a[3])>=500000,'Body collision')
    traces=[]
    for t in children(tree,'segment'):
        x1,y1=coords(one(t,'start'))
        x2,y2=coords(one(t,'end'))
        side=one(t,'layer')[1]
        require(side in ['F.Cu','B.Cu'] and float(one(t,'width')[1])==.30,'Trace geometry')
        net=names[one(t,'net')[1]].removeprefix('/')
        traces.append((side[0],(x1,h-y1),(x2,h-y2),net))
    return (w,h),points,traces,refs


def read_sch(text,pins,refs):
    tree=parse_cad(text)
    require(tree[0]=='kicad_sch','Missing schematic')
    unique=[q for q in re.findall(r'\(uuid\s+([a-f0-9-]+)\)',text)]
    require(len(unique)==len(set(unique)) and len(unique)>len(pins),'Duplicate or missing object identity')
    lib={k[1]:k for k in children(one(tree,'lib_symbols'),'symbol')}
    labels={coords(one(o,'at')):o[1] for o in children(tree,'label')}
    # Every branch of a tee is split at the dot. Derive connectivity from
    # endpoints before considering labels so a missing wire cannot silently pass.
    edges={}
    for w in children(tree,'wire'):
        ends=children(one(w,'pts'),'xy')
        require(len(ends)==2,'Schematic edge')
        a,b=map(coords,ends)
        require(a!=b and (a[0]==b[0] or a[1]==b[1]),'Invalid schematic segment')
        require(b not in edges.get(a,set()),'Duplicate wire')
        edges.setdefault(a,set()).add(b)
        edges.setdefault(b,set()).add(a)
    dots={coords(one(node,'at')) for node in children(tree,'junction')}
    require(dots=={p for p,neighbors in edges.items() if len(neighbors)>2},'Missing or detached junction dot')
    nodes={}
    for s in children(tree,'symbol'):
        props={x[1]:x[2] for x in children(s,'property')}
        ref=props['Reference']
        require(refs[ref]==(one(s,'uuid')[1],props['Footprint'],props['Value']),'Symbol and footprint disagree')
        x,y=coords(one(s,'at'))
        sym=lib[one(s,'lib_id')[1]]
        for drawing in children(sym,'symbol'):
            for pin in children(drawing,'pin'):
                dx,dy=coords(one(pin,'at'))
                key=ref+'.'+one(pin,'number')[1]
                pt=(x+dx,y-dy)
                require(key not in nodes.values() and pt in edges and pt not in nodes,'Disconnected schematic terminal')
                nodes[pt]=key
    require(set(labels)<=set(edges) and len(labels)==len(children(tree,'label')),'Detached or duplicate label')
    require({p for p,neighbors in edges.items() if len(neighbors)==1}==set(nodes),'Loose endpoint or through pin')
    found={}
    unseen=set(edges)
    while unseen:
        start=unseen.pop()
        seen={start}
        todo=[start]
        while todo:
            for other in edges[todo.pop()]-seen:
                seen.add(other)
                unseen.remove(other)
                todo.append(other)
        names=[labels[pt] for pt in seen if pt in labels]
        connected=[nodes[pt] for pt in seen if pt in nodes]
        require(len(names)==1 and len(connected)>=2,'Incomplete schematic branch')
        for ref in connected:found[ref]=names[0]
    require(found==pins,'Schematic has a different netlist')


def artwork(text,expected):
    require('%FSLAX46Y46*%' in text and '%MOMM*%' in text and text.endswith('M02*\n'),'Incomplete Gerber or wrong unit')
    tools={int(k):round(float(v)*1e6) for k,v in re.findall(r'%ADD(\d+)C,([0-9.]+)\*%',text)}
    hits=[]
    traces=[]
    current=tool=None
    for row in text.splitlines():
        select=re.fullmatch(r'D(\d+)\*',row)
        if select:
            tool=tools[int(select[1])]
            continue
        if not row.startswith(('X','Y')):
            require(row.startswith(('G04 ','%FSL','%MOM','%LPD','%ADD','G01*','M02*')),'Unsupported artwork command')
            continue
        p=re.fullmatch(r'X(\d+)Y(\d+)D0([123])\*',row)
        require(p and tool,'Unrecognized Gerber command')
        point=(int(p[1]),int(p[2]))
        if p[3]=='3':
            require(tool==expected,'Flash size mismatch')
            hits.append(point)
        elif p[3]=='1':
            require(current is not None and tool==(50000 if expected==0 else 300000),'Stroke start or size')
            traces.append((current,point))
        current=point
    return hits,traces


def separation(a,b):
    # Euclidean minimum distance of two axis-aligned closed segments.
    dx,dy=[max(min(a[0][i],a[1][i])-max(b[0][i],b[1][i]),min(b[0][i],b[1][i])-max(a[0][i],a[1][i]),0) for i in range(2)]
    return math.hypot(dx,dy)


def graph(size,points,traces,pins):
    w,h=size
    items=[(None,p,p,850000,pins[k]) for k,p in points.items()]+[(side,a,b,150000,n) for side,a,b,n in traces]
    components=[{n} for n in range(len(items))]
    for i,(s,a,b,r,net) in enumerate(items):
        require((a[0]==b[0] or a[1]==b[1]) and (not s or a!=b),'Malformed trace')
        for x,y in (a,b):
            require(min(x,y,w-x,h-y)-r>=500000,'Copper crosses outline allowance')
        for j in range(i):
            layer,p,q,r0,other=items[j]
            if s and layer and s!=layer:continue
            dist=separation((a,b),(p,q))-r-r0
            if not s and not layer:require(dist>=250000,'Hole overlap')
            if dist<=0:
                u=components[i]|components[j]
                for k in u:components[k]=u
            elif net!=other:
                require(dist>=250000,'Insufficient copper spacing')
    nets={}
    for k in range(len(items)):
        comp=components[k]
        seen={items[j][4] for j in comp if not items[j][0]}
        require(len(seen)==1,'Open copper island or merged nets')
        label=next(iter(seen))
        require(label==items[k][4],'A copper stroke connects to the wrong pads')
        require(label not in nets or nets[label]==comp,'Disconnected net '+label)
        nets[label]=comp
    return len(nets)


def inspect(z):
    d=json.loads(z['device.json'])['device']
    pins=values(d)
    size,pads,expected,refs=read_board(z['input-card.kicad_pcb'],pins)
    read_sch(z['input-card.kicad_sch'],pins,refs)
    w,h=size
    outline=[(0,h),(w,h),(w,0),(0,0),(0,h)]
    require(artwork(z['Outline.gbr'],0)==([],list(zip(outline,outline[1:]))),'Artwork outline')
    holes=sorted(pads.values())
    rows=z['Plated.xnc'].splitlines()
    require(rows[0]=='M48' and 'METRIC' in rows and 'T01C1.000' in rows and rows[-1]=='M30','XNC header and end')
    drills=[(round(float(x)*1e6),round(float(y)*1e6)) for x,y in re.findall(r'X([0-9.]+)Y([0-9.]+)',z['Plated.xnc'])]
    require(sorted(drills)==holes,'Drill locations')
    tracks=[]
    for side in ['F','B']:
        mask,lines=artwork(z[side+'-Mask.gbr'],1800000)
        require(sorted(mask)==holes and not lines,'Mask registration')
        copper,lines=artwork(z[side+'-Cu.gbr'],1700000)
        require(sorted(copper)==holes,'Pad registration')
        compare=[(a,b,n) for k,a,b,n in expected if k==side]
        require([(a,b) for a,b,n in compare]==lines,'PCB and artwork strokes disagree')
        tracks.extend((side,a,b,t[2]) for (a,b),t in zip(lines,compare))
    nets=graph(size,pads,tracks,pins)
    rows=list(csv.DictReader(io.StringIO(z['parts.csv'])))
    require(len(rows)==len(refs),'BOM count')
    for row in rows:
        ref=row['Reference']
        require(row['Pin 1']==pins[ref+'.1'] and row['Pin 2']==pins[ref+'.2'] and row['Value']==refs[ref][2],'BOM wiring or value')
        if ref[0] in 'RC':
            channel=d['lanes'][int(ref[1])-1]
            if ref[0]=='R':require(float(row['Value'])==channel['r'],'R value')
            else:
                require(math.isclose(float(row['Value'][:-2]),channel['c'],rel_tol=1e-10),'C value')
                require(('positive' in row['Assumed geometry'])==channel['polar'],'C polarity')
    return dict(name=d['name'],mm=[n/1e6 for n in size],parts=len(rows),holes=len(pads),nets=nets,strokes=len(tracks),length_mm=round(sum(math.dist(a,b) for _,a,b,_ in tracks)/1e6,5))


def unpack(raw):
    with zipfile.ZipFile(io.BytesIO(raw)) as z:
        require(z.testzip() is None and len(set(z.namelist()))==len(z.namelist()),'ZIP integrity')
        return {name:z.read(name).decode('utf8') for name in z.namelist()}


def adverse(z):
    checks=[]
    def bad(label,fn):
        try:fn()
        except (ValueError,AttributeError,IndexError,KeyError) as err:
            checks.append([label,str(err)])
        else:raise AssertionError('Incorrectly accepted '+label)
    def changed(name,a,b):
        require(a in z[name],'Fixture needs an updated mutation '+name)
        return {**z,name:z[name].replace(a,b,1)}
    bad('coordinate units',lambda:inspect(changed('F-Cu.gbr','%MOMM','%MOIN')))
    bad('drill size',lambda:inspect(changed('Plated.xnc','C1.000','C1.300')))
    bad('drill registration',lambda:inspect(changed('Plated.xnc','\nX','\nX1')))
    bad('small mask',lambda:inspect(changed('B-Mask.gbr','1.800','1.600')))
    bad('wrong stroke size',lambda:inspect(changed('F-Cu.gbr','0.300','0.100')))
    bad('Gerber open',lambda:inspect(changed('B-Cu.gbr','D01*','D02*')))
    bad('footprint miswire',lambda:inspect(changed('input-card.kicad_pcb','(pad "1"','(pad "2"')))
    bad('schematic discrepancy',lambda:inspect(changed('input-card.kicad_sch','(label "A_IN"','(label "A_OUT"')))
    bad('wrong part count',lambda:inspect({**z,'parts.csv':z['parts.csv'].splitlines()[0]}))
    expected=values(json.loads(z['device.json'])['device'])
    dim,holes,tracks,refs=read_board(z['input-card.kicad_pcb'],expected)
    bad('copper gap',lambda:graph(dim,holes,tracks[1:],expected))
    bad('bridge',lambda:graph(dim,holes,tracks+[('F',holes['J1.1'],holes['J1.2'],'A_IN')],expected))
    bad('detached copper',lambda:graph(dim,holes,tracks+[('F',(1200000,1200000),(1800000,1200000),'A_IN')],expected))
    bad('copper outside',lambda:graph(dim,holes,tracks+[('F',(0,0),(1800000,0),'A_IN')],expected))
    return checks


if __name__=='__main__':
    import sys
    for name in sys.argv[1:]:
        archive=unpack(Path(name).read_bytes())
        print(json.dumps(inspect(archive)))
        print(json.dumps(adverse(archive)))
