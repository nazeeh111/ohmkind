"""Receive-only WaveForms integration for already captured, paired measurements.
The CLI reads files. Neither this adapter nor an evidence record can grant power or routing.
"""
import argparse,copy,json,subprocess,time,math
from pathlib import Path
from revb.capture import run as sdk_run
from revb.contact import decode
from reduce import reduce
from bench import analyze,fingerprint
from circuit import match,parse
from response import FREQ
root=Path(__file__).resolve().parent

def require(test,problem):
    if not test:raise ValueError(problem)
def numeric(x):return type(x) in (float,int) and math.isfinite(x)

def bind(inspection):
    # This exact snapshot must be locked before any acquisition.
    raw=inspection['raw']
    require(raw.get('complete') is True,'independent inspection not complete')
    for addr in raw['kelvin']:
        require(raw['kelvin'][addr].get('revision')==raw['revision'],'stale Kelvin evidence')
    obs=decode(raw)
    require(obs['complete_scan'],'incomplete pair coverage')
    src=inspection['src'];out=inspection['out']
    case=dict(src=src,out=out,obs=obs,capture=None)
    if 'plan' in inspection:case['plan']=inspection['plan']
    design=parse(src)
    checks=analyze(**case)
    require(not checks['issues'],'structure or contact unresolved')
    for ref,p in design.items():
        if ref[0] in 'RLC':
            v=obs['parts'][ref]['reading']
            require(numeric(v) and v>0,'missing independent component reading')
    mapping=match(design,{r:p['nets'] for r,p in checks['as_built'].items()})
    sources=[p for r,p in design.items() if r[0]=='V']
    require(len(sources)==1 and sources[0]['nets'][1]=='0' and sources[0]['value']==1,'one 1 V source required')
    require(out in mapping and out!='0' and out!=sources[0]['nets'][0],'output node')
    return case,(mapping[sources[0]['nets'][0]],mapping[out])

def validate_profile(profile,serial,pair,load,at_ns):
    require(profile.get('mode')=='scan' and serial and profile.get('serial')==serial,'wrong scan profile')
    require(profile.get('pair')==list(pair) and profile.get('load')==load,'route or load mismatch')
    require(numeric(profile.get('check_error')) and 0<=profile['check_error']<=.05,'check standard')
    require(type(profile.get('expires_ns')) is int and profile['expires_ns']>at_ns,'expired scan calibration')
    require(all(numeric(profile.get('reference_phase_deg',{}).get(str(f))) for f in FREQ),'missing phase calibration')

def adapt(inspection,blocks):
    case,pair=bind(inspection)
    profile=blocks['profile']
    require(blocks.get('sequential') is True and len(blocks.get('tones',[]))==len(FREQ),'sequence')
    seq=[blocks['dc'],blocks['step'],*blocks['tones']]
    prior=0
    for b,mode,f in zip(seq,['dc','step']+['tone']*len(FREQ),[0,0,*FREQ]):
        require(type(b.get('time_ns')) is int and b['time_ns']>prior,'duplicate or unordered capture')
        prior=b['time_ns']
        validate_profile(profile,b.get('serial'),pair,case['obs']['load'],prior)
        require(b.get('mode')==mode and b.get('frequency')==f and b.get('pair')==list(pair),'capture route')
        require(b.get('simultaneous') is True,'two channels must share a block')
        require(numeric(b.get('duration_s')) and 0<b['duration_s']<.235,'route expired')
        if mode=='tone':require(b['reference_phase_deg']==profile['reference_phase_deg'][str(f)],'phase mismatch')
    require(blocks.get('binding')==fingerprint(case['src'],case['out'],case['obs']),'design or measurement was edited')
    checked=reduce(case,blocks)
    summary=analyze(**checked)
    return dict(source=case['src'],out=case['out'],title=inspection.get('title','Instrument record'),
                revision=case['obs']['revision'],raw=inspection['raw'],profile=profile,
                capture_id=str(prior),samples=checked['capture']['samples'],expected=summary['diagnosis'],
                kind=blocks.get('origin','external unverified'))

def collect(inspection,scope,router,witness,profile):
    # Injected interfaces only. The shipped gate cannot assert the routing request.
    case,pair=bind(inspection)
    validate_profile(profile,scope.serial,pair,case['obs']['load'],time.time_ns())
    checked,blocks=sdk_run(case,scope,router,pair,witness,profile)
    return adapt(inspection,blocks),blocks

def convert(inspection,blocks):
    payload=adapt(inspection,blocks)
    out=subprocess.run(['node',str(root/'receiver.cjs')],cwd=root.parent,
           input=json.dumps(payload,allow_nan=False),capture_output=True,text=True)
    if out.returncode:raise ValueError(out.stderr)
    return json.loads(out.stdout)

if __name__=='__main__':
    p=argparse.ArgumentParser(description='Convert a recorded AD2 run into a C evidence record')
    p.add_argument('inspection',type=Path);p.add_argument('blocks',type=Path);p.add_argument('output',type=Path)
    args=p.parse_args()
    inspect=json.loads(args.inspection.read_text());data=json.loads(args.blocks.read_text())
    out=convert(inspect,data.get('raw_blocks',data))
    with args.output.open('x') as f:json.dump(out,f,allow_nan=False,indent=2)
