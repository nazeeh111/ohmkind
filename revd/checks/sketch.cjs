// Compile exported replay sketches unchanged after adding an in-memory Serial sink.
// The protocol is compared sample by sample. This is not an Arduino toolchain or hardware test.
const api=require('../index.cjs'),A=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),os=require('node:os'),spawn=require('node:child_process').spawnSync
const temp=fs.mkdtempSync(path.join(os.tmpdir(),'benchguide-sketch-'))
let source='#include <cstdio>\nstruct Sink{void begin(int){} void println(int n){std::putchar(n?49:48);}} Serial;\n#include <stdint.h>\n',calls=[],expected=''
for(let [id] of api.KITLIST){
 const d=api.projectD(id).d
 for(let [name,rule] of Object.entries(api.programs)){
   for(let stim of ['step','pulse','sine']){
      const z=api.digitalRun(d,rule,stim,100)
      const sketch=api.simulationSketch(d,rule,100,stim)
      A(!/digitalWrite|pinMode|analogWrite|Serial\.read/.test(sketch))
      const key='r'+calls.length
      source+='namespace '+key+'{\n'+sketch+'\n}\n'
      calls.push(key+'::setup();')
      expected+=z.samples.map(q=>Number(q.high)).join('')
      if(id==='passive'&&stim==='pulse')fs.writeFileSync(path.join(__dirname,'../examples/replay-'+name+'.ino'),sketch+'\n')
   }
 }
}
source+='int main(){'+calls.join('\n')+'return 0;}\n'
const file=path.join(temp,'compare.cpp'),bin=path.join(temp,'compare')
fs.writeFileSync(file,source)
const c=spawn('c++',['-std=c++17',file,'-o',bin],{encoding:'utf8'})
A.equal(c.status,0,c.stderr)
const t=spawn(bin,[],{encoding:'utf8'})
A.equal(t.status,0,t.stderr)
A.equal(t.stdout,expected)
console.log(calls.length,'sketch builds compared over',expected.length,'gate states in a host C++17 translation unit.')
