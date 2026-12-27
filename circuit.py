"""Strict, non-executing linear deck and LTspice reader."""
import re, math, itertools

def value(s):
    m = re.fullmatch(r'([+-]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?)(meg|[tgkmunpf]?)',s.lower())
    if not m:
        raise ValueError('unsupported value '+s)
    return float(m[1])*10**dict(zip(['','t','g','meg','k','m','u','n','p','f'],[0,12,9,6,3,-3,-6,-9,-12,-15]))[m[2]]

class Groups:
    def __init__(self):
        self.links={}
    def get(self,a):
        while a in self.links:
            a=self.links[a]
        return a
    def join(self,a,b):
        a,b=self.get(a),self.get(b)
        if a!=b:
            self.links[b]=a

SYMBOLS={'res':('R',16,16,96),'cap':('C',16,0,64),'ind':('L',16,16,96),
         'voltage':('V',0,16,96),'polcap':('C',16,0,64)}

def schematic(src):
    wires=[]; labels=[]; symbols=[]; nodes=set(); graph=Groups()
    for line in src.splitlines():
        w=line.split()
        if not w: continue
        k=w[0].upper()
        if k=='WIRE':
            a,b,c,d=map(int,w[1:])
            wires.append(((a,b),(c,d)))
            nodes.update(wires[-1])
        elif k=='FLAG':
            _,a,b,n=w
            labels.append(((int(a),int(b)),n.lower()))
            nodes.add(labels[-1][0])
        elif k=='SYMBOL':
            _,kind,a,b,ori=w
            if kind.lower() not in SYMBOLS or not re.fullmatch('R(0|90|180|270)',ori):
                raise ValueError('unresolved symbol or transform '+line)
            expected,x,y,z=SYMBOLS[kind.lower()]
            pins=[]
            for v in [y,z]:
                u=x
                for _ in range(int(ori[1:])//90):
                    u,v=-v,u
                pins.append((int(a)+u,int(b)+v))
            nodes.update(pins)
            symbols.append((pins,{},expected))
        elif k=='SYMATTR':
            if w[1] not in ['InstName','Value']:
                raise ValueError('unresolved attribute '+line)
            symbols[-1][1][w[1]]=' '.join(w[2:])
        elif k=='TEXT' and '!' in line:
            raise ValueError('review schematic directive '+line)
        elif k not in ['VERSION','SHEET','WINDOW','TEXT','LINE','RECTANGLE','CIRCLE']:
            raise ValueError('unresolved record '+line)
    for (a,b),(c,d) in wires:
        for x,y in nodes:
            if min(a,c)<=x<=max(a,c) and min(b,d)<=y<=max(b,d) and (x-a)*(d-b)==(y-b)*(c-a):
                graph.join((a,b),(x,y))
    for pos,n in labels:
        graph.join(n,pos)
    names={}
    for pos,n in labels:
        if names.setdefault(graph.get(pos),n)!=n:
            raise ValueError('conflicting flags')
    lines=[]
    for pins,attrs,kind in symbols:
        if attrs['InstName'][0].upper()!=kind:
            raise ValueError('symbol prefix mismatch')
        ns=[]
        for pin in pins:
            new='n_auto_'+str(len(names))
            while new in names.values(): new+='_'
            ns.append(names.setdefault(graph.get(pin),new))
        lines.append(' '.join([attrs['InstName'],*ns,attrs['Value']]))
    return '\n'.join(lines)

def parse(src):
    if len(src)>32000 or len(src.splitlines())>500:
        raise ValueError('deck too large')
    if src.lstrip().lower().startswith('version '):
        src=schematic(src)
    parts={}
    for line in src.splitlines():
        w=line.partition(';')[0].split()
        if not w or w[0].startswith('*'): continue
        ref=w[0].upper()
        if ref=='.END': break
        if ref in ('.TRAN','.AC','.OP'): continue
        if ref[0] not in 'RCLVE' or not re.fullmatch('[A-Z][A-Z0-9_]*',ref):
            raise ValueError('unresolved model or directive: '+line)
        if ref in parts: raise ValueError('duplicate '+ref)
        count=4 if ref[0]=='E' else 2
        nets=[n.lower() for n in w[1:count+1]]
        if ref[0]=='V' and len(w)==5 and w[3].lower()=='dc': w.pop(3)
        if len(w)!=count+2 or any(not re.fullmatch('[a-z0-9_+.-]+',n) for n in nets):
            raise ValueError('unresolved parameters '+line)
        v=value(w[-1])
        if not 1e-15<=abs(v)<=1e12 or (ref[0] in 'RCL' and v<0):
            raise ValueError('unsupported range '+line)
        if ref[0]=='V' and not 0<v<=3:
            raise ValueError('simulation limited to 0 < V ≤ 3')
        parts[ref]=dict(nets=nets,value=v,label=w[-1])
    if not parts or not any('0' in p['nets'] for p in parts.values()):
        raise ValueError('missing circuit or node 0')
    return parts

def layout(parts):
    strips={}; holes={}; plan={}
    for ref,p in parts.items():
        plan[ref]=[]
        for n in p['nets']:
            i=strips.setdefault(n,len(strips)+1)
            h=holes.get(i,0)
            if i>12 or h>=5: raise ValueError('board capacity exceeded')
            plan[ref].append('ABCDE'[h]+str(i))
            holes[i]=h+1
    return plan

def strip(h):
    if not re.fullmatch('[A-E]([1-9]|1[0-2])',h): raise ValueError('invalid socket '+h)
    return int(h[1:])

def equivalence(parts,plan):
    if set(plan)!=set(parts): return False
    used=set()
    for ref,hs in plan.items():
        if len(hs)!=len(parts[ref]['nets']): return False
        for h in hs:
            if h in used: return False
            strip(h); used.add(h)
    return match(parts,{k:list(map(strip,hs)) for k,hs in plan.items()}) is not None

def match(parts,observed):
    # Bijection with exchangeable passive ends, anchored source and control pins.
    order=sorted(parts,key=lambda r:r[0] in 'RL')
    def visit(i,f):
        if i==len(order): return f
        r=order[i]; obs=observed[r]
        for seq in ([obs,obs[::-1]] if r[0] in 'RL' else [obs]):
            g=f.copy()
            if all(g.setdefault(n,m)==m for n,m in zip(parts[r]['nets'],seq)) and len(set(g.values()))==len(g):
                out=visit(i+1,g)
                if out is not None: return out
        return None
    return visit(0,{})

def reconstruct(o):
    """No plan, design net names, expected identities or values are inputs."""
    graph=Groups(); faults=[]; occupied=set(); pins={}; measured={}
    for a,b in o['links']:
        if type(a)!=int or type(b)!=int or not 1<=a<=12 or not 1<=b<=12:
            raise ValueError('invalid continuity edge')
        graph.join(a,b)
    for ref,body in o['parts'].items():
        ends=[]
        for pin in body['pins']:
            h=pin['hole']; j=strip(h)
            if h in occupied: raise ValueError('socket collision')
            occupied.add(h)
            if pin['occupied'] is False:
                faults.append(('occupancy',h))
            elif pin['occupied'] is not True or pin['contact'] not in ('good','poor','open'):
                faults.append(('unknown',h))
            elif pin['contact']!='good':
                faults.append(('contact',h))
            ends.append(graph.get(j) if pin['contact']=='good' and pin['occupied'] is True else 'open_'+h)
        pins[ref]=ends
        measured[ref]={'kind':body['kind'],'value':body.get('reading'),'nets':ends}
    if o.get('complete_scan') is not True: faults.append(('unknown','incomplete connectivity'))
    return measured,pins,faults

def inspect(parts,o):
    measured,pins,errors=reconstruct(o)
    if set(parts)!=set(pins):
        errors.append(('identity','missing or extra part'))
    for r in parts.keys() & pins.keys():
        if measured[r]['kind']!=r[0] or len(pins[r])!=len(parts[r]['nets']):
            errors.append(('identity',r))
        if r[0]=='V' and len(pins[r])==2 and pins[r][0]==pins[r][1]:
            errors.insert(0,('short',r))
    if not errors and match(parts,pins) is None:
        for r in pins:
            if r[0] in 'CV' and match(parts,{**pins,r:pins[r][::-1]}) is not None:
                errors.append(('polarity',r)); break
        else: errors.append(('wiring','pin partition'))
    return measured,errors
