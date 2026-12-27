"""C 60-site guided carrier. Origin top left. Coordinates in .635 mm."""
import sys
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parents[2]))
from revb.pcb.boards import PCB

def horizontal(b,name,desc,x,y,nets):
    b.parts.append((name,desc,[(x+4*i,y,n) for i,n in enumerate(nets.split())]))

def tile():
    # One column. Repeated identical cards. All tagging circuitry is on the logic side.
    b=PCB('column',54,240)
    for i,l in enumerate('ABCDE'):
        y=12+i*16
        horizontal(b,'J'+l,'Keyed 1x6 contact carrier',6,y,f'T{l} DG KEY{l} F{l} NODE S{l}')
        b.add('D'+str(i+1),'WP710A10LID anode first',33,y,'LIGHT'+l+' DG',4)
        b.r(i+1,8,94+8*i,f'Q{l} LIGHT{l}','1k')
    # OE global positive disable, QF selects this column's resistor ID mux when low.
    b.dip('U1','SN74HC595N',9,145,'QB QC QD QE INH NC1 NC2 DG DO DV SCK LAT OE DI QA DV')
    b.cap(1,21,138,'DV DG')
    b.dip('U2','CD74HC4051E',9,195,'CHK2 TE BUSLOCAL CHK3 TD INH DG DG A2 A1 A0 TC TA CHK1 TB DV')
    b.cap(2,21,188,'DV DG')
    b.r(6,7,231,'INH DV','47k')
    b.r(7,7,181,'BUSLOCAL BUS','1k 1%')
    b.r(8,7,86,'CHK1 DG','330R 0.1%')
    b.r(9,7,133,'CHK2 DG','22k 0.1%')
    b.add('R10','100k 0.1%',31,204,'CHK3 DG',16)
    b.add('JIO','Captive logic pigtail. Solder only',47,137,'DV DG DI DO SCK LAT OE A0 A1 A2 BUS')
    b.add('JTEST','Captive analog pigtail. Solder only',45,21,'FA SA FB SB FC SC FD SD FE SE NODE NODE NODE')
    return b

def tag():
    b=PCB('lead',32,15)
    horizontal(b,'P1','1x6 male pin 3 removed',6,4,'ID RET KEY LEAD LEAD LEAD')
    b.add('R1','Tag resistor vertical 0.1%',6,10,'ID RET',4)
    b.header('J1',22,10,'LEAD')
    return b

def head():
    b=PCB('hub',111,103)
    b.header('J1',8,14,'DV DG SDI CLK LATCH BLANK A0 A1 A2 ADC LAST')
    b.add('J2','Captive logic trunk. Solder only',103,14,'DV DG DI DO SCK LAT OE A0 A1 A2 BUS')
    b.r(1,26,10,'DV OE','10k')
    for i,(a,c) in enumerate([('SDI','DI'),('CLK','SCK'),('LATCH','LAT'),('BLANK','OE'),('DO','LAST')],2):
        b.r(i,26,3+8*i,a+' '+c,'100R')
    b.r(7,65,52,'DV BUS','10k 0.1%')
    b.r(8,65,62,'BUS ADC','470R')
    b.cap(1,45,78,'DV DG','1u',8)
    b.cap(2,45,88,'ADC DG','1n')
    for i,n in enumerate(['SCK','LAT','DI','A0','A1','A2']):
        b.r(9+i,70,8+i*7,n+' DG','47k')
    return b

def selector():
    # Use separate identical boards for high/low force and high/low sense.
    # High DIS disables both the high group and low return.
    b=PCB('selector',252,214)
    for i,l in enumerate('ABCDEFZ'):
        x=12+61*(i%4); y=30+95*(i//4)
        addr='L' if l=='Z' else 'H'
        common='LO' if l=='Z' else 'HI'
        dis='DIS' if l=='Z' else 'OUT'+str(i)
        b.add('J'+l,'Captive cold pigtail. Solder only',x,y,' '.join(l+str(j) for j in range(1,13)))
        b.dip('U'+str(i+1),'CD74HC4067E',x+16,y,
              f'{common} {l}8 {l}7 {l}6 {l}5 {l}4 {l}3 {l}2 {l}1 {addr}0 {addr}1 G {addr}3 {addr}2 {dis} NC{l}15 NC{l}14 NC{l}13 NC{l}12 {l}12 {l}11 {l}10 {l}9 V',24)
        b.cap(i+1,x+36,y-7,'V G')
        if l!='Z': b.r(i+1,x+20,y+53,f'{dis} V','47k')
    # Decoder A/B/C, two active low enables, G1 high, outputs 7 to 0 then VCC.
    b.dip('U8','SN74HC138N',211,122,'Y0 Y1 Y2 DIS G V NC7 G NC6 OUT5 OUT4 OUT3 OUT2 OUT1 OUT0 V')
    b.cap(8,222,115,'V G')
    b.header('JCTRL',242,114,'V G DIS H0 H1 H2 H3 L0 L1 L2 L3 Y0 Y1 Y2')
    b.header('JPROBE',210,174,'HI LO')
    b.r(7,208,164,'DIS V','10k')
    for i,n in enumerate('H0 H1 H2 H3 L0 L1 L2 L3 Y0 Y1 Y2'.split()):
        b.r(8+i,12+39*(i%6),188+10*(i//6),n+' G','47k')
    return b

BOARDS=[tile(),tag(),head(),selector()]
