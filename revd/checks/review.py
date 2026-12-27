from pathlib import Path
import cmath,math,json,sys,copy,unittest
base=Path(__file__).resolve().parents[1]
sys.path.insert(0,str(base))
from hi_z import correct,ph,xy,edge,transfer
from firmware.lamps import Lights
data=json.loads((base/'data/scan-trials.json').read_text())
case=next(c for c in data['measurements'] if c['key']=='1-1-10000' and c['raw']['source_ohm']==100000)
class Driver:
    def blank(self):self.on=False
    def light(self,a,b):self.on=True
class Review(unittest.TestCase):
    def test_correlated(self):
        for profile in data['profiles'].values():
            for mul in [1.1,cmath.exp(1j*math.pi/18)]:
                p=copy.deepcopy(profile)
                for k in ['direct','check','span']:p[k]=xy(complex(*p[k])*mul)
                m=dict(case['raw'],hz=p['hz'],route=p['route'],channel=p['channel'])
                self.assertRaises(ValueError,correct,p,m)
    def test_metadata(self):
        for key,val in [('route',True),('route',1.5),('range_v',-3),('channel',True),('serial',9)]:
            p=copy.deepcopy(data['profiles'][case['key']]);m=case['raw'].copy()
            for r in [p,p['witness'],m]:r[key]=val
            self.assertRaises(ValueError,correct,p,m)
        for extra in [dict(source_ohm=1e6),dict(uncoupled=False),dict(tap_count=2),dict(tap_count=3)]:
            self.assertRaises(ValueError,correct,data['profiles'][case['key']],dict(case['raw'],**extra))
        self.assertGreater(abs(ph(transfer(edge,200000,10000))),8)
        self.assertGreater(abs(ph(transfer(edge,300000,10000))),12)
    def test_framing(self):
        d=Driver();l=Lights(d,lambda a,b:a-b)
        def send(msg,ms):
            for c in msg:l.feed(c,ms)
        send('BG4 CUE 2 A3 -',100);l.tick(1000);send('\n',12000);l.tick(12001)
        self.assertFalse(d.on)
        self.assertRaises(ValueError,send,'BG4 CUE 3 A1\r2 -\n',13000)
        self.assertFalse(d.on)
        send('\nBG4 CUE 4 A1 -\r\n',14000);l.tick(14001)
        self.assertTrue(d.on)
if __name__=='__main__':unittest.main(verbosity=2)
