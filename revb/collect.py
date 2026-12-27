"""Explicit input-only session CLI. No drive, enable override or implicit device."""
import argparse,json,sys,time
from pathlib import Path
from revb.capture import session,Link,sweep,run,block
from bench import analyze
def main():
    p=argparse.ArgumentParser()
    p.add_argument('operation',choices=['pair','scan','response','cue'])
    p.add_argument('--port',required=True)
    p.add_argument('--serial')
    p.add_argument('--case',type=Path);p.add_argument('--profile',type=Path)
    p.add_argument('--strips',type=int,nargs='+',default=[1,3])
    p.add_argument('--hole',default='B3')
    p.add_argument('--save',type=Path,required=True)
    args=p.parse_args()
    if args.save.exists():p.error('choose a new output file')
    if args.operation!='cue' and not args.serial:p.error('explicit AD2 serial required')
    import serial
    with serial.Serial(args.port,115200,timeout=1.5,write_timeout=.5) as stream:
        link=Link(stream)
        try:
            link.off()
            if args.operation=='cue':
                link.cue(args.hole);data={'acknowledged_cue':args.hole}
            else:
                with session(args.serial) as scope:
                    if args.operation=='scan':data=sweep(scope,link,args.strips)
                    elif args.operation=='pair':data=block(scope,link,tuple(args.strips))
                    else:
                        def confirm(mode,f):
                            return input(f'External fixture condition {mode} {f} Hz confirmed? Type YES: ')=='YES'
                        case=json.loads(args.case.read_text())
                        result,raw=run(case,scope,link,tuple(args.strips),confirm,json.loads(args.profile.read_text()))
                        data={'case':result,'raw_blocks':raw,'analysis':analyze(**result)}
        finally:link.off()
    with args.save.open('x') as f:json.dump(data,f,allow_nan=False)
if __name__=='__main__':main()
