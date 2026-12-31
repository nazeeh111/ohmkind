"""Check the offline Ohmkind package before rebuilding. Reads local files only."""
import gzip
import hashlib
import json
import re
import struct
import sys
import zipfile
from pathlib import Path

here=Path(__file__).resolve().parent
root=here.parent
sys.path.insert(0,str(root))
from reve.verify import release as verify_prior
from revd.verify import digest, ensure, manifest
from revf.checks.report import report


def data(name):return json.loads((here/'data'/(name+'.json')).read_text())


def studio_updates(parent):
    """Verify the compact successor without storing the archived hardware twice."""
    ensure(parent=='edafb22a5e1ff693b73eb0d94233fcb2bc0eed55641e889caf6cceb38fe96d7d',
           'Review the full historical baseline before changing it.')
    base=(here/'reviews/design.txt').read_text().strip()
    ensure(base=='14053522b1d412a8c71cfdb182ac70d17bb4ad7e2bccc2923d4c6ecb21540a8c',
           'The complete design baseline changed.')
    current=(here/'reviews/interface.txt').read_text().strip()
    ensure(current!=base,'Missing interface review')
    wanted={'README.md','revf/verify.py'}
    for p in (root/'studio').rglob('*'):
        name=p.relative_to(root).as_posix()
        if '__pycache__' in p.parts or p.name=='.DS_Store':continue
        ensure(not p.is_symlink(),'Unexpected link '+name)
        if p.is_file():wanted.add(name)
    # A successor need only store its changed files. Verify every historic
    # copy and bind the newest reviewed version of each path to the checkout.
    latest={}
    visited=set()
    while current!=parent:
        ensure(re.fullmatch('[a-f0-9]{64}',current) and current not in visited,
               'Invalid design review identifier or cycle')
        visited.add(current)
        with zipfile.ZipFile(root/'.stackplus-review'/(current+'.zip')) as packet:
            raw=packet.read('manifest.json')
            ensure(hashlib.sha256(raw).hexdigest()==current,'Design review manifest changed')
            manifest=json.loads(raw)
            ensure(manifest['format']=='stackplus-review-v1' and manifest['files'],'Empty design review')
            seen=set()
            for i,row in enumerate(manifest['files']):
                name=row['path']
                ensure(name in wanted and name not in seen,'Unexpected or repeated review path '+name)
                ensure(hashlib.sha256(packet.read('inputs/'+str(i))).hexdigest()==row['sha256'],
                       'Review copy changed '+name)
                latest.setdefault(name,row['sha256'])
                seen.add(name)
            if current==base:ensure(manifest['parent']==parent,'Wrong design review parent')
            current=manifest['parent']
    ensure(base in visited and set(latest)==wanted,'Incomplete design review chain')
    for name,expected in latest.items():
        source=root/name
        ensure(source.resolve()==source and digest(source)==expected,'Design input changed '+name)
    ensure(data_digest()==digest(root/'docs/index.html'),'The published application differs from the reviewed program')
    return wanted


def data_digest():
    receipt=json.loads((root/'studio/results.json').read_text())
    ensure(receipt['sha256']==receipt['replay']['program'],'Different simulation program in replay')
    return receipt['sha256']


def verify_review():
    current=(here/'reviews/product-final.txt').read_text().strip()
    first=(here/'reviews/product-first.txt').read_text().strip()
    updated=studio_updates(current)
    ids=set()
    last=None
    while current:
        ensure(re.fullmatch('[a-f0-9]{64}',current) and current not in ids,'Review identifier or ancestry changed')
        packet=root/'.stackplus-review'/(current+'.zip')
        with zipfile.ZipFile(packet) as z:
            raw=z.read('manifest.json')
            ensure(hashlib.sha256(raw).hexdigest()==current,'Review manifest changed')
            directory=json.loads(raw)
            entries=directory['files']
            paths=set()
            for row in entries:
                name=row['path']
                p=(root/name).resolve()
                ensure(root in p.parents and not Path(name).is_absolute() and name not in paths,'Invalid review path '+name)
                if not ids and name not in updated:ensure(digest(p)==row['sha256'],'Reviewed file changed '+name)
                paths.add(name)
            if last is not None:ensure(paths<=last,'A prior reviewed file was dropped')
            last=paths
            if not ids:
                ensure({'Ohmkind.html','Meet-Ohmkind.html','Ohmkind-Tour.html','Ohmkind-Lab.html','Ohmkind-Trace.html','revf/receiver/SPICE-PLAN.md','revf/receiver/native/readback.json','revf/data/trace.json','revf/PLAN.md','revf/PROBE-PLAN.md','revf/data/all.json','revf/RESULTS.md','revf/reviews/visual-response.md',
                        'First-circuits.pdf','revf/reviews/followup.md','revf/study/PLAN.md','revf/receiver/PLAN.md','revf/study/first-run/results.json','revf/app/experiment.js',
                        'revf/checks/tune.py','revf/tune.cjs','revf/examples/fern-timing.json','revf/data/timing.json','revf/distribute.py','revf/checks/starter.cjs','revf/receiver/sequence/report.json','revf/receiver/sequence/first/report.json',
                        'revf/app/history.js','revf/data/inspection-history.json','revf/checks/history.cjs','revf/app/guide.js','revf/data/guides.json','revf/study/replay.json','revf/receiver/draft/record.json','revf/receiver/draft/lead/lead.kicad_pcb','revf/receiver/draft/lead/lead.kicad_sch'}<=paths,'Review set incomplete')
        ids.add(current)
        current=directory.get('parent')
    ensure(first in ids and len(ids)>=2,'No review ancestry')
    return len(ids)


