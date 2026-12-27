"""Cross-check the shipped circuit models with an installed ngspice library.

This offline command is deliberately separate from studio import. The library
only sees bounded numeric parameters and locally defined primitive networks.
"""
import argparse
from array import array
import cmath
from dataclasses import replace
import gzip
import hashlib
import itertools
import json
import math
from pathlib import Path
import sys
import tempfile

from lead import here, root, nominal, edge, FREQ, corners, components, need
from netlist import deck
from spicehost import Simulator

cases={'nominal':nominal,'edge':edge}
sha=lambda b:hashlib.sha256(b).hexdigest()


def replace_part(text,name,value):
    need(math.isfinite(value) and value>0,'Positive finite part expected')
    rows=text.splitlines()
    hits=[k for k,t in enumerate(rows) if t.startswith(name+' ')]
    need(len(hits)==1,'Unexpected receiver designator '+name)
    k=hits[0]
    rows[k]=rows[k].rsplit(' ',1)[0]+' '+format(value,'.16g')
    return '\n'.join(rows)+'\n'


def channel(text,p,parts,r):
    rf,rg,cf=parts
    # Substitute values only. Keep the exported nodes and controlled sources.
    for name,value in [('Rsource',r),('Ctap',p.tap_pf*1e-12),('RI1',p.guard),
            ('Rleak',p.rin),('Cpin',p.input_pf*1e-12),('Gdrive',p.gain),
            ('Cstate',1/(2*math.pi*p.gbw)),('RF1',rf),('RG1',rg),('CF1',cf),
            ('RO1',p.isol),('Cbranch',p.branch_pf*1e-12),('Rswitch',p.switch),
            ('Ccommon',p.common_pf*1e-12),('RJ1',p.series),('Ccable',p.cable_pf*1e-12),
            ('Cscope',p.ad2_pf*1e-12),('Rscope',p.ad2_ohm)]:
        text=replace_part(text,name,value)
    return text.replace('DC 0 AC 1','DC 1 AC 1')


def passive(r,c,load,parallel=0):
    series,rin,cin,stray=(load[k] for k in ('series','rin','cin','stray'))
    for v in (r,c,series,rin,cin,stray):
        need(type(v) in (float,int) and 1e-15<=v<=1e11,'Invalid passive fixture')
    need(0<=parallel<1 and 9800<r<10200 and 8e-8<c<1.1e-6,'Outside the SDK test model')
    return '\n'.join(['* Simulated receiver fixture, input-referred, two loaded probes.',
       'V1 input 0 DC 1 AC 1 PULSE(0 1 0 1n 1n 5m 10m)',
       f'R1 input out {r}',f'C1 out 0 {c}',
       *([f'Cparallel out 0 {parallel}'] if parallel else []),
       f'Rprobein input sense {series}',f'Rin sense 0 {rin}',f'Cin sense 0 {cin}',f'Cs1 input 0 {stray}',
       f'Rprobeout out read {series}',f'Rout read 0 {rin}',f'Cout read 0 {cin}',f'Cs2 out 0 {stray}',
       '.tran 50n 3m 0 50n','.end',''])


def single(sim,label):
    values=sim.column(label)
    need(len(values)==1,'Unexpected operating point or single tone')
    return values[0]


def tone(sim,hz):
    sim.command(f'ac lin 1 {hz} {hz}')
    need(abs(single(sim,'frequency')-hz)<1e-6,'Wrong AC frequency')


def electrical(sim,net,full=False):
    sim.start(net)
    cols=[sim.column(k) for k in ('frequency','v(tap)','v(read)')]
    need(all(len(q)==301 for q in cols),'Incomplete AC sweep')
    raw=[]
    def row(h,t,y):
        raw.append([h.real,t.real,t.imag,y.real,y.imag])
    for vals in list(zip(*cols))[::1 if full else 5]:
        row(*vals)
    if not full:
        for hz in (30,300,3000):
            tone(sim,hz)
            row(hz,single(sim,'v(tap)'),single(sim,'v(read)'))
    sim.command('op')
    dc=[single(sim,k) for k in ('v(tap)','v(read)')]
    sim.finish()
    return dict(ac=sorted(raw),dc=dc,deck=sha(net.encode()))


def pulse(sim,net,stream,check_filter=False):
    sim.start(net)
    times=sim.column('time')
    read=sim.column('v(read)')
    need(len(times)==len(read) and len(times)>=50000,'Incomplete pulse sweep')
    values=array('d',(value for pair in zip(times,read) for value in pair))
    need(values.itemsize==8,'Unexpected native double representation')
    if sys.byteorder!='little':values.byteswap()
    stream.write(values.tobytes())
    entry=dict(samples=len(times),deck=sha(net.encode()))
    if check_filter:
        voltage=[]
        for hz in FREQ:
            tone(sim,hz)
            z=single(sim,'v(read)')
            voltage.append([hz,z.real,z.imag])
        sim.command('op')
        entry.update(ac=voltage,dc=single(sim,'v(read)'))
    sim.finish()
    return entry


