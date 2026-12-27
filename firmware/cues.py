"""Generate serial lamp command lines from a checked case. No serial writes."""
import json,sys
case=json.load(open(sys.argv[1]))
for seq,(ref,i,h) in enumerate(((r,i,h) for r,pins in case['plan'].items() for i,h in enumerate(pins)),1):
    if h[0] not in 'ABCDE' or not 1<=int(h[1:])<=12: raise ValueError('bad hole')
    print('CUE',seq,int(h[1:]),'ABCDE'.index(h[0])+1)
    print(ref,'pin',i+1,h,file=sys.stderr)
