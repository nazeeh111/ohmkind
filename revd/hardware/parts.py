"""Rev D material estimate. One unit. No purchase, assembly, freight or fabrication service."""
import json,csv
from pathlib import Path
from collections import defaultdict,Counter
from decimal import Decimal
from boards import BOARDS
root=Path(__file__).parent
prices={
'SS-105-T-2':(112,'https://www.digikey.com/en/products/detail/samtec-inc/SS-105-T-2/1105650'),
'Raspberry Pi Pico':(500,'https://www.adafruit.com/pico'),
'TLV9064IDR':(196,'https://www.digikey.com/en/product-highlight/t/texas-instruments/tlv906x-10-mhz-rrio-cmos-operational-amplifiers'),
'Red LED anode 1':6,'BAV199':14,'CD74HC4067M96':195,'1u film 5%':125,'CD74HC221M96':170,
'2N3904 E-B-C':15,'AQY212EH':450,'INA126P':850,'SN74HC00D':64,'SN74HC74D':72,'SN74HC14D':64,
'Captive solder pads':45,'Open interlock gap DNP':0}
items=[];budget=Counter()
def add(stage,ref,name,count,unit):
    source='estimate'
    if type(unit)==tuple:unit,source=unit
    assert type(unit)==int
    cost=count*unit;budget[stage]+=cost
    items.append([stage,ref,name,count,'%.2f'%(unit/100),'%.2f'%(cost/100),source])
for b in BOARDS:
    copies=2 if b.name=='cold' else 1
    groups=defaultdict(list)
    for q in b.parts:groups[q['value']].append(q['ref'])
    for name,refs in groups.items():
        unit=prices.get(name)
        if unit is None:
            if name.startswith('Dock pair'):unit=12
            elif '0.1%' in name:unit=23
            else:
                assert all(r[0] in 'RC' for r in refs),name
                unit=4
        add(b.name,' '.join(refs),name,copies*len(refs),unit)
    add(b.name,'PCB','FR4 2-layer 1.6 mm, 76.2 × 57.785 mm',copies,500)
for stage,name,n,u in [
  ('guide','Opaque faceplate or light baffle',1,220),('guide','Insulating supports and retention',1,250),
  ('guide','USB cable',1,225),('guide','Rigid camera registration stand',1,375),
  ('scope','Second independent Pico for inhibited routing logic',1,500),('scope','Shielded short AD2 loom and receiver standoffs',1,420),
  ('scope','Logic power and captive leads allowance',1,250),('cold','Exclusive transfer dock, cold harness, clip pair and mounts',1,1650),
  ('safety','External isolated low-voltage supply with independent hardware current limit',1,6500),
  ('safety','Isolated auxiliary rails',1,2500),('safety','Independent fail-low safety chain and enclosure, design incomplete',1,4000),
  ('safety','Calibration standards and independent reference allowance',1,3000),
  ('existing','Existing laptop, registered camera, AD2 and components assumed',1,0),
  ('optional','Add if camera unavailable, review lens and resolution first',1,3500),
  ('basic','Stock 170 tie mini breadboard allowance, separate option',1,350)]:
    add(stage,'',name,n,u)
with (root/'bom.csv').open('w',newline='') as t:
    wr=csv.writer(t);wr.writerow('stage refs_per_card part qty unit_USD extended_USD basis'.split());wr.writerows(items)
subtotal=budget['guide']+budget['scope']
full=subtotal+sum(budget[t] for t in ['cutoff','cold','kelvin','safety'])
summary=dict(currency='USD',per_stage={k:v/100 for k,v in budget.items()},
 tiers=dict(software=0,stock=budget['basic']/100,guide=budget['guide']/100,with_receiver=subtotal/100,engineering_set=full/100,
            with_camera=(full+budget['optional'])/100),previous_set=735.76)
(root/'cost.json').write_text(json.dumps(summary,indent=2)+'\n')
print(summary)
assert budget['guide']<5500 and subtotal<10000
