# Raspberry Pi Pico, MicroPython. Keep external permit physically pulled low.
from machine import Pin, WDT
import sys, select, time
from controller import Controller

class Board:
    def __init__(self):
        self.en = Pin(10, Pin.OUT, value=1)
        self.ok = Pin(11, Pin.IN, Pin.PULL_DOWN)
        self.addr = [Pin(i, Pin.OUT, value=0) for i in range(2,10)]
        self.lamps = [Pin(i, Pin.OUT, value=0) for i in range(12,16)]
        self.lamps += [Pin(i, Pin.OUT, value=0) for i in range(16,22)]
        self.lamps += [Pin(i, Pin.OUT, value=0) for i in (26,27)]
    def disable(self):
        self.en(1)
    def enable(self):
        raise RuntimeError("routing locked")
    def permit(self):
        return False  # revision A hard lock, independent cutoff unverified
    def address(self, a, b):
        for i,pin in enumerate(self.addr):
            pin(((a if i<4 else b) >> (i%4)) & 1)
    def wait(self, n):
        time.sleep_ms(n)
    def cue(self, x, y):
        for lamp in self.lamps:
            lamp(0)
        for _ in range(y):
            self.lamps[x-1](1)
            time.sleep_ms(120)
            self.lamps[x-1](0)
            time.sleep_ms(100)

c = Controller(Board())
poll = select.poll()
poll.register(sys.stdin, select.POLLIN)
dog = WDT(timeout=2000)
buf = ''
try:
    while True:
        if c.active and (not c.io.permit() or time.ticks_diff(time.ticks_ms(), start) >= 400):
            c.off()
            print("OFF")
        if poll.poll(2):
            ch = sys.stdin.read(1)
            if ch == '\n':
                try:
                    c.command(buf)
                    start = time.ticks_ms()
                    print("OK", c.last)
                except Exception:
                    c.off()
                    print("ERR")
                buf = ''
            else:
                buf += ch
                if len(buf)>48:
                    c.off()
                    raise ValueError("frame")
        dog.feed()
finally:
    c.off()
