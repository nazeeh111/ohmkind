"""Time-multiplexed guide only. All DUT interfaces physically separate."""
ROWS=(13,14,15,16,17)
COLS=(0,1,2,3,4,5,6,7,8,9,11,12)
def location(k):
    if len(k) not in (2,3) or k[0] not in 'ABCDE' or not k[1:].isdigit():raise ValueError('hole')
    j=int(k[1:])
    if not 1<=j<=12 or str(j)!=k[1:]:raise ValueError('strip')
    return COLS[j-1],ROWS['ABCDE'.index(k[0])]
class Lights:
    def __init__(self,pins,diff):
        self.pins=pins;self.diff=diff;self.last=-1;self.cursor=0;self.data='';self.skip=False;self.first=None;self.cr=False
        self.expire()
    def expire(self):
        self.pins.blank();self.lease=None;self.holes=()
    def check_line(self,t):
        if self.first is not None and not 0<=self.diff(t,self.first)<220:
            self.skip=True;self.data='';self.first=None;self.cr=False;self.expire()
    def feed(self,c,t):
        self.check_line(t)
        if c=='\n':
            msg=self.data
            self.data='';self.first=None;self.cr=False
            if self.skip:self.skip=False;return
            try:
                mark,op,seq,first,rest=msg.split()
                if mark!='BG4' or not seq.isdigit() or len(seq)>10 or int(seq)<=self.last:raise ValueError('stale')
                if op=='DARK' and first=='-' and rest=='-':
                    self.expire()
                elif op=='CUE':
                    addrs=[] if first=='-' else [first]
                    if rest!='-':
                        if not addrs:raise ValueError('empty')
                        addrs.extend(rest.split(','))
                    if len(addrs)>4 or len(set(addrs))!=len(addrs):raise ValueError('mask')
                    self.holes=tuple(location(h) for h in addrs)
                    self.lease=t
                else:raise ValueError('command')
                self.last=int(seq);return self.last
            except Exception:
                self.expire();raise
        if self.skip:return
        if self.first is None:self.first=t
        if self.cr or len(self.data)>=58 or c!='\r' and not ' '<=c<='~':
            self.skip=True;self.data='';self.first=None;self.cr=False;self.expire();raise ValueError('line')
        if c=='\r':self.cr=True
        else:self.data+=c
    def tick(self,t):
        self.check_line(t)
        self.pins.blank()
        if self.lease is None or not 0<=self.diff(t,self.lease)<900:
            self.expire();return
        if not self.holes:return
        # One current-limited intersection at a time. The first location remains steady.
        self.cursor=(self.cursor+1)%len(self.holes)
        if self.cursor and t%840>=420:return
        try:self.pins.light(*self.holes[self.cursor])
        except Exception:self.expire();raise
