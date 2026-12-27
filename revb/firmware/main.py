# Raspberry Pi Pico with MicroPython. Positive REQ, fail-low, no energization.
from machine import Pin,WDT
import sys,select,time
from interlock import Gate
class Pins:
    def __init__(self):
        self.window=Pin(0,Pin.IN,Pin.PULL_DOWN)
        self.req=Pin(10,Pin.OUT,value=0)
        self.armed=Pin(11,Pin.IN,Pin.PULL_DOWN)
        self.disabled=Pin(28,Pin.IN,Pin.PULL_UP)
        self.bus=[Pin(i,Pin.OUT,value=0) for i in range(2,10)]
        self.lamps=[Pin(i,Pin.OUT,value=0) for i in list(range(12,22))+[26,27]]
    def request(self,val):
        self.req(0)
        if val:raise ValueError('B inhibited')
    def select(self,a,b):
        for i,p in enumerate(self.bus):p(((a if i<4 else b)>>(i%4))&1)
    def sleep(self,n):time.sleep_ms(n)
    def age(self,start):return time.ticks_diff(time.ticks_ms(),start)
    def now(self):return time.ticks_ms()
    def cue(self,a,b):
        if not 1<=a<=12 or not 1<=b<=5:raise ValueError()
        for _ in range(b):
            self.lamps[a-1](1);time.sleep_ms(110)
            self.lamps[a-1](0);time.sleep_ms(100)
pins=Pins()
gate=Gate(pins)
poll=select.poll()
poll.register(sys.stdin,select.POLLIN)
dog=WDT(timeout=2000)
buf=''
last=-1
try:
    while True:
        if gate.live:gate.confirm(*gate.live)
        if poll.poll(2):
            ch=sys.stdin.read(1)
            if ch=='\n':
                try:
                    op,s,a,b=buf.split()
                    s,a,b=int(s),int(a),int(b)
                    if s<=last:raise ValueError()
                    last=s
                    if op=='PAIR':gate.route(s,a,b)
                    elif op=='CHECK':gate.confirm(a,b)
                    else:
                        gate.off()
                        if op=='CUE':pins.cue(a,b)
                        elif op!='OFF':raise ValueError()
                    print('OK',s,a,b,int(pins.disabled()),int(pins.armed()))
                except Exception:
                    gate.off();print('ERR')
                buf=''
            else:
                buf+=ch
                if len(buf)>48:raise ValueError()
        dog.feed()
finally:
    gate.off()
    for led in pins.lamps:led(0)
