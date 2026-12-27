"""Render a two-sided desk reference from the current studio and checked examples."""
from pathlib import Path
from hashlib import sha256
from reportlab.pdfgen import canvas
from reportlab.lib import colors
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.lib.pagesizes import A4
from pypdf import PdfReader
from reportlab.lib.utils import ImageReader
import argparse,json,math,subprocess

here=Path(__file__).resolve().parent
parser=argparse.ArgumentParser(description=__doc__)
parser.add_argument('output',type=Path,help='New directory for the PDF, text and proof images')
work=parser.parse_args().output.resolve()
root=here.parents[1]
d=json.loads(subprocess.check_output(['node',here/'readings.cjs'],cwd=root))
assert sha256((root/'Ohmkind.html').read_bytes()).hexdigest()==d['app']
art=here.parent/'preview/raised.png'
previews=json.loads((here.parent/'data/previews.json').read_text())
assert sha256(art.read_bytes()).hexdigest()==previews['previews'][art.name]['sha256']
assert d['app']==previews['desktopSHA256']
work.mkdir()
tag='First-circuits'
pdf=work/(tag+'.pdf')
base=Path('/System/Library/Fonts/Supplemental')
for name,file in [('reg','Arial.ttf'),('bold','Arial Bold.ttf'),('code','Courier New Bold.ttf')]:
    pdfmetrics.registerFont(TTFont(name,str(base/file)))
W,H=A4
l=36
r=W-l
w=r-l
c=canvas.Canvas(str(pdf),pagesize=A4,pageCompression=1,invariant=1,lang='en')
c.setTitle('Ohmkind | First circuits')
c.setSubject('A two-sided field guide to a sensor, a timer and a repair in simulation.')
c.setAuthor('Ohmkind')
ink='#132f30'
teal='#026756'
sage='#d9e8df'
mist='#edf4ee'
dim='#405854'
ochre='#a0441d'
orange='#FF9252'
white='#ffffff'
grid='#c4d4cb'
mint='#71efc4'
cream='#fff9e9'
head='#143e38'
indigo='#46549a'
boxes=[]
def fill(col):c.setFillColor(colors.HexColor(col))
def edge(col,wid):c.setStrokeColor(colors.HexColor(col));c.setLineWidth(wid)
def box(x,y,width,height,col,rad=0):
    fill(col)
    c.roundRect(x,H-y-height,width,height,rad,stroke=0,fill=1)
def dot(x,y,rad,col,out=None,th=1):
    fill(col)
    if out:edge(out,th)
    c.circle(x,H-y,rad,stroke=bool(out),fill=1)
def line(x,y,xx,yy,col=grid,width=.7,dash=None):
    c.saveState()
    edge(col,width)
    if dash:c.setDash(dash,0)
    c.line(x,H-y,xx,H-yy)
    c.restoreState()
def curve(data,col,width,dash=None):
    c.saveState()
    c.setLineJoin(1)
    edge(col,width)
    if dash:c.setDash(dash,0)
    p=c.beginPath()
    p.moveTo(data[0][0],H-data[0][1])
    for x,y in data[1:]:p.lineTo(x,H-y)
    c.drawPath(p,stroke=1,fill=0)
    c.restoreState()
def t(x,y,msg,sz=11,face='reg',col=ink,right=False,cen=False,lim=None,spacing=0):
    width=pdfmetrics.stringWidth(msg,face,sz)+max(0,len(msg)-1)*spacing
    if lim is not None:assert width<=lim,(msg,width,lim)
    if right:x-=width
    if cen:x-=width/2
    assert x>=l-.25 and x+width<=r+.25 and y-sz>=17 and y<H-21,(msg,x,y,width)
    fill(col)
    text=c.beginText(x,H-y)
    text.setFont(face,sz)
    text.setCharSpace(spacing)
    text.textOut(msg)
    c.drawText(text)
    b=(x,y-sz*.77,x+width,y+sz*.19)
    for q,title in boxes:
        dx=min(b[2],q[2])-max(b[0],q[0])
        dy=min(b[3],q[3])-max(b[1],q[1])
        assert dx<.1 or dy<.1,(title,msg,dx,dy)
    boxes.append((b,msg))
