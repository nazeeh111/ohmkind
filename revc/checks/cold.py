import sys,math,json,copy,unittest,tempfile
from pathlib import Path
root=Path(__file__).resolve().parents[2]
sys.path.insert(0,str(root))
from revc.kelvin import address,packet
from revc.station import write_snapshot
from revb.contact import estimate

def sample(resistance):
    data={'hole':'B5','serial':'MOCK','boardSeq':21,'revision':7,'found':{'1':'B5','2':'B7','3':'D7','4':'D9','5':'A5','6':'A9'},
          'calibration':dict(mode='contact',serial='MOCK',hole='B5',residual_uv=2,expires_ns=500000000),
          'cycles':[],**dict.fromkeys(['isolation','discharged','cold','zeroChecked','pickup_ok','reference_ok'],True)}
    for i in range(8):
        row={}
        for j,mode in enumerate(['off','on']):
            current=j*.008923/(250+180+resistance)
            row[mode]=dict(hz=20000,discard_s=.0005,time_ns=(1+2*i+j)*3000000,route=[1,4,4],
                    gate=mode,simultaneous=True,serial='MOCK',boardSeq=21,volts=[
                        [1.1]*10+[.006+current*10256+math.sin(q)*.00004 for q in range(40)],
                        [.88]*10+[.008+current*102.56*resistance+math.cos(q+i)*.00003 for q in range(40)]])
        data['cycles'].append(row)
    return data
class Cold(unittest.TestCase):
 def test_pairs(self):
    for i in range(60):self.assertEqual(address('ABCDE'[i%5]+str(i//5+1)),[i%5,i//5,i//5])
    for r,status in [(.25,'good'),(13,'poor')]:
        d=packet(sample(r))
        k,v=estimate(d['contacts']['B5'])
        self.assertEqual(k,status);self.assertAlmostEqual(v,r,3)
    self.assertRaises(ValueError,packet,sample(1.2))
 def test_timing(self):
    raw=sample(14)
    for key in ['isolation','discharged','cold','pickup_ok','reference_ok','zeroChecked']:
        self.assertRaises(ValueError,packet,{**raw,key:False})
    for k,v in [('time_ns',1),('boardSeq',20),('serial','other'),('gate','off'),('simultaneous',False),('discard_s',0),('route',[0,2,2])]:
        r=copy.deepcopy(raw);r['cycles'][1]['on'][k]=v
        self.assertRaises(ValueError,packet,r)
 def test_station(self):
    frames=json.loads((root/'revc/data/sensor-tour.json').read_text())['frames'][6]
    pkt=packet(sample(12))
    labels=json.loads((root/'revc/data/optical-packet.json').read_text())
    with tempfile.TemporaryDirectory() as tmp:
        dest=Path(tmp)/'station.json'
        self.assertRaises(ValueError,write_snapshot,dest,frames,pkt)
        frames=[dict(f,revision=7) for f in frames]
        self.assertRaises(ValueError,write_snapshot,dest,frames,dict(pkt,boardRevision=6))
        self.assertRaises(ValueError,write_snapshot,dest,frames,pkt)
        self.assertRaises(ValueError,write_snapshot,dest,frames,pkt,dict(labels,boardRevision=3))
        write_snapshot(dest,frames,pkt,labels)
        (root/'revc/data/kelvin-station.json').write_bytes(dest.read_bytes())
        self.assertEqual(json.loads(dest.read_text())['contact']['contacts']['B5']['revision'],7)
        self.assertRaises(ValueError,write_snapshot,dest,frames,{**pkt,'boardSeq':20},labels)
        dest.write_text('{"format":"foreign"}')
        self.assertRaises(ValueError,write_snapshot,dest,frames,pkt,labels)
    (root/'revc/data/kelvin-raw.json').write_text(json.dumps(sample(12))+'\n')
if __name__=='__main__':unittest.main(verbosity=2)
