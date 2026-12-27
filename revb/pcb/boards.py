"""Board descriptions in 0.635 mm grid units, origin top left, top view."""
class PCB:
    def __init__(self,name,w,h):
        self.name=name;self.w=w;self.h=h;self.parts=[]
    def add(self,ref,value,x,y,nets,pitch=4,across=0):
        pins=nets.split(); coords=[]
        for i,n in enumerate(pins):
            if across:
                dx,dy=(0,i*4) if i<len(pins)//2 else (across,4*(len(pins)-1-i))
            elif ref[0] in 'RC' or ref.startswith('D'):
                dx,dy=i*pitch,0
            else: dx,dy=0,i*pitch
            coords.append((x+dx,y+dy,n))
        self.parts.append((ref,value,coords))
    def dip(self,ref,v,x,y,nets,width=12):self.add(ref,v,x,y,nets,across=width)
    def header(self,ref,x,y,nets):self.add(ref,'2.54 mm header',x,y,nets)
    def r(self,num,x,y,nets,v='10k'):self.add('R'+str(num),v,x,y,nets,16)
    def cap(self,num,x,y,nets,v='100n',pitch=4):self.add('C'+str(num),v,x,y,nets,pitch)

def scan():
    b=PCB('scan',178,148)
    b.header('J1',8,44,' '.join('T'+str(i+1) for i in range(12)))
    # One resistor per tap, clamp to both rails. Each protected node fans to two muxes.
    for i in range(12):
        y=10+11*i; n='P'+str(i+1)
        b.r(i+1,18,y,'T%d %s'%(i+1,n))
        b.add('D'+str(2*i+1),'1N4148 anode first',42,y,'G '+n,12)
        b.add('D'+str(2*i+2),'1N4148 anode first',61,y,n+' V',12)
    for k,s in enumerate('AB'):
        y=15+70*k
        b.dip('U'+str(k+1),'CD74HC4067E',88,y,
              f'{s} P8 P7 P6 P5 P4 P3 P2 P1 {s}0 {s}1 G {s}3 {s}2 DIS G G G G P12 P11 P10 P9 V',24)
        b.cap(k+1,110,y-7,'V G')
    b.dip('U3','MCP6002-I/P',137,66,'OA OA A G B OB OB V')
    b.cap(3,146,59,'V G')
    b.r(13,140,44,'OA CH1','1k'); b.r(14,140,96,'OB CH2','1k')
    b.r(15,136,113,'DIS V')
    b.header('J2',168,10,'V G DIS A0 A1 A2 A3 B0 B1 B2 B3')
    b.header('J3',168,66,'CH1 G CH2 G')
    return b

def cutoff():
    b=PCB('cutoff',178,111)
    b.header('J1',7,14,'V G PERMIT ARM REQ ARMED DIS WINDOW')
    b.r(1,16,12,'PERMIT G');b.r(2,16,21,'ARM G');b.r(3,16,30,'REQ G')
    # Positive-edge latch, asynchronous active-low fault. Unused half reset.
    b.dip('U1','SN74HC74N',44,17,'PERMIT IDLE CLK V ARMED NC1 G NC2 NC3 V G G G V')
    b.cap(1,55,10,'V G')
    # A low, B rising. 1Q pin 13. Unused second one-shot held reset.
    b.dip('U2','CD74HC221E',79,17,'G REQ ARMED NC4 NC5 NC6 NC7 G G G G NC8 WINDOW CT RT V')
    b.cap(2,91,10,'V G')
    b.cap(3,99,27,'CT RT','1u film 5%',8)
    b.r(4,98,17,'RT V','390k 1%')
    b.dip('U3','SN74HC00N',127,17,'WINDOW ARMED NW NW NW W G DIS W REQ RUN DIS DIS V')
    b.cap(4,138,10,'V G')
    b.r(5,150,24,'DIS V')
    b.dip('U4','SN74HC14N',124,78,'REQ IDLE ARM NAC NAC CLK G NC9 G NC10 G NC11 G V')
    b.cap(5,136,71,'V G')
    # Independent manual hardware link shipped unpopulated supplies both LEDs.
    b.header('J2',15,61,'V LINK')
    b.r(6,31,61,'LINK LA','330');b.r(7,31,79,'LINK LB','330')
    b.dip('K1','AQY212EH',59,61,'LA SINK MID SRC')
    b.dip('K2','AQY212EH',59,79,'LB SINK OUT MID')
    b.add('Q1','2N3904 E-B-C',18,84,'G BASE SINK')
    b.r(8,31,93,'BASE RUN','2.2k');b.r(9,31,101,'BASE G','47k')
    b.r(10,88,61,'OUT LIMITED','470R 1%')
    b.header('J3',116,61,'SRC LIMITED')
    b.header('J4',146,62,'DIS G V RUN')
    return b

def kelvin():
    b=PCB('kelvin',164,112)
    # Isolated, cold-only two-terminal loop. Force divider <16mV unloaded.
    b.header('J1',8,13,'POS G NEG FEED')
    b.r(1,20,14,'FEED LO','33k 1%')
    b.r(2,20,24,'LO G','150R 1%')
    b.r(3,20,34,'LO FH','100R 0.1%')
    b.header('J2',8,62,'FH SH SL G')
    # Current measured across R3 and potential measured at two separate contacts
    for i,(lo,hi) in enumerate([('FH','LO'),('SL','SH')]):
        y=16+51*i; n=i+1
        b.r(4+i*2,42,y+4,lo+' N'+str(n),'1k')
        b.r(5+i*2,42,y+13,hi+' P'+str(n),'1k')
        b.dip('U'+str(n),'INA126P',75,y,f'R{n}A N{n} P{n} NEG G O{n} POS R{n}B')
        b.r(8+i,73,y-9,f'R{n}A R{n}B','820R 0.1%' if i==0 else '820R 0.1%')
        b.cap(1+2*i,94,y+4,'POS G');b.cap(2+2*i,70,y+20,'NEG G')
        b.r(10+i,111,y+8,'O%d CH%d'%(n,n),'1k')
    b.header('J3',147,42,'CH1 G CH2 G')
    return b

def fixture():
    # A split test clip lands two wires on a lead. The other two terminate at independent strip pickups.
    b=PCB('breakout',64,50)
    b.header('J1',8,18,'FH SH SL FL')
    b.header('J2',46,8,'FH SH')
    b.header('J3',46,34,'SL FL')
    return b

BOARDS=[scan(),cutoff(),kelvin(),fixture()]
