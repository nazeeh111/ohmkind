import cmath,unittest,json,math,sys,io,subprocess,copy,itertools
from pathlib import Path
from bench import *
from app import api,Handler
from circuit import *
from safety import *
from instrument import scan,acquire
from calibrate import calibrate
from reduce import reduce
from firmware.controller import Controller
from response import *
from unittest.mock import Mock
src=DECKS['passive']

class Circuit(unittest.TestCase):
    def test_asc(self):
        self.assertEqual(parse(src),parse('V1 in 0 1\nR1 in out 10k\nC1 out 0 100n'))
        self.assertEqual(parse(src.replace('224 64 R0','256 176 R180'))['R1']['nets'],['out','in'])
        for bad in ('X1 a 0 lm358','D1 a 0 diode','.include bad','R1 in 0 {x}',src.replace('res','nmos')):
            self.assertRaises(ValueError,parse,bad)
    def test_plan(self):
        p=parse(src); plan=layout(p)
        plan['R1'].reverse()
        self.assertTrue(equivalence(p,plan))
        plan['R1'][0]='B1'
        self.assertFalse(equivalence(p,plan))
    def test_real_partition(self):
        o=replay(src,'out','healthy',0)['obs']
        o['parts']['C1']['pins'][0]['hole']='D11'
        self.assertEqual(inspect(parse(src),o)[1][0][0],'wiring')
        o['links']=[[3,11]]
        self.assertFalse(inspect(parse(src),o)[1])
        o['parts']['C1']['kind']=None
        self.assertEqual(inspect(parse(src),o)[1][0][0],'identity')
    def test_physics(self):
        p=parse(src); d=simulate(p)
        self.assertAlmostEqual(d['dc'][0],1e6/(1e6+10100+10000))
        w=2j*math.pi*1000
        z=1/(1/1e6+w*100e-12)
        v=z/(z+10100)/(1+1e4*(w*(100e-9+20e-12)+1/(z+10100)))
        self.assertAlmostEqual(d['db'][4],20*math.log10(abs(v)))
        self.assertAlmostEqual(d['phase'][4],math.degrees(cmath.phase(v)))
        self.assertTrue(.58<d['step'][19]<.67)
        self.assertLess(simulate(parse('V1 i 0 1\nL1 i out 10m\nR1 out 0 100'))['db'][-1],-10)
    def test_fixtures(self):
        for f in DECKS.values():
            for k in FAULTS:
                c=replay(f,'out',k,4,alternate=True)
                d=analyze(**c)
                self.assertEqual(k,d['diagnosis'])
                if k=='capacitance':
                    self.assertTrue(d['checks']['dc']['pass'])
                    self.assertFalse(d['checks']['step']['pass'])
                    self.assertFalse(d['checks']['db']['pass'])
                if k=='contact':
                    self.assertTrue(c['obs']['parts']['R1']['pins'][0]['occupied'])
                    self.assertTrue(str(d['as_built']['R1']['nets'][0]).startswith('open'))
    def test_edit(self):
        c=replay(src,'out','healthy',2)
        c['obs']['parts']['R1']['pins'][0]['hole']='E1'
        self.assertEqual(analyze(**c)['diagnosis'],'unknown')
        c['obs']['complete_scan']=False
        self.assertEqual(analyze(**c)['diagnosis'],'unknown')
    def test_verify(self):
        before=replay(src,'out','contact',1)
        self.assertRaises(ValueError,verify,before,before)
        self.assertFalse(verify(before,replay(src,'out','performance',1,2))['verified_replay'])
        self.assertTrue(verify(before,replay(src,'out','healthy',1,2))['verified_replay'])
    def test_http(self):
        class Channel:
            def makefile(self,*args):return io.BytesIO(raw)
            def sendall(self,b):out.extend(b)
        for path,expected in [('GET / HTTP/1.0',b'BenchGuide'),('POST /run HTTP/1.0',b'capacitance')]:
            body=json.dumps(dict(src=src,action='fixture',fault='capacitance',out='out',alternate=False))
            raw=(path+'\r\nHost: 127.0.0.1:8731\r\nContent-Type: application/json\r\nContent-Length: '+str(len(body))+'\r\n\r\n'+body).encode()
            out=bytearray()
            Handler(Channel(),('127.0.0.1',1),type('Server',(),dict(server_port=8731)))
            self.assertIn(b'200 OK',out);self.assertIn(expected,out)

