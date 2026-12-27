from http.server import BaseHTTPRequestHandler,ThreadingHTTPServer
from bench import *
import sys

def api(q):
    action=q['action']
    if action=='plan':
        p=parse(q['src']); plan=layout(p) if 'plan' not in q else q['plan']
        if not equivalence(p,plan): raise ValueError('non-equivalent layout')
        return dict(parts=p,plan=plan,diagnosis='unobserved',next='Follow the pin list. Observations required.',checks={})
    if action=='check' and 'raw' in q['case']:
        from revb.trials import ingest
        case=ingest(q['case'])
    elif action=='check':
        case=q['case'].get('case',q['case'])
    elif action=='fixture':
        case=replay(q['src'],q['out'],q['fault'],42,q.get('rev',1),q['alternate'])
    elif action=='verify':
        return verify(q['before'],q['after'])
    else: raise ValueError('unknown action')
    return dict(**analyze(**case),case=case)

class Handler(BaseHTTPRequestHandler):
    def send(self,data,mime='application/json',status=200):
        if mime=='application/json': data=json.dumps(data,allow_nan=False).encode()
        self.send_response(status)
        self.send_header('Content-Type',mime+'; charset=utf-8')
        self.send_header('Cache-Control','no-store')
        self.send_header('Content-Length',str(len(data)))
        self.end_headers(); self.wfile.write(data)
    def do_GET(self):
        if self.path=='/':
            # Earlier release checks run in isolated copies containing only their own bundles.
            for name in ('docs/index.html','Ohmkind.html','BenchGuide-E.html','BenchGuide-D.html','BenchGuide-C.html','BenchGuide.html'):
                if (ROOT/name).is_file(): return self.send((ROOT/name).read_bytes(),'text/html')
            return self.send_error(404)
        named={'/index.html':'docs/index.html','/docs/index.html':'docs/index.html',
               '/meet':'Meet-Ohmkind.html','/rev-e':'BenchGuide-E.html','/tour':'Ohmkind-Tour.html',
               '/lab':'Ohmkind-Lab.html','/trace':'Ohmkind-Trace.html','/Ohmkind-Trace.html':'Ohmkind-Trace.html',
               '/Ohmkind.html':'Ohmkind.html','/Meet-Ohmkind.html':'Meet-Ohmkind.html',
               '/Ohmkind-Lab.html':'Ohmkind-Lab.html','/Ohmkind-Tour.html':'Ohmkind-Tour.html'}
        if self.path in named and (ROOT/named[self.path]).is_file():
            return self.send((ROOT/named[self.path]).read_bytes(),'text/html')
        if self.path=='/rev-d' and (ROOT/'BenchGuide-D.html').is_file():
            return self.send((ROOT/'BenchGuide-D.html').read_bytes(),'text/html')
        if self.path=='/rev-c': return self.send((ROOT/'BenchGuide-C.html').read_bytes(),'text/html')
        if self.path=='/rev-b': return self.send((ROOT/'BenchGuide.html').read_bytes(),'text/html')
        if self.path=='/records': return self.send((ROOT/'index.html').read_bytes(),'text/html')
        if self.path=='/examples': return self.send(dict(examples=DECKS,faults=FAULTS))
        self.send_error(404)
    def do_POST(self):
        host='127.0.0.1:'+str(self.server.server_port)
        if (self.path!='/run' or self.headers.get('Host')!=host or
            self.headers.get('Origin','http://'+host)!='http://'+host or
            self.headers.get_content_type()!='application/json'):
            return self.send_error(403)
        try:
            n=int(self.headers['Content-Length'])
            if not 0<n<=128000: raise ValueError('size')
            result=api(json.loads(self.rfile.read(n)))
            self.send(result)
        except (TypeError,ValueError,LookupError,ArithmeticError,AttributeError,RecursionError) as e:
            self.send({'error':str(e)},status=400)

if __name__=='__main__':
    server=ThreadingHTTPServer(('127.0.0.1',int(sys.argv[1]) if len(sys.argv)>1 else 8731),Handler)
    print('BenchGuide running at http://127.0.0.1:%d/'%server.server_port,flush=True)
    server.serve_forever()
