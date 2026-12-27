"""Hypothetical error budget and cutoff pin truth checks. Never a safety release."""
import csv,math,json,itertools
from pathlib import Path
base=Path(__file__).parent
def cutoff():
    # First establish which generated pins the logic equations describe.
    wiring={(r['ref'],int(r['pin'])):r['net'] for r in csv.DictReader((base/'pcb/cutoff/pins.csv').read_text().splitlines())}
    def pins(ref):return [wiring[ref,i] for i in range(1,1+sum(n==ref for n,_ in wiring))]
    assert pins('U1')[:5]==['PERMIT','IDLE','CLK','V','ARMED']
    assert pins('U2')[:3]==['G','REQ','ARMED'] and pins('U2')[12]=='WINDOW'
    assert pins('U4')[:6]==['REQ','IDLE','ARM','NAC','NAC','CLK']
    assert pins('J2')==['V','LINK'] and pins('K1')[2:]==['MID','SRC'] and pins('K2')[2:]==['OUT','MID']
    u=['']+pins('U3')
    rows=[]
    for arm,permit,held,req,t,width in itertools.product([0,1],[0,1],[0,1],[0,1],[0,50,210,235,273,320,360,399,400,405],[210,273,352]):
        armed=arm and permit and not held
        d={'WINDOW':armed and req and t<width,'ARMED':armed,'REQ':req}
        for a,b,c in [(1,2,3),(4,5,6),(9,10,8),(12,13,11)]:
            d[u[c]]=not(d[u[a]] and d[u[b]])
        assert d['RUN']==bool(armed and req and t<width) and d['RUN']!=d['DIS']
        if held or not permit or t>=400:assert not d['RUN']
        rows.append([arm,permit,held,req,t,width,int(d['RUN']),int(d['DIS'])])
    with (base/'data/logic.csv').open('w') as f:
        w=csv.writer(f);w.writerow(['arm_edge','permit','high_at_arm','request','elapsed_ms','assumed_width_ms','run','disable']);w.writerows(rows)
    return len(rows)
def budget():
    load=[]
    for rs in [1000,10000,100000,1000000]:
        r=10100+rs
        tau=r/(1+r/1e8)*95e-12
        x=2*math.pi*10000*tau
        load.append(dict(source_ohms=rs,loss_dc_pct=100*r/(r+1e8),additional_loss_db=10*math.log10(1+x*x),
                         phase_deg=-math.degrees(math.atan(x)),settle_0p1pct_us=tau*1e6*math.log(1000),leakage_10nA_mv=1e-5*r))
    return dict(logic_cases=cutoff(),loading=load,phase_skew_1us_10khz_deg=3.6,step_1pC_95pF_mv=1e3/95,
        max_assumed_short_mA=2000/(470*.99),timer_typical_4p5V_only_ms=.7*390e3*1e-6*1000,
        timer_external_RC_only_ms=[273*.99*.95,273*1.01*1.05],
        contact_Voc_mV=2*150/33620*1000,contact_Ishort_uA=2*150/33620/(100+150*33470/33620)*1e6,
        first_to_last_request_min_ms=405*10,step_timing_half_sample_us=5)
if __name__=='__main__':print(json.dumps(budget(),indent=2))
