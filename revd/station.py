"""One-way D station writer and fixed, simulated playback. No instrument operations."""
from pathlib import Path
import argparse,json,tempfile,os,time,copy,uuid
base=Path(__file__).resolve().parent
class Station:
    def __init__(self,target,stream=None,clock=None):
        self.path=Path(target)
        if self.path.exists() or self.path.is_symlink():raise FileExistsError('Choose a new station file.')
        self.seq=0;self.clock=clock or (lambda:time.time_ns()//1000000)
        self.stream=stream or str(uuid.uuid4())
        self.revision=0;self.saved=None;self.last=None
    def update(self,revision,survey=None):
        if type(revision) is not int or revision<1 or revision<self.revision:raise ValueError('Invalid revision')
        if survey is not None:
            if survey.get('format')!='BenchGuide-D-survey' or survey['raw']['revision']!=revision:raise ValueError('Mismatched board observation')
            if self.saved is not None and revision==self.revision and self.saved!=survey:raise ValueError('Change requires a fresh revision')
        elif self.saved is not None and revision==self.revision:raise ValueError('An edit must advance the build number.')
        if self.path.is_symlink():raise ValueError('Invalid destination')
        packet=dict(format='BenchGuide-D-stream-1',seq=self.seq+1,stream=self.stream,ms=self.clock(),revision=revision,survey=survey)
        buf=(json.dumps(packet,allow_nan=False,separators=(',',':'))+'\n').encode()
        if len(buf)>1000000:raise ValueError('Oversized update')
        if self.seq==0:
            with self.path.open('xb') as h:h.write(buf)
        else:
            if self.path.read_bytes()!=self.last:raise ValueError('Station file replaced or changed')
            with tempfile.NamedTemporaryFile(dir=self.path.parent,delete=False) as h:
                tmp=Path(h.name);h.write(buf)
            try:
                if self.path.is_symlink() or self.path.read_bytes()!=self.last:raise ValueError('Station file changed')
                os.replace(tmp,self.path)
            finally:
                if tmp.exists():tmp.unlink()
        self.last=buf;self.revision=revision;self.saved=copy.deepcopy(survey);self.seq+=1
        return packet
def example():
    return [json.loads((base/'examples'/(name+'.json')).read_text()) for name in ('before','after')]
def play(path):
    out=Station(path)
    before,after=example()
    print('Open Hardware → Station in the app and choose this new file. Simulated evidence only.',flush=True)
    for rev,packet,n in [(1,before,300),(2,None,25),(2,after,140)]:
        for _ in range(n):
            out.update(rev,packet)
            time.sleep(.1)
    print('Replay stopped. A follower should clear its display.')
if __name__=='__main__':
    parser=argparse.ArgumentParser(description='Write 46.5 s of synthetic station traffic to a NEW local file.')
    parser.add_argument('target',type=Path)
    play(parser.parse_args().target)
