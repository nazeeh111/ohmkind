"""D analog input acquisition and offline conversion. No source, hardware authorization or serial route driver.
Acquire with injected scope + switch simulator. CLI only accepts records. Python 3.10+, Node 20+.
"""
from pathlib import Path
import argparse,cmath,math,json,statistics,subprocess,time,copy
from bench import fingerprint
from reduce import channels
from response import FREQ
from revb.capture import block,Input,Link
from revc.receiver import require,numeric
from revc.kelvin import reduce_contact
from revd.hi_z import transfer,nominal
root=Path(__file__).resolve().parent
# Two SHORT, phase-referenced 10 Hz records rather than stretching the route for a 200 ms record.
SEQUENCE=[('dc',0),('step',0),('tone',10)]+[('tone',f) for f in FREQ]
def signature(station):
    return fingerprint(station['source'],station['out'],station['raw'])

def bridge(station,readback=None):
    cmd=['node',str(root/'receiver.cjs')]
    r=subprocess.run(cmd,input=json.dumps(dict(station=station,readback=readback),allow_nan=False),
        capture_output=True,text=True,timeout=30)
    if r.returncode:raise ValueError(r.stderr.strip()[:380])
    return json.loads(r.stdout)

def contact(raw,survey):
    """Classic ADC reduction adapted to a separate Kelvin clip. No tag decoder."""
    rev=survey['revision'];h=raw['hole']
    require(type(rev) is int and raw.get('revision')==rev and raw['boardSeq']==survey['frames'][-1]['seq'],'revision or sequence')
    require(h in [site for item in survey['bodies'] for site in item['ends'] if site],'no exposed lead')
    require(raw.get('pickup')=='split' and all(raw.get(k) is True for k in ('off','sourceRemoved','reboundChecked','stimuliDisconnected')),'cannot qualify a contact without a split clip and complete cold record')
    require(all(survey['cold'].get(k) is True for k in ('isolated','off','discharged','sourceRemoved','reboundChecked','stimuliDisconnected')) and survey['cold']['revision']==rev,'not a cold revision')
    require(len(survey['frames'])==3 and len(h)>1 and h[0] in 'ABCDE' and h[1:].isdigit() and 1<=int(h[1:])<=12,'address')
    i=(int(h[1:])-1)*5+'ABCDE'.index(h[0])
    require(all(f['revision']==rev and len(f['scores'])==60 and .72<=f['scores'][i]<=1 for f in survey['frames']),'no stable lead')
    require(raw.get('origin')==survey['origin'] and raw.get('fixture')==survey['fixture'],'contact fixture or origin mismatch')
    item=reduce_contact(raw)
    return dict(item,hole=h,pickup='split',boardSeq=raw['boardSeq'],origin=raw['origin'],fixture=raw['fixture'],
                id=raw['serial']+'-'+str(raw['cycles'][-1]['on']['time_ns'])+'-'+h)

class TimedInput(Input):
    def prepare(self,mode,f):
        super().prepare(mode,f)
        if mode=='tone' and f==10:
            self.count=100
            self.call('BufferSizeSet',self.count)
            self.call('Configure',1,0)
    def read(self,deadline):
        # Reserve tens of ms to get both channels and confirm the selected route.
        return super().read(deadline-.043)

