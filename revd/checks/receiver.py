"""End-to-end WaveForms API test double and timed switch model. Never opens hardware."""
from pathlib import Path
from unittest.mock import patch
import sys,math,cmath,copy,json,unittest,statistics
root=Path(__file__).resolve().parents[2]
sys.path[0:0]=[str(root),str(root/'tests')]
from test_revb import SDK
from revb.capture import session,Link,block
from revc.checks.receiver import Clock
from revc.checks.cold import sample
from revd.checks.challenge import scene
from revd.receiver import TimedInput,collect,adapt,convert,contact,SEQUENCE,FREQ
from revd.hi_z import reference,nominal,edge
from revb.contact import estimate
from safety import pairs,eligible
from revd.firmware.matrix import Model
from revd.checks.matrix import yes
here=root/'revd'
def dump(p,record):
    (here/p).write_text(json.dumps(record,allow_nan=False,separators=(',',':'))+'\n')
def xy(v):return [v.real,v.imag]

class PacedLink(Link):
    """The model leaves 405 ms from the previous enable before changing addresses."""
    def wait_idle(self):
        if self.last_request is not None:
            clock=self.stream.clock
            clock.sleep(max(0,.409-(clock.monotonic()-self.last_request)))

class Switches:
    simulator=True
    def __init__(self,clock):
        self.clock=clock;self.starts=[];self.events=[];self.active=None;self.off_ns=0
        self.stuck=False;self.inject=False;self.latency=.0007
        self.matrix=Model(eligible);self.audit=[];self.revision=7
        self.address_delay=.0031;self.loseFeedback=False;self.timeout=None
    def inputs(self,pair,selected=False):
        now=self.clock.time_ns()//1000000
        q=yes('scan',now)
        q.update(revision=self.revision,readback=tuple(i-1 for i in pair),independent_permit=not self.inject,
            input_abs_v=1.8,common_abs_v=1.8,bus_v=1.8)
        if selected:q.update(dis=False,window=True,selected_feedback=not self.loseFeedback,off_feedback=False)
        return now,q
    def elapse(self,dt):
        # A delayed host cannot stretch the modeled software request. Exercise a
        # separate 210 ms monostable even if the simulated controller also stalls.
        deadline=self.audit[-1]['enable_ns']+(210000000 if self.controller_stalled else 185000000)
        if self.clock.time_ns()+round(dt*1e9)>=deadline:
            self.active=None;self.matrix.stop('cutoff')
            self.timeout='independent window' if self.controller_stalled else 'controller timer'
            self.events.append([deadline,self.timeout,None])
            self.clock.sleep(dt)
            raise TimeoutError('simulated cutoff')
        self.clock.sleep(dt)
    controller_stalled=False
    def write(self,data):
        cmd,seq,a,b=data.decode().split()
        pair=[int(a),int(b)];now=self.clock.time_ns()
        if cmd=='PAIR':
            assert self.active is None and pair[0]!=pair[1] and now-self.off_ns>=50000
            assert not self.starts or now-self.starts[-1]>=405000000
            self.starts.append(now)
            self.events.append([now,'open confirmed',None]);self.clock.sleep(.00005)
            at,q=self.inputs(pair)
            address=self.matrix.begin('scan',*pair,self.revision,at,q)
            self.events.append([self.clock.time_ns(),'address',pair])
            route=dict(open_ns=now,address_ns=self.clock.time_ns(),readback=list(address),
                       permit=True,open_confirmed=True,revision=self.revision)
            self.audit.append(route)
            self.clock.sleep(self.address_delay)
            self.matrix.confirm(*self.inputs(pair))
            assert self.matrix.state=='settling' and self.matrix.request
            route['enable_ns']=self.clock.time_ns()
            self.active=pair
        if cmd=='CHECK':
            assert pair==self.active
            if not self.matrix.confirm(*self.inputs(pair,True)):raise ValueError('not settled')
            key='before_ns' if 'before_ns' not in self.audit[-1] else 'after_ns'
            self.audit[-1][key]=now
        if cmd=='OFF':
            self.off_ns=now
            if self.active is not None and self.audit:self.audit[-1]['off_ns']=now
            if not self.stuck:self.active=None
            self.matrix.stop()
        self.events.append([self.clock.time_ns(),cmd,self.active])
        self.clock.sleep(self.latency)
        self.reply=f'OK {seq} {a} {b} {int(self.active is None)} {int(not self.inject)}\n'.encode()
    def readline(self,count):return self.reply