def para(x,y,msg,lim,sz=11.35,lh=15,face='reg',col=dim):
    a=''
    for word in msg.split():
        b=(a+' '+word).strip()
        if pdfmetrics.stringWidth(b,face,sz)>lim:
            t(x,y,a,sz,face,col,lim=lim)
            y+=lh
            a=word
        else:a=b
    t(x,y,a,sz,face,col,lim=lim)
    return y
def icon(x,y):
    box(x,y,24,24,head,7)
    pts=[(x+4,y+17),(x+9,y+17),(x+9,y+15.75)]
    for k in range(51):
        a=math.radians(120+k*300/50)
        pts.append((x+12+6*math.cos(a),y+10.5+6*math.sin(a)))
    pts.extend([(x+15,y+15.75),(x+15,y+17),(x+20,y+17)])
    curve(pts,cream,1.85)
    for xx in [4.4,19.6]:dot(x+xx,y+17,1.65,'#FFAA58')
    for xx in [9.9,14.1]:dot(x+xx,y+10.5,1.1,cream)
def header(pg,section,title,sub):
    boxes.clear()
    c.bookmarkPage('p'+str(pg))
    c.addOutlineEntry(title,'p'+str(pg),0)
    icon(l,25)
    t(l+30,43.5,'Ohmkind',18,'bold',head)
    t(r,41.6,'FIRST CIRCUITS    /    '+section,9.4,'bold',teal,right=True,spacing=.85)
    line(l,60,r,60)
    t(l,97,title,31.5,'bold',ink,lim=w)
    t(l,118,sub,12.4,'reg',dim,lim=w)
def footer(pg,name):
    line(l,783,r,783)
    t(l,802,'Simulation only',10.1,'bold',teal)
    t(l+85,802,'Keep physical hardware disconnected and unpowered.',9.75,'reg',dim,lim=270)
    t(r,802,name+'    /    0'+str(pg),10.2,'bold',ink,right=True)
    print(pg,len(boxes),'labels',flush=True)
    c.showPage()
def label(x,y,val):
    t(x,y,val,9.55,'bold',teal,spacing=.86)
def step(x,y,n,ttl,txt,end):
    dot(x+9.5,y-4.5,9.5,head)
    t(x+9.5,y-1.1,n,10.3,'bold',white,cen=True)
    t(x+28,y,ttl,13.2,'bold',ink)
    a=para(x+28,y+17,txt,end-x-28)
    return a
def hero(x,y,width):
    factor=width/914
    c.saveState()
    p=c.beginPath()
    p.roundRect(x,H-y-434*factor,width,434*factor,8)
    c.clipPath(p,stroke=0)
    c.drawImage(ImageReader(str(art)),x-32*factor,H-y-(1045-128)*factor,1440*factor,1045*factor,mask='auto')
    c.restoreState()
def timing(y):
    box(l,y,w,116,ink,9)
    dat=[a for a in d['trace'] if 450<=a['time']<=780]
    assert len(dat)==34
    xx=lambda time:l+18+(w-36)*(time-450)/330
    yy=lambda v:y+79-68*v
    p,q,z=map(xx,d['moments'])
    box(q,y+31,z-q,55,'#254745')
    for value in [0,.3,.6]:
        line(l+18,yy(value),r-18,yy(value),'#52706b',.6,[3,4] if value else None)
    line(q,y+31,q,y+86,'#bbd9cc',.7,[2,2])
    line(z,y+31,z,y+86,orange,.9,[2,2])
    curve([(xx(a['time']),yy(a['v'])) for a in dat],mint,2.3)
    curve([(l+18,y+86),(z,y+86),(z,y+41),(r-18,y+41)],orange,2.25)
    for j in [510,520]:
        row=next(a for a in dat if a['time']==j)
        dot(xx(j),yy(row['v']),3.1,ink,mint,1.45)
    dot(z,y+41,3.1,ink,orange,1.45)
    t(l+18,y+20,'A   Filtered soil signal',10.7,'bold',mint)
    t((q+z)/2,y+20,'150 ms wait',10.7,'bold',white,cen=True)
    t(r-18,y+20,'Flag request',10.7,'bold',orange,right=True)
    t(p-4,y+104,'510 ms',10.2,'bold',white,right=True)
    t(q+4,y+104,'520 ms',10.2,'bold',white)
    t(z,y+104,'670 ms',10.2,'bold',white,cen=True)
