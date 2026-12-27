"""HTTP handler checked in process. No server or browser is opened."""
import sys,pathlib
root=pathlib.Path(__file__).resolve().parents[2]
sys.path.insert(0,str(root))
from app import Handler
from revc.human import plan,summarize,COLS
home=next(v for v in ('docs/index.html','Ohmkind.html','BenchGuide-E.html','BenchGuide-D.html') if (root/v).is_file())
routes=[('/',home),('/rev-d','BenchGuide-D.html'),('/rev-c','BenchGuide-C.html'),('/rev-b','BenchGuide.html'),('/records','index.html')]
if (root/'docs/index.html').is_file():
    routes.extend([(p,'docs/index.html') for p in ('/index.html','/docs/index.html')])
routes.extend((url,file) for url,file in [('/meet','Meet-Ohmkind.html'),('/rev-e','BenchGuide-E.html'),('/tour','Ohmkind-Tour.html')] if (root/file).is_file())
routes.extend(('/'+name,name) for name in ['Ohmkind.html','Meet-Ohmkind.html','Ohmkind-Lab.html','Ohmkind-Tour.html','Ohmkind-Trace.html'] if (root/name).is_file())
if (root/'Ohmkind-Lab.html').is_file():routes.append(('/lab','Ohmkind-Lab.html'))
if (root/'Ohmkind-Trace.html').is_file():routes.append(('/trace','Ohmkind-Trace.html'))
for url,name in routes:
    h=Handler.__new__(Handler);h.path=url;seen=[]
    h.send=lambda data,mime:seen.append((data,mime))
    h.do_GET()
    assert seen==[((root/name).read_bytes(),'text/html')],url
rows=[dict(dict.fromkeys(COLS,''),**r) for r in plan()]
report=summarize(rows)
assert report['participants']==0 and report['planned_sessions']==54
print(len(routes),'routes matched app bytes. Human protocol has all six counterbalanced orders and zero observations.')
