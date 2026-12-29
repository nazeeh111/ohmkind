#!/usr/bin/env python3
"""Compare the studio to fixed ngspice networks. Accept no external decks."""
from pathlib import Path
import cmath
import hashlib
import json
import math
import os
import re
import shutil
import subprocess
import sys
import tempfile

ROOT=Path(__file__).resolve().parents[2]
DATA=ROOT/'studio/spice-rows.json'
FREQ=(10,30,100,300,1000,3000,10000)
LIMITS={'dcVolts':1e-6,'stepVolts':1e-4,'gainDb':1e-5,'phaseDegrees':1e-4}
# Independent topology and tolerances. Only numeric fixture values and
# generated identifiers from this table ever reach the simulator.
ELEMENTS={
  'passive':[('R1','a b',10000,.01),('C1','b 0',100e-9,.05)],
  'active':[('R1','a m',10000,.01),('C1','m 0',100e-9,.05),('E1','b 0 m 0',1.2,.02)],
  'multistage':[('R1','a m',10000,.01),('C1','m 0',100e-9,.05),
                ('R2','m b',4700,.01),('C2','b 0',47e-9,.05)],
  'coil':[('R1','a b',100,.01),('L1','b 0',.01,.05)]
}
LOAD=dict(series=4700,rin=1e9,cin=8e-12,stray=1.8e-12)
CURRENT="""const a=require('./studio/api.cjs'),x=a.DockBG,records={}"""
APP=r"""
for(const id of ['passive','active','multistage','coil']){
 const u=x.fresh(a.start())
 x.launchStation(u,id)
 const base=x.currentLab(u).core.w.d
 const calculate=(name,d)=>{records[name]=x.studyResponse(d,a.defaultLoad,d.out)}
 const vars=base.parts.filter(p=>p.tol)
 for(const variation of [0,1]){
  for(let mask=-1;mask<2**vars.length;mask++){
    const d=structuredClone(base)
    for(const part of d.parts){
       if(part.ref==='R1'&&variation)part.value=id==='coil'?220:22000
       const i=vars.findIndex(x=>x.ref===part.ref)
       if(i>=0&&mask>=0)part.value*=1+((mask>>i)&1?part.tol:-part.tol)
    }
    calculate([id,variation,mask].join('/'),d)
  }
 }
 if(id==='passive'){
    const single=structuredClone(base)
    const c=single.parts.find(p=>p.ref==='C1')
    c.value=1e-6
    calculate('wrong-capacitor',single)
    const parallel=structuredClone(base)
    parallel.parts.push({...c,ref:'C2',value:9e-7})
    calculate('parallel-capacitor',parallel)
 }
}
console.log(JSON.stringify({load:a.defaultLoad,records}))
"""


def need(ok,msg):
    if not ok:
        raise ValueError(msg)


def scenarios(family):
    items=ELEMENTS[family]
    result={}
    for variant in (0,1):
        for mask in range(-1,1<<len(items)):
            values=[]
            for i,(name,pins,nom,tol) in enumerate(items):
                if variant and name=='R1':
                    nom=220 if family=='coil' else 22000
                if mask>=0:
                    nom*=1+(tol if (mask>>i)&1 else -tol)
                values.append((name,pins,nom))
            result[f'{family}/{variant}/{mask}']=values
    if family=='passive':
        result['wrong-capacitor']=[('R1','a b',10000),('C1','b 0',1e-6)]
        result['parallel-capacitor']=[('R1','a b',10000),('C1','b 0',100e-9),('C2','b 0',900e-9)]
    return result


