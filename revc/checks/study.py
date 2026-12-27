"""In-memory arithmetic cases only. Never emit mock data as study observations."""
import sys
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parents[2]))
from revc.human import plan,summarize,COUNTS,COLS
rows=[dict(dict.fromkeys(COLS,''),**r) for r in plan()]
empty=summarize(rows)
assert not empty['participants'] and empty['paired_time_seconds']['C minus A']['both_completed'] is None
for i,r in enumerate(rows[:6]):
    r.update({k:'0' for k in COUNTS})
    r.update(participant_code='temp'+r['slot'],trace_key='T'+str(i),truth='healthy',call='healthy',outcome='pass',elapsed_s=str(dict(A=180,B=160,C=150)[r['system']]))
first=next(r for r in rows if r['system']=='C')
first['call']='contact'
s=summarize(rows)
assert s['participants']==2 and s['sessions']==6 and s['systems']['C']['summary']['false_alarms']==1
assert s['paired_time_seconds']['C minus A']['both_completed']['interval']==[-30,-30]
first.update(call='unknown',truth='short',outcome='timeout',elapsed_s='900',safety_interventions='1')
s=summarize(rows);row=s['systems']['C']['summary']
assert row['timeouts']==row['misses']==row['missed_shorts']==1 and row['coverage']==.5 and row['counts']['safety_interventions']==1
assert s['paired_time_seconds']['C minus A']['both_completed']['n']==1
assert s['paired_time_seconds']['C minus A']['including_timeouts']['n']==2
for key,bad in [('system','A'),('trace_key','T0'),('elapsed_s','901'),('outcome','bogus')]:
    try:summarize([*rows[:2],dict(rows[2],**{key:bad})])
    except ValueError:pass
    else:raise AssertionError(key)
print('18 participant slots, 54 sessions, six balanced orders. Empty study, paired arithmetic, timeouts and accounting checks passed.')