header(1,'DEVICE','Can a plant ask for water?','Raise the flag only when the soil is dry and there’s enough light.')
hero(l,138,339)
label(l+355,154,'TRY IT')
assert para(l+355,175,'Open Ohmkind.html and start with Fern friend.',w-355,11.6,15.4,'bold',ink)<=205
for i,(name,det,col) in enumerate([('Soil moisture','At most 30%',teal),('Light level','At least 35%',indigo)]):
    u=225+i*44
    dot(l+364,u-4,9,col)
    t(l+364,u-.6,'AB'[i],10.2,'bold',white,cen=True)
    t(l+381,u,name,11.5,'bold')
    t(l+381,u+15,det,11.2,'reg',dim)
line(l,316,r,316)
assert step(l,344,'1','Let the soil dry','Choose “Let soil dry” and watch the green line drop. The filter smooths out the change. The soil reading changes at 510 ms, but the rule becomes true at 520 ms.',r)<=393
timing(404)
assert step(l,548,'2','Look at one instant','Select “Rule met”, then “See inside”. At 520 ms the filtered signal is 0.246 V. The controller reads 1,006 out of 4,095. The 150 ms wait starts here.',r)<=602
assert step(l,623,'3','Cast a short shadow','Open “What if?” or “What if I change it?” Set B to Dark for 100 ms. The rule resets at 540 ms and holds again at 640 ms. The flag request moves from 670 to 790 ms.',r)<=676
box(l,690,w,74,mist,8)
label(l+14,710,'CHECK YOUR PREDICTION')
t(l+14,731,'Would 100 ms of dry soil be long enough?',13.4,'bold')
t(l+14,750,'Go back. Try “Short burst” (“Burst” on a phone). The 150 ms wait should keep the flag down.',11.2,'reg',dim,lim=w-28)
footer(1,'Fern friend')
def responses(y):
    box(l,y,w,169,mist,9)
    x0=l+48
    x1=l+343
    x=lambda i:x0+(x1-x0)*i/59
    z=lambda v:y+131-v*91
    label(l+16,y+22,'OUTPUT AFTER A VOLTAGE STEP')
    for v,q in [(1,'1 V'),(.5,'0.5'),(0,'0')]:
        line(x0,z(v),x1,z(v),grid)
        t(x0-9,z(v)+3,q,9.9,'reg',dim,right=True)
    for i,q in [(0,'50 µs'),(19,'1 ms'),(39,'2 ms'),(59,'3 ms')]:
        line(x(i),z(1),x(i),z(0),dim if i==19 else grid,.85 if i==19 else .6,[3,3] if i==19 else None)
        t(x(i),y+152,q,9.9,'bold' if i==19 else 'reg',ink if i==19 else dim,cen=True)
    line(l+365,y+16,l+365,y+153,grid)
    label(l+382,y+22,'AT 1 ms')
    for k,(source,col,q) in enumerate([('pre',ochre,'Before'),('post',teal,'After')]):
        values=d[source]['step']
        dash=[4,3.6] if not k else None
        curve([(x(i),z(v)) for i,v in enumerate(values)],col,2.15,dash)
        dot(x(19),z(values[19]),3.9,white,col,1.8)
        u=y+49+58*k
        line(l+382,u-3,l+402,u-3,col,2.25,dash)
        t(l+411,u,q,11.4,'bold',col)
        t(l+382,u+26,f'{values[19]:.3f} V',20.5,'bold',ink)
