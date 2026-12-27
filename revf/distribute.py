"""Make the offline kits from a clean Ohmkind clone. Only package committed files."""
import argparse
import hashlib
from pathlib import Path
import stat
import subprocess
import sys
import tempfile
import zipfile

here=Path(__file__).resolve().parent
root=here.parent
starter=[
    'First-circuits.pdf','Ohmkind.html','Ohmkind-Lab.html','Ohmkind-Trace.html',
    'examples/passive.asc','examples/multistage.cir','examples/active.cir','revc/examples/filter.net',
    'revf/examples/inspection-6.json','reve/examples/before.json','reve/examples/after.json',
    'revf/examples/fern-sensors.csv','revf/examples/fern-shadow.json',
    'revf/examples/repair-filter.json','revf/examples/repair-buffer.json','revf/examples/repair-ladder.json',
    'revf/examples/fern-timing.json','revf/examples/fern-timing-change.json','revf/examples/Read-me.txt'
]


def require(test,msg):
    if not test:raise ValueError(msg)


def sha(b):return hashlib.sha256(b).hexdigest()


def files():
    # Read only the files in HEAD. Revalidate every byte immediately before use.
    def git(*args):return subprocess.check_output(['git','-C',root,*args])
    require(Path(git('rev-parse','--show-toplevel').decode().strip()).resolve()==root,'Use a standalone clone')
    tip=git('rev-parse','HEAD').strip().decode()
    require(not git('status','--porcelain','--untracked-files=no'),'Edited tracked files in the source tree')
    entries={}
    for row in git('ls-tree','-r','-z',tip).split(b'\0'):
        if not row:continue
        m,n=row.decode().split('\t',1)
        mode,kind,oid=m.split()
        p=Path(n)
        require(kind=='blob' and mode in ('100644','100755'),'Unexpected file type')
        require(p.as_posix()==n and not p.is_absolute() and not any(c in n for c in '\\\n\r\t') and
                not any(c.startswith('.env') or c in ['..','.git','.ssh','auth.json','credentials','__pycache__'] for c in p.parts)
                and p.suffix not in ['.key','.sqlite','.pyc'] and n!='SHA256SUMS.txt','Unexpected file in source tree')
        entries[p]=(int(mode,8)&0o777,oid)
    require(all(Path(p) in entries for p in starter),'Missing starter file')
    return entries


def contents(p,info):
    file=root/p
    require(file.resolve()==file and file.is_file(),'Missing file or symlink')
    b=file.read_bytes()
    fun=hashlib.sha256 if len(info[1])==64 else hashlib.sha1
    require(fun(b'blob '+str(len(b)).encode()+b'\0'+b).hexdigest()==info[1],'Changed during packaging '+str(p))
    return b


def write_entry(z,name,b,mode,level):
    meta=zipfile.ZipInfo(name,(2026,12,27,0,0,0))
    meta.create_system=3
    meta.external_attr=(stat.S_IFREG|mode)<<16
    z.writestr(meta,b,compress_type=zipfile.ZIP_DEFLATED,compresslevel=level)


def studio(target,entries):
    lines=[]
    with zipfile.ZipFile(target,'x') as z:
        for p,info in sorted(entries.items()):
            b=contents(p,info)
            write_entry(z,'BenchGuide/'+p.as_posix(),b,info[0],6)
            lines.append(sha(b)+'  '+p.as_posix()+'\n')
        write_entry(z,'BenchGuide/SHA256SUMS.txt',''.join(lines).encode(),0o644,6)


def classroom(target,entries):
    names=set()
    with zipfile.ZipFile(target,'x') as z:
        for f in starter:
            p=Path(f)
            b=contents(p,entries[p])
            name=('Examples/' if len(p.parts)>1 else '')+p.name
            if f=='First-circuits.pdf':name='First circuits.pdf'
            if f=='Ohmkind-Lab.html':
                # The introduction is included only in the complete archive.
                a=b'href="Meet-Ohmkind.html">Meet Ohmkind '
                require(b.count(a)==1,'Check the introduction link in the workbook')
                b=b.replace(a,b'href="Ohmkind.html">Open the studio ')
                require(b'Meet-Ohmkind.html' not in b,'Broken classroom link')
            require(name not in names,'Duplicate classroom file')
            names.add(name)
            write_entry(z,'Ohmkind/'+name,b,0o644,9)


def check_kit(path):
    with tempfile.TemporaryDirectory() as tmp:
        with zipfile.ZipFile(path) as z:z.extractall(tmp)
        dest=Path(tmp)/'Ohmkind'
        (dest/'revf').mkdir()
        (dest/'revf/index.cjs').write_bytes((here/'index.cjs').read_bytes())
        subprocess.run(['node',here/'checks/starter.cjs',dest],check=True,cwd=root)
        subprocess.run(['node',here/'checks/trace.cjs',dest/'Ohmkind-Trace.html'],check=True,cwd=root)


def build(dst,check):
    target=dst.resolve()
    require(root not in target.parents and not target.exists(),'Choose a new folder outside the clone')
    entries=files()
    subprocess.run([sys.executable,'-B',here/'verify.py'],cwd=root,check=True)
    target.mkdir()
    checks=[]
    for name,fn in [('Ohmkind-Starter.zip',classroom),('Ohmkind-Studio.zip',studio)]:
        path=target/name
        fn(path,entries)
        with zipfile.ZipFile(path) as z:
            require(z.testzip() is None and len(z.namelist())==len(set(z.namelist())),'Invalid archive')
        if fn==classroom and check:check_kit(path)
        checks.append(sha(path.read_bytes())+'  '+name+'\n')
    for f in ['First-circuits.pdf']:
        b=contents(Path(f),entries[Path(f)])
        with (target/f).open('xb') as stream:stream.write(b)
        checks.append(sha(b)+'  '+f+'\n')
    with (target/'SHA256SUMS.txt').open('x',newline='\n') as stream:stream.writelines(checks)
    print(''.join(checks),end='')


if __name__=='__main__':
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument('output',type=Path)
    p.add_argument('--test',action='store_true',help='Replay the extracted classroom examples with Node.js')
    args=p.parse_args()
    build(args.output,args.test)
