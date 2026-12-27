"""Host runner for the real lamp-only MicroPython main loop, with no GPIO or serial drivers."""
from pathlib import Path
from types import SimpleNamespace
import sys,json,csv,builtins
firm=Path(__file__).resolve().parents[1]/'firmware'
sys.path.insert(0,str(firm))
import lamps
pins={(p['ref'],int(p['pad'])):p['net'] for p in csv.DictReader((firm.parent/'hardware/guide/pins.csv').read_text().splitlines())}
# Pico package numbering, independently of the firmware's COLS and ROWS.
package=[0,1,None,2,3,4,5,None,6,7,8,9,None,10,11,12,13,None,14,15,16,17]
nets={gp:pins['U1',i+1] for i,gp in enumerate(package) if gp is not None}
locations={}
for col in range(1,13):
    for row in 'ABCDE':
        h=row+str(col)
        assert pins['R'+str(col),2]==pins['D'+h,1]
        locations[pins['R'+str(col),1],pins['D'+h,2]]=h
assert len(locations)==60
io={};tick=0;wrap=8192;epoch=wrap-21;feeds=0;writes=0
class Pin:
    IN=0
    OUT=1
    def __init__(self,n,mode,pull=None,value=None):
        self.n=n
        assert n in nets
        self.init(mode,pull,value)
    def init(self,mode,pull=None,value=None):
        global writes
        assert mode in (self.IN,self.OUT) and pull is None
        if mode==self.OUT:assert value in [0,1]
        io[self.n]=value if mode==self.OUT else None
        writes+=1
        inspect()
    def __call__(self,v):self.init(self.OUT,value=v)
def inspect():
    # Every transition must leave at most one driven intersection. GP10 stays low.
    assert io[10]==0
    high=[k for k,v in io.items() if v==1]
    low=[k for k,v in io.items() if v==0 and k!=10]
    assert len(low)<=1 and len(high)<=1
    if high and low:return locations[nets[high[0]],nets[low[0]]]
    return None
class WDT:
    def __init__(self,timeout):assert timeout==1500
    def feed(self):
        global feeds
        feeds+=1
class Exit(BaseException):pass
class Input:
    def __init__(self):self.pending=''
    def read(self,n):
        assert n==1 and self.pending
        v=self.pending[0];self.pending=self.pending[1:];return v
stream=Input()
class Poll:
    def register(self,s,mode):assert s is stream and mode==1
    def poll(self,block):return bool(stream.pending)
def receive():
    global left,seen,lines
    line=sys.stdin.readline()
    if not line:raise Exit()
    req=json.loads(line)
    left=req['ticks']
    assert 1<=left<=3000
    stream.pending+=req['data'];seen=set();lines=[]
def output(*args):
    assert inspect() is None
    lines.append(' '.join(map(str,args))+'\r\n')
def step(delay):
    global left,tick
    assert delay==900 and feeds==tick+1
    site=inspect()
    if site:seen.add(site)
    tick+=1;left-=1
    if not left:
        print(json.dumps(dict(tick=tick,seen=sorted(seen),active=site,lines=lines,feeds=feeds,writes=writes)),flush=True)
        receive()
modules={'machine':SimpleNamespace(Pin=Pin,WDT=WDT),'sys':SimpleNamespace(stdin=stream),
    'time':SimpleNamespace(ticks_ms=lambda:(epoch+tick*900//1000)%wrap,ticks_diff=lambda a,b:(a-b+wrap//2)%wrap-wrap//2,
        ticks_add=lambda a,b:(a+b)%wrap,sleep_us=step),
    'select':SimpleNamespace(poll=Poll,POLLIN=1),'lamps':lamps}
def get_module(name,*args):return modules[name]
main=firm/'main.py'
receive()
try:
    exec(compile(main.read_bytes(),str(main),'exec'),{'__name__':'__main__',
        '__builtins__':{**vars(builtins),'__import__':get_module,'print':output}})
except Exit:pass
assert inspect() is None and all(v is None for k,v in io.items() if k!=10)
assert feeds==tick
