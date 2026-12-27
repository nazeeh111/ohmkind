"""Rev D. 0.3175 mm top-left drawing grid. PTH pads round, all SMD on top."""
from pathlib import Path
import math
P=.3175
TAPS=[24+16*i for i in range(12)]
DIMS=(240,182)
COL_GP=(0,1,2,3,4,5,6,7,8,9,11,12)
ROW_GP=(13,14,15,16,17)
PIN_GP=[0,1,None,2,3,4,5,None,6,7,8,9,None,10,11,12,13,None,14,15,16,17,None,18,19,20,21,None,22,None,26,27,None,28,None,None,None,None,None,None]
class Board:
    def __init__(self,name):
        self.name=name;self.w,self.h=DIMS;self.parts=[];self.pads=[]
        self.mounts=[(10,10),(230,10),(10,172),(230,172)]
    def add(self,ref,part,kind,nets,xy,size,drill=0,rotation=0):
        labels=nets.split() if isinstance(nets,str) else nets
        assert len(xy)==len(labels),(ref,nets,xy)
        self.parts.append(dict(ref=ref,value=part,package=kind,
            x=round(sum(x for x,y in xy)*P/len(xy),6),y=round(sum(y for x,y in xy)*P/len(xy),6),rotation=rotation))
        for i,((x,y),n) in enumerate(zip(xy,labels)):
            assert all(type(a)==int for a in (x,y))
            self.pads.append(dict(ref=ref,pin=i+1,net=n,x=x,y=y,w=size[0],h=size[1],drill=drill))
    def line(self,ref,x,y,nets,part='Captive solder pads',dx=8,dy=0,drill=1.0,outer=1.65):
        ns=nets.split() if isinstance(nets,str) else nets
        self.add(ref,part,'PTH',ns,[(x+i*dx,y+i*dy) for i in range(len(ns))],(outer,outer),drill)
    def chip(self,ref,x,y,nets,part,vertical=False):
        xy=[(x,y-3),(x,y+3)] if vertical else [(x-3,y),(x+3,y)]
        self.add(ref,part,'0603',nets,xy,(.84,.94) if not vertical else (.94,.84),rotation=270 if vertical else 0)
    def soc(self,ref,x,y,nets,part,wide=False,across=False):
        n=len(nets.split());assert n in (14,16,24)
        half=15 if wide else 9
        xy=[(-half,-n+2+i*4) for i in range(n//2)]
        xy+=[(-u,v) for u,v in xy[::-1]]
        if across:xy=[(v,-u) for u,v in xy]
        self.add(ref,part,'SOIC-'+str(n),nets,[(x+u,y+v) for u,v in xy],(.60,1.62) if across else (1.62,.60),rotation=90 if across else 0)
    def port(self,mode):
        for c,x in enumerate(TAPS,1):
            ns=['T'+str(c)]*2 if mode=='deck' else ['T'+str(c),'NC_S'+str(c)] if mode=='scope' else ['F'+str(c),'S'+str(c)]
            self.line('J'+str(c),x,12,ns,'Dock pair '+mode,dx=0,dy=8)
    def control(self):
        self.line('JC',66,165,'V G DIS A0 A1 A2 A3 B0 B1 B2 B3')
        self.chip('RE',82,153,'DIS V','10k')
        for i in range(8):self.chip('RP'+str(i+1),90+8*i,151,('A' if i<4 else 'B')+str(i%4)+' G','47k',True)
        self.chip('CB',65,153,'V G','1u')
    def mux(self,j,x,y,bank,names,common):
        # SOIC DW. All unassigned channels open. Active-high DIS.
        c=names+['NC%d_%d'%(j,i) for i in range(12,16)]
        nets=[common,*c[7::-1],bank+'0',bank+'1','G',bank+'3',bank+'2','DIS',*c[15:7:-1],'V']
        self.soc('U'+str(j),x,y,' '.join(nets),'CD74HC4067M96',True)
        self.chip('CM'+str(j),x+14,y-27,'V G','100n')
def deck():
    b=Board('guide');b.port('deck')
    for c,x in enumerate(TAPS,1):
        b.line('H'+str(c),x,34,['T'+str(c)]*5,'SS-105-T-2',0,8,.90,1.57)
        for j,name in enumerate('ABCDE'):
            b.chip('D'+name+str(c),x+8,34+8*j,'AC'+str(c)+' K'+name,'Red LED anode 1')
        b.chip('R'+str(c),x+8,80,'GP%d AC%d'%(COL_GP[c-1],c),'1k',True)
    # Pico with USB at the left. Pin 1 is LOWER left in this top view when USB faces left.
    xy=[(14+8*i,160) for i in range(20)]+[(14+8*i,104) for i in range(19,-1,-1)]
    nets=[]
    for i,p in enumerate(PIN_GP,1):
        nets.append('GP'+str(p) if p in COL_GP else 'K'+'ABCDE'[ROW_GP.index(p)] if p in ROW_GP else 'OPEN'+str(i))
    b.add('U1','Raspberry Pi Pico','PICO-40',nets,xy,(1.68,1.68),1.05,90)
    return b
def receiver():
    b=Board('scope');b.port('scope')
    for c,x in enumerate(TAPS,1):
        b.chip('RI'+str(c),x,30,'T%d IN%d'%(c,c),'4.7k 1%',True)
        # Nexperia BAV199 1 = anode 1, 2 = cathode 2, 3 = K1/A2.
        b.add('D'+str(c),'BAV199','SOT23','G V IN'+str(c),[(x-3,47),(x+3,47),(x,41)],(1.0,1.15))
        b.chip('RO'+str(c),x,86,'BUF%d P%d'%(c,c),'330R',True)
    for j in range(3):
        x=48+64*j
        # Feedback before the output isolation resistor.
        a,t,u,v=[4*j+i for i in (2,3,4,1)]
        word=lambda k:['BUF'+str(k),'BUF'+str(k),'IN'+str(k)]
        b.soc('U'+str(1+j),x,65,' '.join([*word(a),'V',*word(t)[::-1],*word(u),'G',*word(v)[::-1]]),'TLV9064IDR',across=True)
        b.chip('C'+str(1+j),x,83,'V G','100n')
    for j,(x,bank) in enumerate([(50,'A'),(168,'B')]):
        b.mux(4+j,x,120,bank,['P'+str(i) for i in range(1,13)],'OM'+bank)
        b.chip('RJ'+bank,x-25,98,'OM'+bank+' CH'+str(j+1),'470R',True)
    b.control()
    b.line('JS',165,165,'CH1 G CH2 G')
    return b
def cold():
    # Two identical stackable PCBs. One selects the high pair, the other the low pair.
    b=Board('cold');b.port('cold')
    for j,(x,role) in enumerate([(61,'F'),(178,'S')],1):
        b.mux(j,x,82,'Y',[role+str(i) for i in range(1,13)],role+'COM')
    b.line('JC',88,165,'V G DIS Y0 Y1 Y2 Y3')
    b.chip('RE',101,151,'DIS V','10k')
    for i in range(4):b.chip('RP'+str(i+1),112+8*i,151,'Y'+str(i)+' G','47k',True)
    b.chip('CB',87,151,'V G','1u')
    b.line('JP',29,146,'FCOM SCOM')
    return b
def cutoff():
    b=Board('cutoff')
    b.line('J1',34,15,'V G PERMIT ARM REQ ARMED DIS WINDOW')
    for i,t in enumerate(['PERMIT','ARM','REQ'],1):b.chip('R'+str(i),42+i*10,30,t+' G','10k',True)
    for n,x,y,part,ns in [
       (1,42,62,'SN74HC74D','PERMIT IDLE CLK V ARMED NC1 G NC2 NC3 V G G G V'),
       (2,106,62,'CD74HC221M96','G REQ ARMED NC4 NC5 NC6 NC7 G G G G NC8 WINDOW CT RT V'),
       (3,173,62,'SN74HC00D','WINDOW ARMED NW NW NW W G DIS W REQ RUN DIS DIS V'),
       (4,174,121,'SN74HC14D','REQ IDLE ARM NAC NAC CLK G NC9 G NC10 G NC11 G V')]:
        b.soc('U'+str(n),x,y,ns,part)
        b.chip('C'+str(n),x+8,y-21,'V G','100n')
    b.chip('R4',125,53,'RT V','390k 1%',True)
    b.line('C5',138,54,'CT RT','1u film 5%',dx=0,dy=16,drill=.85)
    b.chip('R5',201,65,'DIS V','10k',True)
    b.line('J2',24,120,'V LINK','Open interlock gap DNP',dx=0,dy=8)
    for i,y in enumerate((111,141),1):
        q='L'+'AB'[i-1]
        b.chip('R'+str(5+i),54,y,'LINK '+q,'330R')
        b.add('K'+str(i),'AQY212EH','DIP-4',q+' SINK '+('MID SRC' if i==1 else 'OUT MID'),[(81,y),(81,y+8),(105,y+8),(105,y)],(1.65,1.65),.9)
    b.line('Q1',40,154,'G BASE SINK','2N3904 E-B-C',4,0,.78,1.10)
    b.chip('R8',61,165,'BASE RUN','2.2k')
    b.chip('R9',42,165,'BASE G','47k')
    b.chip('R10',130,140,'OUT LIMITED','470R 1%',True)
    b.line('J3',121,164,'SRC LIMITED')
    b.line('J4',202,41,'DIS G V RUN',dx=8)
    return b
def kelvin():
    b=Board('kelvin')
    b.line('J1',21,29,'POS G NEG FEED')
    b.chip('R1',60,37,'FEED LO','33k 1%')
    b.chip('R2',60,51,'LO G','150R 1%')
    b.chip('R3',60,65,'LO FH','100R 0.1%')
    b.line('J2',28,114,'FH SH SL G','Captive solder pads',dx=0,dy=8)
    for i,(a,z) in enumerate([('FH','LO'),('SL','SH')]):
        y=37+79*i
        b.chip('R'+str(4+2*i),86,y+8,a+' N'+str(i+1),'1k')
        b.chip('R'+str(5+2*i),86,y+16,z+' P'+str(i+1),'1k')
        b.add('U'+str(i+1),'INA126P','DIP-8',' '.join(['L'+str(i),'N'+str(i+1),'P'+str(i+1),'NEG','G','V'+str(i+1),'POS','H'+str(i)]),[(120,y+8*j) for j in range(4)]+[(144,y+8*j) for j in range(3,-1,-1)],(1.6,1.6),.9)
        b.chip('R'+str(8+i),132,y-5,'L%d H%d'%(i,i),'820R 0.1%')
        b.chip('C'+str(1+i*2),154,y+8,'POS G','100n',True)
        b.chip('C'+str(2+i*2),108,y+24,'NEG G','100n',True)
        b.chip('R'+str(10+i),169,y+16,'V%d CH%d'%(i+1,i+1),'1k')
    b.line('J3',206,75,'CH1 G CH2 G',dx=0,dy=8)
    return b
BOARDS=[deck(),receiver(),cold(),cutoff(),kelvin()]
