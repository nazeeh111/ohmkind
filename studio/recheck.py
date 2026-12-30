#!/usr/bin/env python3
"""Recheck two saved WaveForms SDK captures against their board inspections.

This command is strictly offline. There is no connection to the SDK, USB,
switches or firmware. The retained converter validates recorded input only.
"""
import argparse
import cmath
import hashlib
import json
import math
import os
from pathlib import Path
import stat
import subprocess
import sys

HERE=Path(__file__).resolve().parent
ROOT=HERE.parent
sys.path.insert(0,str(ROOT))
from revd.receiver import convert, SEQUENCE
from studio.inspection_report import sheet

MAX_BYTES=8_000_000


def require(ok,message):
    if not ok:
        raise ValueError(message)


def unique(pairs):
    data={}
    for key,value in pairs:
        require(key not in data,'Duplicate field in an input record')
        data[key]=value
    return data


def bounded(token):
    value=float(token)
    require(math.isfinite(value),'Nonfinite number in a recording')
    return value


def read(path):
    # Never open a socket, FIFO or a device as a measurement file.
    require(stat.S_ISREG(path.lstat().st_mode),'Choose regular, local recording files')
    flags=os.O_RDONLY|getattr(os,'O_NOFOLLOW',0)|getattr(os,'O_NONBLOCK',0)
    with os.fdopen(os.open(path,flags),'rb') as f:
        require(stat.S_ISREG(os.fstat(f.fileno()).st_mode),'Expected a recording file')
        data=f.read(MAX_BYTES+1)
    require(0<len(data)<=MAX_BYTES,'Choose a nonempty record no larger than 8 MB')
    obj=json.loads(data.decode('utf-8-sig'),object_pairs_hook=unique,parse_constant=bounded,parse_float=bounded)
    require(type(obj) is dict,'Expected a JSON object')
    return obj,hashlib.sha256(data).hexdigest()


def clock(record):
    blocks=record['blocks']
    require(record['sequential'] is True and len(blocks)==len(SEQUENCE),'A full timed sequence is required')
    for step,(mode,hz) in zip(blocks,SEQUENCE):
        require(step['mode']==mode and step['frequency']==hz and step['simultaneous'] is True,
                'Expected one simultaneous pair per block, in sequence')
        require(type(step['hz']) in (float,int) and math.isfinite(step['hz']) and step['hz']>0,
                'Invalid sample rate')
        require(type(step['pair']) is list and len(step['pair'])==2 and
                all(type(i) is int for i in step['pair']),'Invalid channel identifiers')
        require(type(step['frequency']) in (int,float) and type(step['duration_s']) in (int,float)
                and 0<step['duration_s']<.185,'Check block frequency and duration')
        a,b=step['volts']
        require(all(type(c) is list and 48<=len(c)<=16384 and
                    all(type(y) in (float,int) and math.isfinite(y) and abs(y)<=5 for y in c) for c in [a,b])
                and len(a)==len(b),'Expected paired channels of finite, in-range voltages')
    return blocks[0]['planned_start_ns'],blocks[-1]['off_ns']


def fit(signal,freq,hz):
    """Independent three-parameter fit at the specified block frequency."""
    n=len(signal)
    omega=2*math.pi*freq/hz
    u=[math.cos(i*omega) for i in range(n)]
    v=[-math.sin(i*omega) for i in range(n)]
    def dot(a,b):
        return math.fsum(x*y for x,y in zip(a,b))
    def centered(row):
        m=math.fsum(row)/len(row)
        return [x-m for x in row]
    a,b,y=map(centered,(u,v,signal))
    ca=dot(a,a)
    require(ca>0,'No cosine reference')
    cross=dot(a,b)/ca
    t=[q-cross*p for p,q in zip(a,b)]
    length=dot(t,t)
    require(length>n*.01,'Too few distinct phases')
    imag=dot(t,y)/length
    real=dot(a,y)/ca-cross*imag
    residual=[z-real*p-imag*q for p,q,z in zip(a,b,y)]
    return complex(real,imag),math.sqrt(dot(residual,residual)/n)


def audit(converted,record):
    # The converter checked each load, reference, downstream standard,
    # timing witness, routing gap, revision, pair and sample count first.
    blocks=record['blocks']
    samples=converted['raw']['capture']['samples']
    lanes=record['profile']['lanes']
    tones={}
    report=[]
    for j,b in enumerate(blocks):
        route=b['route']
        row={'block':j+1,'mode':b['mode'],'frequency':b['frequency'],'rate':b['hz'],
             'samplesPerChannel':len(b['volts'][0]),'pair':b['pair'],
             'sampledTogether':True,'completionNs':str(b['time_ns']),
             'openToEnableUs':(route['enable_ns']-route['open_ns'])/1000,
             'enableToReadUs':(route['before_ns']-route['enable_ns'])/1000}
        if b['mode']=='tone':
            hz=b['frequency']
            z=[];residual=[]
            for signal,lane in zip(b['volts'],lanes):
                ph,rms=fit(signal,hz,b['hz'])
                calibration=complex(*lane['response'][str(int(hz))]['direct'])
                z.append(ph/calibration)
                residual.append(rms)
            ratio=z[1]/z[0]
            tones.setdefault(hz,[]).append(ratio)
            row.update(cycles=len(b['volts'][0])*hz/b['hz'],amplitudeV=[abs(x) for x in z],
                       residualRmsV=residual,db=20*math.log10(abs(ratio)),phaseDeg=math.degrees(cmath.phase(ratio)))
        report.append(row)
    max_gain=max_angle=0
    require(len(tones)==7 and len(tones[10])==2,'Expected both short 10 Hz blocks')
    for i,group in enumerate(tones.values()):
        # Average complex ratios, never angles in degrees across a wrap.
        z=sum(group)/len(group)
        db=20*math.log10(abs(z))
        angle=math.degrees(cmath.phase(z))
        max_gain=max(max_gain,abs(db-samples['db'][i]))
        max_angle=max(max_angle,abs((angle-samples['phase'][i]+180)%360-180))
    require(max_gain<=1e-6 and max_angle<=1e-5,'The independent tone fit disagreed with conversion')
    return {'sequentialBlocks':report,'maxFitDifferenceDb':max_gain,'maxFitDifferenceDeg':max_angle}


