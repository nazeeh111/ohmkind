#!/usr/bin/env python3
"""Offline engineering audit. No device imports, commands or hardware permissions."""
import csv
import hashlib
import itertools
import json
import math
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
MS = 1_000_000
SEQUENCE = [('dc',0,100_000,2048), ('step',0,100_000,2048)] + [
    ('tone', f, rate, n) for f,rate,n in
    [(10,1000,100),(10,1000,100),(30,2000,200),(100,10000,200),
     (300,10000,200),(1000,100000,400),(3000,100000,400),(10000,100000,400)]
]


def need(condition, message):
    if not condition:
        raise ValueError(message)


def paths():
    """Enumerate minimal off-command failures. No assumption of failure rates."""
    folder=ROOT/'revd/hardware/cutoff'
    with (folder/'pins.csv').open() as f:
        nets={(row['ref'],int(row['pad'])):row['net'] for row in csv.DictReader(f)}
    with (folder/'parts.csv').open() as f:
        parts={row['ref']:row['value'] for row in csv.DictReader(f)}
    def check(ref, connections):
        actual=[nets.get((ref,n+1)) for n in range(len(connections))]
        need(actual==connections, 'Recheck '+ref)
    check('J2',['V','LINK'])
    check('K1',['LA','SINK','MID','SRC'])
    check('K2',['LB','SINK','OUT','MID'])
    check('Q1',['G','BASE','SINK'])
    check('R10',['OUT','LIMITED'])
    need(parts['J2']=='Open interlock gap DNP' and parts['R10']=='470R 1%', 'Unexpected cutoff data')
    need(parts['K1']==parts['K2']=='AQY212EH', 'Recheck switch model')
    matrix=json.loads((ROOT/'revd/data/matrix.json').read_text())
    need(matrix['hardware_permit_implemented'] is False and matrix['production_request']=='always low',
         'Stop. The archived lockout changed.')
    # An output is conductive if forced short or if its drive path is stuck on.
    # Each independent chain uses its own hypothetical permission and sink.
    # Loss of independence is deliberately injected as a separate fault.
    def study(drivers,common=False):
        names=set(drivers)-{None}
        faults=[f'K{i+1} short' for i in range(len(drivers))]+sorted(names)
        if common:
            faults+=['common false demand','parallel feed']
        minimal=[]
        for n in range(len(faults)+1):
            for choice in itertools.combinations(faults,n):
                hit=set(choice)
                if any(set(row)<=hit for row in minimal):
                    continue
                conduct=[f'K{i+1} short' in hit or driver in hit or
                         (driver and 'common false demand' in hit) for i,driver in enumerate(drivers)]
                if 'parallel feed' in hit or all(conduct):
                    minimal.append(list(choice))
        return dict(rows=2**len(faults),minimumFailures=min(map(len,minimal)),minimalPaths=minimal)
    cases={'openLink':study([None,None]),
           'sharedDriveHypothesis':study(['shared driver','shared driver']),
           'splitDriveConcept':study(['driver A','driver B']),
           'separateDisconnectConcept':study(['driver A','driver B','source disconnect']),
           'commonCausesIncluded':study(['driver A','driver B','source disconnect'],True)}
    need([v['minimumFailures'] for v in cases.values()]==[2,1,2,3,1], 'Topology changed')
    need(cases['openLink']['minimalPaths']==[['K1 short','K2 short']], 'Unexpected isolation result')
    need(len(cases['splitDriveConcept']['minimalPaths'])==4 and
         len(cases['separateDisconnectConcept']['minimalPaths'])==8,'Incomplete independent cases')
    need([p for p in cases['commonCausesIncluded']['minimalPaths'] if len(p)==1]==
         [['common false demand'],['parallel feed']], 'Shared failures disappeared')
    return cases


