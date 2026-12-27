"""Reopen one exported linear SPICE channel and solve its AC network.

No expression evaluator, simulator shell or command execution. A separate
simulation tool can open the .cir files. A clock delay is applied after AC.
"""
from pathlib import Path
import cmath
from math import pi
import hashlib
import json
import csv
import argparse
from dataclasses import replace
from lead import components,edge,model,FREQ,solve,db,ph,need

home=Path(__file__).resolve().parent
p=replace(edge,tap_pf=edge.tap_pf+1)


def deck(step):
    rows=['* Ohmkind lead study. Channel A on strip 1. Linear small-signal model only.',
          '* Read V(tap) and V(read). Add -360*f*40e-9 deg to the output for clock skew.',
          '* The nominal RF1, RG1 and CF1 parts are embedded in the stressed receiver.',
          '* The guard, output isolation and selector values include resistance allowance.',
          'Vsource input 0 '+('PULSE(0 1 0 1n 1n 500u 1000u)' if step else 'DC 0 AC 1'),
          'Rsource input tap 1e5','Ctap tap 0 3.2e-12',
          'RI1 tap plus 4747','Rleak plus 0 5e8','Cpin plus 0 8.5e-12',
          '* One-pole model. Zero output impedance. No overload or bias models.',
          'Gdrive 0 state plus 0 0.998','Gfb state 0 fb 0 1',
          'Cstate state 0 '+str(1/(2*pi*7e6)),
          'Eout buffer 0 state 0 1','RF1 buffer fb 100','RG1 fb junction 3300','CF1 junction 0 3.3e-9',
          'RO1 buffer branch 333.3','Cbranch branch 0 25e-12','Rswitch branch mux 240','Ccommon mux 0 85e-12',
          'RJ1 mux read 474.7','Ccable read 0 35e-12','Cscope read 0 28e-12','Rscope read 0 975000',
          '.tran 5n 250u' if step else '.ac dec 100 10 10000','.end']
    return '\n'.join(rows)+'\n'


def independent(body,hz):
    parts=[]
    unknown=set()
    for row in body.strip().splitlines():
        if row[0] in '.*':continue
        tokens=row.split();ref=tokens[0]
        kind=ref[0]
        need(kind in 'VRCEG' and all(ref!=t[0] for t in parts),'Unrecognized or repeated part')
        ports=4 if kind in 'GE' else 2
        nodes=tokens[1:1+ports]
        unknown.update(nodes)
        if kind in 'EV':unknown.add('_'+ref)
        parts.append((ref,nodes,float(tokens[-1])))
    labels=sorted(unknown-{'0'})
    M=[[0j]*(len(labels)+1) for _ in labels]
    def stamp(a,b,value):
        if a!='0' and b!='0':M[labels.index(a)][-1 if b is None else labels.index(b)]+=value
    for ref,ends,x in parts:
        top,bottom=ends[:2];src='_'+ref
        if ref[0] in 'RC':
            y=1/x if ref[0]=='R' else 2j*pi*hz*x
            for left,right in [(top,bottom),(bottom,top)]:
                stamp(left,left,y);stamp(left,right,-y)
        elif ref[0] in 'EV':
            stamp(top,src,1);stamp(bottom,src,-1)
            stamp(src,top,1);stamp(src,bottom,-1)
            if ref[0]=='V':stamp(src,None,x)
            else:stamp(src,ends[2],-x);stamp(src,ends[3],x)
        else:
            for a,b,factor in [(top,ends[2],x),(top,ends[3],-x),(bottom,ends[2],-x),(bottom,ends[3],x)]:stamp(a,b,factor)
    values=dict(zip(labels,solve(M)))
    delay=cmath.exp(-2j*pi*hz*40e-9)
    return values['tap'],values['read']*delay


def check(record):
    for key in ['ac','step']:
        path=home/('lead-'+key+'.cir')
        if record:path.write_text(deck(key=='step'))
        need(path.read_text()==deck(key=='step'),'Changed analysis file')
    src=(home/'lead-ac.cir').read_text()
    parts={r['ref']:r['value'] for r in csv.DictReader((home/'draft/lead/parts.csv').read_text().splitlines())}
    expect={'RF1':'100R 1%','RG1':'3.30k 1%','CF1':'3.3n C0G 5%','RJ1':'470R','RO1':'330R','RI1':'4.7k 1%'}
    need(all(parts[k]==v for k,v in expect.items()),'BOM mismatch')
    data=[]
    errors=[]
    for hz in FREQ:
        actual=independent(src,hz)
        ref=model(p,components,100000,hz)
        data.append({'hz':hz,'read_deg':ph(actual[1]),'read_db':db(actual[1]),'node_deg':ph(actual[0])})
        errors.extend([abs(x-y) for x,y in zip(actual,ref)])
    need(max(errors)<1e-8,'Linear network mismatch')
    broken=src.replace('CF1 junction 0 3.3e-9','CF1 junction 0 33e-12')
    faulty=ph(independent(broken,10000)[1])
    need(abs(faulty)>5,'Wrong compensation capacitor escaped')
    record_data=dict(checked='Linear AC readback only',external_spice=False,max_complex_error=max(errors),rows=data,wrong_33pf_deg=faulty,
                     ac_sha256=hashlib.sha256(src.encode()).hexdigest())
    if record:(home/'netlist.json').write_text(json.dumps(record_data,indent=2)+'\n')
    saved=json.loads((home/'netlist.json').read_text())
    need(saved['ac_sha256']==record_data['ac_sha256'] and len(saved['rows'])==7 and not saved['external_spice'],'Unbound netlist')
    for a,b in zip(data,saved['rows']):need(all(abs(a[k]-b[k])<1e-8 for k in a),'Stored netlist result changed')
    print('Linear AC readback matched all seven tones.',max(errors),'Substituting 33 pF produced',round(faulty,4),'degrees.')


if __name__=='__main__':
    p0=argparse.ArgumentParser();p0.add_argument('--record',action='store_true')
    check(p0.parse_args().record)
