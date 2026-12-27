#!/usr/bin/env python3
"""Reproducibly extend the reviewed, self-contained device engine. No network or npm."""
import argparse
import hashlib
import pathlib
import re

HERE = pathlib.Path(__file__).resolve().parent
ROOT = HERE.parent
TARGET = ROOT / 'docs' / 'index.html'
BASE = '8a7df1fd4ba8373584d0a47df51b2e4230412b81f1c6963fd3352282e1ac5d69'


def tuner():
    # Same constrained search as the local CLI. Only import the pure numerical core.
    source = (ROOT / 'revf/tune.cjs').read_text()
    source = source[source.index('const values='):source.index('function shelf(')]
    used = sorted(set(re.findall(r'\ba\.([a-zA-Z0-9]+F)\b', source)))
    if not used or 'require(' in source or 'module.exports' in source:
        raise ValueError('Review changes to the tuner')
    return 'const tuneBG=(()=>{const a={' + ','.join(used) + '}\n' + source + '\nreturn tune})()\n'


def build():
    data = (ROOT / 'Ohmkind.html').read_bytes()
    if hashlib.sha256(data).hexdigest() != BASE:
        raise ValueError('Unexpected parent application. Review its engine before rebasing.')
    text = data.decode()
    def edit(old, new, n=1):
        nonlocal text
        if text.count(old) != n:
            raise ValueError((old[:105], text.count(old), n))
        text = text.replace(old, new)
    def hook(signature, insert):
        start = 'function ' + signature + '{'
        edit(start, start + '\n ' + insert + '\n')
    edit('<title>Ohmkind · Device studio</title>', '<title>BenchGuide · Electronics studio</title>')
    edit('<main id="app" aria-label="Ohmkind">', '<main id="app" aria-label="BenchGuide">')
    edit("(activeF(s)?' · Ohmkind':' · BenchGuide')", "' · BenchGuide'")
    edit('else startGuideF(s,window.location?.hash)', 'else if(!startGuideF(s,window.location?.hash))openBG(s,window.location?.hash)')
    edit("const pagesF={", "const pagesF={bench:'Workspace',")
    edit("!['home','insight'].includes(f.page)", "!['home','insight','bench'].includes(f.page)")
    edit("animate&&f.page==='home'&&before[i]!==after[i]", "animate&&['home','bench'].includes(f.page)&&before[i]!==after[i]")
    edit("f.page==='home'&&f.mode==='hands'&&(f.at===155", "['home','bench'].includes(f.page)&&f.mode==='hands'&&(f.at===155")
    edit("if(id==='file-open'){picker.click();return}", """if(id==='file-open'){picker.click();return}
     if(id==='offline-app'){
        const a=document.createElement('a')
        a.href=locationForOfflineBG(window.location);a.download='BenchGuide.html';a.click()
        say('Requested the standalone BenchGuide application. Save your project separately.');return
     }""")
    edit("y=titleBarF(g,x,y,w,'Share individual files')", """y=listChoiceF(g,x,y,w,'offline-app','Save BenchGuide offline','One HTML file with the complete simulator. Save your project separately.','exportBG')
    y=titleBarF(g,x,y+12,w,'Share individual files')
    y=listChoiceF(g,x,y,w,'bg:grab:vcd','Logic analyzer trace','VCD file with the simulated gates, ADC codes and output.')""")
    edit("'f-download:zip','Download review ZIP'", "'bg:grab:zip','Download review ZIP'")
    hook('renderF(s,width,sim=false)', "if(s.e.product.page==='bench')return renderBG(s,width,sim)")
    hook('summaryF(f)', "if(f.page==='bench')return speakBG(f)")
    hook('readerF(s,v)', "if(s.e.product.page==='bench')return readerBG(s,v)")
    hook('shortcutF(s,key,e)', "const special=keyBG(s,key,e);if(special)return special")
    hook('fieldWorkF(f,key,raw)', "if(key.startsWith('bg'))return fieldBG(f,key,raw)")
    hook('guideActionF(s,id,arg)', "if(!s.e.product.guide&&s.studioBG)return actBG(s,id,arg)")
    hook('pickF(s,x,y)', "if(s.e.product.page==='bench')return pickBG(s,x,y)")
    hook('navRailF(g,f,z,reader)', 'if(f.workspaceBG)return toolsNavBG(g,f,z,reader)')
    edit("loadDriveF(f,txt,f.filename||'Pasted CSV')", "loadDriveF(f,f.text,f.filename||'Pasted CSV')")
    hook('modelChangeF(f,d,why,pattern=null)', 'const previousBG=f.d')
    edit('f.rev++;f.d=copyF(d);f.pattern=p.slice()', 'f.rev++;f.d=copyF(d);f.pattern=p.slice()\n if(f.workspaceBG)dirtyBG(f,previousBG,why)')
    # Keep serialized schemas, original file names in importers and the old revision intact.
    edit("if(id==='f-return')return returnProductF(s)", "if(id==='f-return'){returnProductF(s);if(s.studioBG)homeBG(s.e.product);return}")
    edit("'f-return','Ohmkind','link','leftF','Return to my device in Ohmkind'", "'f-return','Workspace','link','leftF','Return to my project in BenchGuide'", 2)
    edit("function wordmarkF(", "function priorWordmarkF(")
    edit("const next=frameUpdateE(s,view,root,imageBox,controls,reader)", "const next=activeF(s)&&s.e.product.page==='bench'?null:frameUpdateE(s,view,root,imageBox,controls,reader)")
    for old, new in [('Meet Ohmkind','Meet BenchGuide'),('Ohmkind project','BenchGuide project'),('an BenchGuide','a BenchGuide'),
                     ('Ohmkind. Give your idea','BenchGuide. Give your idea'),('Ohmkind. Portable','BenchGuide. Portable'),
                     ('Ohmkind passive input','BenchGuide passive input'),('Ohmkind    /','BenchGuide    /'),('<header>Ohmkind','<header>BenchGuide')]:
        text = text.replace(old,new)
    text = text.replace('</style>', (HERE / 'studio.css').read_text() + '\n</style>', 1)
    sources = ['model', 'instruments', 'geometry', 'board', 'views', 'controls', 'workspace']
    modules = '\n'.join((HERE / (name + '.js')).read_text() for name in sources)
    if '</script' in modules.lower():
        raise ValueError('Unsafe script boundary')
    edit('function mountD(){', tuner() + '\n' + modules + '\nfunction mountD(){')
    return text.encode()


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('--check', action='store_true', help='Check the shipped HTML without writing it')
    args = parser.parse_args()
    data = build()
    if args.check:
        if not TARGET.is_file() or TARGET.read_bytes() != data:
            raise SystemExit('Rebuild BenchGuide with python3 studio/build.py')
    else:
        TARGET.parent.mkdir(parents=True, exist_ok=True)
        TARGET.write_bytes(data)
    print(TARGET.name, len(data), 'bytes', hashlib.sha256(data).hexdigest())


if __name__ == '__main__':
    main()