def gaps(record, revision):
    """Check physical plausibility of simulated timing metadata in integer ns."""
    blocks=record['blocks']
    need(record['origin']=='simulated' and record['sequential'] is True and len(blocks)==len(SEQUENCE),
         'Not the two-channel simulation series')
    profile=record['profile']
    pair=profile['pair']
    need(len(pair)==2 and all(type(k) is int and 1<=k<=12 for k in pair) and pair[0]!=pair[1],
         'Bad pair')
    report=[]
    last=previous_enable=None
    for j,(b,(mode,f,rate,n)) in enumerate(zip(blocks,SEQUENCE)):
        z=b['route']
        need(z['open_confirmed'] is True and z['permit'] is True and z['revision']==revision,'Route evidence')
        need(z['readback']==[x-1 for x in pair] and b['pair']==pair and b['simultaneous'] is True,'Pair evidence')
        need(b['mode']==mode and b['frequency']==f and b['hz']==rate and b['range_v']==5,'SDK configuration')
        op,addr,en,before,t,after,off=[z['open_ns'],z['address_ns'],z['enable_ns'],z['before_ns'],
                                         b['time_ns'],z['after_ns'],z['off_ns']]
        need(all(type(x) is int and x>=0 for x in (op,addr,en,before,t,after,off)), 'Timestamp type')
        need(op==b['planned_start_ns'] and off==b['off_ns'] and op<addr<en<before<t<=after<off,'Time order')
        need(profile['made_ns']<=op<off<profile['expires_ns'] and b['serial']==profile['serial'],'Expired profile')
        if last is not None:
            need(op>last and op-previous_enable>=405*MS,'Next pair too early')
        need(3*MS<=en-addr<50*MS and before-en>=5*MS and off-en<185*MS,'Switching window')
        need(len(b['volts'])==2 and all(len(row)==n and all(math.isfinite(v) for v in row)
                                        for row in b['volts']),'Trace size or voltage')
        sample_ns=n*1_000_000_000//rate
        need(t-before>=sample_ns,'Samples do not fit')
        need(abs(round(b['duration_s']*1e9)-(off-op))<=2,'Wrong block length')
        report.append(dict(block=j+1,kind=mode,frequencyHz=f,samplesPerLane=n,
                           enableAfterAddressNs=en-addr,settlingNs=before-en,
                           captureNs=sample_ns,postCaptureSlackNs=t-before-sample_ns,
                           enabledNs=off-en,offToNextOpenNs=None,completionNs=t))
        if last is not None:
            report[-2]['offToNextOpenNs']=op-last
        previous_enable,last=en,off
    return report


def damaged(record, revision):
    """Challenge the metadata on every block. Never edit the source record."""
    tests=0
    for j,b in enumerate(record['blocks']):
        route=b['route']
        changes=[('open_confirmed',False),('permit',1),('readback',list(reversed(route['readback']))),
                 ('revision',revision-1),('address_ns',route['enable_ns']-3*MS+1),
                 ('before_ns',route['enable_ns']+5*MS-1),
                 ('before_ns',b['time_ns']-round(len(b['volts'][0])/b['hz']*1e9)+1),
                 ('after_ns',b['time_ns']-1)]
        def reject(item):
            candidate={**record,'blocks':list(record['blocks'])}
            candidate['blocks'][j]=item
            try:
                gaps(candidate,revision)
            except ValueError:
                return
            raise AssertionError('Inconsistent capture accepted at block '+str(j+1))
        for k,v in changes:
            reject({**b,'route':{**route,k:v}})
            tests+=1
        reject({**b,'simultaneous':False})
        reject({**b,'pair':list(reversed(b['pair']))})
        reject({**b,'volts':[b['volts'][0][:-1],b['volts'][1]]})
        late=route['enable_ns']+185*MS
        reject({**b,'off_ns':late,'duration_s':(late-route['open_ns'])/1e9,'route':{**route,'off_ns':late}})
        tests+=4
        if j:
            earliest=record['blocks'][j-1]['route']['enable_ns']+405*MS
            delta=earliest-1-route['open_ns']
            moved={k:v+delta if k.endswith('_ns') else v for k,v in route.items()}
            reject({**b,'time_ns':b['time_ns']+delta,'planned_start_ns':moved['open_ns'],
                    'off_ns':moved['off_ns'],'route':moved})
            tests+=1
    return tests


def audit():
    studies=paths()
    runs=[]
    for rev,tag in [(7,'before'),(8,'after')]:
        source='reve/data/'+tag+'-sdk.json'
        raw=(ROOT/source).read_bytes()
        record=json.loads(raw)
        rows=gaps(record,rev)
        runs.append(dict(input=source,sha256=hashlib.sha256(raw).hexdigest(),revision=rev,
                         firstToLastNs=rows[-1]['completionNs']-rows[0]['completionNs'],
                         rows=rows,rejectedMutations=damaged(record,rev)))
    data=[r for s in runs for r in s['rows']]
    minimum=lambda key:min(r[key] for r in data if r[key] is not None)
    need(sum(s['rejectedMutations'] for s in runs)==258,'Missing control')
    need(runs[0]['rows'][-1]['completionNs']<runs[1]['rows'][0]['completionNs'],'Overlap')
    return dict(hardwarePermit=False,physical=False,simulated=True,offCommand=studies,acquisitions=runs,
                minBreakNs=minimum('enableAfterAddressNs'),minSettlingNs=minimum('settlingNs'),
                minOffToOpenNs=minimum('offToNextOpenNs'),minSampleSlackNs=minimum('postCaptureSlackNs'),
                minBudgetRemainingNs=185*MS-max(r['enabledNs'] for r in data))


if __name__=='__main__':
    print(json.dumps(audit(),sort_keys=True))
