"""Independent per-route, per-frequency complex calibrations. SI units."""
import cmath,json,math,sys
from response import solve

def z(x):
    a=complex(*x)
    if not math.isfinite(abs(a)): raise ValueError('invalid complex reading')
    return a

def calibrate(d):
    f=d['hz']
    if not (0<f<=10000) or not d['route']: raise ValueError('out of band or unknown route')
    if d['mode']=='rlc':
        # Open maps to infinity, short to zero, known resistor fixes scale.
        short,op,load=map(z,(d['short'],d['open'],d['load']))
        if min(abs(op-short),abs(load-short),abs(op-load))<1e-6: raise ValueError('degenerate calibration')
        scale=d['ohms']*(op-load)/(load-short)
        def correct(raw): return scale*(raw-short)/(op-raw)
        def read(raw):
            v=correct(raw)
            return dict(Z=[v.real,v.imag],series_R=v.real,
                        series_L=v.imag/(2*math.pi*f) if v.imag>0 else None,
                        series_C=-1/(2*math.pi*f*v.imag) if v.imag<0 else None)
    elif d['mode']=='scan':
        # Transfer of a Thevenin source through a switch into a finite input.
        h0,h1=map(z,(d['direct'],d['through_R']))
        if min(abs(h0),abs(h1),abs(h0-h1))<1e-8: raise ValueError('degenerate calibration')
        zin=d['ohms']/(h0/h1-1)
        def correct(raw): return raw*(1+d['source_R']/zin)/h0
        def read(raw):
            v=correct(raw)
            return dict(V=[v.real,v.imag],zin=[zin.real,zin.imag],phase_deg=math.degrees(cmath.phase(v)))
    else: raise ValueError('unknown calibration')
    err=abs(correct(z(d['check_raw']))/z(d['check_true'])-1)
    if not math.isfinite(err) or err>.05: raise ValueError('withheld check failed')
    return dict(mode=d['mode'],route=d['route'],hz=f,relative_error=err,values=[read(z(v)) for v in d['samples']])

if __name__=='__main__':
    print(json.dumps([calibrate(d) for d in json.load(open(sys.argv[1]))],indent=2,allow_nan=False))
