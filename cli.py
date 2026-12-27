"""File-based access to the same application operations without localhost."""
import argparse,json,sys
from pathlib import Path
from app import api
from bench import FAULTS
parser=argparse.ArgumentParser()
parser.add_argument('action',choices=['plan','fixture','check','verify'])
parser.add_argument('file',type=Path)
parser.add_argument('after',type=Path,nargs='?')
parser.add_argument('--out',default='out')
parser.add_argument('--fault',choices=FAULTS,default='healthy')
parser.add_argument('--alternate',action='store_true')
parser.add_argument('--revision',type=int,default=1)
parser.add_argument('--case-only',action='store_true')
args=parser.parse_args()
try:
    q=dict(action=args.action)
    if args.action in ('plan','fixture'):
        raw=args.file.read_bytes()
        q.update(src=raw.decode('utf-16' if raw.startswith((b'\xff\xfe',b'\xfe\xff')) else 'utf-8-sig'),
                 out=args.out,fault=args.fault,alternate=args.alternate,rev=args.revision)
    elif args.action=='check': q.update(case=json.loads(args.file.read_bytes()))
    else:
        if not args.after: parser.error('supply both records')
        q.update(before=json.loads(args.file.read_bytes()),after=json.loads(args.after.read_bytes()))
    result=api(q)
    print(json.dumps(result['case'] if args.case_only else result,indent=2,allow_nan=False))
except (ValueError,TypeError,AttributeError,ArithmeticError,LookupError,OSError) as e:
    sys.exit('Blocked: '+str(e))
