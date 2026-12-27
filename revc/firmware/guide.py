"""Portable LED/ADC driver. No power, mux measurement or stimulus API."""
ROWS='ABCDE'
# Stable resistor inventory identifiers. No electrical value is assigned by this list.
CODES=(1000,1500,2100,2700,3400,4200,5100,6100,7200,8500,
       10000,11800,14000,16500,19600,23200,28000,34000,42000,56000)

def hole_index(h):
    if len(h) not in (2,3) or h[0] not in ROWS or not h[1:].isdigit():
        raise ValueError('address')
    k=int(h[1:])
    if not 1<=k<=12 or str(k)!=h[1:]:raise ValueError('column')
    return (k-1)*5+ROWS.index(h[0])

def shift(steady,pulse,lit,read=-1):
    """Farthest 595 (column 12) first. Bits 0..4 are independent LEDs, bit 5 inhibits tags."""
    if not -1<=read<12: raise ValueError('selector')
    result=bytearray([32]*12)
    if read>=0:result[11-read]=0
    for addr in steady+(pulse if lit else []):
        k=hole_index(addr)
        result[11-k//5]|=1<<(k%5)
    return result

class Guide:
    def __init__(self,pins):
        self.p=pins; self.seq=-1; self.frame=0; self.lease=None
        self.last=None
        self.blank()
    def blank(self):
        self.p.disable()
        self.steady=[];self.pulse=[];self.lease=None
    def command(self,line,now):
        # Exact version and monotonic sequence. No arbitrary board operations.
        try:
            version,op,s,a,b=line.split()
            if version!='BG3' or not s.isdigit() or int(s)<=self.seq:raise ValueError('sequence')
            self.seq=int(s)
            if op=='DARK' and a==b=='-':
                self.blank();return
            if op!='GUIDE':raise ValueError('operation')
            steady=[] if a=='-' else a.split(',')
            pulse=[] if b=='-' else b.split(',')
            if len(steady+pulse)>4 or len(set(steady+pulse))!=len(steady+pulse):raise ValueError('mask')
            shift(steady,pulse,True)
            self.steady,self.pulse,self.lease=steady,pulse,now
        except BaseException:
            self.blank();raise
    def latch(self,data):
        # OE high during every transition. Previous 12 bytes must echo at the chain tail.
        self.p.disable()
        echo=self.p.transfer(data)
        if self.last is not None and bytes(echo)!=bytes(self.last):
            self.last=None
            raise ValueError('chain echo')
        self.p.latch()
        # Read the bytes just latched through DO while blanked. The shift copy is never latched.
        if bytes(self.p.transfer(data))!=bytes(data):
            self.last=None
            raise ValueError('current chain echo')
        self.last=data
        self.p.enable()
    def tick(self,now):
        if self.lease is None or not 0<=self.p.age(now,self.lease)<1250:
            self.blank();return None
        try:
            blink=now%800<400
            raw=[]
            for i in range(12):
                self.latch(shift(self.steady,self.pulse,blink,i))
                for j in range(8):
                    self.p.address(j)
                    self.p.settle()
                    self.p.sample()
                    samples=sorted([self.p.sample() for _ in range(3)])
                    raw.append(samples[1])
            self.latch(shift(self.steady,self.pulse,blink))
            self.frame+=1
            return dict(v=3,seq=self.frame,ack=self.seq,ms=now,adc=raw)
        except BaseException:
            self.blank();raise

class Framer:
    def __init__(self):
        self.line=''
        self.drain=False
    def push(self,c):
        if c=='\n':
            result=None if self.drain else self.line
            self.line='';self.drain=False
            return result
        if self.drain:return None
        if len(self.line)>=64 or (c!='\r' and not ' '<=c<='~'):
            self.line='';self.drain=True
            raise ValueError('invalid frame')
        self.line+=c
        return None
