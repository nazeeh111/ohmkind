import unittest,time,math,json,io,itertools
from unittest.mock import Mock,patch
from bench import ROOT,analyze
from revb import trials,capture
from revb.contact import estimate
from revb.firmware.interlock import Gate
from revb.pcb.verify import verify
from pathlib import Path

class SDK:
    def __init__(self):
        self.closed=False;self.history=[]
    def FDwfEnum(self,f,n):n._obj.value=1;return 1
    def FDwfEnumSN(self,i,s):s.value=b'SN-DEMO';return 1
    def FDwfEnumDeviceName(self,i,s):s.value=b'Analog Discovery 2';return 1
    def FDwfDeviceOpen(self,i,h):h._obj.value=9;return 1
    def FDwfDeviceClose(self,h):self.closed=True
    def __getattr__(self,name):
        if not name.startswith('FDwfAnalogIn'):raise AttributeError(name)
        op=name[len('FDwfAnalogIn'):]
        def call(h,*args):
            self.history.append(op)
            if op=='FrequencySet':self.fs=args[0].value
            if op=='FrequencyGet':args[0]._obj.value=self.fs
            if op=='BufferSizeSet':self.count=args[0]
            if op=='Status':args[1]._obj.value=2
            if op=='StatusSamplesValid':args[0]._obj.value=self.count-int(getattr(self,'partial',False))
            if op=='StatusData':
                k,buf,n=args
                for i in range(n):
                    if self.mode=='dc':v=1 if k==0 else .98
                    elif self.mode=='step':
                        t=max(0,(i-n//2)/self.fs)
                        v=(i>=n//2) if k==0 else .98*(1-math.exp(-t/.00099))
                    else:
                        z=1 if k==0 else .98/(1+2j*math.pi*self.freq*.00099)
                        t=2*math.pi*self.freq*i/self.fs
                        v=(1 if k==0 else .98)+z.real*math.cos(t)-z.imag*math.sin(t)
                    buf[i]=float(v)
            return 1
        return call
    def witness(self,mode,f):
        self.mode=mode;self.freq=f
        return True

class RevB(unittest.TestCase):
    def test_session(self):
        from bench import replay,DECKS
        case=replay(DECKS['passive'],'out','healthy',0)
        sdk=SDK();router=Mock()
        profile=dict(mode='scan',serial='SN-DEMO',pair=[1,3],load=case['obs']['load'],
                     check_error=.001,expires_ns=time.time_ns()+10**12,
                     reference_phase_deg={str(f):0 for f in capture.FREQ})
        # Fake ADC sampling must not depend on the host scheduler. A 1 ms tick
        # advances the scope clock. The C receiver suite injects a 240 ms overrun.
        ticks=itertools.count(0,0.001)
        with patch('revb.capture.time.sleep'),patch('revb.capture.time.monotonic',side_effect=lambda:next(ticks)),capture.session('SN-DEMO',sdk) as scope:
            checked,raw=capture.run(case,scope,router,(1,3),sdk.witness,profile)
            self.assertEqual(analyze(**checked)['diagnosis'],'healthy')
            self.assertEqual(router.pair.call_count,9)
            self.assertEqual(sdk.history.count('StatusData'),18)
            self.assertTrue(raw['sequential'])
            self.assertEqual(len(capture.sweep(scope,router,[1,2,3])['blocks']),2)
            self.assertRaises(ValueError,capture.run,case,scope,router,(1,3),sdk.witness,{**profile,'mode':'rlc'})
            sdk.partial=True
            self.assertRaises(ValueError,capture.block,scope,router,(1,3))
            self.assertEqual(router.mock_calls[-1][0],'off')
        self.assertTrue(sdk.closed)
    def test_protocol(self):
        stream=Mock();stream.readline.side_effect=[b'OK 1 0 0 1 0\n',b'OK 2 1 3 0 1\n',b'OK 2 1 3 0 1\n']
        link=capture.Link(stream);link.off();link.pair(1,3)
        self.assertRaises(OSError,link.confirm,1,3)
    def test_timer(self):
        # Consistent with netlist logic, using illustrative durations only.
        for held,permit,arm in itertools.product((False,True),repeat=3):
            armed=permit and arm and not held
            window=armed and held
            self.assertFalse(window)
            if armed:
                for duration in [210,273,352]:
                    for elapsed in [0,1,200,235,272,300,352,399,400,405]:
                        run=armed and elapsed<duration
                        if elapsed>=400:self.assertFalse(run)
        io=Mock()
        io.armed.return_value=True
        io.disabled.return_value=True
        io.window.return_value=True
        g=Gate(io)
        self.assertRaises(ValueError,g.route,1,1,3)
        io.request.assert_called_with(False)
        io.disabled.side_effect=[True,True,False,False]
        io.window.side_effect=[False,False,True,True]
        io.age.side_effect=[3,235]
        g.route(2,1,3)
        self.assertRaises(ValueError,g.confirm,1,3)
        self.assertIsNone(g.live)
        io.request.assert_called_with(False)
        self.assertNotIn('self.req(1)',(ROOT/'revb/firmware/main.py').read_text())
    def test_sensors(self):
        a=trials.synth(2,'contact',1)
        self.assertEqual(analyze(**trials.ingest(a))['diagnosis'],'contact')
        for item in a['raw']['kelvin'].values():
            for p in [dict(residual_uv=6),dict(pickup_ok=False),dict(reference_ok=False),dict(samples=[[0,0,0,0]]*10)]:
                self.assertEqual(estimate({**item,**p})[0],'unknown')
        b=trials.synth(3,'healthy',1)
        b['raw']['revision']=2
        self.assertRaises(ValueError,trials.ingest,b)
    def test_gerbers(self):
        for n in ['scan','cutoff','kelvin','breakout']:
            self.assertGreaterEqual(verify(n)['min_clearance_mm'],.2)

class Interfaces(unittest.TestCase):
    def test_pin_observations(self):
        from revb.optical import evidence
        from revb.contact import occupancy
        img=lambda n:(9,9,bytes([n]*81))
        for v,obs in [(40,False),(120,None),(189,True)]:
            values=evidence({'A1':(4,4)},img(30),img(190),[img(v)]*3)
            self.assertIs(occupancy(values['A1']),obs)
    def test_observed_miswire(self):
        from app import api
        data=trials.synth(18,'contact',1)
        raw=data['raw']
        h=raw['tags']['R1']['ends'][1]
        dest=next('D'+str(n) for n in range(1,13) if str(n) not in [x[1:] for v in raw['tags'].values() for x in v['ends']])
        raw['tags']['R1']['ends'][1]=dest
        raw['optical'][dest]=raw['optical'][h];raw['optical'][h]=[0.]*3
        raw['kelvin'][dest]=raw['kelvin'][raw['tags']['V1']['ends'][0]]
        result=api({'action':'check','case':data})
        self.assertEqual(result['diagnosis'],'wiring')
        self.assertEqual(result['plan']['R1'][1],h)
    def test_logic(self):
        from revb.limits import cutoff
        self.assertEqual(cutoff(),480)
