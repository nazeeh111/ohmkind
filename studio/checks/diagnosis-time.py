#!/usr/bin/env python3
"""Time two full replays in a fresh process per pass, preserving all prior data."""
from pathlib import Path
import hashlib
import json
import math
import runpy
import subprocess
import sys

HERE=Path(__file__).resolve().parent.parent
P=runpy.run_path(str(HERE/'checks/diagnosis.py'))
DATA=HERE/'diagnosis-runtime.json'


def check(condition):
    if not condition:
        raise ValueError('Unexpected timing study input or result')


def sha(file):
    return hashlib.sha256(file.read_bytes()).hexdigest()


def trials():
    rows=json.loads(P['DATA'].read_text())['cases']
    all_steps=[]
    for i,t in enumerate(rows):
        for j,reading in enumerate(t['steps']):
            request=P['source'](t['family']) if j==0 else {}
            request['reading']=reading['reading']
            all_steps.append((i,j,request,reading))
    check(len(rows)==56 and len(all_steps)==115)
    return all_steps


def timed(steps):
    text=''.join(json.dumps(q)+'\n' for _,_,q,_ in steps)
    worker=subprocess.run(['node',str(P['TRIAL'])],input=text,cwd=HERE.parent,
                          text=True,capture_output=True,check=True,timeout=1200)
    replies=worker.stdout.splitlines()
    check(len(replies)==len(steps))
    rows=[]
    for line,(i,j,_,prior) in zip(replies,steps):
        now=json.loads(line)
        for key in ('groups','status','next','joint','worst'):
            check(now[key]==prior[key])
        rows.append([i,j,now['ms'],now['cpuMs']])
    return rows


def summarize(history):
    result={}
    for first,title,limit in [(True,'first',1000),(False,'update',250)]:
        subset=[r for r in history if (r[1]==0)==first]
        s={'n':len(subset)}
        for key,i in [('wall',2),('cpu',3)]:
            values=sorted(r[i] for r in subset)
            check(all(math.isfinite(n) and n>=0 for n in values))
            s[key+'P50']=values[math.ceil(.5*len(values))-1]
            s[key+'P95']=values[math.ceil(.95*len(values))-1]
        result[title]=dict(s,targetMs=limit,met=s['wallP95']<limit)
    return result


def main():
    args=sys.argv[1:]
    check(args in (['--record'],['--check'],['--time']))
    steps=trials()
    headers={'program':sha(P['APP']),'trials':sha(P['DATA']),
             'reader':sha(P['TRIAL']),'columns':['caseIndex','stepIndex','wallMs','cpuMs'],
             'newDiagnoses':0,'physical':False,'participants':0}
    if args==['--check']:
        saved=json.loads(DATA.read_text())
        code=saved['program']
        check(len(code)==64 and all(c in '0123456789abcdef' for c in code))
        headers['program']=code
        check(all(saved[k]==v for k,v in headers.items()))
        history=saved['timings']
        check([[r[0],r[1]] for r in history]==[[i,j] for i,j,_,_ in steps]*2)
        check(saved['report']==summarize(history))
    else:
        check(args!=['--record'] or not DATA.exists())
        history=timed(steps)+timed(steps)
        if args==['--record']:
            P['fresh'](DATA,dict(headers,timings=history,report=summarize(history)))
    print(json.dumps(dict(headers,report=summarize(history)),separators=(',',':')))


if __name__=='__main__':
    main()