def pictures():
    from revf.build import compose
    raw=compose()
    ensure(raw.encode()==(root/'Ohmkind.html').read_bytes(),'Rebuild differs from installed product')
    key='const s=createF(),byId=id=>document.getElementById(id)'
    welcome=raw.replace(key,key+"\n goF(s.e.product,'welcome')").replace('Ohmkind · Device studio','Ohmkind · Give your idea a circuit.')
    ensure(welcome.encode()==(root/'Meet-Ohmkind.html').read_bytes(),'Introduction cannot be reproduced')
    preview=data('previews')
    for k,name in [('desktopSHA256','Ohmkind.html'),('welcomeSHA256','Meet-Ohmkind.html')]:
        ensure(preview[k]==digest(root/name),'Screens were drawn from a different application')
    ensure(len(preview['previews'])==45 and {'sequence.png','sequence-review.png','sequence-review-phone.png','guides.png','guides-phone.png','guided-assembly-phone.png','guided-shadow.png','guided-repair.png','guided-finish.png','desk.png','what-if.png','what-if-phone.png','threshold.png','receiver.png','receiver-board.png','tap.png'}<=set(preview['previews']),'Incomplete set of previews')
    for file,info in preview['previews'].items():
        path=here/'preview'/file
        ensure(path.parent==here/'preview' and path.suffix=='.png' and digest(path)==info['sha256'],'Preview changed')
        ensure(tuple(info['pixels'])==struct.unpack('>II',path.read_bytes()[16:24]),'Preview dimensions changed')
        ensure(info['svg'] in preview['sources'],'Preview source missing')
    film=here/'brand'
    index=json.loads((film/'film-index.json').read_text())
    ensure(digest(film/'Ohmkind.png')==index['sha256'] and index['dimensions']==[1600,900] and index['seconds']==29,'Tour changed')
    shots=json.loads((film/'scene-index.json').read_text())
    frames=index['frames']
    ensure(len(shots)==len(frames)==251 and sum(f['ticks'] for f in frames)==696,'Tour length or coverage changed')
    ensure(all({'ticks':f['ticks'],'rgba':f['rgba']}==r for f,r in zip(shots.values(),frames)),'Tour frame mismatch')


def check_sequence(stamp):
    folder=here/'receiver/sequence'
    result=json.loads((folder/'report.json').read_text())
    ensure(result['program']==stamp and result['plan']==digest(folder.parent/'SEQUENCE-PLAN.md'),'Wrong electrical replay')
    ensure(result['passed'] and len(result['cases'])==12 and not result['errors'],'Electrical replay failed')
    ensure(result['receiverWithheld']==result['contact']==result['controls']==12,'Fault or receiver control missing')
    ensure(result['blocked']==result['repaired']==24 and result['refused']==60,'Recheck count changed')
    ensure(set(result['files'])=={'adaptive.f64le.gz','measurements.json'},'Missing solver outputs')
    for f,sha in result['files'].items():ensure(digest(folder/f)==sha,'Changed raw solve '+f)
    ensure(digest(folder/'first/report.json')==result['firstReport']=='43dc329403227bfa55f89d6d0554daf4e60991da1c423edd031d666e3cf3faec','Original failure report changed')
    for n,key in [('inputs.json.gz','observations'),('first/inputs.json.gz','initialInputs')]:
        ensure(hashlib.sha256(gzip.decompress((folder/n).read_bytes())).hexdigest()==result[key],'Incorrect inputs '+n)
    for p in result['cases'].values():
        for branch in ['large','parallel']:
            start,mid,final=p[branch]
            ensure(start['finding']=='contact' and start['step1msV'] is None and not start['accepted'],'Premature waveform')
            ensure(mid['checks']['dc'] and not mid['checks']['step'] and not mid['accepted'],'Missed slow response')
            ensure(final['accepted'] and final['trace']['from']==1 and final['trace']['to']==3,'First failure lost')


