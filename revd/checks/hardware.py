from pathlib import Path
import sys,itertools,unittest,csv,json,copy,math
from decimal import Decimal
root=Path(__file__).resolve().parents[1]
sys.path[:0]=[str(root),str(root.parent)]
from firmware.lamps import Lights,location
from hi_z import nominal,edge,replace,reference,transfer,correct,ph,db,dc_error_mv
def read(n,b=False):
    return {(p['ref'],int(p['pin' if b else 'pad'])):p['net'] for p in csv.DictReader(((root.parent/'revb/pcb' if b else root/'hardware')/n/'pins.csv').read_text().splitlines())}
class Display:
    def __init__(self):self.active=None
    def blank(self):self.active=None
    def light(self,c,r):
        assert self.active is None and c!=r and 10 not in (c,r)
        self.active=c,r
class TestD(unittest.TestCase):
    def test_all_lamps(self):
        deck=read('guide');out=Display();d=Lights(out,lambda a,b:a-b)
        def send(line):
            for c in line+'\n':d.feed(c,0)
        pins=(0,1,None,2,3,4,5,None,6,7,8,9,None,10,11,12,13,None,14,15,16,17)
        slots=[]
        for pn,led in enumerate((r+str(j) for j in range(1,13) for r in 'ABCDE'),1):
            send('BG4 CUE %d %s -'%(pn,led));d.tick(11);u,v=out.active
            col=int(led[1:])
            self.assertEqual(deck['U1',pins.index(u)+1],deck['R'+str(col),1])
            self.assertEqual(deck['U1',pins.index(v)+1],deck['D'+led,2])
            self.assertEqual(deck['D'+led,1],deck['R'+str(col),2])
            self.assertEqual(deck['H'+str(col),1+'ABCDE'.index(led[0])],deck['J'+str(col),1])
            self.assertEqual(deck['J'+str(col),2],deck['J'+str(col),1])
            slots.append((u,v))
            d.tick(900);self.assertIsNone(out.active)
        self.assertEqual(len(set(slots)),60)
        self.assertTrue(all(deck['U1',p][0]!='T' for p in range(1,41)))
        send('BG4 CUE 77 A3 B5,C4,E12')
        seen=set()
        for t in range(10):d.tick(t);seen.add(out.active)
        self.assertEqual(seen,{location(x) for x in ['A3','B5','C4','E12']})
        for msg in ['BG4 CUE 78 A1 A1','BG4 CUE 77 A1 -','BG4 PAIR 79 A2 B1','BG4 CUE 88 A0 -','BG4 CUE 89 A1 B1,C1,D1,E1','BG4 POWER 90 A1 B2']:
            self.assertRaises(ValueError,send,msg);self.assertIsNone(out.active)
        with self.assertRaises(ValueError):send('X'*65)
        send('BG4 CUE 91 A1 A2');self.assertEqual(d.last,77)
        send('BG4 DARK 92 - -');self.assertEqual(d.last,92)
    def test_front(self):
        mux=[9,8,7,6,5,4,3,2,23,22,21,20,19,18,17,16]
        b=read('scope');c=read('cold')
        for i in range(12):
            n=str(i+1);op='U'+str(i//4+1)
            o,neg,pos=[(14,13,12),(1,2,3),(7,6,5),(8,9,10)][i%4]
            self.assertEqual(b['J'+n,1],b['RI'+n,1])
            self.assertEqual(b['RI'+n,2],b[op,pos]);self.assertEqual(b['D'+n,3],b[op,pos])
            self.assertEqual((b['D'+n,1],b['D'+n,2]),('G','V'))
            self.assertEqual(b[op,o],b[op,neg]);self.assertEqual(b[op,o],b['RO'+n,1])
            # Independent electrical contract. A follower reaches only itself and its output resistor.
            self.assertEqual({pad for pad,net in b.items() if net==b[op,o]}, {(op,o),(op,neg),('RO'+n,1)})
            self.assertNotIn(b[op,o],{v for (ref,pin),v in b.items() if ref=='JC'})
            self.assertEqual({pad for pad,net in b.items() if net==b['RI'+n,2]}, {('RI'+n,2),('D'+n,3),(op,pos)})
            for u in ['U4','U5']:self.assertEqual(b[u,mux[i]],b['RO'+n,2])
            for j in [1,2]:self.assertEqual(c['U'+str(j),mux[i]],c['J'+n,j])
        for board,ids in [(c,[1,2]),(b,[4,5])]:
            for i in ids:
                self.assertEqual(board['U'+str(i),15],'DIS')
                for pin in mux[12:]:self.assertTrue(board['U'+str(i),pin].startswith('NC'))
            self.assertEqual((board['RE',1],board['RE',2]),('DIS','V'))
        for d,A,B in itertools.product(range(2),range(16),range(16)):
            allowed=not d and A<12 and B<12 and A!=B
            if allowed:self.assertNotEqual(b['U4',mux[A]],b['U5',mux[B]])
            if not d and (A>=12 or B>=12):self.assertTrue(b['U4',mux[A]].startswith('NC') or b['U5',mux[B]].startswith('NC'))
    def test_retained_guard(self):
        for board in ['cutoff','kelvin']:
            a,b=read(board,True),read(board)
            if board=='cutoff':
                a={(r if r!='C3' and r!='C4' and r!='C5' else dict(C3='C5',C4='C3',C5='C4')[r],i):n for (r,i),n in a.items()}
            else:
                aliases={'R1A':'L0','R1B':'H0','R2A':'L1','R2B':'H1','O1':'V1','O2':'V2'}
                a={k:aliases.get(v,v) for k,v in a.items()}
            self.assertEqual(a,b)
    def test_prices(self):
        b=root/'hardware';cost=json.loads((b/'cost.json').read_text())
        rows=list(csv.DictReader((b/'bom.csv').read_text().splitlines()))
        for stage,total in cost['per_stage'].items():
            self.assertEqual(sum(int(r['qty'])*Decimal(r['unit_USD']) for r in rows if r['stage']==stage),Decimal(str(total)))
        self.assertTrue(all('adapter' not in r['part'].lower() for r in rows))
    def test_admission(self):
        data=json.loads((root/'data/scan-trials.json').read_text())
        for k in ['serial','route','channel','range_v','hz','build','source_ohm','source_verified','at_ns','mode']:
            c=data['measurements'][0];p=data['profiles'][c['key']]
            self.assertRaises((ValueError,TypeError),correct,p,dict(c['raw'],**{k:None}))
        for key,value in [('check',[.2,.7]),('direct',[0,0]),('span_ohm',20),('mode','rlc')]:
            self.assertRaises(ValueError,correct,dict(p,**{key:value}),c['raw'])
        self.assertRaises(ValueError,correct,dict(p,witness=dict(p['witness'],route=7)),c['raw'])
        hot=replace(edge,input_pf=18,tap_pf=8)
        anchor=dict(p['witness'],high=[[v.real,v.imag] for v in (reference(hot,0,10000),reference(hot,1e6,10000))])
        self.assertRaises(ValueError,correct,dict(p,witness=anchor),c['raw'])
        self.assertGreater(abs(ph(transfer(hot,100000,10000))),5)
if __name__=='__main__':unittest.main(verbosity=2)
