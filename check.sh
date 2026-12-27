#!/bin/sh
set -eu
cd "$(dirname "$0")"
export PYTHONDONTWRITEBYTECODE=1
python3 hardware/fabricate.py
python3 hardware/check.py
python3 calibrate.py tests/standards.json > results/calibration.json
python3 budget.py > results/budget.json
python3 -m unittest discover -s tests -v > results/tests.txt 2>&1 || { cat results/tests.txt; exit 1; }
cat results/tests.txt
python3 cli.py fixture examples/passive.asc --fault capacitance --case-only > results/before.json
python3 cli.py fixture examples/passive.asc --revision 2 --case-only > results/after.json
python3 cli.py check results/before.json > results/diagnosis.json
python3 cli.py verify results/before.json results/after.json > results/recheck.json
python3 study.py generate
python3 study.py classify
python3 study.py grade
python3 offline.py
python3 - <<'PY'
from study import read
from pathlib import Path
import json,subprocess,shutil
assert read('recheck.json')['verified_replay']
assert read('diagnosis.json')['diagnosis']=='capacitance'
for file in ('index.html','Replay.html'):
    script=Path(file).read_text().split('<script>')[1].split('</script>')[0]
    if shutil.which('node'):subprocess.run(['node','--check'],input=script,text=True,check=True)
    if file=='Replay.html':
        db=json.loads(script.split('const db=')[1].split('\n')[0])
        assert len(db)==48
        assert all(v['diagnosis']==k.split('-')[1] for k,v in db.items())
        assert sum(v.get('trace',{}).get('verified_replay',False) for v in db.values())==42
summary=read('summary.json')
assert summary['all']['misses']==summary['all']['false_alarms']==0
assert summary['repaired']==84
print('End-to-end replay verified')
PY
