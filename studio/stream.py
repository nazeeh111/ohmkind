"""Move the existing illustrations after the runnable application, unchanged."""
import json
import re
from pathlib import Path


def apply(text):
    line = re.search(r'^const photosF=(\{[^\n]+\})$', text, re.M)
    if not line:
        raise ValueError('Review the archived illustration library.')
    assets = json.loads(line[1])
    payload = {k: v.pop('data') for k, v in assets.items()}
    if len(payload) != 181 or not all(re.fullmatch('data:image/jpeg;base64,[A-Za-z0-9+/=]+', s)
                                      for s in payload.values()):
        raise ValueError('Unexpected illustration set.')
    metadata = json.dumps(assets, separators=(',', ':'))
    bank = json.dumps(payload, separators=(',', ':'))
    text = text[:line.start(1)] + metadata + text[line.end(1):]
    loader = Path(__file__).with_name('illustrations.js').read_text()
    if '</script' in loader.lower():
        raise ValueError('Invalid illustration loader.')
    first = text.index('function bootArtworkF(){')
    last = text.index('\n}', first) + 2
    text = text[:first] + loader + text[last:]
    replacements = [
        ('\n bootArtworkF()\n', '\n beginArtworkBG(paint)\n'),
        ('function photoF(g,key,x,y,w,h){', 'function photoF(g,key,x,y,w,h){\n bindArtworkBG(key)'),
        (" else g.add('<image xmlns:xlink=\"http://www.w3.org/1999/xlink\" x=\"'+x+",
         " else if(img.data)g.add('<image xmlns:xlink=\"http://www.w3.org/1999/xlink\" x=\"'+x+"),
        ('</script></body></html>', '</script><script type="application/json" id="benchguide-illustrations">'
         + bank + '</script></body></html>'),
        ('<body><svg width="0"', '''<body><div id="bg-boot" role="status"><span>BenchGuide</span><span>Opening the electronics studio…</span>
        <noscript>Enable JavaScript to use the simulator.</noscript></div>
        <div id="bg-media-warning" role="status" hidden>Illustrations unavailable. Reopen the complete file.</div><svg width="0"'''),
        (" paint()\n}\nmountD()", " paint()\n const boot=byId('bg-boot')\n if(boot)boot.hidden=true\n}\nmountD()"),
        ('<meta name="color-scheme" content="light">', '''<meta name="color-scheme" content="dark light">
<meta name="theme-color" content="#f8f8f4">
<meta property="og:title" content="BenchGuide · Electronics studio">
<meta property="og:description" content="From a circuit idea to a verified simulation. Draw a schematic, guide assembly one pin at a time and replay a repair.">
<link rel="icon" href="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 32 32'%3E%3Crect width='32' height='32' rx='7' fill='%23141920'/%3E%3Cpath d='M7 26V5h12a5.5 5.5 0 0 1 0 11h-5m4 0h2a5.5 5.5 0 1 1 0 11h-6' stroke='%2389e8c3' stroke-width='3.3' stroke-linecap='round' stroke-linejoin='round' fill='none'/%3E%3Ccircle cx='7' cy='26' r='3.2' fill='%23ffbf76'/%3E%3C/svg%3E">
<meta name="description" content="Design a sensor circuit, follow a signal to its pin and test a repair in BenchGuide. Open LTspice and SPICE projects or start with a working example. Runs offline.">''')
    ]
    for old, new in replacements:
        if text.count(old) != 1:
            raise ValueError('Review the startup hook ' + old[:36])
        text = text.replace(old, new)
    css = '''#bg-boot:not([hidden]){position:fixed;inset:0;z-index:1000;display:flex;align-items:center;justify-content:center;gap:14px;flex-wrap:wrap;background:#12171d;color:#b6c2d2;font:15px system-ui,sans-serif}
#bg-boot span:first-child{font-size:22px;letter-spacing:-.04em;font-weight:670;color:#8ee6c3}
#bg-media-warning:not([hidden]){position:fixed;bottom:0;left:0;z-index:90;background:#302821;padding:.6rem 1rem;color:#ffdaa4}
'''
    return text.replace('</style>', css + '</style>', 1)
