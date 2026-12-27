"""Pin table and model-based safety checks. No physical interfaces."""
import json,sys,csv,itertools,math,random
from pathlib import Path
here=Path(__file__).resolve().parents[1]
sys.path.insert(0,str(here.parent))
from revd.firmware.matrix import Model
from safety import eligible,COMMON,COLD,PRE
def yes(mode,ms):
    ok=COMMON+COLD+PRE+('powered_within_limits','drive_limited','scan_cal','rlc_cal','isolated_part','independent_permit','isolated_supply','inactive_disconnected','limit_verified','ad2_return_safe','usb_return_safe','no_mains','voltage_monitor','sourceRemoved','reboundChecked','discharge_verified','zeroChecked','split_pickup','pickups_verified','armed')
    return dict(**dict.fromkeys(ok,True),revision=9,stamp=ms/1000,residual=[0.]*12,dock='scope' if mode=='scan' else 'cold',
        input_abs_v=1.6,common_abs_v=1.6,limit_a=.0048,bus_v=1.8,dis=True,off_feedback=True,window=False)
def inject(mode,at=None,key=None,bad=None,a=1,b=2):
    sim=Model(eligible)
    def data(t):
        obs=yes(mode,t)
        if t>=3:obs['readback']=(a-1,b-1)
        if t>=5:obs.update(dis=False,window=True,selected_feedback=True,off_feedback=False)
        if t==at:obs[key]=bad
        return obs
    try:
        sim.begin(mode,a,b,9,0,data(0))
        for t in [3,5,7,8,12,57,100,145,187]:
            ok=sim.confirm(t,data(t))
            assert ok==(t>=8)
        sim.stop()
    except ValueError:
        assert not sim.request and sim.fault
        try:sim.begin(mode,1,2,9,900,yes(mode,900))
        except ValueError:pass
        else:raise AssertionError('fault cleared')
    return sim
def cutoff():
    pins={(r['ref'],int(r['pad'])):r['net'] for r in csv.DictReader((here/'hardware/cutoff/pins.csv').read_text().splitlines())}
    def p(ref):
        return [pins[ref,i] for i in range(1,1+sum(r==ref for r,i in pins))]
    assert p('U1')[:5]==['PERMIT','IDLE','CLK','V','ARMED']
    assert p('U4')[:6]==['REQ','IDLE','ARM','NAC','NAC','CLK']
    assert p('U2')[:3]==['G','REQ','ARMED'] and p('U2')[12:]==['WINDOW','CT','RT','V']
    assert p('J2')==['V','LINK'] and p('K1')[2:]==['MID','SRC'] and p('K2')[2:]==['OUT','MID']
    assert p('R10')==['OUT','LIMITED']
    nand=[None]+p('U3')
    cases=0
    for permit,arm,held,req,link,stuck1,stuck2 in itertools.product((0,1),repeat=7):
      for t,width in itertools.product((0,3,5,50,185,209,210,273,352,400,405),(210,273,352)):
        armed=bool(permit and arm and not held)
        nets={'ARMED':armed,'REQ':req,'WINDOW':armed and req and t<width}
        for i,j,k in [(1,2,3),(4,5,6),(9,10,8),(12,13,11)]:
            nets[nand[k]]=not(nets[nand[i]] and nets[nand[j]])
        active=bool(armed and req and t<width)
        assert nets['RUN']==active and nets['DIS']!=active
        drive=nets['RUN'] and link
        output=(drive or stuck1) and (drive or stuck2)
        if not link or not active:assert bool(output)==bool(stuck1 and stuck2)
        cases+=1
    return cases
def test():
    cases=0;bad=0;traces={}
    for mode in ['scan','ohms','sweep','clip']:
        for a,b in itertools.permutations(range(1,13),2):
            run=inject(mode,a=a,b=b)
            assert not run.fault and not run.request and run.state=='open'
            cases+=1
        traces[mode]=run.events
        flags=list(COMMON)+['independent_permit','isolated_supply','inactive_disconnected','voltage_monitor','limit_verified','ad2_return_safe','usb_return_safe','no_mains']
        flags+=list(PRE)+['scan_cal','powered_within_limits'] if mode=='scan' else list(COLD)+['drive_limited','sourceRemoved','reboundChecked','discharge_verified','zeroChecked']
        if mode=='sweep':flags+=['rlc_cal','isolated_part']
        if mode=='clip':flags+=['split_pickup','pickups_verified']
        for at in (0,3,7,57,187):
            changes=[(k,v) for k in flags for v in (False,None,1)]
            changes+=[('revision',8),('revision',True),('stamp',-1),('stamp',100),('stamp',math.nan),('dock','both'),('bus_v',2.1),('limit_a',.0051),('limit_a',0),('limit_a',True),('input_abs_v',4),('common_abs_v',4)]
            changes+=[('dis',at>=5),('window',at<5)]
            if mode!='scan':
                for i in range(12):
                    z=[0.]*12;z[i]=.011;changes.append(('residual',z))
            if at>=3:changes+=[('armed',False),('readback',(0,2)),('readback',(False,True))]
            changes+=[('off_feedback',False)] if at<5 else [('selected_feedback',False)]
            for key,value in changes:
                assert inject(mode,at,key,value).fault,(mode,at,key,value)
                bad+=1
        for a,b in [(0,1),(1,1),(1,13),(True,2),(1.,2)]:
            assert inject(mode,a=a,b=b).fault;bad+=1
        sim=inject(mode)
        try:sim.begin(mode,1,2,9,407,yes(mode,407))
        except ValueError:pass
        assert sim.fault and not sim.request
    data=dict(routes=cases,mutations=bad,independent_network_truth_rows=cutoff(),dual_welded_relays='unprotected by series contacts',
        modeled_short_ma_at_2V=2000/(470*.99),assumed_minimum_one_shot_ms=210,request_timeout_ms=185,
        hardware_permit_implemented=False,production_request='always low',sample_sequences=traces)
    (here/'data/matrix.json').write_text(json.dumps(data,indent=2)+'\n')
    print(cases,'routes,',bad,'mutations and',data['independent_network_truth_rows'],'cutoff logic cases')
if __name__=='__main__':test()