def checked_profile(profile,station,device,at):
    p=profile
    require(p.get('mode')=='D-buffer-pair' and p['serial']==device and isinstance(device,str) and device.strip(),'profile type or serial')
    require(type(p['range_v']) is int and p['range_v']==5 and p['load']==station['raw']['load'],'load or range')
    require(type(at) is int and type(p['made_ns']) is int and type(p['expires_ns']) is int and 0<=p['made_ns']<=at<p['expires_ns'],'expired pair calibration')
    require(type(p['board']) is str and p['board'] and p['board']==station['raw']['fixture'],'assembly mismatch')
    require(isinstance(p['lanes'],list) and len(p['lanes'])==2,'two calibrated lanes required')
    for j,lane in enumerate(p['lanes']):
        require(lane['channel']==j+1 and type(lane['channel']) is int and type(lane['strip']) is int and lane['strip']==p['pair'][j],'lane mismatch')
        require(numeric(lane['offset']) and abs(lane['offset'])<.01 and numeric(lane['gain']) and .98<lane['gain']<1.01,'invalid DC calibration')
        require(numeric(lane['settled_error']) and 0<=lane['settled_error']<=.005,'step witness')
        for f in FREQ:
            std=lane['response'][str(f)]
            for k in ('direct','check'):
                require(len(std[k])==2 and all(numeric(x) for x in std[k]),'missing complex standard')
            direct=complex(*std['direct'])
            require(.98<abs(direct)<1.01 and abs(cmath.phase(direct))<.026,'downstream calibration outside range')
            require(abs(complex(*std['check'])/direct-.625)<.003,'independent level failed')

def collect(station,scope,router,witness,profile):
    """Simulation harness only. The API route sequence is exercised via the B capture functions."""
    require(station['raw']['origin']=='simulated' and getattr(scope.d,'simulator',False) is True and
            isinstance(router,Link) and getattr(router.stream,'simulator',False) is True,'physical routing is inhibited')
    pair=tuple(bridge(station)['pair'])
    require(profile['pair']==list(pair),'profile route mismatch')
    key=signature(station);entries=[]
    for mode,f in SEQUENCE:
        checked_profile(profile,station,scope.serial,time.time_ns())
        require(signature(station)==key and witness(mode,f) is True,'changed inspection or missing external stimulus reference')
        row=block(scope,router,pair,mode,f)
        row['range_v']=5
        row['planned_start_ns']=router.stream.starts[-1]
        row['off_ns']=router.stream.off_ns
        row['route']=copy.deepcopy(router.stream.audit[-1])
        require(row['duration_s']<.185,'route budget')
        entries.append(row)
    require(signature(station)==key,'inspection changed during acquisition')
    return dict(binding=key,profile=profile,blocks=entries,sequential=True,origin='simulated')

def level(trace,cal):
    return [(x-cal['offset'])/cal['gain'] for x in trace]
def phasor(trace,f,hz):
    n=len(trace)
    return sum(x*cmath.exp(-2j*math.pi*j*f/hz) for j,x in enumerate(trace))*2/n

def check_route(audit,pair,revision,start,t,end,prior_enable):
    require(type(audit) is dict and audit.get('open_confirmed') is True and audit.get('permit') is True,'missing open or permit evidence')
    require(type(audit.get('revision')) is int and audit['revision']==revision,'stale route')
    readback=audit.get('readback')
    require(type(readback) is list and all(type(i) is int for i in readback) and readback==[k-1 for k in pair],'address readback')
    stamps=[audit.get(k+'_ns') for k in ('open','address','enable','before','after','off')]
    require(all(type(v) is int and v>=0 for v in stamps),'route times')
    op,addr,enable,before,after,off=stamps
    require(op==start and off==end and op>=prior_enable+405000000 and op<addr<enable<before<t<=after<off,'route chronology')
    require(3000000<=enable-addr<50000000 and before-enable>=5000000 and off-enable<185000000,'exposure or settling')
    return enable,before

