# Raspberry Pi Pico, MicroPython. Indicator and passive tag interface only.
# GP10 remains low. B cutoff link absent. Cold and run paths are physically inhibited.
from machine import Pin,ADC,SPI,WDT
from guide import Guide,Framer
import time,select,sys,json
inhibit=Pin(10,Pin.OUT,value=0)
class Pins:
    def __init__(self):
        self.oe=Pin(20,Pin.OUT,value=1)
        self.spi=SPI(0,baudrate=500000,polarity=0,phase=0,
                     sck=Pin(18),mosi=Pin(19),miso=Pin(16))
        self.strobe=Pin(17,Pin.OUT,value=0)
        self.addresses=[Pin(k,Pin.OUT,value=0) for k in (12,13,14)]
        self.adc=ADC(26)
    def disable(self):self.oe(1)
    def enable(self):self.oe(0)
    def transfer(self,buf):
        echo=bytearray(12)
        self.spi.write_readinto(buf,echo)
        return echo
    def latch(self):
        self.strobe(1);self.strobe(0)
    def address(self,j):
        for i,p in enumerate(self.addresses):p((j>>i)&1)
    def settle(self):time.sleep_us(100)
    def sample(self):return self.adc.read_u16()
    def age(self,now,before):return time.ticks_diff(now,before)

g=Guide(Pins())
poll=select.poll()
poll.register(sys.stdin,select.POLLIN)
dog=WDT(timeout=2000)
framer=Framer()
resume=time.ticks_ms()
beacon=resume
try:
    while True:
        try:
            while poll.poll(0):
                c=sys.stdin.read(1)
                if not c:raise OSError('closed')
                line=framer.push(c)
                if line is not None:g.command(line,time.ticks_ms())
            t=time.ticks_ms()
            if time.ticks_diff(t,resume)>=0:
                frame=g.tick(t)
                if frame:print(json.dumps(frame))
                elif time.ticks_diff(t,beacon)>=0:
                    print(json.dumps(dict(v=3,device='BenchGuide-C',mode='tag-only',last=g.seq)))
                    beacon=time.ticks_add(t,500)
                resume=time.ticks_add(t,50)
        except Exception:
            g.blank()
            print('{"v":3,"error":"inhibited"}')
        dog.feed()
        time.sleep_ms(1)
finally:
    g.blank()
    inhibit(0)
