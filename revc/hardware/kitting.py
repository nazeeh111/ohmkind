"""Cost allowances, mechanical witness drawing and harness cut list. No hardware I/O."""
from collections import Counter,defaultdict
from pathlib import Path
import csv,sys,json
from xml.sax.saxutils import escape
HERE=Path(__file__).resolve().parent
sys.path.insert(0,str(HERE.parents[1]))
from revc.hardware.boards import BOARDS
from revc.firmware.guide import CODES
copies={'column':12,'lead':20,'hub':1,'selector':2}
pcb_price={'column':2.4,'lead':.45,'hub':4,'selector':9}
prices={'SN74HC595N':.76,'CD74HC4051E':1.15,'CD74HC4067E':2.8,'SN74HC138N':.80,
'Keyed 1x6 contact carrier':2.25,'1x6 male pin 3 removed':1.10,'WP710A10LID anode first':.23,
'100n':.12,'1n':.12,'1u':.4,'Tag resistor vertical 0.1%':.30}
items=[]
def add(group,refs,component,qty,unit):
    items.append([group,refs,component,qty,unit,'%.2f'%(unit*qty)])

for board in BOARDS:
    parts=defaultdict(list)
    for r,v,pads in board.parts:
        if v.startswith('Captive'):continue
        if v.startswith('2.54'):v='Female lead cup' if board.name=='lead' else 'Keyed header x'+str(len(pads))
        parts[v].append(r)
    for v,refs in parts.items():
        cost=prices.get(v,.3 if '0.1%' in v or 'cup' in v else .5 if 'header' in v else .06)
        add(board.name,' '.join(refs),v,len(refs)*copies[board.name],cost)
    add(board.name,'PCB','FR4, 1.6 mm, 2 layer',copies[board.name],pcb_price[board.name])
for name,qty,amount in [('Pico USB controller',1,6),('Logic trunk, insulation and strain relief',1,18),
        ('Transparent five-site guard coupon',12,1.50),('Captive guard rails and enclosure allowance',1,30),('Insulated component lead extensions',20,.40),('Captive cold and run harness allowance',1,48),
        ('Independent safety chain allowance (unresolved)',1,40),('Isolated current-limited supply allowance',1,65),
        ('Isolated measurement rails',1,25),('Calibration standards',1,30),('Independent inspection camera and jig',1,38),
        ('AD2 and laptop already available assumption',1,0)]:
    add('system','',name,qty,amount)
for item in csv.DictReader((HERE.parents[1]/'revb/pcb/bom.csv').read_text().splitlines()):
    if item['board'] not in ('scan','cutoff','kelvin'):continue
    add('B '+item['board'],item['refs'],item['description'],int(item['qty']),float(item['unit_USD']))
with (HERE/'bom.csv').open('w') as f:
    writer=csv.writer(f);writer.writerow(['assembly','refs_per_copy','part_or_allowance','total_quantity','unit_USD','amount_USD']);writer.writerows(items)
costs=Counter()
for g,_,_,_,_,cost in items:costs[g]+=float(cost)
costs['total']=sum(costs.values())
(HERE/'cost.json').write_text(json.dumps({k:round(v,2) for k,v in costs.items()},indent=2)+'\n')
with (HERE/'adapter-codes.csv').open('w') as f:
    writer=csv.writer(f);writer.writerow(['lead_id','R1_ohm','nominal_ADC_fraction','RC_example'])
    for i,r in enumerate(CODES,1):
        writer.writerow([i,r,round((r+1100)/(r+11100),6),['R1.1','R1.2','C1.1','C1.2','V1.1','V1.2'][i-1] if i<7 else ''])