def adapt(station,record):
    require(record.get('binding')==signature(station),'changed inspection')
    require(record['origin']==station['raw']['origin'] and record['origin'] in ('simulated','external'),'mixed origins')
    require(record['sequential'] is True and len(record['blocks'])==len(SEQUENCE),'missing block or sequence metadata')
    p=record['profile'];lanes=p['lanes'];pair=p['pair']
    require(len(pair)==2 and all(type(x) is int and 1<=x<=12 for x in pair) and pair[0]!=pair[1],'route')
    tone_data={k:[] for k in FREQ};captures=[];start=-10**9;last=-1;enabled=-10**9
    for rec,(mode,f) in zip(record['blocks'],SEQUENCE):
        t=rec['time_ns'];s=rec['planned_start_ns'];end=rec['off_ns']
        require(all(type(v) is int for v in [s,t,end]) and s-start>=405000000 and last<s<t<=end,'overlap, order or dead interval')
        enabled,before=check_route(rec.get('route'),pair,station['raw']['revision'],s,t,end,enabled)
        require(type(rec.get('range_v')) is int and rec.get('range_v')==5 and rec['mode']==mode and rec['frequency']==f and rec['pair']==pair,'configuration mismatch')
        for at in [s,t,end]:checked_profile(p,station,rec['serial'],at)
        require(numeric(rec['duration_s']) and 0<rec['duration_s']<.185 and s+1e9*rec['duration_s']<=end+2 and end-s<190000000,'route expired')
        a,b,fs=channels(rec)
        target={10:(1000,100),30:(2000,200),100:(10000,200),300:(10000,200)}.get(f,(100000,400 if f else 2048))
        require(math.isclose(fs,target[0],rel_tol=1e-6) and len(a)==target[1] and t-before>=round(1e9*len(a)/fs)-2,'partial, compressed or wrong sample interval')
        require(rec['duration_s']*1e9+1>=t-s,'record ended outside route')
        start=s;last=end;captures.append(t)
        if mode=='dc':
            x,y=[level(z,l) for z,l in zip([a,b],lanes)]
            require(abs(statistics.mean(x)-1)<.02 and max(statistics.pstdev(z) for z in [x,y])<.005,'unstable drive')
            dc=[statistics.mean(y)]
        elif mode=='step':
            x,y=[level(z,l) for z,l in zip([a,b],lanes)]
            edges=[j for j in range(1,len(x)) if x[j-1]<.5<=x[j]]
            require(len(edges)==1 and 25<=edges[0]<len(x)-310,'missing unambiguous edge or truncated')
            edge=edges[0]
            require(max(map(abs,x[:edge]))<.03 and max(abs(q-1) for q in x[edge:])<.03,'invalid step levels')
            step=[y[edge+round(j*.00005*fs)] for j in range(1,61)]
        else:
            # Input is 0.75 V peak about 1 V to keep the demonstration signal in range.
            z=[phasor(u,f,fs)/complex(*l['response'][str(f)]['direct']) for u,l in zip([a,b],lanes)]
            require(abs(abs(z[0])-.75)<.015 and abs(z[1])>.0008 and min(a+b)>-.03 and max(a+b)<2.03,'drive, clipping or low SNR')
            for trace in [a,b]:
                dc0=statistics.mean(trace);amp=phasor(trace,f,fs)
                residual=[v-dc0-(amp*cmath.exp(2j*math.pi*i*f/fs)).real for i,v in enumerate(trace)]
                require(statistics.pstdev(residual)<.002 and max(map(abs,residual))<.008,'nonlinear or changing tone')
            tone_data[f].append(z[1]/z[0])
    require(pair==bridge(station)['pair'],'wrong strip pair')
    first,second=tone_data[10]
    require(abs(first/second-1)<.003,'two periods disagree')
    ratios=[sum(seq)/len(seq) for seq in tone_data.values()]
    samples=dict(dc=dc,step=step,db=[20*math.log10(abs(v)) for v in ratios],phase=[math.degrees(cmath.phase(v)) for v in ratios])
    return dict(id=p['serial']+'-'+str(captures[-1]),profile='D-input-referred',calibrated=True,simultaneous=True,sequential=True,
        activePairs=1,pair=pair,blockTimes=[str(t) for t in captures],serial=p['serial'],samples=samples)
def convert(station,record):
    return bridge(station,adapt(station,record))
if __name__=='__main__':
    parser=argparse.ArgumentParser(description='Convert independent inspection and recorded WaveForms inputs to a BenchGuide D survey')
    for name in ('inspection','record','output'):parser.add_argument(name,type=Path)
    args=parser.parse_args()
    data=convert(json.loads(args.inspection.read_text()),json.loads(args.record.read_text()))
    with args.output.open('x') as f:json.dump(data,f,indent=2,allow_nan=False)
