import unittest,copy,time,json,sys,itertools
from pathlib import Path
ROOT=Path(__file__).resolve().parents[2]
sys.path[0:0]=[str(ROOT),str(ROOT/'tests')]
from revc.receiver import collect,convert,adapt
from test_revb import SDK
from revb.capture import session,Link,block
from unittest.mock import Mock,patch
from response import FREQ,LOAD
from bench import DECKS
class Clock:
    def __init__(self):self.t=0.
    def monotonic(self):return self.t
    def sleep(self,t):self.t+=t
    def time_ns(self):return 1000000000+round(self.t*1e9)
class Wire:
    def __init__(self,clock):
        self.clock=clock
        self.pulses=[]
    def write(self,line):
        op,seq,a,b=line.decode().split()
        if op=='PAIR':self.pulses.append(self.clock.t)
        self.reply=f'OK {seq} {a} {b} {int(op=="OFF")} 1\n'.encode()
        self.clock.sleep(.001)
    def readline(self,n):return self.reply
class Receipts(unittest.TestCase):
 def setUp(self):
    good=json.loads((ROOT/'revc/data/sensor-tour.json').read_text())['good']
    tag={'V1':('V',['A1','A2']),'R1':('R',['B1','A3']),'C1':('C',['B3','B2'])}
    raw={'tags':{},'kelvin':{},'optical':{},'pairs':good['pairs'],'revision':4,'complete':True,'load':LOAD}
    for i in range(1,13):
        for a in 'ABCDE':raw['optical'][a+str(i)]=[0.]*3
    for ref,(kind,holes) in tag.items():
        raw['tags'][ref]={'class':kind,'value':good['readings'][ref],'ends':holes}
        for h in holes:
            raw['kelvin'][h]=dict(**good['contacts']['B5'],revision=4)
            raw['optical'][h]=[1.]*3
    self.inspection={'src':DECKS['passive'],'out':'out','title':'SDK simulator','raw':raw}
    self.profile=dict(mode='scan',serial='SN-DEMO',pair=[1,3],load=LOAD,check_error=.001,
        expires_ns=time.time_ns()+10**12,reference_phase_deg={str(f):0 for f in FREQ})
 def test_bridge(self):
    sdk=SDK()
    clock=Clock()
    self.profile['expires_ns']=100000000000
    bus=Wire(clock)
    with patch('revb.capture.time',clock),patch('revc.receiver.time',clock),session('SN-DEMO',sdk) as scope:
        result,blocks=collect(self.inspection,scope,Link(bus),sdk.witness,self.profile)
    self.assertEqual(len(bus.pulses),9)
    self.assertTrue(all(b-a>=.405-1e-10 for a,b in zip(bus.pulses,bus.pulses[1:])))
    blocks['origin']='synthetic SDK test'
    self.assertEqual(result['expected'],'healthy')
    self.assertEqual(sdk.history.count('StatusData'),18)
    out=convert(self.inspection,blocks)
    for name,data in [('sdk-raw',blocks),('sdk-inspection',self.inspection),('sdk-import',out)]:
        (ROOT/'revc/data'/(name+'.json')).write_text(json.dumps(data,allow_nan=False)+'\n')
    for edit in ['serial','pair','expiry','timing','binding','mode','phase','simultaneous','time','revision','short']:
        b=copy.deepcopy(blocks);i=copy.deepcopy(self.inspection)
        if edit=='serial':b['tones'][0]['serial']='other'
        elif edit=='pair':b['dc']['pair'].reverse()
        elif edit=='expiry':b['profile']['expires_ns']=0
        elif edit=='timing':b['step']['duration_s']=1
        elif edit=='binding':i['raw']['load']['rin']*=1.1
        elif edit=='mode':b['profile']['mode']='rlc'
        elif edit=='phase':b['tones'][2]['reference_phase_deg']=.3
        elif edit=='simultaneous':b['step']['simultaneous']=False
        elif edit=='time':b['step']['time_ns']=b['dc']['time_ns']
        elif edit=='revision':i['raw']['revision']+=1
        elif edit=='short':i['raw']['pairs']['1-2']=.15
        with self.subTest(edit=edit):self.assertRaises(ValueError,adapt,i,b)
 def test_overrun(self):
    t=Clock();scope=Mock();router=Mock()
    def late(deadline):
        t.sleep(.24)
        return {}
    scope.read.side_effect=late
    with patch('revb.capture.time',t):
        self.assertRaises(TimeoutError,block,scope,router,(1,3))
    self.assertEqual(router.mock_calls[-1][0],'off')
    scope.stop.assert_called_once()
if __name__=='__main__':unittest.main(verbosity=2)
