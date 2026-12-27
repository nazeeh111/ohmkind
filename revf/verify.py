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


def verify_review():
    current=(here/'reviews/product-final.txt').read_text().strip()
    first=(here/'reviews/product-first.txt').read_text().strip()
    ids=set()
    last=None
    while current:
        ensure(re.fullmatch('[a-f0-9]{64}',current) and current not in ids,'Review identifier or ancestry changed')
        packet=root/'.stackplus-review'/(current+'.zip')
        with zipfile.ZipFile(packet) as z:
            directory=json.loads(z.read('manifest.json'))
            entries=directory['files']
            paths=set()
            for row in entries:
                name=row['path']
                p=(root/name).resolve()
                ensure(root in p.parents and not Path(name).is_absolute() and name not in paths,'Invalid review path '+name)
                if not ids:ensure(digest(p)==row['sha256'],'Reviewed file changed '+name)
                paths.add(name)
            if last is not None:ensure(paths<=last,'A prior reviewed file was dropped')
            last=paths
            if not ids:
                ensure({'Ohmkind.html','Meet-Ohmkind.html','Ohmkind-Tour.html','Ohmkind-Lab.html','revf/PLAN.md','revf/PROBE-PLAN.md','revf/data/all.json','revf/RESULTS.md','revf/reviews/visual-response.md'}<=paths,'Review set incomplete')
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
    ensure(len(preview['previews'])==24,'Incomplete set of previews')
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


def release():
    verify_prior()
    pictures()
    from revf.checks.labbook import verify as check_lessons
    ensure(check_lessons()==data('labbook'),'Lab book differs')
    stamp=digest(root/'Ohmkind.html')
    package=data('all')
    ensure(package['suite']=='all' and not package['hardware'] and not package['browser'] and not package['participants'],'Unsupported validation scope')
    ensure(package['groups']==len(set(package['passed']))>=37,'Missing release checks')
    for name,h in package['bundles'].items():ensure(digest(root/name)==h,'Tested bundle differs '+name)
    session=data('session')
    ensure(len(session['refused'])==15 and session['checks'] is session['surveys'] is False,'Session proof changed')
    examples=data('examples')
    ensure(len(examples['answers'])==90 and len(examples['models'])==10 and sum(p['count'] for p in examples['traces'])==4800,'Example checks missing')
    ui=data('screens')
    ensure(ui['count']==len(ui['states'])>=121 and ui['total']>=5000 and ui['items']>=150000 and not ui['issues'] and not ui['ellipses'],'Layout coverage changed')
    typ=data('previews')['typography']
    ensure(not typ['messages'] and typ['files']==ui['count']*2 and typ['labels']>=14000,'Inconsistent typography review')
    ensure(data('contrast')['views']==typ['files'] and data('contrast')['flagged']==0,'Contrast check changed')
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

