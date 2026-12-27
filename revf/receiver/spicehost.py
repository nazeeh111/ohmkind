"""Optional in-process ngspice shared-library adapter for the packaged models.

Only use a trusted local installation, in a separate non-interactive Python
process. No initialization scripts, USB, callbacks into the studio or GUI.
"""
import ctypes as c
import math
from pathlib import Path
import os
import re


class _Complex(c.Structure):
    _fields_=[('real',c.c_double),('imag',c.c_double)]


class _Vector(c.Structure):
    _fields_=[('name',c.c_char_p),('kind',c.c_int),('flags',c.c_short),
              ('real',c.POINTER(c.c_double)),('complex',c.POINTER(_Complex)),('length',c.c_int)]


class Simulator:
    """Synchronous ngspice shared API. Copy results before the next analysis."""
    def __init__(self,file,workspace):
        p=Path(file).resolve(strict=True)
        if not re.fullmatch(r'(lib)?ngspice[\w.-]*\.(dylib|so(\.\d+)*|dll)',p.name,re.I):
            raise ValueError('Supply an installed ngspice shared library.')
        # Use empty startup files in a clean temporary directory. Some older
        # shared builds cannot access the no-spinit flags before initializing.
        directory=workspace.resolve(strict=True)
        if any(directory.iterdir()):raise ValueError('Use an empty simulator work folder')
        for name in ('.spiceinit','spinit'):(directory/name).touch(exist_ok=False)
        for key in ('HOME','SPICE_SCRIPTS','SPICE_LIB_DIR','USERPROFILE','APPDATA'):
            os.environ[key]=str(directory)
        self.lib=c.CDLL(str(p))
        self.log=[]
        self.failed=False

        @c.CFUNCTYPE(c.c_int,c.c_char_p,c.c_int,c.c_void_p)
        def out(text,ident,user):
            msg=text.decode('utf8','replace')
            if not msg.startswith('stdout Reference value'):self.log.append(msg)
            return 0

        @c.CFUNCTYPE(c.c_int,c.c_int,c.c_bool,c.c_bool,c.c_int,c.c_void_p)
        def exited(code,now,quit,ident,user):
            self.failed=True
            return 0

        self.callbacks=(out,exited)
        lib=self.lib
        lib.ngSpice_Init.argtypes=[c.c_void_p]*7
        lib.ngSpice_Command.argtypes=[c.c_char_p]
        lib.ngSpice_Circ.argtypes=[c.POINTER(c.c_char_p)]
        lib.ngGet_Vec_Info.argtypes=[c.c_char_p]
        lib.ngGet_Vec_Info.restype=c.POINTER(_Vector)
        before=Path.cwd()
        try:
            os.chdir(directory)
            self.check(lib.ngSpice_Init(out,None,exited,None,None,None,None))
        finally:os.chdir(before)
        self.command('version')
        m=re.search(r'ngspice[- ]+(\d+([.]\d+)*)',' '.join(self.log),re.I)
        if not m:raise ValueError('Could not verify the ngspice version.')
        self.version=m.group(1)

    def check(self,status):
        if status or self.failed or any(re.search(r'\b(error|fatal|aborted):',line,re.I) for line in self.log):
            raise RuntimeError('Simulator rejected this model. '+str(self.log[-6:]))

    def command(self,action):
        tones=[f'ac lin 1 {v} {v}' for v in [10,30,100,300,1000,3000,10000]]
        if action not in ('version','run','destroy all','remcirc','op',*tones):
            raise ValueError('Unsupported command')
        self.check(self.lib.ngSpice_Command(action.encode('ascii')))

    def start(self,model):
        # Never run an imported user file. Accept only the primitives and
        # analysis forms used by these locally generated numerical controls.
        rows=model.strip().splitlines()
        if not rows[0].startswith('*') or rows[-1].lower()!='.end' or len(rows)>200:
            raise ValueError('Incomplete test model')
        for line in rows[1:-1]:
            if line.startswith('*'):continue
            if not re.fullmatch(r'[a-zA-Z0-9 +.()\-]+',line):raise ValueError('Unexpected netlist text')
            if not re.match(r'^([RCEGV][A-Za-z0-9]+ |[.](ac|tran) )',line,re.I):raise ValueError('Unsupported model form')
        self.log=[]
        lines=(c.c_char_p*(len(rows)+1))(*(r.encode('ascii') for r in rows),None)
        self.check(self.lib.ngSpice_Circ(lines))
        self.command('run')

    def finish(self):
        self.command('destroy all')
        self.command('remcirc')

    def column(self,name):
        if not re.fullmatch('[a-z0-9()]+',name):raise ValueError('Unexpected vector name')
        vec=self.lib.ngGet_Vec_Info(name.encode('ascii'))
        if not vec or not 0<vec.contents.length<=250000:raise ValueError('Missing vector '+name)
        d=vec.contents
        if d.flags&1 and d.real:
            values=d.real[:d.length]
        elif d.flags&2 and d.complex:
            values=[complex(v.real,v.imag) for v in d.complex[:d.length]]
        else:raise ValueError('Unexpected value type for '+name)
        if not all(math.isfinite(abs(z)) for z in values):raise ValueError('Non-finite value')
        return values
