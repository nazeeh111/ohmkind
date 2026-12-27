"""Audit the saved independent ngspice waveforms. No library or device needed."""
from array import array
import argparse
import bisect
import cmath
from dataclasses import replace
import gzip
import json
import math
from pathlib import Path
import sys

from spice import here,root,sha,need,ac_cases,step_cases,controls,filters,channel,decks,FREQ,edge,components
from lead import model,db,ph

read=lambda p:json.loads(p.read_text())


def aligned(z,f,skew):
    return z*cmath.exp(-2j*math.pi*f*skew*1e-9)


def closest(values,goal):
    return max(abs(x-y) for x,y in zip(values,goal,strict=True))


def voltages(points,tick):
    ts,ys=points
    j=bisect.bisect_left(ts,tick)
    if j==0:return ys[j]
    if j==len(ts):
        need(abs(tick-ts[-1])<1e-12,'Sample after end of waveform')
        return ys[-1]
    a,b=ts[j-1],ts[j]
    return ys[j-1]+(ys[j]-ys[j-1])*(tick-a)/(b-a)


def data_wave(stream,row,net,horizon):
    need(sha(net.encode())==row['deck'],'Unexpected transient deck')
    n=row['samples']
    need(50000<=n<=250000,'Incomplete or oversized waveform')
    body=stream.read(n*16)
    need(len(body)==n*16,'Truncated waveform')
    v=array('d')
    v.frombytes(body)
    if sys.byteorder!='little':v.byteswap()
    times,vals=v[::2],v[1::2]
    need(times[0]==0 and abs(times[-1]-horizon)<1e-12,'Check waveform times')
    need(all(a<b for a,b in zip(times,times[1:])) and all(math.isfinite(x) for x in vals),'Invalid waveform')
    return times,vals


def sweep(raw,reference,deck):
    blocks=reference['ac']['blocks']
    tested={}
    width=0
    for item,pair in zip(raw['frequency'],ac_cases(),strict=True):
        key,p,parts,r=pair
        name,extra,idx,_=key
        need(key==item['key'] and sha(channel(deck,p,parts,r).encode())==item['deck'],'AC input changed')
        width=max(width,closest(item['dc'],model(p,parts,r,0)))
        need(len(item['ac'])==64,'Missing frequency')
        for hz,a,b,c,d in item['ac']:
            key=name,extra,tuple(parts),r,round(hz,6)
            need(key not in tested,'Repeated corner')
            tested[key]=(complex(a,b),complex(c,d))
    maximum=phase=mag=0
    used=set()
    for block in blocks:
        for r,hz,a,b,c,d in block['complex']:
            key=block['profile'],block['extra_pf'],tuple(block['parts']),r,hz
            tap,receive=tested[key]
            skew=block['skew_ns']
            need((key,skew) not in used,'Repeated comparison')
            used.add((key,skew))
            out=aligned(receive,hz,skew)
            maximum=max(maximum,abs(tap-complex(a,b)),abs(out-complex(c,d)))
            phase=max(phase,abs(ph(out)))
            mag=max(mag,abs(db(out)))
    need(len(used)==2*len(tested)==24576,'Missing model corners')
    need(maximum<1e-6 and width<1e-6,'Frequency or DC disagreement')
    need(phase<=4.5 and mag<=.5,'Original model margin missed')
    return dict(networks=len(raw['frequency']),native_points=len(tested),with_skew=len(used),
                max_complex_difference=maximum,max_dc_difference=width,max_phase_deg=phase,max_gain_db=mag)


def stress_tests(raw,ac):
    result={}
    data=[('issued',replace(edge,tap_pf=edge.tap_pf+1),components),*controls()]
    for name,p,parts in data:
        q=raw['issued'] if name=='issued' else raw['diagnostics'][name]
        expected=ac if name=='issued' else channel(ac,p,parts,100000)
        need(q['deck']==sha(expected.encode()) and len(q['ac'])==301,'Control deck changed')
        error=0
        for i,(hz,a,b,c,d) in enumerate(q['ac']):
            need(abs(hz-10*10**(i/100))<1e-6,'Unexpected log sweep')
            tap=complex(a,b)
            readout=aligned(complex(c,d),hz,p.skew_ns)
            ref=model(p,parts,100000,hz)
            error=max(error,abs(tap-ref[0]),abs(readout-ref[1]))
        need(error<1e-6,'Numerical control mismatch')
        result[name]=dict(node_deg=ph(tap),read_deg=ph(readout),difference=error)
    need(abs(result['issued']['read_deg'])<4.5,'Receiver envelope')
    need(abs(result['wrong-CF1']['read_deg'])>5,'33 pF substitution was missed')
    need(abs(result['masked']['node_deg'])>5>abs(result['masked']['read_deg']),'Hidden error control changed')
    return result