with (HERE/'harness.csv').open('w') as f:
    writer=csv.writer(f);writer.writerow(['from','to','role','domain'])
    for n in range(1,13):
        d='C'+str(n)
        for p,net in enumerate('DV DG DI DO SCK LAT OE A0 A1 A2 BUS'.split(),1):
            if p==3 and n>1:continue
            target='Hub.J2.'+str(p)
            if p==4 and n<12:target='C'+str(n+1)+'.JIO.3'
            writer.writerow([d+'.JIO.'+str(p),target,net,'logic'])
        for i,l in enumerate('ABCDE'):
            for j,mode in enumerate(['force','sense']):
                writer.writerow([d+'.JTEST.'+str(2*i+1+j),mode+'.J'+l+'.'+str(n),l+str(n),'isolated cold only'])
        for p,mode in [(11,'force'),(12,'sense')]:
            for l in 'FZ':writer.writerow([d+'.JTEST.'+str(p),mode+'.J'+l+'.'+str(n),'strip '+str(n),'isolated cold only'])
        writer.writerow([d+'.JTEST.13','B-scan.J1.'+str(n),'strip '+str(n),'receive only'])
    for i,p in enumerate(['3V3','GND',19,18,17,20,12,13,14,26,16],1):
        writer.writerow(['Hub.J1.'+str(i),'Pico.'+('GP'+str(p) if type(p)==int else p),'guide','logic'])
    for m,target in [('force',['FH','FL']),('sense',['SH','SL'])]:
        for i,t in enumerate(target,1):writer.writerow([m+'.JPROBE.'+str(i),'B-Kelvin.J2.'+str(dict(FH=1,SH=2,SL=3,FL=4)[t]),t,'isolated cold only'])
# Full-scale placement witness. No housing clearance or dielectric rating is implied.
b=BOARDS[0]
W=b.w*.635;H=b.h*.635
svg=[f'<svg xmlns="http://www.w3.org/2000/svg" width="420mm" height="210mm" viewBox="0 0 420 210"><rect width="420" height="210" fill="white"/>']
def rect(x,y,w,h,c='#d2e1dd'):svg.append(f'<rect x="{x}" y="{y}" width="{w}" height="{h}" fill="{c}" rx=".5"/>')
def label(x,y,t,z=2,c='#173c3a'):svg.append(f'<text x="{x}" y="{y}" font-size="{z}" font-family="Helvetica" fill="{c}">{escape(t)}</text>')
def dot(x,y,r,c):svg.append(f'<circle cx="{x}" cy="{y}" r="{r}" fill="{c}"/>')
label(6,9,'BenchGuide C     /     Carrier registration drawing     /     top side, 1:1 at A3 landscape',4.5)
label(6,15,'Unpowered fit check only. A–E run top to bottom. Check the 100 mm reference before measuring. Each site takes one keyed adapter.',2.6)
for n in range(12):
    x=4+n*W
    rect(x,27,W-.2,H)
    label(x+13,24,str(n+1),4)
    for j in range(5):
        y=27+(12+16*j)*.635
        rect(x+2,y-2.5,18,7,'#ffffff')
        for p in range(6):
            px=x+(6+p*4)*.635
            if p==2:rect(px-.7,y-.7,1.4,1.4,'#d56737')
            else:dot(px,y,.61,'#264442')
        dot(x+35*.635,y,1.5,'#bf5031')
        label(x+24.6,y+.7,'ABCDE'[j]+str(n+1),2.2)
    for ref,v,pads in b.parts:
        if ref.startswith('D') or ref in ['J'+k for k in 'ABCDE']:continue
        for px,py,_ in pads:dot(x+px*.635,27+py*.635,.5,'#50736b')
        label(x+pads[0][0]*.635,27+pads[0][1]*.635-1,ref,1.6)
rect(6,189,100,.38,'#173c3a');label(6,195,'100 mm',2.5)
label(124,190,'Plug key at position 3     /     red marker = per-hole LED     /     concealed looms require mechanical review',2.6)
label(124,197,'Manufacturing drawings are experimental. No electrical release or verified dimensions on fabricated parts.',2.6)
(HERE/'registration.svg').write_text(''.join(svg)+'</svg>')
print(costs)
