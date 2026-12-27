"""Two independently acquired mock SDK runs. Device calls are injected into a test double.
A hidden dynamic fault changes only the simulated waveform plant. Its markings, the contact
inspection and the station are never rewritten to force the diagnosis.
"""
import copy
import json
import sys
from pathlib import Path
from unittest.mock import patch

here = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(here.parent))
from revd.checks.receiver import setup_test, scene, make_profile
from revd.receiver import TimedInput, collect, convert
from revb.capture import session


def simulate(revision, start, factor):
    src = scene('passive', 'healthy', 41, revision)
    src = dict(title='Filter response · SDK simulation', out='out', source=src['source'], raw=src['raw'])
    bodies = {v['ref']: v for v in src['raw']['bodies']}
    pair = [int(bodies[k]['ends'][0][1:]) for k in ('V1','C1')]
    clock, bus, adc, link = setup_test()
    clock.sleep(start)
    bus.revision = revision
    adc.dut = copy.deepcopy(src['raw'])
    cap = next(x for x in adc.dut['bodies'] if x['ref'] == 'C1')
    cap['value'] *= factor
    profile = make_profile(src,pair,clock)
    with patch('revb.capture.time',clock), patch('revd.receiver.time',clock), session('SN-DEMO',adc) as base:
        rec = collect(src,TimedInput(base.d,base.h,base.serial),link,adc.witness,profile)
    assert adc.closed and bus.active is None and len(bus.starts)==10
    assert adc.history.count('StatusData') == 20
    survey = convert(src,rec)
    return src,rec,survey


def main(record=False):
    # Camera-frame and SDK clocks have distinct epochs. Only compare times in one domain.
    results = []
    for rev,start,factor,tag in [(7,0.,10.,'before'),(8,5.,1.,'after')]:
        station,raw,survey = simulate(rev,start,factor)
        for name,item in [('data/'+tag+'-inspection',station),('data/'+tag+'-sdk',raw),('examples/'+tag,survey)]:
            path = here/(name+'.json')
            if record:
                path.write_text(json.dumps(item,ensure_ascii=False,allow_nan=False,separators=(',',':'))+'\n')
            else:
                assert json.loads(path.read_text()) == item, name+' differs from the simulated recording'
        results.append(survey)
    a,b = [r['raw']['capture'] for r in results]
    assert int(a['blockTimes'][-1]) < int(b['blockTimes'][0])
    assert a['id'] != b['id'] and a['samples']['dc'] == b['samples']['dc']
    assert abs(a['samples']['step'][19]-b['samples']['step'][19])>.5
    print('Two input-only WaveForms simulations, 20 sequential blocks, 40 lane reads. No physical handles opened.')
    print('DC',a['samples']['dc'],'1 ms output',*[round(r['samples']['step'][19],5) for r in [a,b]])


if __name__=='__main__':
    main('--record' in sys.argv)