def deck(cases):
    lines=['BenchGuide reference responses. Generated fixed study only.']
    for i,items in enumerate(cases.values()):
        def net(n):
            return n+str(i) if n!='0' else '0'
        lines.append(f'V{i} a{i} 0 DC 1 AC 1 PULSE(0 1 0 10p 10p 1 2)')
        for name,pins,value in items:
            lines.append(name+'x'+str(i)+' '+' '.join(net(n) for n in pins.split())+f' {value:.16g}')
        for node in sorted({p for _,pins,_ in items for p in pins.split()}-{'0'}):
            k=net(node)
            lines.extend([f'Rt{k} {k} y{k} 4700',f'Ri{k} y{k} 0 1e9',
                          f'Ci{k} y{k} 0 8p',f'Cs{k} {k} 0 1.8p'])
        lines.append(f'.save v(yb{i})')
    lines.extend(['.options reltol=1e-7 abstol=1e-13 vntol=5e-10','.control',
                  'set noaskquit','set numdgt=13','set nobreakpage'])
    for name,cmd in [('dc','op')]+[(str(f),f'ac lin 1 {f} {f}') for f in FREQ]:
        lines.extend([cmd,'echo BEGIN'+name])
        lines.extend(f'print v(yb{i})' for i in range(len(cases)))
    lines.extend(['tran 50u 3m 0 100n','linearize','echo BEGINstep'])
    lines.extend(f'print v(yb{i})[{j}]' for i in range(len(cases)) for j in range(1,61))
    lines.extend(['quit','.endc','.end',''])
    return '\n'.join(lines)


def simulate():
    command=['ngspice'] if shutil.which('ngspice') else ['stack+','native','ngspice']
    solved={}
    with tempfile.TemporaryDirectory(prefix='bg-network-') as tmp:
        folder=Path(tmp)
        for name in ('.spiceinit','spinit'):
            (folder/name).touch(exist_ok=False)
        env=dict(os.environ,HOME=tmp,SPICE_SCRIPTS=tmp,SPICE_LIB_DIR=tmp,SPICE_USERHOME=tmp,OMP_NUM_THREADS='1')
        version=None
        for family in ELEMENTS:
            cases=scenarios(family)
            source=folder/(family+'.cir')
            with source.open('x') as f:
                f.write(deck(cases))
            p=subprocess.run([*command,'-n','-D','nospinit','-b',str(source)],stdin=subprocess.DEVNULL,cwd=tmp,
                             env=env,capture_output=True,text=True,timeout=900)
            need(p.returncode==0 and not re.search('error:|fatal:|aborted',p.stdout+p.stderr,re.I),
                 family+' simulation failed. '+p.stderr[-250:])
            tag=re.search(r'ngspice-([0-9.]+) done',p.stdout)
            need(tag and (version is None or tag[1]==version),'Missing or inconsistent simulator version')
            version=tag[1]
            group=None
            found={}
            for line in p.stdout.splitlines():
                if line.startswith('BEGIN'):
                    group=line[5:].strip()
                m=re.fullmatch(r'v\(yb([0-9]+)\)(?:\[([0-9]+)\])?\s+=\s*([-+.0-9eE]+)(?:,\s*([-+.0-9eE]+))?',line.strip())
                if not m:
                    continue
                key=group,int(m[1]),int(m[2] or 0)
                need(key not in found,'Repeated point')
                found[key]=[float(m[3]),float(m[4])] if m[4] else float(m[3])
            need(len(found)==len(cases)*68,f'{family} reported {len(found)} points, expected {len(cases)*68}. '+p.stdout[-250:])
            for i,key in enumerate(cases):
                solved[key]=dict(dc=found['dc',i,0],step=[found['step',i,j] for j in range(1,61)],
                                 ac=[found[str(f),i,0] for f in FREQ])
            print(family,len(cases),'solved',file=sys.stderr,flush=True)
    return dict(version=version,physical=False,stepIntervalSeconds=50e-6,frequenciesHz=FREQ,receiver=LOAD,rows=solved)


# Reconstruct the pre-correction build only in memory and only if every
# byte matches its independently issued study seal. Keep the shipped site.
FIRST=r"""
const fs=require('node:fs')
const read=name=>fs.readFileSync(name,'utf8')
const undo=page=>page.replace(read('studio/integration.js')+'function implicitD(','function transitionD(')
const sealed=html=>require('node:crypto').createHash('sha256').update(html).digest('hex')===require('./studio/chain-seal.json').program
let html=undo(read('docs/index.html'))
if(!sealed(html)){
    // Subsequent interface work changes the HTML. Recover the reviewed
    // comparison release from this checkout only, with lazy fetching off.
    const version='2b5af85377f63e0fa0f72146e3b9dc6eaf163538'
    const blob=require('node:child_process').spawnSync('git',['cat-file','blob',version+':docs/index.html'],
        {maxBuffer:16*1024*1024,encoding:'utf8',env:{...process.env,GIT_NO_LAZY_FETCH:'1'}})
    if(blob.status!==0)throw Error('This optional failure replay needs the numerical study revision '+version+' in the local history.')
    html=undo(blob.stdout)
}
if(!sealed(html))throw Error('Use the unmodified numerical study revision to replay the initial failure.')
const body=html.split('<script>')[1].split('</script>')[0].replace(/\nmountD\(\)\s*$/,'')
const a=new Function(body+'\nreturn {DockBG,defaultLoad,start(){const s=createF("fern");openBG(s,"");return s}}')()
const x=a.DockBG,records={}
"""


