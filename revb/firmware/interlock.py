"""MicroPython route transaction. Supply only a locked HAL on a physical board."""
class Gate:
    def __init__(self,pins):
        self.io=pins
        self.seq=-1
        self.off()
    def off(self):
        self.io.request(False)
        self.live=None
    def trip(self):
        self.off()
        raise ValueError('cutoff or route feedback')
    def route(self,seq,a,b):
        self.off()
        if any(type(v)!=int for v in (seq,a,b)) or seq<=self.seq or a==b or not (1<=a<=12 and 1<=b<=12):
            self.trip()
        self.seq=seq
        try:
            self.io.sleep(3)
            if self.io.window() or not self.io.disabled() or not self.io.armed():self.trip()
            self.io.select(a-1,b-1)
            self.io.sleep(3)
            if self.io.window() or not self.io.disabled() or not self.io.armed():self.trip()
            self.start=self.io.now()
            self.io.request(True)
            self.io.sleep(3)
            self.live=(a,b)
            self.confirm(a,b)
        except BaseException:
            self.off()
            raise
    def confirm(self,a,b):
        try:
            if (self.live!=(a,b) or not self.io.window() or not self.io.armed() or self.io.disabled() or
                not 0<=self.io.age(self.start)<235):self.trip()
        except BaseException:
            self.off()
            raise
