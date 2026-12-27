"""Synthetic hardware-in-loop contracts. No pin or SDK access."""
import csv,json,random,itertools,unittest,sys
from pathlib import Path
ROOT=Path(__file__).resolve().parents[2]
sys.path.insert(0,str(ROOT))
from revc.firmware.guide import Guide,shift,Framer,ROWS,CODES
def read(board):
    pins=list(csv.DictReader((ROOT/'revc/hardware'/board/'pins.csv').read_text().splitlines()))
    return {(r['ref'],int(r['pin'])):r['net'] for r in pins}

class Fake:
    def __init__(self):
        self.enabled=False;self.prev=bytes(12);self.writes=0;self.corrupt=-1;self.latched=None;self.visible=[]
    def transfer(self,b):
        assert not self.enabled
        echo=self.prev;self.prev=bytearray(b);self.writes+=1
        if self.writes==self.corrupt:self.prev[0]^=16
        return echo
    def enable(self):self.enabled=True;self.visible.append(bytes(self.latched))
    def disable(self):self.enabled=False
    def address(self,n):self.row=n
    def settle(self):pass
    def sample(self):return 10
    def latch(self):self.latched=bytes(self.prev)
    def age(self,t,u):return t-u

class Assembly(unittest.TestCase):
    def test_chain(self):
        board=read('column')
        for i,pin in enumerate((15,1,2,3,4)):
            row=ROWS[i]
            self.assertEqual(board['U1',pin],board['R'+str(i+1),1])
            self.assertEqual(board['R'+str(i+1),2],board['D'+str(i+1),1])
            self.assertEqual(board['D'+str(i+1),2],'DG')
            self.assertEqual(board['J'+row,1],board['U2',(13,15,12,5,2)[i]])
            self.assertEqual(board['J'+row,5],'NODE')
            for q,p in enumerate((4,6)):self.assertEqual(board['J'+row,p],board['JTEST',2*i+1+q])
        self.assertEqual([board['U2',i] for i in (14,1,4)],['CHK1','CHK2','CHK3'])
        self.assertEqual(board['U2',6],board['U1',5])
        for j in range(12):
            for row in 'ABCDE':
                site=row+str(j+1)
                for select in range(-1,12):
                    register=[0]*96
                    for b in shift([site],[],False,select):
                        for bit in range(7,-1,-1):register=[(b>>bit)&1]+register[:-1]
                    self.assertEqual([ROWS[k]+str(i+1) for i in range(12) for k in range(5) if register[i*8+k]],[site])
                    self.assertEqual([i for i in range(12) if not register[8*i+5]],[] if select<0 else [select])
    def test_echo_and_expiry(self):
        for corrupt in range(1,27):
            p=Fake();p.corrupt=corrupt;g=Guide(p);g.command('BG3 GUIDE 9 A1 -',0)
            with self.assertRaises(ValueError):
                g.tick(50);g.tick(100)
            self.assertFalse(p.enabled)
            self.assertFalse(any(frame[0]&16 for frame in p.visible))
        p=Fake();g=Guide(p);g.command('BG3 GUIDE 1 E12 A1',0)
        self.assertEqual(len(g.tick(50)['adc']),96)
        self.assertEqual(p.latched[0]&31,16);self.assertEqual(p.latched[11]&31,1)
        self.assertIsNone(g.tick(1250));self.assertFalse(p.enabled)
    def test_reject(self):
        p=Fake();g=Guide(p);f=Framer();ok=[]
        for ch in 'X'*65+'BG3 GUIDE 9 E12 -\nBG3 GUIDE 10 D4 A1\r\n':
            try:
                line=f.push(ch)
                if line is not None:g.command(line,0);ok.append(g.seq)
            except ValueError:g.blank()
        self.assertEqual(ok,[10])
        for s in ['BG3 GUIDE 10 A1 -','BG3 POWER 13 A1 -','BG3 GUIDE 14 A1 A1','BG3 GUIDE 19 F1 -','BG3 PAIR 25 A1 A2','BG3 GUIDE 31 A01 -','BG3 GUIDE 40 A1,B1,C1,D1 E1']:
            self.assertRaises(ValueError,g.command,s,0)
            self.assertFalse(p.enabled)
    def test_mux(self):
        b=read('selector')
        self.assertEqual([b['U8',n] for n in (1,2,3,4,5,6,8,16)],['Y0','Y1','Y2','DIS','G','V','G','V'])
        pins=[9,8,7,6,5,4,3,2,23,22,21,20,19,18,17,16]
        for i,l in enumerate('ABCDEFZ'):
            u='U'+str(i+1)
            self.assertEqual(b[u,15],'DIS' if i==6 else b['U8',15-i])
            self.assertEqual(b[u,1],'LO' if i==6 else 'HI')
            self.assertEqual([b[u,k] for k in [10,11,14,13]],['LH'[i!=6]+str(j) for j in range(4)])
            for k,pin in enumerate(pins):
                n=b[u,pin]
                if k<12:self.assertEqual(n,b['J'+l,k+1])
                else:self.assertTrue(n.startswith('NC') and list(b.values()).count(n)==1)
        for dis,h,l,y in itertools.product([0,1],range(16),range(16),range(8)):
            high=None if dis or y>5 else b['U'+str(y+1),pins[h]]
            low=None if dis else b['U7',pins[l]]
            if dis:self.assertTrue(high==low==None)
            elif y>5 or h>=12 or l>=12:self.assertTrue(high is None or high.startswith('NC') or low.startswith('NC'))
            else:self.assertEqual((high,low),('ABCDEF'[y]+str(h+1),'Z'+str(l+1)))
    def test_domains(self):
        b=read('column')
        analog={b['JTEST',n] for n in range(1,14)}
        logic={b['JIO',n] for n in range(1,12)}
        self.assertFalse(analog&logic)
        adapter=read('lead')
        self.assertEqual({adapter['P1',n] for n in [4,5,6]},{adapter['J1',1]})
        self.assertNotIn(adapter['P1',1],{adapter['P1',n] for n in [2,4,5,6]})
        self.assertEqual(len(CODES),20)
if __name__=='__main__':unittest.main(verbosity=2)