def transient(stream,raw,reference,deck):
    issued=data_wave(stream,raw['pulse'][0],deck,.00025)
    rows=[]
    early=[20,50,100,200,500,1000,2000,5000,10000,20000,40000]
    for obs,ref,t in zip(raw['pulse'][1:],reference['step'],step_cases(),strict=True):
        key,p,parts,r=t
        need(obs['key']==key and [ref['profile'],ref['ohm'],tuple(ref['parts'])]==[key[0],r,parts],'Mismatched transient corner')
        points=data_wave(stream,obs,channel(deck,p,parts,r),.00025)
        sample=lambda ns:voltages(points,(ns-p.skew_ns)*1e-9)
        window=[sample(i*1000) for i in range(50,251,50)]
        fast=[sample(i) for i in early]
        peak=max(points[1])
        rows.append(dict(key=key,aligned=window,early=fast,peak=peak,peak_ns=p.skew_ns+1e9*points[0][points[1].index(peak)],
                         overshoot=max(0,peak-1),aligned_error=max(abs(u-1) for u in window),
                         aligned_difference=closest(window,ref['fine']['step']),early_difference=closest(fast,ref['fine']['early'])))
    maxima={k:max(q[k] for q in rows) for k in ['overshoot','aligned_error','aligned_difference','early_difference']}
    need(len(rows)==32 and maxima['aligned_difference']<.00025,'Aligned pulse disagreement')
    need(maxima['overshoot']<.05 and maxima['aligned_error']<.05,'Step model margin missed')
    return dict(corners=len(rows),issued_samples=len(issued[0]),issued_final=issued[1][-1],issued_peak=max(issued[1]),**maxima,rows=rows)


def bench(stream,raw):
    samples={}
    for name,net in filters():
        data=raw['filters'][name]
        wave=data_wave(stream,data,net,.003)
        seq=[voltages(wave,i*50e-6) for i in range(1,61)]
        need([row[0] for row in data['ac']]==FREQ,'Unmatched comparison tones')
        z=[complex(a,b) for f,a,b in data['ac']]
        samples[name]=dict(dc=[data['dc']],step=seq,db=list(map(db,z)),phase=list(map(ph,z)))
    extra={'dc':.02,'step':.05,'db':.5,'phase':5.}
    parallel={k:closest(samples['before'][k],samples['parallel'][k]) for k in extra}
    need(max(parallel.values())<1e-7,'Equivalent shunt produced different readings')
    result={}
    for name in ('before','after'):
        actual=read(root/'reve/examples'/(name+'.json'))['raw']['capture']['samples']
        residuals={mode:closest(actual[mode],samples[name][mode]) for mode in extra}
        checks={}
        for mode,allowance in extra.items():
            menu=[q[mode] for k,q in samples.items() if k=='reference' or k.startswith('corner')]
            need(len(menu)==5,'Missing tolerance control')
            checks[mode]=all(min(bounds)-allowance<=v<=max(bounds)+allowance
                for bounds,v in zip(zip(*menu,strict=True),actual[mode],strict=True))
        need(checks=={k:k=='dc' or name=='after' for k in extra},'Fresh tolerance comparison changed '+str(checks))
        need(all(residuals[k]<=extra[k] for k in extra),'Synthetic SDK response outside allowance '+str(residuals))
        result[name]=dict(modes=checks,residuals=residuals,simulated_1ms=samples[name]['step'][19],
                          sdk_1ms=actual['step'][19],simulated_dc=samples[name]['dc'][0],sdk_dc=actual['dc'][0])
    return dict(matches=result,parallel_difference=parallel,simulations=samples)


def review(folder):
    raw_path=folder/'measurements.json.gz'
    trace=folder/'waveforms.f64le.gz'
    files={p.name:sha(p.read_bytes()) for p in (raw_path,trace,here/'SPICE-PLAN.md',here/'responses.json.gz')}
    raw=json.loads(gzip.decompress(raw_path.read_bytes()))
    need(raw['simulator']=='ngspice' and not raw['permit'] and not raw['hardware'],'Not a simulated run')
    ref=json.loads(gzip.decompress((here/'responses.json.gz').read_bytes()))
    ac,pulse=decks()
    freq=sweep(raw,ref,ac)
    controls=stress_tests(raw,ac)
    with gzip.open(trace,'rb') as data:
        timing=transient(data,raw,ref,pulse)
        sdk=bench(data,raw)
        need(not data.read(1),'Unexpected trailing measurements')
    waves=raw['pulse']+list(raw['filters'].values())
    return dict(engine=raw['simulator'],release=raw['release'],hardware=False,authorizes=False,files=files,
                frequency=freq,controls=controls,transient=timing,bench=sdk,
                waveforms=len(waves),samples=sum(q['samples'] for q in waves))


def audit(folder):
    result=review(folder)
    saved=read(folder/'readback.json')
    need(saved['files']==result['files'],'Saved waveforms have changed')
    # Trig functions can differ in the last digits on different platforms.
    def compare(a,b):
        if isinstance(a,dict):return a.keys()==b.keys() and all(compare(a[k],b[k]) for k in a)
        if isinstance(a,list):return len(a)==len(b) and all(compare(x,y) for x,y in zip(a,b))
        if isinstance(a,float):return math.isclose(a,b,abs_tol=1e-10,rel_tol=1e-10)
        return a==b
    need(compare(result,saved),'Saved simulation metrics changed')
    return result


if __name__=='__main__':
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('folder',type=Path,nargs='?',default=here/'native')
    parser.add_argument('--record',action='store_true')
    args=parser.parse_args()
    if args.record:
        new=review(args.folder)
        with (args.folder/'readback.json').open('x') as f:json.dump(new,f,indent=2,allow_nan=False);f.write('\n')
    x=audit(args.folder)
    print(x['engine'],x['release'],x['frequency'])
    print(x['controls'])
    print({k:v for k,v in x['transient'].items() if k!='rows'})
    print('Waveforms',x['waveforms'],'samples',x['samples'])
    print(x['bench']['matches'])
