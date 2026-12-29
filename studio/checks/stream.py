"""Loop the actual atomic station writer through the shipped stream reader.
Only virtual clocks, synthetic fixtures and the simulated input-only SDK.
"""
from pathlib import Path
from types import SimpleNamespace
from unittest.mock import patch
import contextlib
import hashlib
import io
import json
import subprocess
import sys
import tempfile

ROOT=Path(__file__).resolve().parents[2]
sys.path.insert(0,str(ROOT))
from revd import station
from reve.checks.sdk_pair import simulate


def need(check,why):
    if not check:
        raise ValueError(why)


def exchange(process,command):
    process.stdin.write(json.dumps(command)+'\n')
    process.stdin.flush()
    reply=process.stdout.readline().strip()
    need(reply,'The reader stopped at '+str(command.get('seq','summary')))
    return reply


def check(directory):
    with subprocess.Popen(['node','studio/checks/stream.cjs',str(directory)],cwd=ROOT,
                          text=True,stdin=subprocess.PIPE,stdout=subprocess.PIPE) as process:
        try:
            def deliver(series):
                data=(directory/(series+'.json')).read_bytes()
                pkt=json.loads(data)
                command=dict(series=series,time=pkt['ms'],seq=pkt['seq'],revision=pkt['revision'],
                             survey=pkt['survey'] is not None,digest=hashlib.sha256(data).hexdigest())
                need(exchange(process,command)=='ok '+str(pkt['seq']),'Wrong acknowledgement')

            # Exercise the production example sequence, including atomic
            # replacement. Step the writer only after a confirmed read.
            ms=1000000
            def advance(seconds):
                nonlocal ms
                need(seconds==.1,'Playback cadence changed')
                deliver('sample')
                ms+=100
            fake=SimpleNamespace(time_ns=lambda:ms*1000000,sleep=advance)
            with patch.object(station,'time',fake),contextlib.redirect_stdout(io.StringIO()):
                station.play(directory/'sample.json')
            need(ms==1046500,'A sample or edit heartbeat was dropped')

            # Generate both WaveForms captures again via the simulated SDK.
            # Keep the station clock independent of the acquisition clock.
            writer=station.Station(directory/'pair.json',clock=lambda:ms)
            for revision,offset,scale,tag in [(7,0.,10.,'before'),(8,5.,1.,'after')]:
                _,raw,survey=simulate(revision,offset,scale)
                need(len(raw['blocks'])==10 and survey==json.loads((ROOT/'reve/examples'/(tag+'.json')).read_text()),
                     'Synthetic inspection changed')
                if revision==8:
                    ms+=100
                    writer.update(8)
                    deliver('pair')
                ms+=100
                writer.update(revision,survey)
                deliver('pair')
            result=json.loads(exchange(process,{'done':True}))
            need(result['physical'] is False and not result['realTime'] and not result['hardwarePermit'],
                 'Only a simulated loop is supported')
            process.stdin.close()
            need(process.wait(timeout=60)==0,'Station reader failed')
            return result
        finally:
            process.stdin.close()


if __name__=='__main__':
    with tempfile.TemporaryDirectory(prefix='benchguide-station-') as name:
        output=check(Path(name))
    need(not Path(name).exists(),'Disposable stream still present')
    print(json.dumps(output,sort_keys=True))
