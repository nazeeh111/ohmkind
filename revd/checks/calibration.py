"""Reproduce calibration artifacts and check their independence. Does not open any instrument."""
import sys,subprocess,json,hashlib,copy,math,random
from pathlib import Path
here=Path(__file__).resolve().parents[1]
root=here.parent
sys.path[0:0]=[str(root),str(here)]
from hi_z import nominal,edge,replace,db,ph,transfer,reference,correct,dc_error_mv
from response import FREQ
from dataclasses import asdict
def run():
    bank=json.loads((here/'data/scan-trials.json').read_text())
    good=0;rejected=0
    for trial in bank['measurements']:
        profile=bank['profiles'][trial['key']]
        try:
            value=correct(profile,trial['raw'])/complex(*trial['truth'])
        except ValueError:
            assert trial['raw']['source_ohm']>1e5
            rejected+=1;continue
        good+=1
        assert abs(db(value))<.5 and abs(ph(value))<5
        try:correct(dict(profile,mode='rlc'),trial['raw'])
        except ValueError:pass
        else:raise AssertionError('cross-profile contamination')
    assert good==504 and rejected==168
    # Independently interpolate each electrical assumption across its declared range.
    rn=random.Random(73123)
    rows=[]
    for i in range(480):
        p=replace(nominal,**{k:rn.uniform(v,asdict(edge)[k]) for k,v in asdict(nominal).items()})
        r=10**rn.uniform(3,5)
        errs={'r':r,'dc_mv':dc_error_mv(p,r),'gain_db':0,'phase_deg':0,'equation_error':0}
        for f in FREQ:
            v=transfer(p,r,f)
            errs['gain_db']=max(errs['gain_db'],abs(db(v)));errs['phase_deg']=max(errs['phase_deg'],abs(ph(v)))
            errs['equation_error']=max(errs['equation_error'],abs(v-reference(p,r,f)))
        rows.append(errs)
    maximum={k:max(row[k] for row in rows) for k in rows[0]}
    assert maximum['dc_mv']<20 and maximum['phase_deg']<=5 and maximum['gain_db']<=.5 and maximum['equation_error']<1e-9
    (here/'data/sensitivity.json').write_text(json.dumps(dict(independent_samples=len(rows),seed=73123,maxima=maximum,raw=rows))+'\n')
    built=subprocess.run([sys.executable,'-B','calibrate.py','tests/standards.json'],cwd=root,capture_output=True,text=True,check=True)
    profiles=json.loads(built.stdout)
    assert [r['mode'] for r in profiles]==['rlc','scan']
    fingerprint=hashlib.sha256((root/'tests/standards.json').read_bytes()).hexdigest()
    (here/'data/standards-check.json').write_text(json.dumps(dict(profile_examples=profiles,fixture_sha256=fingerprint,
         qualified_D_points=good,refused_D_points=rejected,physical_calibration=False),indent=2)+'\n')
    print('Calibration replay',good,'eligible and',rejected,'refused.',maximum)
if __name__=='__main__':run()
