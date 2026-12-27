"""Convert recorded, matched off/on AD2 pairs to C station contact records.
No program here routes a signal or switches excitation. This is a consumer.
"""
import argparse,json,math,statistics,re
from pathlib import Path
from revb.contact import estimate

def expect(ok,message):
    if not ok:raise ValueError(message)
def num(x):return type(x) in (float,int) and math.isfinite(x)

def address(hole):
    expect(isinstance(hole,str) and re.fullmatch('[A-E](?:[1-9]|1[0-2])',hole),'address')
    n=int(hole[1:])-1
    return [ord(hole[0])-65,n,n]

def reduce_contact(raw):
    cal=raw['calibration']
    expect(cal['mode']=='contact' and cal['hole']==raw['hole'] and cal['serial']==raw['serial'],'unmatched fixture calibration')
    expect(num(cal['residual_uv']) and 0<=cal['residual_uv']<=5,'offset not qualified')
    expect(all(raw.get(k) is True for k in ('isolation','discharged','cold','zeroChecked','pickup_ok','reference_ok')),'unverified cold specimen')
    expect(8<=len(raw['cycles'])<=256,'incomplete repeated readings')
    samples=[];last=0
    for cycle in raw['cycles']:
        readings=[]
        for name in ['off','on']:
            block=cycle[name]
            expect(block['simultaneous'] is True and block['gate']==name and block['route']==address(raw['hole']),'switching or pair metadata')
            expect(block['serial']==raw['serial'] and block['boardSeq']==raw['boardSeq'],'stale route or snapshot')
            expect(type(block['time_ns']) is int and last<block['time_ns']<=cal['expires_ns'],'unordered or expired')
            last=block['time_ns']
            a,b=block['volts']
            expect(len(a)==len(b) and 32<=len(a)<=4096 and all(num(v) and abs(v)<1.8 for v in a+b),'partial or clipped')
            expect(num(block['hz']) and block['hz']>0 and num(block['discard_s']) and block['discard_s']>=.0005,'settling metadata')
            skip=math.ceil(block['hz']*block['discard_s'])
            expect(len(a)-skip>=16,'insufficient settled samples')
            readings.append((statistics.fmean(a[skip:]),statistics.fmean(b[skip:])))
        samples.append([*readings[1],*readings[0]])
    item=dict(samples=samples,reference_ok=True,pickup_ok=True,residual_uv=cal['residual_uv'],revision=raw['revision'])
    result=estimate(item)
    expect(result[0]!='unknown','uncertain coupling, current or resistance')
    return item

def packet(raw):
    expect(raw['hole'] in raw['found'].values(),'pickup has no matching tag')
    return dict(format='BenchGuide-C-contact',boardSeq=raw['boardSeq'],boardRevision=raw['revision'],found=raw['found'],profile='contact',
                cold=True,discharged=True,isolation=True,zeroChecked=True,contacts={raw['hole']:reduce_contact(raw)})

if __name__=='__main__':
    p=argparse.ArgumentParser()
    p.add_argument('record',type=Path)
    args=p.parse_args()
    print(json.dumps(packet(json.loads(args.record.read_text())),allow_nan=False))