def contacts(y):
    x=l+15
    box(l,y,w,102,mist,8)
    label(x,y+20,'SAME HOLE')
    for i in range(3):
        t(x+22+25*i,y+38,str(i+4),9.8,'bold',dim,cen=True)
    for j in range(3):
        t(x+4,y+54+j*17,'ABC'[j],9.2,'bold',dim,cen=True)
        for i in range(3):
            dot(x+22+25*i,y+51+j*17,5.4 if (i,j)!=(1,1) else 8,white,teal if (i,j)==(1,1) else '#a7b9ad',1)
            dot(x+22+25*i,y+51+j*17,3.25 if (i,j)!=(1,1) else 5.8,ink if (i,j)!=(1,1) else ochre)
    line(x+52.7,y+62.3,x+55.5,y+59.5,ochre,1.25)
    line(x+55.5,y+59.5,x+94,y+59.5,ochre,1.25)
    t(x+97,y+63.8,'B5',12.4,'bold',ochre)
    line(l+150,y+15,l+150,y+87,grid)
    label(l+168,y+20,'TWO CONTACT READINGS')
    left,right=d['status']
    t(l+168,y+43,'Before',10.8,'bold',ochre)
    t(l+320,y+43,'After',10.8,'bold',teal)
    t(l+168,y+66,f"{left['r']:.1f} Ω",18,'bold',ink)
    t(l+320,y+66,f"{right['r']:.3f} Ω",18,'bold',ink)
    t(l+168,y+86,'Each simulated reading has about ±0.26 Ω uncertainty.',10.1,'reg',dim)
header(2,'BENCHGUIDE','Would you trust one volt?','Both readings settle near 1 V. At 1 ms, they’re more than half a volt apart.')
responses(139)
assert step(l,339,'1','Compare the two files','Open before.json from Examples (reve/examples in the full kit). Choose “Review file”, then “Inspect this record”. Compare the step response with the prediction at 1 ms.',r)<=392
assert step(l,411,'2','Check the repair','Select “The board changed”. The old readings expire. Select “Choose a fresh inspection” and open after.json. Check the faster rise, gain and phase, then save the repair report.',r)<=465
t(l+28,462,'Without files, try BenchGuide   /   Compare bench records   /   AD2 demo.',10.4,'bold',teal)
label(l,492,'WHY THE STEP MATTERS')
assert para(l,511,'A larger capacitor can slow the rise without changing the final voltage. Another capacitor in parallel could do the same. The waveform alone can’t tell which part changed.',w,11.35,15,'reg',dim)<=543
line(l,549,r,549)
t(l,575,'A separate puzzle',17.3,'bold')
t(r,574,'BenchGuide   /   Compare bench records   /   Contact demo',10.1,'bold',teal,right=True,lim=w-155)
contacts(591)
assert para(l,716,'One lead of resistor R1 is visible at B5, but its electrical contact is poor. Select “Replay the board edit”, then “Replay the new inspection”. The lead stays at B5. What evidence tells you the contact improved?',w,11.5,15.3,'reg',ink)<=766
footer(2,'Bench records')
c.save()
book=PdfReader(str(pdf))
assert d['turns']==[540,640,790]
assert len(book.pages)==2 and len(book.outline)==2
for i,tests in enumerate([['Let soil dry','See inside','0.246 V','670 ms','100 ms','790 ms','What if?'],['0.096 V','0.637 V','before.json','after.json','12.4 Ω','0.234 Ω','±0.26 Ω','B5']]):
    text=' '.join(book.pages[i].extract_text().split())
    assert 'Simulation only' in text
    assert all(t in text for t in tests),text
    (work/f'{tag}-text-{i+1}.txt').write_text(text)
subprocess.run(['pdftoppm','-scale-to','1300','-png',str(pdf),str(work/tag)],check=True)
print(tag,pdf.stat().st_size,sha256(pdf.read_bytes()).hexdigest())

