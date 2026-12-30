#!/usr/bin/env python3
"""Replay the actual sealed SDK simulations through the new offline command."""
import copy
import hashlib
import json
from pathlib import Path
import subprocess
import sys
import tempfile
import xml.etree.ElementTree as ET

ROOT=Path(__file__).resolve().parents[2]
sys.path.insert(0,str(ROOT))
from studio import recheck

RECORDS=ROOT/'reve/data'
BASE=[(RECORDS/(tag+'-inspection.json'),RECORDS/(tag+'-sdk.json')) for tag in ('before','after')]


def require(ok,message='Offline comparison changed'):
    if not ok:
        raise ValueError(message)


def check_page(page,v):
    require(page==recheck.sheet(v))
    require(page.startswith('<!DOCTYPE html>') and page.rstrip().endswith('</html>'))
    require('Hardware unverified' in page and 'Simulated recording' in page)
    require('Response back in range' in page if v['ok'] else 'Repair unconfirmed' in page)
    require('SN-DEMO' not in page and '<script' not in page and 'src=' not in page and 'href=' not in page)
    require(page.count('<th scope="row">')==64)
    root=ET.fromstring(page[page.index('<svg '):page.index('</svg>')+6])
    ns='{http://www.w3.org/2000/svg}'
    require(root.get('role')=='img' and root[0].tag==ns+'title' and root[1].tag==ns+'desc')
    points=[c.get('points').split() for c in root.findall(ns+'polyline')]
    require(len(points)==2 and all(len(p)==12 for p in points))
    data=copy.deepcopy(v)
    data['plannedDeck']=data['before']['observedDeck']=data['before']['channels']='<secret>'
    require(recheck.sheet(data)==page)


def run(out):
    args=[sys.executable,'-B','studio/recheck.py','--before',*BASE[0],'--after',*BASE[1],'--save',out,'--json']
    path=out.parent/'review.html'
    args.extend(['--report',path])
    p=subprocess.run(args,cwd=ROOT,stdin=subprocess.DEVNULL,text=True,capture_output=True,timeout=900)
    require(p.returncode==0,p.stderr[:240])
    v=json.loads(p.stdout)
    check_page(path.read_text(),v)
    require(v['projectSHA256']==hashlib.sha256(out.read_bytes()).hexdigest())
    require(v['readback'] and v['ok'] and not v['hardwarePermit'] and not v['hardwareVerified'])
    require(v['repeated']==['structure','identity','dc','step','db','phase'])
    a,b=v['before'],v['after']
    require(a['response']=='outside' and b['response']=='inside')
    require([g['ref'] for g in a['conditional']['candidates']]==['R1','C1'])
    require(a['samples']['dc']==b['samples']['dc'])
    require(a['samples']['step'][19]<.1 and b['samples']['step'][19]>.6)
    require([a['checks'][k]['outside'] for k in ['dc','step','db','phase']]==[0,59,7,5])
    require(all(q['pass'] for q in b['checks'].values()))
    for side in (a,b):
        rows=side['sequentialBlocks']
        require(len(rows)==10 and all(q['sampledTogether'] for q in rows))
        require([q['frequency'] for q in rows][2:]==[10,10,30,100,300,1000,3000,10000])
        require(side['connected'] and side['occupied']==side['goodContacts']==6 and side['identified']==3)
    digest=hashlib.sha256(out.read_bytes()).hexdigest()
    blocked=subprocess.run(args,cwd=ROOT,stdin=subprocess.DEVNULL,capture_output=True,timeout=900)
    require(blocked.returncode==3 and not blocked.stdout)
    check_page(path.read_text(),v)
    require(hashlib.sha256(out.read_bytes()).hexdigest()==digest)
    return v


def test():
    with tempfile.TemporaryDirectory(prefix='bg-pair-') as folder:
        folder=Path(folder)
        report=run(folder/'pair.json')
        def reject(operation):
            try:
                operation()
            except (ValueError,TypeError,AssertionError,KeyError):
                return 1
            raise ValueError('Accepted a damaged capture')
        count=0
        record=json.loads(BASE[0][1].read_text())
        for change in [
            lambda q:q.update(sequential=False),
            lambda q:q['blocks'][0].update(simultaneous=False),
            lambda q:q['blocks'][4].update(frequency=60),
            lambda q:q['blocks'][5].update(pair=[True,7]),
            lambda q:q['blocks'][9]['volts'][1].pop(),
            lambda q:q['blocks'][9]['volts'][1].__setitem__(1,float('inf')),
            lambda q:q['blocks'][9]['volts'][0].__setitem__(0,True),
            lambda q:q['blocks'][2].update(duration_s=-.2),
            lambda q:q['blocks'].pop(3)
        ]:
            copy0=copy.deepcopy(record)
            change(copy0)
            count+=reject(lambda:recheck.clock(copy0))
        f=folder/'invalid.json'
        for content in ['{"revision":7,"revision":7}', '{"v":1e430}', '{"v":NaN}', 'null']:
            f.write_text(content)
            count+=reject(lambda:recheck.read(f))
        link=folder/'link'
        link.symlink_to(f)
        count+=reject(lambda:recheck.read(link))
        count+=reject(lambda:recheck.workflow([BASE[0],BASE[0]]))
        count+=reject(lambda:recheck.workflow([(BASE[0][0],BASE[1][1]),BASE[1]]))
        # New acquisition and correct times alone must not count as a fix.
        # Controlled mutation of a COPY of the synthetic after record.
        # Preserve its independent revision and timing. Give its output
        # the same slow response as the prior simulated hardware instead.
        station=json.loads(BASE[1][0].read_text())
        raw=json.loads(BASE[1][1].read_text())
        require(raw['origin']==record['origin']=='simulated')
        for old,new in zip(record['blocks'],raw['blocks']):
            require(old['mode']==new['mode'] and old['frequency']==new['frequency'])
            new['volts']=old['volts']
        left,right=folder/'observed.json',folder/'untouched.json'
        left.write_text(json.dumps(station,allow_nan=False))
        right.write_text(json.dumps(raw,allow_nan=False))
        unresolved,_=recheck.workflow([BASE[0],(left,right)])
        require(not unresolved['ok'] and unresolved['after']['response']=='outside')
        require(unresolved['readback'])
        check_page(recheck.sheet(unresolved),unresolved)
    rows=[report[k] for k in ['before','after']]
    return {'recordings':len(rows),'pairedBlocks':sum(len(z['sequentialBlocks']) for z in rows),
            'toneFits':sum(2 for z in rows for t in z['sequentialBlocks'] if t['mode']=='tone'),
            'badInputsRejected':count,'outsideBefore':[q['outside'] for q in rows[0]['checks'].values()],
            'outsideAfter':[q['outside'] for q in rows[1]['checks'].values()],
            'untouchedAccepted':unresolved['ok'],'reopened':report['readback'],'preservesOutput':True,
            'maxGainDifferenceDb':max(s['maxFitDifferenceDb'] for s in rows),
            'maxPhaseDifferenceDegrees':max(s['maxFitDifferenceDeg'] for s in rows),
            'hardwarePermit':False,'physical':False}


if __name__=='__main__':
    print(json.dumps(test(),allow_nan=False))