class Limits(unittest.TestCase):
    def test_interlock(self):
        evidence=dict.fromkeys(COMMON+COLD+PRE+('drive_limited','rlc_cal','isolated_part','powered_within_limits','scan_cal'),True)
        evidence.update(stamp=1.,revision=1,residual=[0.]*12)
        for op in ['power','continuity','impedance','sense']:
            self.assertTrue(eligible(op,evidence,1,1.01))
            for k in COMMON:
                self.assertFalse(eligible(op,{**evidence,k:False},1,1.01))
            for t in [True,False,1.2,float('nan'),.1]:
                self.assertFalse(eligible(op,{**evidence,'stamp':t},1,1.01))
            self.assertFalse(eligible(op,evidence,2,1.01))
        for x in [{i/10000:5 for i in range(12)},[.01]*12,[False]*12,[0]*11,[math.nan]*12]:
            self.assertFalse(eligible('impedance',{**evidence,'residual':x},1,1.01))
    def test_controller(self):
        io=Mock(); io.permit.return_value=True
        c=Controller(io)
        c.command('PAIR 1 3 4')
        self.assertEqual([x[0] for x in io.mock_calls],['disable','disable','permit','wait','address','wait','permit','enable','permit'])
        for cmd in ['PAIR 1 2 3','POWER 2 1 1','PAIR 3 4 4','PAIR 4 0 1']:
            self.assertRaises(ValueError,c.command,cmd)
            self.assertFalse(c.active)
        io.permit.return_value=False
        self.assertRaises(ValueError,c.command,'PAIR 5 2 3')
        c.command('CUE 6 1 5')
        io.cue.assert_called_once_with(1,5)
        self.assertNotIn('self.en(0)',(ROOT/'firmware/main.py').read_text())
    def test_scan(self):
        router=Mock()
        self.assertTrue(scan(router,lambda: {},[1,2,3])['sequential'])
        self.assertRaises(OSError,scan,router,Mock(side_effect=OSError),[1,2])
        self.assertEqual(router.mock_calls[-1][0],'off')
    def test_sdk(self):
        d=Mock()
        d.FDwfAnalogInStatus.side_effect=lambda h,b,x:setattr(x._obj,'value',2) or 1
        d.FDwfAnalogInFrequencyGet.side_effect=lambda h,x:setattr(x._obj,'value',100000) or 1
        d.FDwfAnalogInStatusSamplesValid.side_effect=lambda h,x:setattr(x._obj,'value',2048) or 1
        self.assertTrue(acquire(d,1)['simultaneous'])
        self.assertEqual(d.FDwfAnalogInStatusData.call_count,2)
        self.assertFalse(d.FDwfAnalogOutConfigure.called)
    def test_cal(self):
        for item in json.loads((ROOT/'tests/standards.json').read_text()):
            d=calibrate(item)
            self.assertLess(d['relative_error'],1e-10)
            self.assertRaises(ValueError,calibrate,{**item,'check_true':[10,4]})
    def test_reduction(self):
        case=replay(src,'out','healthy',5)
        nominal=simulate(parse(src))
        def block(a,b,fs):return dict(volts=[a,b],hz=fs,simultaneous=True)
        raw=dict(binding=case['capture']['binding'],dc=block([1]*128,nominal['dc']*128,20000),
            step=block([0]*40+[1]*61,[0]*41+nominal['step'],20000),tones=[])
        for i,f in enumerate(FREQ):
            fs=max(1000,100*f)
            row=[2*math.pi*f*j/fs for j in range(400)]
            b=[math.cos(x+math.radians(nominal['phase'][i]))*10**(nominal['db'][i]/20) for x in row]
            raw['tones'].append(dict(**block(list(map(math.cos,row)),b,fs),frequency=f,reference_phase_deg=0))
        self.assertEqual(analyze(**reduce(case,raw))['diagnosis'],'healthy')
        raw['dc']['simultaneous']=False
        self.assertRaises(ValueError,reduce,case,raw)

class IndependentEvidence(unittest.TestCase):
    def test_sparse(self):
        from observations import observe
        tags={'V1':dict(holes=['A1','A2'],kind='V'),'R1':dict(holes=['B1','A3'],kind='R'),'C1':dict(holes=['B3','B2'],kind='C')}
        holes=['A1','A2','B1','A3','B3','B2']
        raw=dict(tags=tags,occupied=holes,contact_ohm=dict.fromkeys(holes,.2),pairs_ohm={},load=LOAD,revision=1)
        self.assertFalse(observe(raw)['complete_scan'])
        raw['pairs_ohm']={'%d-%d'%pair:1e6 for pair in itertools.combinations(range(1,13),2)}
        raw['contact_ohm']['A3']=17
        o=observe(raw)
        self.assertTrue(o['complete_scan'])
        self.assertEqual(analyze(src,'out',o)['diagnosis'],'contact')
        raw['pairs_ohm']['1-2']=.4
        self.assertEqual(analyze(src,'out',observe(raw))['diagnosis'],'short')
