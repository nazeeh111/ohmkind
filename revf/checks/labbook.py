"""Validate the native exercises without claiming browser rendering."""
from html.parser import HTMLParser
from pathlib import Path
import hashlib
import json
import re
import sys

base=Path(__file__).resolve().parents[1]
root=base.parent


def need(t,msg):
    if not t:raise ValueError(msg)


class Reader(HTMLParser):
    def __init__(self):
        super().__init__()
        self.ids=set()
        self.roles={}
        self.labels=[]
        self.refs=[]
        self.articles=[]
        self.figures=0
        self.disclosures=0
        self.keys=0

    def handle_starttag(self,tag,attrs):
        d=dict(attrs)
        need(tag not in ('script','iframe','object','audio','video','form'),'Unexpected external dependency')
        if 'id' in d:
            need(d['id'] and d['id'] not in self.ids,'Duplicate id '+d['id'])
            self.ids.add(d['id'])
        if tag=='input':
            need(d['type']=='radio' and 'checked' not in d,'Unexpected answer preset')
            self.roles.setdefault(d['name'],[]).append((d['id'],d['aria-describedby']))
        if tag=='label':self.labels.append(d['for'])
        if tag=='a':self.refs.append(d['href'])
        if tag=='article':self.articles.append(d['id'])
        if tag=='svg' and d.get('role')=='img':
            need(len(d.get('aria-label',''))>20,'Missing diagram description')
            self.figures+=1
        if tag=='details':self.disclosures+=1
        if tag=='legend':self.keys+=1


def verify():
    doc=root/'Ohmkind-Lab.html'
    text=doc.read_text()
    r=Reader()
    r.feed(text)
    r.close()
    need(r.articles==['timer','response','contact','probe','rule'] and r.figures==r.disclosures==r.keys==5,'Missing questions or figure equivalents')
    need(set(r.roles)==set(r.articles) and sum(map(len,r.roles.values()))==12 and len(r.labels)==12,'Answer groups')
    for key,rows in r.roles.items():
        need(len(rows)>1,'Only one choice')
        for name,desc in rows:need(r.labels.count(name)==1 and desc in r.ids,'Missing input label or feedback')
    for ref in r.refs:
        if ref.startswith('#'):need(ref[1:] in r.ids,'Broken question link')
        else:need(ref in ('Ohmkind.html','Meet-Ohmkind.html') and (root/ref).is_file(),'External or missing link')
    groups=re.findall('<fieldset>(.*?)</fieldset>',text,re.S)
    need(len(groups)==5 and all(s.count('Exactly.')==1 and 'Look again.' in s for s in groups),'Answer mapping')
    need('input:checked~.feedback{display:block}' in text and text.count('class="feedback"')==12,'Native feedback missing')
    need('0.096 V' in text and '0.637 V' in text and '4.453°' in text and '12.4 Ω' in text and '234 mΩ' in text,'Reference values')
    return {'sha256':hashlib.sha256(doc.read_bytes()).hexdigest(),'questions':len(groups),'choices':len(r.labels),'figures':r.figures,'browser':False}


if __name__=='__main__':
    observed=verify()
    saved=base/'data/labbook.json'
    if '--record' in sys.argv:saved.write_text(json.dumps(observed,indent=2)+'\n')
    need(json.loads(saved.read_text())==observed,'The lab book has changed')
    print(observed)

