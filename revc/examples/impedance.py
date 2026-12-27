"""Independent complex-divider fixtures with embedded standards."""
import math,random,json
from pathlib import Path
def xy(z):return [z.real,z.imag]
def fixture(kind,value,case,seed):
    rng=random.Random(seed)
    record=dict(route='Fixture-1',passive=True,returnVerified=True,isolated=True,port=['p','q'],uncertainty=.002,network=[],samples=[])
    if case=='series_path':
        record['network']=[dict(kind='R',nets=['p','a'],value=15000,tol=.002),dict(kind='R',nets=['a','q'],value=20000,tol=.002)]
    if case=='unknown':
        record['network']=[dict(kind='R',nets=['p','q'],value=None,tol=.05)]
    if case=='masked':
        record['network']=[dict(kind='R',nets=['p','q'],value=1,tol=.05)]
    for freq in [100,300,1000,3000]:
        s=2j*math.pi*freq
        z={'R':value,'L':s*value+1.2,'C':1/(s*value)+.3}[kind]
        if case=='series_path':z=1/(1/z+1/35000)
        if case=='unknown':z=1/(1/z+1/4700)
        if case=='masked':z=1/(1/z+1)
        ref=1000 if kind!='L' else 100
        def ratio(x):
            yl=(1/x if x else 0)+s*68e-12
            return .0002+(.995-.001j)/(1+ref*yl)
        q=ratio(z)*(1+rng.uniform(-.00003,.00003)+1j*rng.uniform(-.00003,.00003))
        record['samples'].append(dict(mode='rlc',route=record['route'],hz=freq,standardHz=freq,ohms=ref,
                        short=xy(.0002+0j),open=xy(ratio(None)),load=xy(ratio(ref)),check=xy(ratio(ref*1.4)),known=[1.4*ref,0],raw=xy(q)))
    return record
if __name__=='__main__':
    cases={'Resistor':fixture('R',4700,'plain',5),'Capacitor in circuit':fixture('C',100e-9,'series_path',6),
           'Inductor':fixture('L',.022,'plain',7),'Unknown parallel branch':fixture('R',3300,'unknown',8),
           'Masked by a short':fixture('R',4700,'masked',9)}
    (Path(__file__).parent/'impedance.json').write_text(json.dumps(cases,indent=2)+'\n')
