from boards import BOARDS
from collections import defaultdict
from pathlib import Path
import csv
# Prototype allowances in USD. No supplier quote or substitution approval.
prices={'CD74HC4067E':2.80,'SN74HC00N':.70,'SN74HC74N':.85,'SN74HC14N':.80,
'CD74HC221E':1.7,'MCP6002-I/P':1.5,'INA126P':8.50,'AQY212EH':4.5,
'1N4148 anode first':.06,'2N3904 E-B-C':.15,'100n':.12,'1u film 5%':1.3,
'820R 0.1%':.40,'100R 0.1%':.40}
out=[]
for b in BOARDS:
    groups=defaultdict(list)
    for r,v,a in b.parts:
        if v=='2.54 mm header':v+=' x'+str(len(a))
        groups[v].append(r)
    for v,rs in groups.items():
        unit=prices.get(v,.5 if 'header' in v else .06)
        out.append([b.name,' '.join(rs),v,len(rs),unit])
    out.append([b.name,'PCB','bare 2 layer FR4',1,9 if b.name!='breakout' else 3])
for name,price in [('A carrier and Pico indicator harness',30.21),('PSU and fail-low safety supervisor allowance',105),
    ('Isolated +/-5V amplifier supply allowance',25),('Kelvin clip pair and pickup harness',23),('Fixed camera and registration jig',38),
    ('Scan loom and enclosure',18),('Standards',30),('Laptop and AD2 assumed available',0)]:
    out.append(['other','',name,1,price])
path=Path(__file__).parent/'bom.csv'
with path.open('w') as f:
    w=csv.writer(f);w.writerow(['board','refs','description','qty','unit_USD','extended_USD'])
    for row in out:w.writerow([*row,'%.2f'%(row[3]*row[4])])
print('Allowances USD',round(sum(row[3]*row[4] for row in out),2))
