"""Full-size printed socket keys. Nominal artwork only, no dielectric or machining rating."""
from pathlib import Path
import xml.etree.ElementTree as ET
base=Path(__file__).parent
def sheet(first):
    body=['<svg xmlns="http://www.w3.org/2000/svg" width="210mm" height="297mm" viewBox="0 0 210 297">']
    def text(x,y,t,z=3,color='#193a39',align='start'):
        body.append(f'<text x="{x}" y="{y}" font-family="Helvetica,Arial,sans-serif" font-size="{z}" text-anchor="{align}" fill="{color}">{t}</text>')
    def rect(x,y,w,h,c='none',stroke='#99afaa',r=0):
        body.append(f'<rect x="{x}" y="{y}" width="{w}" height="{h}" rx="{r}" fill="{c}" stroke="{stroke}" stroke-width=".18"/>')
    def circle(x,y,r,c,s='#9a5d36'):
        body.append(f'<circle cx="{x}" cy="{y}" r="{r}" fill="{c}" stroke="{s}" stroke-width=".18"/>')
    rect(0,0,210,297,'white','none')
    text(7,15,'BenchGuide   /   Site labels',7)
    text(7,25,'Columns '+str(first)+'–'+str(first+5)+'    •    Top view    •    100% scale on A4',3.4)
    text(7,34,'Cut apart on the vertical rules. Leave clear space around every post and guide light.')
    for col in range(6):
        x=2.13+34.29*col;y=43
        rect(x,y,34.29,57,'#f1f5f2')
        text(x+28.2,y+4.6,str(col+first),3.6,'#14635d','middle')
        for j,ch in enumerate('ABCDE'):
            yy=y+(12+16*j)*.635
            rect(x+1.54,yy-1.95,17.24,3.90,'white','#385b58',.55)
            for i in range(6):
                xx=x+(6+4*i)*.635
                if i==2:rect(xx-.75,yy-.75,1.5,1.5,'#ea9e6a','none')
                else:circle(xx,yy,.46,'#9bada8','#9bada8')
            circle(x+22.225,yy,1.82,'white')
            text(x+28.3,yy+1.35,ch+str(first+col),3.35,'#174c48','middle')
    text(7,114,'Adapter orientation',5)
    rect(7,121,196,51,'#eff4f2','none',3)
    for j,(name,col) in enumerate(zip(['Tag','Return','Key','Force','Node','Sense'],['#425f72','#425f72','#b95a34','#096862','#096862','#096862'])):
        xx=25+32*j
        if j==2:rect(xx-4.5,134,9,9,col,'none')
        else:circle(xx,138.5,5,col,'none')
        text(xx,155,name,3.5,col,'middle')
        text(xx,164,str(j+1),3,col,'middle')
    text(7,187,'Keep the electronics disconnected',5)
    for j,t in enumerate(['1   Confirm the blocked third position on the socket and missing plug pin before insertion.',
                          '2   One lead adapter occupies one site. On each strip, the five node terminals share copper.',
                          '3   The resistor code reports the adapter identity. Its two contacts are separate from the DUT.',
                          '4   Force and sense are for a gated cold fixture. No bench release is provided.',
                          '5   A paper label cannot provide keying, insulation or mechanical protection.']):
        text(7,198+9*j,t,3.2)
    rect(7,256,100,.5,'#173d3b','none')
    text(7,265,'100 mm reference. Reject a print that has been scaled.',3.2)
    text(7,285,'Engineering sample    /    Rev C    /    Confirm actual sockets, LED flanges and cover fit first.',3.0)
    out=base/('labels-%02d-%02d.svg'%(first,first+5))
    out.write_text(''.join(body)+'</svg>')
    ET.parse(out)
for first in [1,7]:sheet(first)