def recent(stamp):
    check_sequence(stamp)
    training=data('timing')
    search=data('timing-search')
    ensure(training['program']==stamp and training['plan']==digest(here/'TUNING-PLAN.md'),'Timing evidence from a different version')
    ensure(training['training']==digest(here/'examples/fern-sensors.csv'),'Training sequence changed')
    ensure(search['designs']==16281 and search['matching']==4 and search['selected']['passed'] and search['selected']['exact']==17,'Changed design search')
    ensure([training[q]['exact'] for q in ['original','delay','selected']]==[0,180,271] and training['selected']['withinOneTick']==425,'Held-out comparison changed')
    ensure(sum(training[k]['compiledRows'] for k in ['original','delay','selected'])==530400,'Controller replay incomplete')
    snapshots=json.loads((here/'examples/fern-timing.json').read_text())['projects']
    ensure([q['at'] for q in snapshots]==[221]*3 and all(q['csv']==(here/'examples/fern-sensors.csv').read_text() for q in snapshots),'Reopened recording changed')
    history=data('inspection-history')
    ensure(not history['physical'] and history['firstFailure']==6 and history['compared']==[7,8],'Mistaken comparison or verification')
    ensure(len(history['refused'])>=10 and len(history['noncomparable'])==10 and len(history['files'])==5,'Insufficient evidence checks')
    ensure([v['code'] for v in history['inspections']]==['contact','performance','healthy'],'Inspection history incomplete')
    ensure([v['point'] for v in history['inspections']]==['—','0.096 V','0.637 V'],'Earlier signal incorrectly inferred')
    ensure(history['inspections'][1]['results']==['Pass','Fail','Fail','Fail'] and history['inspections'][2]['results']==['Pass']*4,'Response diagnosis changed')
    ensure([v['current'] for v in history['inspections']]==[False,False,True] and history['states'][-1]['accepted'],'Lost current inspection')
    previous=data('viewport-before')
    after=data('viewport-after')
    ensure(previous['sha']=='4ca7033d08434e028286b40a4c4a9debc0add25519c504dd87dea79a5b031ac2' and after['sha']==stamp,'Viewport comparison changed')
    sizes=lambda d:[(r['width'],r['height']) for r in d['cases']]
    ensure(sizes(previous)==sizes(after) and len(set(sizes(after)))==13,'Inconsistent laptop sizes')
    for snapshot,visible in [(previous,0),(after,13)]:
        ensure(snapshot['above']==visible and sum(max(v['area'].values())<=v['height'] for v in snapshot['cases'])==visible,'Viewport comparison changed')
    small=data('short-screens')
    ensure(small['layouts']>=1698 and small['aboveFold']==1200 and small['targets']>=77000 and not small['issues'],'Laptop and tablet views')
    book=data('labbook')
    ensure(book['questions']==7 and book['choices']==17 and book['figures']==7 and book['guides']==9 and not book['browser'],'New exercises')
    lessons=data('guides')
    ensure(lessons['sha']==stamp and not lessons['browser'] and not lessons['hardware'],'Other application in guided exercise report')
    ensure(len(lessons['runs'])==45 and len(lessons['refused'])>=11 and lessons['checks']==185,'Incomplete guide checks')
    for width in (320,390,800,1024,1440):
        rows={k['id']:k['rows'] for k in lessons['runs'] if k['width']==width}
        ensure(len(rows)==9 and sum(len(m)-1 for m in rows.values())==37,'Guided step count')
        ensure(rows['shadow'][-1]['time']==790 and rows['timer'][-1]['time']==670,'Guided event changed')
        ensure(rows['placement'][-1]['pins']['R1.1']=='C5' and len(set(rows['placement'][-1]['probes']))==3,'Guided placement changed')
        ensure(rows['contact'][1]['expired'] and rows['contact'][-1]['hole']=='B5','Guided record changed')
        ensure(not rows['repair'][4]['accepted'] and rows['repair'][-1]['accepted'] and len(rows['repair'][-1]['tests'])==6,'Guided recheck changed')
    trials=data('experiments')
    ensure(trials['rawSha256']==hashlib.sha256(gzip.decompress((here/'data/experiments.json.gz').read_bytes())).hexdigest(),'Raw sample record')
    ensure(len(trials['cases'])==66 and trials['restored']==132 and trials['peak_V']<.00025 and trials['samples']==82400,'Trial signal replay')
    ensure(trials['shortest']==29 and trials['holdsChecked']>=800 and len(trials['denied'])>=20,'Hold controls')
    ensure(trials['chronology']=={'transitions':{'original':[520,670],'changed':[520,540,640,790]},'shadow':100,'shortest':160,'below':150,'tiny':20},'Illustration does not match experiment')
    ensure(not trials['hardware'] and not trials['browser'] and len(json.loads((here/'examples/fern-shadow.json').read_text())['projects'])==2,'Opening the pair')
    tools=data('tools')
    ensure(len(tools['cli'])>=30 and len(tools['stdio'])>=27 and len(tools['denied'])>=15 and tools['modelCalls']==0 and not tools['hardware'],'Tool checks')
    from revf.study.grade import score
    second=here/'study/first-run'
    report=score(second)
    ensure(report==json.loads((second/'results.json').read_text()) and report['first_program'] and report['passed'],'Study changed')
    ensure(report['dc_blind']==12 and report['contact_localized']==12 and not report['errors'],'Location or hidden failures')
    ensure(len(report['controls'])==18 and all(q['decision'] in ['stale','unknown','withheld'] for q in report['controls']),'Inconclusive controls')
    replay=json.loads((here/'study/replay.json').read_text())
    rerun=replay['result']
    ensure(replay['current']==rerun['bundle']==stamp and replay['original']==report['bundle'] and not rerun['first_program'],'Incorrect replay program')
    ensure(replay['sameVerdicts']==len(replay['times_ms'])==114 and replay['sameRepairHistories']==84,'Replay coverage')
    ensure(rerun['interventions']==report['interventions'] and rerun['controls']==report['controls'] and not rerun['errors'],'Replay classifications')
    for path in ('blind/observations.json.gz','scoring/followups.json.gz','scoring/key.json','scoring/rechecks.json'):
        ensure(rerun['digests'][path]==report['digests'][path],'Changed observations or attempts')
    # These imports contain only project code and read the packaged evidence.
    receiver=here/'receiver'
    sys.path.insert(0,str(receiver))
    from boards_lead import check_saved
    check_saved(receiver/'draft')
    from readback import audit as audit_spice
    cross=audit_spice(receiver/'native')
    ensure(cross['frequency']['with_skew']==24576 and cross['samples']==2130720 and cross['waveforms']==41,'Independent SPICE coverage changed')
    graph=data('trace')
    ensure(graph['sha256']==digest(root/'Ohmkind-Trace.html') and graph['plotted']==2220 and graph['csvRows']==75 and not graph['issues'],'Trace worksheet changed')
    read=lambda name:json.loads((receiver/(name+'.json')).read_text())
    evidence=read('summary')
    ensure(evidence['raw_sha256']==hashlib.sha256(gzip.decompress((receiver/'responses.json.gz').read_bytes())).hexdigest(),'Receiver response data changed')
    ensure(evidence['ac']==24576 and evidence['independent']==2688 and evidence['stepCases']==32 and not evidence['hardware'] and not evidence['authorizes'],'Receiver study coverage')
    ensure(evidence['worst']['crosscheck']<1e-8 and evidence['worst']['raw_deg']<4.5 and evidence['worst']['dc_mv']<20 and evidence['max_aligned']<.05 and evidence['early_overshoot']<.05,'Receiver model margins')
    trap=evidence['witness']
    ensure(abs(trap['node_deg'])>5>abs(trap['raw_deg']) and trap['admitted'] is False,'Cancellation example')
    need=read('display')
    ensure(need['comparisons']==168 and len(need['rows'])==21 and need['matching_copper_steps']==5858 and need['max_abs_numerical_error']<1e-8,'Display or copper changed')
    ensure(all(not q['hardware'] and not q['permit'] for q in need['rows']) and any(q['reason']=='masked' for q in need['rows']),'Unexpected authorization')
    check=read('netlist')
    ensure(digest(receiver/'lead-ac.cir')==check['ac_sha256'] and abs(check['wrong_33pf_deg'])>5 and check['max_complex_error']<1e-8 and not check['external_spice'],'AC deck changed')


