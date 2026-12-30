"""Portable inspection sheet for the offline SDK recheck. No instrument I/O."""
from html import escape
import math


INK='#152c27'
MUTED='#486159'
TEAL='#076548'
RUST='#a94721'
RULE='#d1ded5'
BAND='#c5dfd2'
PAPER='#fafaf5'
LABELS={'dc':'Steady voltage','step':'Step response','db':'Gain','phase':'Phase'}


def voltage(n):
    return f'{n*1000:.1f} mV' if abs(n)<1 else f'{n:.4g} V'


def text(x,y,value,sz=18,fill=INK,weight=500,align='start',mono=False):
    family='ui-monospace, Menlo, monospace' if mono else 'Arial, Helvetica, sans-serif'
    return (f'<text x="{x}" y="{y}" text-anchor="{align}" fill="{fill}" font-size="{sz}" '
            f'font-weight="{weight}" font-family="{family}">{escape(str(value))}</text>')


def rule(x,y,u,v,color=RULE,width=1,dash=''):
    extra=f' stroke-dasharray="{dash}"' if dash else ''
    return f'<line x1="{x}" y1="{y}" x2="{u}" y2="{v}" stroke="{color}" stroke-width="{width}"{extra}/>'


def graph(a,b):
    first,last=a['samples']['step'],b['samples']['step']
    lo,hi=zip(*b['stepBounds'])
    if not len(first)==len(last)==len(lo)==60 or a['stepInterval']!=b['stepInterval'] or a['stepInterval']!=50e-6:
        raise ValueError('A common 50 µs response grid is required')
    # Preserve the measured origin at 50 µs. The plot does not assume a
    # zero-valued sample at t=0. Include the latest tolerance band.
    ys=(*first,*last,*lo,*hi,0)
    if not all(math.isfinite(v) for v in ys) or any(l>h for l,h in zip(lo,hi)):
        raise ValueError('Unusable step measurements')
    top,bottom=max(.01,max(ys)),min(0,min(ys))
    scale=10**math.floor(math.log10((top-bottom)/4))
    spacing=next(k*scale for k in (1,1.5,2,2.5,3,4,5,6,8,10) if k*scale>=(top-bottom)/4)
    low=math.floor(bottom/spacing)
    high=math.ceil(top/spacing)
    x=lambda i:104+784*(i+1)/60
    y=lambda v:556-424*(v/spacing-low)/(high-low)
    selected=(0,1,3,5,9,14,19,24,29,39,49,59)
    def pts(seq,indices=selected):
        return ' '.join(f'{x(i):.2f},{y(seq[i]):.2f}' for i in indices)
    desc=f'At one millisecond the output went from {voltage(first[19])} to {voltage(last[19])}. Each line shows twelve of sixty samples.'
    elements=[
        '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1280 720" role="img" aria-labelledby="recheck-title recheck-desc">',
        '<title id="recheck-title">Step response before and after the change</title>',
        f'<desc id="recheck-desc">{escape(desc)}</desc>',
        f'<rect width="1280" height="720" rx="8" fill="{PAPER}"/>',
        text(40,54,'Step response',30,INK,650),text(40,88,'Output in volts',18,MUTED),
        text(888,54,'12 of 60 samples shown',17,MUTED,500,'end'),
        rule(928,40,928,612),text(968,54,'At 1 ms',30,INK,650),
        text(968,88,'Same time, both revisions',17,MUTED)]
    for tick in range(low,high+1):
        py=y(tick*spacing)
        elements.extend([rule(104,py,888,py,RULE if tick else MUTED),
                         text(88,py+6,f'{tick*spacing:.4g}',17,MUTED,500,'end',True)])
    for j in range(7):
        px=x(10*j-1)
        elements.extend([rule(px,556,px,564,MUTED),text(px,592,f'{j/2:g}',17,MUTED,500,'middle',True)])
    elements.extend([
        text(496,624,'Time after the input edge (ms)',18,MUTED,500,'middle'),
        f'<polygon points="{pts(lo)} {pts(hi,selected[::-1])}" fill="{BAND}"/>',
        rule(x(19),124,x(19),556,'#66837a',1.5,'3 5'),
        f'<polyline points="{pts(first)}" fill="none" stroke="{RUST}" stroke-width="3.5" stroke-dasharray="9 6" stroke-linejoin="round"/>',
        f'<polyline points="{pts(last)}" fill="none" stroke="{TEAL}" stroke-width="4" stroke-linejoin="round"/>'])
    for i in selected:
        elements.append(f'<circle cx="{x(i):.2f}" cy="{y(last[i]):.2f}" r="4" fill="{TEAL}"/>')
    for row,color,pos in [(first,RUST,164),(last,TEAL,304)]:
        elements.extend([
            f'<circle cx="{x(19):.2f}" cy="{y(row[19]):.2f}" r="8" fill="{PAPER}" stroke="{color}" stroke-width="4"/>',
            text(968,pos,'Before' if row is first else 'After',19,MUTED,600),
            text(968,pos+56,voltage(row[19]),36,color,650)])
    elements.extend([rule(968,256,1236,256),rule(968,396,1236,396),
        text(968,448,'Later model range',18,MUTED,600),
        text(968,488,voltage(lo[19]),24,INK,600),text(968,524,'to '+voltage(hi[19]),24,INK,600),
        text(968,580,'Includes receiver load',17,MUTED),
        text(968,606,'and component tolerance',17,MUTED),
        rule(40,648,1240,648),rule(104,680,156,680,RUST,3.5,'9 6'),text(172,687,'Before',18,INK,600),
        rule(356,680,408,680,TEAL,4),text(424,687,'After',18,INK,600),
        f'<rect x="604" y="672" width="52" height="16" fill="{BAND}"/>',
        text(672,687,'Later model range',18,INK,600),'</svg>'])
    return '\n'.join(elements)


