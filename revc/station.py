"""One-way adapter for external telemetry. No command, relay or stimulus interface."""
from pathlib import Path
import json,sys,os,time,tempfile,argparse,itertools
from collections import deque
from revc.markers import synthetic

def write_snapshot(dest,frames,contact=None,optical=None):
    if len(frames)!=3 or any(v.get('v')!=3 or len(v.get('adc',[]))!=96 for v in frames):
        raise ValueError('three complete BG3 frames required')
    end=frames[-1]['seq']
    if [v['seq'] for v in frames]!=list(range(end-2,end+1)):raise ValueError('sequence gap')
    if contact and contact.get('boardSeq')!=end:raise ValueError('contact belongs to a different scan')
    packet=dict(format='BenchGuide-C-station',v=3,frames=list(frames),contact=contact,optical=optical)
    if optical is not None:
        if optical.get('boardSeq')!=end or any(v.get('revision')!=optical.get('boardRevision') for v in frames):
            raise ValueError('optical record belongs to a different scan')
    if contact and optical is None:raise ValueError('a contact verdict requires an optical match')
    if contact:
        rev=contact.get('boardRevision')
        if type(rev) is not int or rev<1 or any(v.get('revision')!=rev for v in frames):
            raise ValueError('contact revision must match three stable sensor frames')
        if not contact.get('contacts') or any(c.get('revision')!=rev for c in contact['contacts'].values()):
            raise ValueError('contact value has the wrong revision')
    # Maintain one dedicated snapshot. Never touch a foreign file.
    if dest.is_symlink():raise ValueError('unexpected snapshot target')
    if dest.exists() and json.loads(dest.read_text()).get('format')!='BenchGuide-C-station':raise ValueError('foreign file')
    with tempfile.NamedTemporaryFile(mode='w',dir=dest.parent,delete=False) as tmp:
        json.dump(packet,tmp,allow_nan=False)
    os.replace(tmp.name,dest)

def playback(dest,count):
    data=json.loads((Path(__file__).parent/'data/sensor-tour.json').read_text())
    seq=0
    frames=deque(maxlen=3);end=time.monotonic()
    for cycle in range(count):
        for index,block in enumerate(data['frames']):
            revision=cycle*10+index+1
            for i in range(30):
                seq+=1
                frames.append(dict(**{**block[i%3],'seq':seq,'ms':50*seq,'revision':revision}))
                contact=None
                if index in (6,9) and i>=2:
                    section=data['bad' if index==6 else 'good']
                    contact=dict(format='BenchGuide-C-contact',boardSeq=seq,boardRevision=revision,cold=True,discharged=True,
                                 isolation=True,zeroChecked=True,profile='contact',found={str(k+1):h for k,h in enumerate(['B5','B7','D7','D9','A5','A9'])},
                                 contacts={h:dict(item,revision=revision) for h,item in section['contacts'].items()})
                if len(frames)==3:
                    known={str(k+1):h for k,h in enumerate(['B5','B7','D7','D9','A5','A9']) if k<=index and not(index==7 and k==0)}
                    labels=synthetic(known,seq,revision) if i>=2 else None
                    write_snapshot(dest,frames,contact,labels)
                end+=.05;time.sleep(max(0,end-time.monotonic()))

def main():
    p=argparse.ArgumentParser()
    p.add_argument('destination',type=Path)
    p.add_argument('--replay',action='store_true',help='one minute of explicitly synthetic telemetry')
    args=p.parse_args()
    if args.destination.exists():p.error('start with an unused path')
    if args.replay:return playback(args.destination,4)
    window=deque(maxlen=3)
    for line in sys.stdin:
        value=json.loads(line);window.append(value['frame'])
        if len(window)==3:write_snapshot(args.destination,window,value.get('contact'),value.get('optical'))
if __name__=='__main__':main()
