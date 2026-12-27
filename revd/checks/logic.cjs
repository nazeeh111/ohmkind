const a=require('../index.cjs'),A=require('node:assert/strict'),path=require('node:path'),fs=require('node:fs')
const ex=path.join(__dirname,'../examples')
const demo=a.sampleVCD(),s=a.open(demo,'greeting.vcd')
A.equal(s.page,'logic')
const z=s.vcd,frames=a.decodeUART(z,0,9600)
A.equal(frames.map(q=>q.ascii).join(''),'BenchGuide')
A.equal(frames.filter(f=>f.error).length,0)
A(Math.abs(a.laneStats(z,1).edgeHz-9600)<.01)
A(a.laneStats(z,3).observed<1)
a.action(s,'decode');A.equal(a.downloadData(s,'uart').body.trim().split('\n').length,11)
fs.writeFileSync(path.join(ex,'greeting.vcd'),demo)
const vector='$timescale 10ps $end\n$scope module test $end\n$var wire 4 ! D [3:0] $end\n$upscope $end\n$enddefinitions $end\n$dumpvars\nb0 !\n$end\n#20 b10xz !\n#30 b11 !\n#50'
const v=a.parseVCD(vector);A.equal(v.lanes.length,4)
A.equal(v.lanes[2].name,'D[1]');A.equal(v.lanes[2].points[1].v,'x');A.equal(v.lanes[3].points[1].v,'z')
A.equal(a.laneStats(v,1).duty,0)
A.equal(a.laneStats(v,2).observed,.8)
for(let bad of [vector.replace('4 !','64 !'),vector.replace('10ps','10xy'),vector.replace('#50','#1'),demo.replace('0S0','1BAD'),demo.replace('wire','event')]){
 A.throws(()=>a.parseVCD(bad))
}
for(let id of ['light','motor','servo']){
 a.action(s,'program:'+id);a.action(s,'logic-program')
 const t=a.cachedControl(s)
 const r=a.laneStats(s.vcd,0)
 A(Math.abs(r.duty-t.duty)<1e-5)
}
a.action(s,'logic-demo');a.action(s,'edge:next');a.action(s,'logic-zoom:16');a.action(s,'decode')
A(a.renderScreen(s,390,true).svg.includes('BenchGuide'))
console.log('Digital traces, unknown and floating intervals, vector ordering, UART text, VCD errors and three controller round-trips passed.')
