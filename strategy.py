"""Choose the lowest-exposure informative follow-up. No IO or automatic drive."""
from itertools import combinations

# Each row partitions the remaining hypotheses by predicted outcome.
TESTS=[
    ('inspect seating',0,{'empty':'absent','contact':'present','miswire':'present','normal':'present'}),
    ('inspect terminal markings',0,{'reversed':'backward','normal':'forward','miswire':'forward'}),
    ('trace endpoints visually',0,{'miswire':'different','bridge':'shared','contact':'same','normal':'same'}),
    ('read part code',0,{'value':'mismatch','load':'same','gain':'same','normal':'same'}),
    ('review existing channels',0,{'gain':'scale','load':'pole','clipping':'flat','normal':'nominal'}),
    ('review independent contact evidence',0,{'contact':'poor','normal':'good','empty':'absent'}),
    ('isolated impedance',2,{'value':'changed','load':'same','normal':'same'}),
    ('energized sweep',3,{'value':'pole','load':'pole','gain':'scale','normal':'nominal'})]

def choose(finding):
    hypotheses={'contact':['contact','normal','empty'],'occupancy':['empty','normal'],
                'wiring':['miswire','normal','contact'],'short':['bridge','miswire','normal'],
                'polarity':['reversed','miswire','normal'],'identity':['value','normal'],
                'capacitance':['value','load','normal'],'performance':['gain','load','clipping','normal']}.get(finding)
    if not hypotheses: return None
    candidates=[]
    for name,risk,outcomes in TESTS:
        split=sum(a in outcomes and b in outcomes and outcomes[a]!=outcomes[b] for a,b in combinations(hypotheses,2))
        if split and risk==0: candidates.append((-split,name))
    if not candidates: return None
    score,name=min(candidates)
    return dict(check=name,hypotheses=hypotheses,separated_pairs=-score,requires_stimulus=False)