def parameters():
    before,after=[json.loads((root/'reve/examples'/(k+'.json')).read_text())['raw'] for k in ('before','after')]
    vals=lambda q:{b['ref']:b['value'] for b in q['bodies']}
    need(vals(before)==vals(after) and before['load']==after['load'] and before['dt']==after['dt']==5e-5,'Two different SDK fixtures')
    v=vals(before)
    need(v['V1']==1,'Expected unit source')
    return v['R1'],v['C1'],before['load']


def filters():
    r,c,load=parameters()
    for name,values in [('before',(r,c*10,0)),('after',(r,c,0)),('parallel',(r,c,c*9)),('reference',(10000,1e-7,0))]:
        yield name,passive(values[0],values[1],load,values[2])
    for i,(a,b) in enumerate(itertools.product([.99,1.01],[.95,1.05])):
        yield 'corner'+str(i),passive(10000*a,1e-7*b,load)


def ac_cases():
    # Opposite skew signs share one electrical result. Shift the timebase
    # separately for each sign at readback.
    for name,base in cases.items():
        for extra,idx,r in itertools.product((0,1),range(8),(1000,10000,22000,47000,68000,100000)):
            yield [name,extra,idx,r],replace(base,tap_pf=base.tap_pf+extra),corners[idx],r


def step_cases():
    for name,base in cases.items():
        for r,idx in itertools.product((1000,100000),range(8)):
            yield [name,r,idx],replace(base,tap_pf=base.tap_pf+1),corners[idx],r


def controls():
    yield 'wrong-CF1',replace(edge,tap_pf=edge.tap_pf+1),(100.,3300.,33e-12)
    yield 'masked',replace(edge,tap_pf=edge.tap_pf+3.5,skew_ns=-edge.skew_ns),components


def decks():
    ac,step=(here/'lead-ac.cir').read_text(),(here/'lead-step.cir').read_text()
    need(ac==deck(False) and step==deck(True),'The exported circuit has changed')
    return ac,step


def simulate(sim,out):
    ac,step=decks()
    results={'simulator':'ngspice','release':sim.version,'hardware':False,'permit':False,
        'frequency_columns':['Hz','tap_re','tap_im','read_re','read_im'],'frequency':[],
        'diagnostics':{},'pulse':[],'filters':{},'wave_columns':['seconds','volts'],
        'format':'interleaved little-endian float64. Pulse list followed by filters in file order'}
    results['issued']=electrical(sim,ac,True)
    for label,p,parts in controls():
        results['diagnostics'][label]=electrical(sim,channel(ac,p,parts,100000),True)
    print('Swept the issued AC deck and two rejection cases.',flush=True)
    for key,p,parts,r in ac_cases():
        result=electrical(sim,channel(ac,p,parts,r))
        results['frequency'].append(dict(key=key,**result))
        if len(results['frequency'])%32==0:print('AC',len(results['frequency']),flush=True)
    with gzip.GzipFile(filename=str(out/'waveforms.f64le.gz'),mode='xb',mtime=0,compresslevel=4) as stream:
        results['pulse'].append(dict(key=['issued'],**pulse(sim,step,stream)))
        for key,p,parts,r in step_cases():
            results['pulse'].append(dict(key=key,**pulse(sim,channel(step,p,parts,r),stream)))
        print('Transient analyses',len(results['pulse']),flush=True)
        for name,net in filters():
            results['filters'][name]=pulse(sim,net,stream,True)
        print('Loaded filter analyses',len(results['filters']),flush=True)
    output=out/'measurements.json.gz'
    output.write_bytes(gzip.compress((json.dumps(results,allow_nan=False,separators=(',',':'))+'\n').encode(),mtime=0))
    print('Simulation files',output.stat().st_size,(out/'waveforms.f64le.gz').stat().st_size,flush=True)


if __name__=='__main__':
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--library',required=True,type=Path,help='Local path to a trusted ngspice shared library')
    parser.add_argument('--out',required=True,type=Path,help='A new folder for the raw outputs')
    args=parser.parse_args()
    out=args.out.resolve()
    lib=args.library.resolve(strict=True)
    out.mkdir(parents=True,exist_ok=False)
    with tempfile.TemporaryDirectory(prefix='ohmkind-sim-') as tmp:
        simulate(Simulator(lib,Path(tmp)),out)