def check(stored,initial=False):
    receipt=json.loads((ROOT/'studio/spice-initial.json').read_text())
    prior=receipt['report']
    need(hashlib.sha256(DATA.read_bytes()).hexdigest()==receipt['reference'] and
         receipt['program']==json.loads((ROOT/'studio/chain-seal.json').read_text())['program'] and
         prior['limits']==LIMITS and not receipt['physical'] and
         prior['location']['stepVolts']==['coil/1/1',1] and
         prior['maximumAbsoluteError']['stepVolts']>LIMITS['stepVolts'],'Changed reference, limits or first finding')
    reference=stored['rows']
    program=(FIRST if initial else CURRENT)+APP
    out=json.loads(subprocess.check_output(['node','-e',program],cwd=ROOT))
    actual=out['records']
    expected=set(k for family in ELEMENTS for k in scenarios(family))
    need(set(actual)==set(reference)==expected and len(reference)==74,'Missing test case')
    need(stored['physical'] is False and stored['receiver']==LOAD==out['load'] and
         tuple(stored['frequenciesHz'])==FREQ and stored['stepIntervalSeconds']==5e-5,'Receiver or clock changed')
    errors=dict.fromkeys(LIMITS,0)
    where={}
    coil_error=0.0
    def diff(metric,delta,key,index):
        need(math.isfinite(delta),'Invalid comparison')
        if abs(delta)>errors[metric]:
            errors[metric]=abs(delta)
            where[metric]=[key,index]
    for key,row in reference.items():
        result=actual[key]
        need(tuple(result['hz'])==FREQ and len(row['ac'])==len(result['gain'])==len(result['phase'])==7 and
             len(result['step'])==len(row['step'])==60,'Incomplete record')
        diff('dcVolts',result['dc']-row['dc'],key,0)
        for j,value in enumerate(row['step']):
            error=result['step'][j]-value
            diff('stepVolts',error,key,j+1)
            if key.startswith('coil/'):
                coil_error=max(coil_error,abs(error))
        for j,pair in enumerate(row['ac']):
            z=complex(*pair)
            diff('gainDb',result['gain'][j]-20*math.log10(abs(z)),key,FREQ[j])
            angle=result['phase'][j]-math.degrees(cmath.phase(z))
            diff('phaseDegrees',(angle+180)%360-180,key,FREQ[j])
    print(json.dumps(dict(ngspice=stored['version'],circuits=len(reference),stepSamples=len(reference)*60,
          frequencyPoints=len(reference)*7,maximumAbsoluteError=errors,location=where,limits=LIMITS,
          maxCoilVolts=coil_error,initial=initial,physical=False),
          sort_keys=True),flush=True)
    if initial:
        need(where['stepVolts']==prior['location']['stepVolts'] and
             math.isclose(errors['stepVolts'],prior['maximumAbsoluteError']['stepVolts'],abs_tol=1e-11) and
             [k for k,v in LIMITS.items() if errors[k]>v]==['stepVolts'],'Initial failure did not reproduce')
    else:
        need(all(errors[k]<=v for k,v in LIMITS.items()),'Outside the numerical agreement limits')


if __name__=='__main__':
    modes=sys.argv[1:]
    need(modes in ([],['--initial'],['--native']),'Use --native for a new run or --initial for the original discrepancy.')
    data=simulate() if modes==['--native'] else json.loads(DATA.read_bytes())
    check(data,modes==['--initial'])
