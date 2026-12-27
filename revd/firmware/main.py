"""MicroPython Pico. Populate only on the guide. No control of stimulus or measurement power."""
from machine import Pin,WDT
from lamps import Lights,ROWS,COLS
import sys,time,select
inhibit=Pin(10,Pin.OUT,value=0)
class Driver:
    def __init__(self):
        self.ports={k:Pin(k,Pin.IN,None) for k in ROWS+COLS}
        self.active=None
    def blank(self):
        if self.active:
            a,b=self.active
            self.ports[a].init(Pin.IN,None)
            self.ports[b].init(Pin.IN,None)
            self.active=None
    def light(self,a,b):
        self.active=(a,b)
        self.ports[b].init(Pin.OUT,value=0)
        self.ports[a].init(Pin.OUT,value=1)
driver=Driver()
lamps=Lights(driver,time.ticks_diff)
listener=select.poll();listener.register(sys.stdin,select.POLLIN)
heartbeat=time.ticks_ms();wdt=WDT(timeout=1500)
try:
    while True:
        t=time.ticks_ms()
        try:
            for _ in range(48):
                if not listener.poll(0):break
                c=sys.stdin.read(1)
                if not c:raise OSError()
                seq=lamps.feed(c,t)
                if seq is not None:
                    driver.blank();print('BG4 ACK',seq)
            lamps.tick(t)
            if time.ticks_diff(t,heartbeat)>=0:
                driver.blank();print('BG4 LIGHTS',lamps.last)
                heartbeat=time.ticks_add(t,500)
        except Exception:
            lamps.expire();print('BG4 ERROR')
        wdt.feed();time.sleep_us(900)
finally:
    driver.blank();inhibit(0)