CSS="""
*{box-sizing:border-box}
:root{color-scheme:light}
body{margin:0;background:#fafaf5;color:#152c27;font:16px/1.48 Arial,Helvetica,sans-serif}
main{max-width:1360px;padding:24px 40px 36px;margin:auto}
header,footer{display:flex;gap:8px 24px;flex-wrap:wrap;align-items:center;justify-content:space-between}
header{border-bottom:1px solid #bdcec6;padding-bottom:14px}
strong{font-size:22px;letter-spacing:-.05em}
header span,footer,p{color:#486159}
header span{font-size:14px}
h1{font:500 clamp(34px,5vw,64px)/1.05 Georgia,serif;letter-spacing:-.045em;margin:28px 0 12px}
h2{font-size:21px;letter-spacing:-.03em;margin:18px 0 9px}
p{max-width:76ch;margin:8px 0 16px}
.diagram-container{width:100%;overflow-x:auto;overscroll-behavior-inline:contain}
figure{margin:20px 0 24px}
svg{width:100%;min-width:1280px;display:block}
figcaption,footer{font-size:14px;color:#486159}
table{border-collapse:collapse;width:100%;font-variant-numeric:tabular-nums}
td,th{border-bottom:1px solid #cedbd4;text-align:right;padding:10px 6px}
th:first-child,td:first-child{text-align:left}
thead th{font-size:14px;color:#486159}
tbody th{font-weight:500}
.bad{color:#9f3c18;font-weight:600}
.ok{color:#076548;font-weight:600}
summary{cursor:pointer;padding:14px 0;font-weight:600}
footer{padding-top:16px;border-top:1px solid #bdcec6;margin-top:20px}
@media(max-width:720px){main{padding:14px 16px}body{font-size:15px}th,td{padding:9px 3px}.diagram-container{border:1px solid #cedbd4}figcaption,footer{font-size:13px}}
@media print{@page{size:A4 portrait;margin:12mm}body{font-size:10pt}main{padding:0}h1{font-size:29pt;margin:12px 0 4px}svg{min-width:0;width:100%;height:auto}figure,table{break-inside:avoid}figure{margin:8px 0}p{margin:3px 0 8px}h2{font-size:13pt;margin:9px 0}th,td{padding:4px}details{display:none}header,footer{padding:6px 0;margin:0}figcaption,footer,header span{font-size:9pt}}
"""


def sheet(report):
    # Deliberate allowlist. No user-controlled titles, identifiers,
    # net names, timestamps, file names, paths, metadata or raw strings.
    a,b=report['before'],report['after']
    if report['hardwarePermit'] is not False or report['hardwareVerified'] is not False:
        raise ValueError('Unsupported hardware flag')
    def label(t):
        rev=t['revision']
        if type(rev) is not int or not 0<rev<2**53:
            raise ValueError('Invalid revision')
        return f'Revision {rev}'
    status='Response back in range' if report['ok'] else 'Repair unconfirmed'
    origin='Simulated recording' if a['origin']==b['origin']=='simulated' else 'Imported recording'
    details=f"At 1 ms, the output was {voltage(a['samples']['step'][19])} before the change and {voltage(b['samples']['step'][19])} afterward."
    def outcome(check):
        n,count=check['outside'],check['count']
        if type(n) is not int or type(count) is not int or not 0<=n<=count or bool(check['pass'])!=(n==0):
            raise ValueError('Invalid check counts')
        return f'<td class="bad">{n} of {count}</td>' if n else f'<td class="ok">0 of {count}</td>'
    rows=''.join(f'<tr><th scope="row">{name}</th>'+outcome(a['checks'][key])+
                 outcome(b['checks'][key])+'</tr>' for key,name in LABELS.items())
    samples=''.join(f'<tr><th scope="row">{(j+1)/20:.2f}</th><td>{x:.6g}</td><td>{y:.6g}</td></tr>'
                    for j,(x,y) in enumerate(zip(a['samples']['step'],b['samples']['step'])))
    caption='The range uses the later receiver and design tolerances. Each decision uses all samples and its own revision’s limits.'
    intro='All six checks were repeated and the later recording passed.' if report['ok'] else 'The two recordings do not establish a repair. Review the original checks and both revisions.'
    return f"""<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'">
<title>BenchGuide · {status}</title>
<style>{CSS}</style>
</head>
<body>
<main>
<header><strong>BenchGuide</strong><span>{origin} · {label(a)} → {label(b)}</span></header>
<h1>{status}</h1>
<p>{intro} {escape(details)}</p>
<figure>
<div class="diagram-container" tabindex="0" role="region" aria-label="Step response chart, scroll horizontally for detail">
{graph(a,b)}
</div>
<figcaption>{caption}</figcaption>
</figure>
<h2>Samples outside the model range</h2>
<table>
<thead><tr><th scope="col">Check</th><th scope="col">Before</th><th scope="col">After</th></tr></thead>
<tbody>{rows}</tbody>
</table>
<p>Structure and identity were checked separately. Each recording contains ten sequential blocks. Each block used two channels together.</p>
<details><summary>All 60 step samples</summary>
<table><thead><tr><th scope="col">Time (ms)</th><th scope="col">Before (V)</th><th scope="col">After (V)</th></tr></thead>
<tbody>{samples}</tbody></table></details>
<footer><b>Hardware unverified</b><span>No permission to energize. Keep the prototype disconnected.</span></footer>
</main>
</body>
</html>
"""
