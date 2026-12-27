"""Rev D transaction specification for fault injection. Never drives pins.
The active firmware in main.py exposes lamp cues only and holds the request low.
"""
from math import isfinite

def channels(op):
    return {'scan':('scope','sense'), 'ohms':('cold','continuity'),
            'sweep':('cold','impedance'), 'clip':('cold','continuity')}[op]

class Model:
    def __init__(self,eligible):
        self.eligible=eligible
        self.fault=None;self.state='open';self.request=False
        self.last=-1000;self.time=-1;self.route=None;self.revision=None;self.events=[]
    def stop(self,why=None):
        self.request=False
        self.state='fault' if why or self.fault else 'open'
        self.fault=self.fault or why
        self.events.append((self.time,self.state,self.route,why))
        return False
    def fail(self,why):
        self.stop(why)
        raise ValueError(why)
    def advance(self,ms,rec):
        if type(ms) is not int or ms<self.time or ms<0:self.fail('invalid monotonic clock')
        self.time=ms
        if self.fault:self.fail('latched')
        dock,mode=channels(self.op)
        if not self.eligible(mode,rec,self.revision,ms/1000):self.fail('missing, stale or unsafe evidence')
        if rec.get('dock')!=dock:self.fail('wrong dock')
        required=['independent_permit','isolated_supply','inactive_disconnected','voltage_monitor','limit_verified','ad2_return_safe','usb_return_safe','no_mains']
        if self.op!='scan':required+=['sourceRemoved','reboundChecked','discharge_verified','zeroChecked']
        if self.op=='clip':required+=['split_pickup','pickups_verified']
        if not all(rec.get(k) is True for k in required):self.fail('external interlock')
        for k,lo,hi in [('bus_v',0,2),('limit_a',0,.005),('input_abs_v',0,2),('common_abs_v',0,2)]:
            v=rec.get(k)
            if type(v) not in [float,int] or not isfinite(v) or not lo<=v<=hi or k=='limit_a' and v<=0:self.fail('range or drive')
    def begin(self,op,a,b,rev,ms,rec):
        try:
            if self.state!='open':self.fail('not open')
            if op not in ['scan','ohms','sweep','clip']:self.fail('unknown operation')
            if any(type(i) is not int or not 1<=i<=12 for i in (a,b)) or a==b:self.fail('route')
            if type(rev) is not int or rev<1:self.fail('revision')
            self.op=op;self.revision=rev;self.advance(ms,rec)
            if ms-self.last<405:self.fail('dead interval')
            if rec.get('dis') is not True or rec.get('off_feedback') is not True or rec.get('window') is not False:self.fail('cannot prove open')
            self.state='address';self.route=(a-1,b-1);self.at=ms
            self.events.append((ms,self.state,self.route))
            return self.route
        except BaseException:
            self.stop('begin')
            raise
    def confirm(self,ms,rec):
        try:
            self.advance(ms,rec)
            if type(rec.get('readback')) is not tuple or len(rec['readback'])!=2 or not all(type(i) is int for i in rec['readback']) or rec['readback']!=self.route:self.fail('address readback')
            if rec.get('armed') is not True:self.fail('not armed')
            if self.state=='address':
                if not 3<=ms-self.at<50 or rec.get('dis') is not True or rec.get('off_feedback') is not True or rec.get('window') is not False:self.fail('break before make')
                self.state='settling';self.request=True;self.last=ms
            elif self.state in ['settling','sampling']:
                if not 0<=ms-self.last<185 or rec.get('dis') is not False or rec.get('window') is not True or rec.get('selected_feedback') is not True:self.fail('cutoff or feedback')
                if ms-self.last>=5:self.state='sampling'
            else:self.fail('not addressed')
            self.events.append((ms,self.state,self.route))
            return self.state=='sampling'
        except BaseException:
            self.stop('confirm')
            raise
