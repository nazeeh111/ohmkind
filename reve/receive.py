"""Offline import of one or more inspection / WaveForms file pairs into a checked project.
This module has no device open, route, supply or signal-generation operation.
"""
from pathlib import Path
import argparse
import json
import subprocess
import sys
import tempfile

from revd.receiver import convert

here = Path(__file__).resolve().parent


def record(path):
    if not path.is_file() or not 0 < path.stat().st_size <= 8_000_000:
        raise ValueError('Expected a nonempty local record up to 8 MB.')
    def unique(items):
        keys = {}
        for key,value in items:
            if key in keys:
                raise ValueError('Repeated field in input file.')
            keys[key] = value
        return keys
    packet = json.loads(path.read_text(encoding='utf-8-sig'), object_pairs_hook=unique)
    json.dumps(packet,allow_nan=False)
    if not isinstance(packet,dict):
        raise ValueError('Expected a record object.')
    return packet


def merge(rows):
    if not 1 <= len(rows) <= 24:
        raise ValueError('Supply one to 24 ordered inspection and waveform pairs.')
    with tempfile.TemporaryDirectory(prefix='bg-e-record-') as name:
        args = ['node',str(here/'cli.cjs'),'inspect']
        for i,(inspection,trace) in enumerate(rows):
            survey=convert(record(inspection),record(trace))
            dest=Path(name)/(str(i)+'.json')
            with dest.open('x') as f:
                json.dump(survey,f,allow_nan=False)
            args.append(str(dest))
        got=subprocess.run(args+['--project'],capture_output=True,timeout=120,check=False)
        if got.returncode:
            raise ValueError(got.stderr.decode(errors='replace').strip()[:350])
        p=json.loads(got.stdout)
        if not p.get('readOnly') or len(p.get('surveys',[]))!=len(rows):
            raise ValueError('Incomplete review. Confirm design, revision order, fixture and capture provenance.')
        body=json.dumps(p,separators=(',',':'),allow_nan=False).encode()+b'\n'
        if len(body)>8_000_000:
            raise ValueError('Split this history into smaller groups.')
        # Read our own proposed output with exactly the same release that will display it.
        checked=subprocess.run(['node',str(here/'cli.cjs'),'inspect','-'],input=body,capture_output=True,timeout=45,check=False)
        if checked.returncode:
            raise ValueError(checked.stderr.decode(errors='replace').strip()[:350])
        info=json.loads(checked.stdout)
        if not info['facts']['timed'] or info.get('physicalOutputs') is not False:
            raise ValueError('No complete, timed receiver comparison.')
        return body,info


def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--pair',nargs=2,action='append',required=True,type=Path,metavar=('INSPECTION','WAVEFORMS'))
    parser.add_argument('--out',required=True,type=Path,help='New project file. Existing files are never overwritten.')
    args=parser.parse_args()
    if args.out.exists() or args.out.is_symlink():
        raise ValueError('Choose a new output filename.')
    body,info=merge(args.pair)
    with args.out.open('xb') as f:
        f.write(body)
    if args.out.read_bytes()!=body:
        raise OSError('The output changed during readback.')
    q=info['facts']
    print(json.dumps(dict(file=args.out.name,origin=q['origin'],revision=q['revision'],
         finding=q['finding'],recheckPassedInRecord=q['accepted'],acquisitions=len(args.pair),
         physicalOutputs=False,independentHardwareValidation=False),indent=2))


if __name__=='__main__':
    try:
        main()
    except (ValueError,TypeError,KeyError,ArithmeticError,OSError,IndexError,subprocess.SubprocessError) as e:
        print(str(e)[:400],file=sys.stderr)
        sys.exit(2)
