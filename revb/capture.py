"""Receive-only WaveForms path. Router and external stimulus witness supplied by the caller."""
from ctypes import c_double,c_int,c_byte,byref
from contextlib import contextmanager
import math,time,json
from instrument import library,checked,devices
from response import FREQ
from bench import fingerprint,analyze
from reduce import reduce
from safety import pairs

class Link:
    def __init__(self,stream):
        self.stream=stream
        self.seq=0
        self.last_request=None
    def tx(self,cmd,a,b):
        self.seq+=1
        self.stream.write(('%s %d %d %d\n'%(cmd,self.seq,a,b)).encode())
        reply=self.stream.readline(64).decode('ascii').strip().split()
        if (len(reply)!=6 or reply[:4]!=['OK',str(self.seq),str(a),str(b)]
            or reply[4] != ('1' if cmd in ('OFF','CUE') else '0')
            or reply[5] not in ('0','1') or (cmd in ('PAIR','CHECK') and reply[5]!='1')):
            raise OSError('missing, stale or inhibited feedback')
    def off(self):self.tx('OFF',0,0)
    def wait_idle(self):
        if self.last_request is not None:
            time.sleep(max(0,.405-(time.monotonic()-self.last_request)))
    def pair(self,a,b):
        self.wait_idle()
        self.last_request=time.monotonic()
        self.tx('PAIR',a,b)
    def confirm(self,a,b):self.tx('CHECK',a,b)
    def cue(self,h):self.tx('CUE',int(h[1:]),'ABCDE'.index(h[0])+1)

@contextmanager
def session(serial,d=None):
    if d is None:d=library()
    index=devices(d).get(serial)
    if index is None:raise OSError('AD2 serial not enumerated')
    h=c_int()
    checked(d.FDwfDeviceOpen,index,byref(h))
    if h.value<=0:raise OSError('open failed')
    try:yield Input(d,h,serial)
    finally:d.FDwfDeviceClose(h)

class Input:
    def __init__(self,d,h,serial):
        self.d,self.h,self.serial=d,h,serial
    def call(self,op,*args):checked(getattr(self.d,'FDwfAnalogIn'+op),self.h,*args)
    def prepare(self,mode,f):
        # 200 samples minimum per record, integer cycles. Use actual rate readback.
        if mode=='tone':
            rate,count={10:(1000,200),30:(2000,200),100:(10000,200),300:(10000,200),
                        1000:(100000,400),3000:(100000,400),10000:(100000,400)}[f]
        else:rate,count=100000,2048
        self.call('Reset')
        for k in (0,1):
            self.call('ChannelEnableSet',k,1)
            self.call('ChannelRangeSet',k,c_double(5))
        self.call('FrequencySet',c_double(rate))
        self.call('BufferSizeSet',count)
        if mode=='step':
            self.call('TriggerSourceSet',c_byte(2))
            self.call('TriggerChannelSet',0)
            self.call('TriggerLevelSet',c_double(.5))
            self.call('TriggerConditionSet',0)
            self.call('TriggerAutoTimeoutSet',c_double(0))
        self.call('Configure',1,0)
        actual=c_double()
        self.call('FrequencyGet',byref(actual))
        if not math.isclose(actual.value,rate,rel_tol=1e-6):raise ValueError('clock readback')
        self.rate=actual.value;self.count=count
        time.sleep(.05)
    def read(self,deadline):
        self.call('Configure',0,1)
        state=c_byte()
        while True:
            self.call('Status',1,byref(state))
            if time.monotonic()>=deadline:raise TimeoutError('route expired')
            if state.value==2:break
            time.sleep(.001)
        valid=c_int()
        self.call('StatusSamplesValid',byref(valid))
        if valid.value!=self.count:raise ValueError('partial capture')
        channels=[]
        for k in (0,1):
            buf=(c_double*self.count)()
            self.call('StatusData',k,buf,self.count)
            if any(not math.isfinite(v) or abs(v)>=2.4 for v in buf):raise ValueError('clipped or invalid')
            channels.append(list(buf))
        return dict(volts=channels,hz=self.rate,simultaneous=True,serial=self.serial,time_ns=time.time_ns())
    def stop(self):self.call('Configure',0,0)

def block(scope,router,pair,mode='dc',f=0):
    a,b=pair
    if pairs([a,b])!=[pair]:raise ValueError('route')
    try:
        router.off()
        scope.prepare(mode,f)
        # Separate the dead interval between routing slots from the active measurement deadline.
        if isinstance(router,Link):router.wait_idle()
        start=time.monotonic()
        router.pair(a,b)
        time.sleep(.005)
        router.confirm(a,b)
        data=scope.read(start+.225)
        router.confirm(a,b)
        elapsed=time.monotonic()-start
        if elapsed>=.235:raise TimeoutError('route expired')
        return dict(**data,pair=list(pair),duration_s=elapsed,mode=mode,frequency=f)
    finally:
        try:router.off()
        finally:scope.stop()

def sweep(scope,router,strips):
    return dict(sequential=True,blocks=[block(scope,router,p) for p in pairs(strips)])

def run(case,scope,router,pair,witness,profile):
    # A witness reports an already prepared external condition. No source control.
    state=analyze(**{**case,'capture':None})
    if state['issues']:raise ValueError('unsafe or incomplete structure')
    if (profile.get('mode')!='scan' or profile['serial']!=scope.serial or profile['pair']!=list(pair)
            or profile['load']!=case['obs']['load'] or profile['expires_ns']<=time.time_ns()
            or not 0<=profile['check_error']<=.05):
        raise ValueError('wrong, failed or stale scan calibration')
    from circuit import match
    mapping=match(state['parts'],{r:p['nets'] for r,p in state['as_built'].items()})
    src=next(p['nets'][0] for k,p in state['parts'].items() if k.startswith('V'))
    if (mapping[src],mapping[case['out']])!=pair:raise ValueError('probe route')
    raw={'binding':state['digest'],'sequential':True,'tones':[],'profile':profile}
    for mode,f in [('dc',0),('step',0)]+[('tone',v) for v in FREQ]:
        if witness(mode,f) is not True:raise ValueError('condition unconfirmed')
        if profile['expires_ns']<=time.time_ns():raise ValueError('scan calibration expired')
        data=block(scope,router,pair,mode,f)
        if mode=='tone':
            data['reference_phase_deg']=profile['reference_phase_deg'][str(f)]
            raw['tones'].append(data)
        else:raw[mode]=data
    return reduce(case,raw),raw
