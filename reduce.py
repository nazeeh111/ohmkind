"""Reduce externally acquired, calibrated simultaneous channel pairs for a case."""
import math,cmath,statistics,json,sys
from bench import fingerprint,analyze
from response import DT,FREQ
def channels(record):
    a,b=record['volts']
    if (record['simultaneous'] is not True or len(a)!=len(b) or len(a)<100 or
        not 1000<=record['hz']<=1e6 or
        any(type(v) not in (int,float) or not math.isfinite(v) or abs(v)>=2.4 for v in a+b)):
        raise ValueError('invalid pair')
    return a,b,record['hz']

def reduce(case,blocks):
    binding=fingerprint(case['src'],case['out'],case['obs'])
    if blocks['binding']!=binding: raise ValueError('edit since acquisition')
    if len(blocks['tones'])!=len(FREQ): raise ValueError('missing frequencies')
    a,b,fs=channels(blocks['dc'])
    if statistics.pstdev(b)>.01 or abs(statistics.mean(a)-1)>.05: raise ValueError('unstable DC or incorrect drive')
    samples=dict(dc=[statistics.mean(b)],step=[],db=[],phase=[])
    a,b,fs=channels(blocks['step'])
    edge=next((i for i in range(1,len(a)) if a[i-1]<.5<=a[i]),None)
    if edge is None or fs<1/DT or edge+round(60*DT*fs)>=len(a): raise ValueError('step missing or truncated')
    samples['step']=[b[edge+round(i*DT*fs)] for i in range(1,61)]
    for f,rec in zip(FREQ,blocks['tones']):
        a,b,fs=channels(rec)
        cycles=round(len(a)*f/fs)
        if rec['frequency']!=f or fs<8*f or cycles<2 or abs(cycles-len(a)*f/fs)>1e-6:
            raise ValueError('require coherent capture and correct stimulus')
        def phasor(row): return sum(v*cmath.exp(-2j*math.pi*i*f/fs) for i,v in enumerate(row))*2/len(row)
        x,y=phasor(a),phasor(b)
        if abs(abs(x)-1)>.05 or abs(y)<.001: raise ValueError('invalid tone amplitude')
        samples['db'].append(20*math.log10(abs(y)))
        samples['phase'].append(math.degrees(cmath.phase(y/x))+rec['reference_phase_deg'])
    return dict(**{k:v for k,v in case.items() if k!='capture'},
                capture={'binding':binding,'samples':samples,'origin':'external, unverified'})

if __name__=='__main__':
    case=reduce(*[json.load(open(p)) for p in sys.argv[1:]])
    print(json.dumps(case,indent=2,allow_nan=False))
