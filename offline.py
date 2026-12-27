"""Freeze the included replay and repair outputs for an offline file viewer."""
from bench import *
from study import read
import re
cases=read('observations.json');answers=read('answers.json'); fixes=read('repairs.json')
db={}
for key,case in cases.items():
    family,kind=answers[key]
    alt=case['plan']!=layout(parse(case['src']))
    name=family+'-'+kind+'-'+str(int(alt))
    if name in db: continue
    db[name]=dict(**analyze(**case),case=case)
    if key in fixes:
        fix=fixes[key]
        db[name]['fixed']=dict(**analyze(**fix),case=fix)
        db[name]['trace']=verify(case,fix)
assert len(db)==48
html=(ROOT/'index.html').read_text()
html=html.replace('Local workspace','Offline replay').replace('<label class="file">Import circuit','<label class="file" hidden>Import circuit')
html=html.replace('<option value="custom">Custom circuit</option>','')
html=html.replace('<details id="design">','<details hidden id="design">').replace('<details id="records">','<details hidden id="records">')
html=html[:html.index('async function api')]+'const db='+json.dumps(db,separators=(',',':')).replace('<','\\u003c')+'''
let loaded
async function api(q){
 if(q.action=='verify')return loaded.trace
 if(q.rev==2)return loaded.fixed
 loaded=db[$('deck').value+'-'+q.fault+'-'+Number(q.alternate)]
 return loaded
}
'''+html[html.index('function clear'):]
html=html.replace("fetch('/examples').then(r=>r.json())","Promise.resolve("+json.dumps(dict(examples=DECKS,faults=FAULTS))+")")
html=html.replace("JSON.stringify(v.case,null,2)","JSON.stringify(v.case,null,2)")
(ROOT/'Replay.html').write_text(html)
