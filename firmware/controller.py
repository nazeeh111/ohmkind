"""MicroPython-compatible receive-only controller. No path to a source relay."""
class Controller:
    def __init__(self, io):
        self.io = io
        self.off()
        self.last = -1

    def off(self):
        self.io.disable()
        self.active = False

    def check(self):
        if not self.io.permit():
            self.off()
            raise ValueError("interlock open")

    def command(self, line):
        self.off()
        try:
            op, seq, x, y = line.split()
            seq, x, y = int(seq), int(x), int(y)
            if seq <= self.last:
                raise ValueError("stale")
            self.last = seq
            if op == 'OFF':
                return
            if op == 'CUE' and 1 <= x <= 12 and 1 <= y <= 5:
                self.io.cue(x, y)
                return
            if op != 'PAIR' or x == y or not (1 <= x <= 12 and 1 <= y <= 12):
                raise ValueError("invalid")
            self.check()
            self.io.wait(2)
            self.io.address(x-1, y-1)
            self.io.wait(2)
            self.check()
            self.io.enable()
            self.active = True
            self.check()
        except Exception:
            self.off()
            raise
