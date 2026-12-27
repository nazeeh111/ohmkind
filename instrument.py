"""WaveForms two-channel input only. No device selection by wildcard and no drive API."""
from ctypes import CDLL,c_int,c_double,c_byte,byref,create_string_buffer
import sys,time,json,math,cmath
from safety import pairs

def library():
    return CDLL({'darwin':'/Library/Frameworks/dwf.framework/dwf','win32':'dwf.dll'}.get(sys.platform,'libdwf.so'))

def checked(fn,*args):
    if not fn(*args): raise OSError(fn.__name__+' failed')

def devices(d):
    count=c_int()
    checked(d.FDwfEnum,0,byref(count))
    result={}
    for i in range(count.value):
        sn=create_string_buffer(64); name=create_string_buffer(64)
        checked(d.FDwfEnumSN,i,sn);checked(d.FDwfEnumDeviceName,i,name)
        if name.value.decode()=='Analog Discovery 2': result[sn.value.decode()]=i
    return result

def acquire(d,h,rate=100000.,count=2048):
    if not 128<=count<=4096 or not 1000<=rate<=1e6: raise ValueError('capture bounds')
    checked(d.FDwfAnalogInReset,h)
    for k in range(2):
        checked(d.FDwfAnalogInChannelEnableSet,h,k,1)
        checked(d.FDwfAnalogInChannelRangeSet,h,k,c_double(5.0))
    checked(d.FDwfAnalogInFrequencySet,h,c_double(rate))
    checked(d.FDwfAnalogInBufferSizeSet,h,count)
    actual=c_double()
    checked(d.FDwfAnalogInFrequencyGet,h,byref(actual))
    time.sleep(.05)
    checked(d.FDwfAnalogInConfigure,h,1,1)
    deadline=time.monotonic()+1
    state=c_byte()
    while True:
        checked(d.FDwfAnalogInStatus,h,1,byref(state))
        if state.value==2: break
        if time.monotonic()>deadline: raise TimeoutError('acquisition')
        time.sleep(.002)
    n=c_int()
    checked(d.FDwfAnalogInStatusSamplesValid,h,byref(n))
    if n.value!=count: raise ValueError('partial acquisition')
    if not math.isfinite(actual.value) or actual.value<=0: raise ValueError('invalid readback rate')
    channels=[]
    for k in range(2):
        buf=(c_double*count)()
        checked(d.FDwfAnalogInStatusData,h,k,buf,count)
        if any(not math.isfinite(x) or abs(x)>=2.4 for x in buf): raise ValueError('range or clipping')
        channels.append(list(buf))
    return dict(hz=actual.value,volts=channels,simultaneous=True,time_ns=time.time_ns())

def scan(router,read,strips):
    """Transport-injected sequencer. Rev A ships without a live router."""
    result=[]
    for a,b in pairs(strips):
        try:
            router.off()
            router.pair(a,b)
            time.sleep(.005)
            router.confirm(a,b)
            block=read()
            router.confirm(a,b)
            result.append(dict(strips=[a,b],block=block))
        finally:
            router.off()
    return dict(sequential=True,blocks=result)

def capture(serial):
    d=library()
    i=devices(d)[serial]
    h=c_int()
    checked(d.FDwfDeviceOpen,i,byref(h))
    if h.value<=0: raise OSError('open failed')
    try: return acquire(d,h)
    finally: d.FDwfDeviceClose(h)

def main():
    if len(sys.argv)==1: print(list(devices(library())))
    elif len(sys.argv)==3 and sys.argv[1]=='--isolated-bench-input':
        print(json.dumps(capture(sys.argv[2])))
    else: raise SystemExit('use no arguments for discovery or --isolated-bench-input SERIAL')

if __name__=='__main__':
    try: main()
    except (OSError,KeyError,ValueError) as exc: raise SystemExit('Capture blocked. Check WaveForms SDK and serial number. '+str(exc))
