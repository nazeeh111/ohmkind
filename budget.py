"""Engineering scenarios only. No measured data."""
import math,json
from response import LOAD
def estimate(rs,hz=10000):
    r=rs+LOAD['series']
    tau=r*LOAD['rin']/(r+LOAD['rin'])*LOAD['cin']
    x=2*math.pi*hz*tau
    return dict(source_ohm=rs,dc_loss_percent=100*r/(r+LOAD['rin']),
                additional_hf_loss_db=10*math.log10(1+x*x),phase_deg=-math.degrees(math.atan(x)),
                tau_us=tau*1e6,settle_0p1pct_us=tau*math.log(1000)*1e6,
                leakage_at_10nA_mV=1e-5*r,ron_100ohm_dc_ppm=100e6/(r+1e6))
print(json.dumps(dict(scenario='10 kHz, 100 pF, 1 Mohm, 10.1 kohm series, illustrative only',
                      loading=[estimate(r) for r in [1000,10000,100000,1000000]],
                      one_us_skew_deg_10kHz=3.6,assumed_charge_1pC_step_mV=10,
                      sequential_11_pairs_lower_bound_ms=11*(4+5+50+20.48)),indent=2))