def release():
    verify_prior()
    pictures()
    from revf.checks.labbook import verify as check_lessons
    ensure(check_lessons()==data('labbook'),'Lab book differs')
    stamp=digest(root/'Ohmkind.html')
    recent(stamp)
    package=data('all')
    ensure(package['suite']=='all' and not package['hardware'] and not package['browser'] and not package['participants'],'Unsupported validation scope')
    ensure(package['groups']==len(set(package['passed']))>=55,'Missing release checks')
    for name,h in package['bundles'].items():ensure(digest(root/name)==h,'Tested bundle differs '+name)
    session=data('session')
    ensure(len(session['refused'])==15 and session['checks'] is session['surveys'] is False,'Session proof changed')
    examples=data('examples')
    ensure(len(examples['answers'])==90 and len(examples['models'])==10 and sum(p['count'] for p in examples['traces'])==4800,'Example checks missing')
    ui=data('screens')
    ensure(ui['count']==len(ui['states'])>=190 and ui['total']>=5000 and ui['items']>=150000 and not ui['issues'] and not ui['ellipses'],'Layout coverage changed')
    typ=data('previews')['typography']
    ensure(not typ['messages'] and typ['files']==ui['count']*2 and typ['labels']>=23000,'Inconsistent typography review')
    ensure(data('contrast')['views']==typ['files'] and data('contrast')['flagged']==0 and data('contrast')['disks']>=90 and data('contrast')['controls']==4,'Contrast check changed')
    frames=data('frames')
    ensure(len(frames['adjacent'])==137 and len(frames['runs'])==8 and frames['ticks']>0,'Animation tests missing')
    engine=data('engineering')
    ensure(len(engine['examples'])==8 and engine['goals']==448 and len(engine['refused'])==13 and len(engine['cards'])==11,'Engineering coverage')
    ensure(engine['peakVoltError']<.00025 and engine['voltageSamples']==17160 and engine['controllerRows']==78416 and engine['decisionMismatches']==0,'Simulation disagreement')
    ensure(data('replayed-cases')['exportRows']==85050 and data('replayed-cases')['failures']==34,'Individual replay incomplete')
    native=data('kicad')
    ensure(len(native['controls'])==4 and len(native['checked'])==11,'Missing native controls')
    for name,q in native['checked'].items():
        folder=here/'data/kicad'/name
        ensure(len(q['files'])==9 and not any(q[key] for key in ['drc','erc','parity','unconnected']),'Native result changed')
        for f in ['erc.json','drc.json','cross.xml','input-card.svg']:ensure((folder/f).stat().st_size>60,'Missing KiCad record')
        if name in ('fern','path'):
            with zipfile.ZipFile(here/'examples'/(name+'-review.zip')) as docs:
                ensure(all(hashlib.sha256(docs.read(k)).hexdigest()==h for k,h in q['files'].items()),'Example differs from the native readback')
    instruments=data('probe')
    ensure(instruments['hardware'] is False and instruments['grid']['points']==896 and instruments['grid']['worst']<1e-8,'Receiver model disagreement')
    ensure(instruments['series']==672 and instruments['decisions']=={'admitted':648,'refused':24} and len(instruments['refusedControls'])==17,'Receiver control coverage')
    ensure(instruments['edgeCase']['absolute_deg']>5>instruments['edgeCase']['relative_deg'] and instruments['legacyRefused'],'The previous receiver limit must stay visible')
    cases=json.loads(gzip.decompress((here/'data/probe-raw.json.gz').read_bytes()))
    ensure(len(cases['synthetic'])==672 and sum(len(row['rows']) for row in cases['study']['groups'])==896,'Probe samples missing')
    trials=data('inherited/all')
    ensure(len(trials['passed'])>=37 and trials['source']['Ohmkind.html']==stamp,'Inherited suite changed')
    for path,key in trials['source'].items():ensure(digest(root/path)==key,'Changed inherited fixture '+path)
    for path,key in data('inherited/build').items():
        p=root/'Ohmkind.html' if path=='../../Ohmkind.html' else root/'revd/data'/path if path.endswith('.gz') else here/'data/inherited'/path
        ensure(digest(p)==key,'Changed score input '+path)
    summary=data('inherited/summary')
    score=summary['all']
    ensure(score['correct']==score['n']==144 and score['false_alarms']==score['missed_shorts']==score['misses']==0,'Changed diagnosis or missed a supply short')
    ensure(summary['verified']==summary['interventions']==126 and summary['dc_blind']==18,'Recheck coverage changed')
    ensure(all(t['correct']==t['n']==28 for t in summary['rlc'].values()),'RLC classification or ambiguity regression')
    ensure(len(data('inherited/repair-log'))==126,'Missing follow-up records')
    ensure((here/'RESULTS.md').read_text()==report(),'Report differs from run')
    ensure(verify_review()>=2,'Missing release review')
    print('Ohmkind verified. Program, earlier releases, illustrations, board evidence, tour, tests, review files and report agree.')


if __name__=='__main__':
    if (root/'SHA256SUMS.txt').exists():print(manifest(),'issued files match.')
    release()