def workflow(paths):
    pairs=[];audits=[];previous=None
    for inspection,capture in paths:
        state,sha_state=read(inspection)
        raw,sha_raw=read(capture)
        start,end=clock(raw)
        p=raw['profile']
        if previous:
            station,record,last=previous
            require(state['raw']['revision']>station['raw']['revision'],'The second revision must be newer')
            require(p['serial']==record['profile']['serial'] and state['raw']['fixture']==station['raw']['fixture'],
                    'Different fixture or instrument')
            require(raw['origin']==record['origin'],'Do not combine different origins')
            require(start>last,'Replayed or overlapping acquisitions')
        require('capture' not in state['raw'] or state['raw']['capture'] is None,'Choose an inspection before conversion')
        # The retained converter can time out while its read-only Node
        # helper starts. Retry that local calculation once on the same
        # in-memory inputs. No device call or output creation occurs here.
        try:
            survey=convert(state,raw)
        except subprocess.TimeoutExpired:
            survey=convert(state,raw)
        report=audit(survey,raw)
        report['inspectionSHA256']=sha_state
        report['recordSHA256']=sha_raw
        pairs.append(survey);audits.append(report)
        previous=(state,raw,end)
    q=subprocess.run(['node',str(HERE/'recheck.cjs')],cwd=ROOT,capture_output=True,text=True,
                     input=json.dumps(pairs,allow_nan=False),timeout=600)
    require(q.returncode==0,q.stderr.strip()[:250] or 'The app declined one of the surveys')
    status=json.loads(q.stdout)
    payload=status.pop('project').encode('utf-8')
    require(0<len(payload)<=MAX_BYTES,'Project is too large to open in the app')
    for side,a in zip(('before','after'),audits):
        status[side].update(a)
    status.update(format='BenchGuide-session-recheck-1',hardwarePermit=False,hardwareVerified=False,
                  participants=0,offline=True,projectSHA256=hashlib.sha256(payload).hexdigest())
    return status,payload


def describe(report):
    lines=['Offline record comparison · '+report['before']['origin']]
    for name in ('before','after'):
        row=report[name]
        labels={'dc':'DC','db':'gain','phase':'phase','step':'step'}
        failures=[labels[k] for k,metric in row['checks'].items() if not metric['pass']]
        lines.append('Revision '+str(row['revision'])+' · '+str(row['occupied'])+' occupied · '+
                     str(row['goodContacts'])+' contacts · '+str(row['identified'])+' identified · '+
                     (', '.join(failures)+' outside limits' if failures else 'four response checks inside limits'))
        if row['conditional'] and failures:
            labels=[p['ref'] or 'normal variation' for p in row['conditional']['candidates']]
            lines.append('Possible single-part explanations · '+(', '.join(labels) or 'none'))
    lines.append('10 sequential blocks per revision · two channels together in each block')
    lines.append('Repeated checks · '+', '.join(report['repeated']))
    lines.append('Repair recheck '+('passed in the supplied records' if report['ok'] else 'withheld'))
    lines.append('No hardware verification, instrument access or permission to energize.')
    return '\n'.join(lines)


def main():
    opts=argparse.ArgumentParser(description=__doc__)
    for name in ('before','after'):
        opts.add_argument('--'+name,nargs=2,required=True,metavar=('INSPECTION','SDK'),type=Path)
    opts.add_argument('--save',type=Path,metavar='NEW_PROJECT')
    opts.add_argument('--report',type=Path,metavar='NEW_HTML',help='Create a self-contained inspection sheet without file paths, netlists or device identifiers.')
    opts.add_argument('--json',action='store_true')
    args=opts.parse_args()
    try:
        paths=[p for p in [args.save,args.report] if p is not None]
        require(not args.report or args.report.suffix.lower()=='.html','Use a new .html file for the report')
        require(len({path.resolve() for path in paths})==len(paths),'Use different paths for project and report')
        for path in paths:
            require(path.parent.is_dir() and not path.exists() and not path.is_symlink(),'Choose a new output path')
        report,project=workflow([args.before,args.after])
        # Render only after re-opening the actual project. Do not send or
        # publish local circuit or capture information from this command.
        page=sheet(report).encode('utf-8') if args.report else None
        for path in paths:
            content=project if path==args.save else page
            with open(path,'xb',opener=lambda name,flags: os.open(name,flags,0o600)) as f:
                f.write(content)
            require(path.read_bytes()==content,'Output readback failed')
        print(json.dumps(report,allow_nan=False,separators=(',',':')) if args.json else describe(report))
        return 0 if report['ok'] else 1
    except (ValueError,OSError,RuntimeError,KeyError,EOFError,IndexError,AssertionError,AttributeError,OverflowError,
            ZeroDivisionError,TypeError,RecursionError,subprocess.SubprocessError) as e:
        print('Cannot recheck these records. '+str(e).replace('\n',' ')[:270],file=sys.stderr)
        return 3


if __name__=='__main__':
    sys.exit(main())
