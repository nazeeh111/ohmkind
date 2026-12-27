'use strict'
const a=require('../index.cjs'),cli=require('../cli.cjs'),A=require('node:assert/strict')
const fs=require('node:fs'),p=require('node:path'),crypto=require('node:crypto')
const record=JSON.parse(fs.readFileSync(p.join(__dirname,'../data/margins.json'),'utf8'))
A.equal(record.bundle_sha,crypto.createHash('sha256').update(fs.readFileSync(p.join(__dirname,'../../BenchGuide-D.html'))).digest('hex'))
const limit=a.loadingBudgetD().max_added_pf_in_range
A(Math.abs(record.limits.extra_tap_pf-limit)<1e-6)
for(const row of record.lead_stress){
 const v=a.loadingBudgetD(100000,10000,1,row.extra_pf)
 A(Math.abs(v.phase_deg+row.phase_deg)<1e-9)
 A(Math.abs(v.max_hz_in_plot-Math.min(row.cross_hz,1e4))<.0002)
 A.equal(v.within_reference_assumptions,!row.extra_pf)
 A.equal(v.physical_qualification,false)
}
for(const row of record.grid){
 const m=a.metersD(row.source_ohms,1e4)
 A(Math.abs(Math.abs(m.now.phase)-row.max_abs_phase_deg)<1e-9)
 A(Math.abs(Math.abs(m.now.db)-row.max_abs_db)<1e-9)
}
const s=a.initial(),action=k=>a.action(s,k)
action('go:loading')
A.equal(a.loadingBudgetD(100000,1e4,2).within_reference_assumptions,false)
A(!a.loadingBudgetD(1e6,100,1).within_reference_assumptions)
const stress=cli(['loading','100000','--extra-pf','1'])
A(!stress.within_signal_target&&!stress.within_reference_assumptions&&stress.highest_passing_test_hz===3000)
A.throws(()=>cli(['loading','100000','--extra-pf','-1']))
A.throws(()=>cli(['loading','100000','--taps','0']))
A.throws(()=>cli(['loading','100000','--hz','10001']))
for(const x of ['0','0.5','1','2','5','10']){
 action('extra-pf:'+x)
 for(const k of ['1000','10000','100000','1000000']){
    action('source-ohms:'+k)
    for(let n=1;n<=3;n++){
       action('taps:'+n)
       const rec=a.renderScreen(s,390,true)
       const where=a.loadingBudgetD(+k,1e4,n,+x)
       A(rec.svg.includes(where.phase_deg.toFixed(3)+'°'))
       A(rec.svg.includes(where.within_signal_target?'Meets signal':'Misses signal'))
       A(rec.svg.includes(where.within_reference_assumptions?'Inside reference model':'Outside reference model'))
    }
 }
}
action('reset-loading');action('extra-pf:1')
for(const [w,id] of [[320,'phase'],[1360,'db']]){
 action('load-mode:'+id)
 const view=a.renderScreen(s,w,true)
 A(view.svg.includes('-5.017°'))
 A(a.renderA11y(s,view).includes('beyond the 5°'))
 A(a.keyMove(s,'cursor','Home'));A.equal(s.loadHz,1)
 A(a.keyMove(s,'cursor','End'));A.equal(s.loadHz,10000)
 a.action(s,'cursor',.5);A.equal(s.loadHz,100)
 action('load-hz:10000')
}
const csv=cli(['loading','100000','--extra-pf','1','--csv'])
A.equal(csv,a.downloadData(s,'loading').body)
A.equal(csv.trim().split('\n').length,122)
A(csv.trim().endsWith('false,false'))
action('reset-loading')
A.equal(s.extraPF,0);A.equal(s.loadR,1e5)
console.log('Probe budgets matched the independent model across 101 source resistances, 9 input loads and 72 UI combinations. Cursor, CSV and refusal tests passed.')