def downstream(f,j):
    # Receiver after the tap, measured against an independent divider level.
    p=nominal
    return reference(p,0,f)*(1+p.guard*(1/p.rin+2j*math.pi*f*p.input_pf*1e-12))*cmath.exp(-2j*math.pi*f*j*4e-9)*(1-.00035*j)
def make_profile(inspection,pair,clock):
    lanes=[]
    for j in range(2):
        response={}
        for f in FREQ:
            direct=downstream(f,j)
            response[str(f)]={'direct':xy(direct*1.00007),'check':xy(direct*.625)}
        lanes.append(dict(channel=j+1,strip=pair[j],offset=.00045+j*.00018,gain=downstream(0,j).real,
            settled_error=.00044,response=response))
    return dict(range_v=5,mode='D-buffer-pair',pair=pair,made_ns=clock.time_ns()-500000000,
        expires_ns=clock.time_ns()+10000000000,serial='SN-DEMO',load=inspection['raw']['load'],board=inspection['raw']['fixture'],lanes=lanes)

class Instrument(SDK):
    simulator=True
    def __init__(self,clock,bus):
        super().__init__();self.clock=clock;self.bus=bus;self.mode='dc';self.freq=0
        self.overrun=0.;self.dut=None;self.prev=[0.,0.];self.settling=[];self.sensors={i:.1+.13*i for i in range(1,13)}
    def response(self,channel,t):
        # Independent passive-node solution. Exact two-pole step before the follower.
        v={x['ref']:x['value'] for x in self.dut['bodies']}
        load=self.dut['load']
        u=1/load['series'];g=1/v['R1'];q=1/load['rin'];p=load['cin'];c=load['stray']+v['C1']
        a=c*p;b=(g+u)*p+c*(u+q);k=(g+u)*(u+q)-u*u
        slow=2*k/(b+math.sqrt(b*b-4*a*k));fast=k/(a*slow)
        def transfer(s):
            return g*u/(k+s*(b+s*a)) if channel else 1.
        if self.mode=='dc':return transfer(0)*downstream(0,channel).real
        if self.mode=='step':
            if t<0:return 0.
            ideal=1-(fast*math.exp(-slow*t)-slow*math.exp(-fast*t))/(fast-slow)
            return transfer(0)*downstream(0,channel).real*(ideal if channel else 1)
        s=2j*math.pi*self.freq
        return transfer(0)*downstream(0,channel).real+.75*(transfer(s)*downstream(self.freq,channel)*cmath.exp(s*t+.73j*len(self.bus.starts))).real
    def __getattr__(self,name):
        original=super().__getattr__(name)
        if name=='FDwfAnalogInStatus':
            def status(h,*args):
                self.bus.elapse(self.count/self.fs+.001+self.overrun)
                return original(h,*args)
            return status
        if name!='FDwfAnalogInStatusData':return original
        def read(h,j,buf,n):
            self.history.append('StatusData')
            lane=self.bus.active[j]
            tau=(edge.isol+edge.switch+edge.series)*(edge.common_pf+edge.cable_pf+edge.ad2_pf+edge.branch_pf)*1e-12
            coulombs=1e-12;cap=(edge.common_pf+edge.cable_pf+edge.ad2_pf)*1e-12
            for i in range(n):
                t=(i-(n//2 if self.mode=='step' else 0))/self.fs
                v=self.response(j,t) if self.dut else self.sensors[lane]
                discontinuity=abs(self.prev[j]-v)+coulombs/cap
                transient=discontinuity*math.exp(-(.005+i/self.fs)/tau)
                if i==0:self.settling.append(dict(strip=lane,initial_v=discontinuity,tau_s=tau,after_5ms_v=transient,charge_pc=1.))
                raw=v+transient+.00045+j*.00018+.000055*math.cos(1.7*i+j)
                buf[i]=round(raw*16384/5)*5/16384
            self.prev[j]=v
            return 1
        return read

def setup_test():
    clock=Clock();bus=Switches(clock);adc=Instrument(clock,bus)
    return clock,bus,adc,PacedLink(bus)

def station():
    obj=scene('passive','healthy',41,7)
    raw=obj['raw'];v={q['ref']:q for q in raw['bodies']}
    pair=[int(v[k]['ends'][0][1:]) for k in ['V1','C1']]
    return dict(source=obj['source'],out='out',raw=raw,title='Recorded filter · SDK simulation'),pair

class Acquisition(unittest.TestCase):
 def test_sdk_path(self):
    src,pair=station();clock,bus,adc,link=setup_test();adc.dut=src['raw']
    profile=make_profile(src,pair,clock)
    with patch('revb.capture.time',clock),patch('revd.receiver.time',clock),session('SN-DEMO',adc) as base:
        scope=TimedInput(base.d,base.h,base.serial)
        record=collect(src,scope,link,adc.witness,profile)
    self.assertTrue(adc.closed);self.assertIsNone(bus.active);self.assertEqual(len(bus.starts),10)
    self.assertEqual(adc.history.count('StatusData'),20)
    bundle=convert(src,record)
    dump('data/sdk-raw.json',record);dump('data/sdk-inspection.json',src);dump('examples/ad2.json',bundle)
    refused=[]
    for name in ['binding','active','wrongPair','clock','lane','dead','calibration','standard','range','gain','reused','time','waveform','duration','partial','tone','dc','order','step','compression','origin','changedLoad','wrongMode','off','noPath','noOpen','earlyMake','shortSettle','lateCheck','aliasAddress','wrongRev','wrongPermit','offGap']:
        r=copy.deepcopy(record);p=r['profile'];a,b,c,d=r['blocks'][:4]
        if name=='binding':r['binding']='stale'
        if name=='active':c['simultaneous']=False
        if name=='wrongPair':a['pair'].reverse()
        if name=='clock':a['hz']*=2
        if name=='lane':p['lanes'][0]['strip']=0
        if name=='dead':b['planned_start_ns']-=1
        if name=='calibration':p['expires_ns']=a['time_ns']-1
        if name=='standard':p['lanes'][1]['response']['10']['check']=[.3,0]
        if name=='range':c['range_v']=10
        if name=='gain':p['lanes'][0]['gain']=1.03
        if name=='reused':b['time_ns']=a['time_ns']
        if name=='time':b['time_ns']+=200000000
        if name=='waveform':c['volts'][1][2]+=.05
        if name=='duration':c['duration_s']=.2
        if name=='partial':b['volts'][1].pop()
        if name=='tone':d['volts'][1]=[x*.88 for x in d['volts'][1]]
        if name=='dc':a['volts'][0][2]+=.6
        if name=='order':c['frequency']=30
        if name=='step':b['volts'][0]=[0]*2048
        if name=='compression':c['time_ns']-=30000000
        if name=='origin':r['origin']='external'
        if name=='changedLoad':p['load']['cin']=95e-12
        if name=='wrongMode':p['mode']='rlc'
        if name=='off':a['off_ns']=a['time_ns']-1
        if name=='noPath':del a['route']
        if name=='noOpen':a['route']['open_confirmed']=False
        if name=='earlyMake':a['route']['enable_ns']=a['route']['address_ns']+2999999
        if name=='shortSettle':a['route']['before_ns']=a['route']['enable_ns']+4999999
        if name=='lateCheck':a['route']['after_ns']=a['off_ns']+1
        if name=='aliasAddress':a['route']['readback'][0]=True
        if name=='wrongRev':a['route']['revision']-=1
        if name=='wrongPermit':a['route']['permit']=False
        if name=='offGap':
            a['route']['enable_ns']+=1000000
            a['route']['before_ns']+=1000000
        with self.subTest(name=name):self.assertRaises(ValueError,adapt,src,r)
        refused.append(name)
    dump('data/sdk-check.json',dict(refused=refused,elapsed=clock.t,events=bus.events,routes=bus.audit,blocks=len(record['blocks']),
        longest_route=max((r['off_ns']-r['planned_start_ns'])*1e-9 for r in record['blocks']),sequential=True,simultaneous_lanes=2))
 def test_survey(self):
    clock,bus,adc,link=setup_test()
    with patch('revb.capture.time',clock),session('SN-DEMO',adc) as scope:
        blocks=[block(scope,link,p) for p in pairs(list(range(1,13)))]
    self.assertLess(clock.t,5);self.assertEqual(len(blocks),11)
    self.assertIsNone(bus.active);self.assertTrue(adc.closed)
    err=max(abs(statistics.fmean(buf)-adc.sensors[strip]) for scan in blocks for buf,strip in zip(scan['volts'],scan['pair']))
    self.assertLess(err,.001)
    readings=[dict(pair=r['pair'],time_ns=r['time_ns'],simultaneous=r['simultaneous'],mean=[statistics.fmean(b) for b in r['volts']]) for r in blocks]
    dump('data/survey.json',dict(virtual=True,seconds=clock.t,max_error_v=err,starts_ns=bus.starts,events=bus.events,routes=bus.audit,settling=adc.settling,
         anchor=1,readings=readings,min_gap_s=min(b-a for a,b in zip(bus.starts,bus.starts[1:]))*1e-9,
         max_drift_at_1mv_s=.001*(blocks[-1]['time_ns']-blocks[0]['time_ns'])*1e-9,
         step_quantization_us=5,phase_error_at_10khz_deg=360*10000*edge.skew_ns*1e-9))
    dump('data/scan-blocks.json',blocks)
 def test_fault(self):
    faults={}
    for kind in ['negativePermit','late','controllerStall','partial','lostOpen','lostSelection','earlyMake']:
        clock,bus,adc,link=setup_test()
        if kind=='negativePermit':bus.inject=True
        if kind=='earlyMake':bus.address_delay=.001
        if kind=='lostSelection':bus.loseFeedback=True
        if kind in ('late','controllerStall'):adc.overrun=.235
        if kind=='controllerStall':bus.controller_stalled=True
        if kind=='partial':adc.partial=True
        if kind=='lostOpen':bus.active=[3,4];bus.stuck=True
        with patch('revb.capture.time',clock),session('SN-DEMO',adc) as scope:
            self.assertRaises((ValueError,OSError,TimeoutError),block,scope,link,(1,2))
        self.assertTrue(adc.closed);self.assertEqual(bus.events[-1][1],'OFF')
        if kind=='lostOpen':self.assertEqual(bus.starts,[])
        else:self.assertIsNone(bus.active)
        self.assertFalse(bus.matrix.request)
        if kind=='late':self.assertEqual(bus.timeout,'controller timer')
        if kind=='controllerStall':self.assertEqual(bus.timeout,'independent window')
        faults[kind]=dict(events=bus.events,attempts=bus.audit,timeout=bus.timeout,request=bus.matrix.request,
                          observed_open=bus.active is None,device_closed=adc.closed)
    dump('data/route-faults.json',faults)
 def test_split(self):
    bank=[]
    for z in [.23,12.4]:
        data=sample(z);rev=data['revision']
        data.update(pickup='split',off=True,sourceRemoved=True,reboundChecked=True,stimuliDisconnected=True)
        data.pop('found')
        raw=station()[0]['raw']
        data.update(origin=raw['origin'],fixture=raw['fixture'])
        for f in raw['frames']:f['scores'][21]=.98
        raw['frames'][-1]['seq']=21;raw['frames'][0]['seq']=19;raw['frames'][1]['seq']=20
        raw['bodies']=[dict(ref='R1',ends=['B5',None])]
        item=contact(data,raw)
        self.assertAlmostEqual(estimate(item)[1],z,3)
        for key in ['pickup_ok','off','sourceRemoved','reboundChecked','stimuliDisconnected','pickup']:
            self.assertRaises(ValueError,contact,dict(data,**{key:False}),raw)
        bank.append(dict(station=raw,record=data,reading=item))
    dump('data/split-clip.json',bank)
if __name__=='__main__':unittest.main()
