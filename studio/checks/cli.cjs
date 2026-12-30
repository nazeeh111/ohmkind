'use strict'

// Run the public command as a process. All input projects and traces come
// from the shipped application. Keep each run's scratch files distinct.
const assert = require('node:assert/strict')
const {spawnSync} = require('node:child_process')
const {createHash, randomBytes} = require('node:crypto')
const fs = require('node:fs')
const path = require('node:path')
const api = require('../api.cjs')
const dock = api.DockBG
const root = path.resolve(__dirname, '../..')
const cli = path.join(root, 'studio/cli.cjs')
const source = path.join(root, 'revf/examples')
const prefix = '.cli-' + randomBytes(8).toString('hex') + '-'
const inside = name => path.join(__dirname, prefix + name)
const marker = prefix + 'x'
const passed = []

function test(label, check) { check(); passed.push(label) }
function run(status, args, input = '') {
  const child = spawnSync(process.execPath, [cli, ...args], {
    cwd: __dirname, input, timeout: 60000, maxBuffer: 8_000_000, shell: false
  })
  if (child.error) throw child.error
  assert.equal(child.status, status, args.join(' ') + '\n' + child.stderr.toString())
  return child
}
function json(status, args, input) {
  const {stdout, stderr} = run(status, [...args, '--json'], input)
  const failed = status > 1
  assert.equal((failed ? stdout : stderr).length, 0)
  const text = (failed ? stderr : stdout).toString()
  assert.equal(text.trim().split('\n').length, 1)
  const data = JSON.parse(text)
  assert.equal(data.ok, status === 0)
  if (failed) {
    assert.equal(data.status, status)
    assert(data.error)
  } else {
    assert.equal(data.physical, false)
    if (args[0] === 'tone') {
      assert.equal(data.source,'supplied-csv')
      assert.equal(data.simulation,null)
    } else if (args[0] === 'logic') {
      assert.equal(data.simulation, null)
      assert.equal(data.source, 'supplied-vcd')
      assert.equal(data.mode, 'logic')
    } else assert.equal(data.simulation, true)
  }
  return data
}
const fix = 'R1 13k and R2 15k and wait 180 ms'
const changes = ['--command', fix, '--apply']
try {
  test('A proposal leaves the starting revision intact', () => {
    const p = json(0, ['preview', '--command', 'match timing'])
    assert.equal(p.design.wait, 150)
    assert.equal(p.revision, 1)
    assert.deepEqual(p.goal, {samples: 400, mismatches: 9, firstMismatchMs: 970})
    assert.equal(p.edits[0].applied, false)
    assert.equal(p.edits[0].next.wait, 180)
    assert.equal(p.edits[0].goalMismatches, 0)
    assert.equal(p.review, null)
    assert.match(run(0, ['preview', '--command', 'move R1 right']).stdout.toString(), /Proposed Move R1 right/)
    assert.deepEqual(fs.readdirSync(__dirname).filter(name => name.startsWith(prefix)), [])
  })
  test('A failed review keeps the archive off both disk and stdout', () => {
    const project = path.join(source, 'fern.json')
    const noGoal = json(0, ['check', '--project', project])
    assert.equal(noGoal.goal, null)
    assert.equal(noGoal.review.results.find(r => r.key === 'target').passed, null)
    const p = json(1, ['package', '--project', project,
      '--signal', path.join(source, 'fern-sensors.csv'), '--out', inside('blocked.zip')])
    assert.equal(p.artifact, null)
    assert.equal(p.goal.mismatches, 9)
    assert.equal(p.review.results.find(r => r.key === 'target').passed, false)
    assert(!fs.existsSync(inside('blocked.zip')))
    const blocked = run(1, ['package'])
    assert.equal(blocked.stdout.length, 0)
    assert.match(blocked.stderr.toString(), /FAIL/)
  })
  test('Arguments and UTF-8 stdin give the same ordered design edits', () => {
    const first = 'R1 13 kΩ', second = 'R2 15k and wait 180 ms'
    const a = json(0, ['check', '--apply', '--command', first, '--command', second])
    const b = json(0, ['check', '--apply', '--stdin'], first + '\r\n\r\n' + second + '\r\n')
    assert.deepEqual(a, b)
    assert.equal(a.revision, 3)
    assert.equal(a.goal.mismatches, 0)
    assert(a.review.pass && a.review.results.every(r => r.passed === true))
  })
  test('Reopen the design and detect changed virtual wiring', () => {
    const saved = json(0, ['preview', '--command', 'match timing', '--apply', '--out', inside('design.json')])
    const bytes = fs.readFileSync(inside('design.json'))
    assert.equal(saved.artifact.bytes, bytes.length)
    const design = JSON.parse(bytes)
    assert(!api.checkedF(dock.restore(design).f))
    const p = json(0, ['check', '--project', inside('design.json')])
    assert.equal(p.revision, 2)
    assert.deepEqual(p.design, saved.design)
    design.build.wires.pop()
    fs.writeFileSync(inside('edited.json'), JSON.stringify(design), {flag: 'wx'})
    const q = json(1, ['check', '--project', inside('edited.json')])
    assert.equal(q.review.results.find(r => r.key === 'wires').passed, false)
    design.checked = true
    fs.writeFileSync(inside('forged.json'), JSON.stringify(design), {flag: 'wx'})
    json(3, ['check', '--project', inside('forged.json')])
  })
  test('Reproducible ZIP matches the designer byte for byte', () => {
    const u = dock.fresh(api.start('fern'))
    dock.talk(u, fix)
    dock.action(u, 'accept')
    dock.action(u, 'review')
    const expected = Buffer.from(dock.action(u, 'download:packet').file.body)
    const {stdout, stderr} = run(0, ['package', ...changes])
    assert.equal(stderr.length, 0)
    assert(stdout.equals(expected), 'CLI bytes differ from the designer')
    const p = json(0, ['package', ...changes, '--out', inside('draft.zip')])
    assert(fs.readFileSync(inside('draft.zip')).equals(expected))
    assert.deepEqual(p.artifact, {bytes: expected.length, sha256: createHash('sha256').update(expected).digest('hex')})
  })
  test('Malformed input and script-like text cannot trigger output or actions', () => {
    json(2, ['check', '--command', fix])
    json(2, ['preview', '--preset', '__proto__'])
    json(2, ['preview', '--out', inside('x'), '--out', inside('y')])
    json(2, ['package'])
    json(3, ['preview', '--project', path.join(source, 'fern-sensors.csv')])
    json(3, ['preview', '--signal', path.join(source, 'fern.json')])
    json(3, ['preview', '--stdin'], Buffer.from([0xff]))
    json(3, ['preview', '--stdin'], 'a'.repeat(16_385))
    json(3, ['preview', '--stdin', '--apply'], 'R1 13k\n'.repeat(17))
    json(3, ['preview', '--stdin'], 'download:packet\n')
    const failure = json(3, ['preview', '--apply', '--stdin', '--out', inside('partial.json')],
      'R1 13k\nrequire("fs").writeFileSync("' + marker + '", "bad")\n')
    assert.match(failure.error, /Edit 2/)
    assert(!fs.existsSync(inside('partial.json')))
    assert(!fs.existsSync(inside('x')))
    const name = '$(touch ' + marker + ')'
    assert.equal(json(0, ['preview', '--command', 'rename to ' + name, '--apply']).design.name, name)
    assert(!fs.existsSync(inside('x')))
  })
  test('Circuit CLI distinguishes the planned drawing, simulated sweep and unavailable result', () => {
    const filter = path.join(root, 'examples/passive.asc')
    const plan = json(0, ['bench', '--circuit', filter])
    assert(plan.plan.equivalent);assert.equal(plan.observed,null);assert.equal(plan.recheck,null)
    const mock = json(0, ['bench', '--circuit', filter, '--practice', '--meter', 'C1'])
    assert.equal(mock.observed.contacts,6)
    assert.equal(mock.observed.identified,3);assert.equal(mock.meter.estimated,'C')
    assert.equal(mock.hardwareVerified,false)
    assert.match(mock.observed.netlist,/C1 N7 0/)
    const masked = json(1,['bench','--circuit',path.join(root,'examples/multistage.cir'),'--practice','--meter','R2'])
    assert.equal(masked.meter.status,'ambiguous')
    const active = json(1,['bench','--circuit',path.join(root,'examples/active.cir'),'--practice','--meter','R1'])
    assert(active.plan.ideal);assert.equal(active.meter.status,'withheld')
    json(2,['check','--practice'])
    json(2,['bench','--circuit',filter,'--out',inside('blocked.zip')])
  })
  test('Bench replays accept the matching follow-up and refuse a repeated record', () => {
    const before=path.join(root,'reve/examples/before.json'),after=path.join(root,'reve/examples/after.json')
    const start=['bench','--circuit',before]
    const first=json(1,start)
    assert.equal(first.observed.analysis.step.outside,59)
    assert.equal(first.observed.timing.simultaneousWithinBlock,true)
    const checked=json(0,[...start,'--survey',after])
    assert.equal(checked.recheck.accepted,true);assert.equal(checked.revision,8)
    assert.equal(checked.observed.analysis.status,'inside')
    json(3,[...start,'--survey',before])
    json(3,[...start,'--practice'])
    json(2,[...start,'--survey',after,'--practice'])
    json(3,[...start,'--survey',path.join(root,'examples/active.cir')])
    assert.match(run(0,[...start,'--survey',after]).stdout.toString(),/Recheck 7 → 8 passed/)
  })
  test('Visual and CLI substitutions agree, and never replace the original observation', () => {
    const base = ['bench','--circuit',path.join(root,'examples/passive.asc')]
    const trial = json(0,[...base,'--vary','r1','--value','22k'])
    assert.equal(trial.comparison.proposed,22000)
    assert.equal(trial.comparison.separation.selected.index,28)
    assert.equal(trial.comparison.separation.reading,null)
    assert.equal(trial.observed,null)
    const chosen = json(0,[...base,'--vary','R1','--target','0.35'])
    assert.equal(chosen.comparison.proposed,22000)
    assert.deepEqual(trial.comparison.after,chosen.comparison.after)
    assert.equal(chosen.comparison.search.corners,4)
    assert.match(run(0,[...base,'--vary','C1','--value','470nF']).stdout.toString(),/At 1 ms/)
    const old = json(1,['bench','--circuit',path.join(root,'reve/examples/before.json'),'--vary','C1','--value','1uF'])
    assert.equal(old.ok,false)
    assert.equal(old.observed.analysis.status,'outside')
    assert.equal(old.comparison.hardware,false)
    assert.equal(old.comparison.separation.reading.inProposed,true)
    assert.equal(old.comparison.separation.hardwarePermit,false)
    json(2,[...base,'--vary','R1','--target','1','--value','1k'])
    json(2,[...base,'--vary','V1','--value','2'])
    json(3,[...base,'--vary','R1','--value=-19'])
  })
  test('Logic recordings retain channel numbers and detect differences', () => {
    const cmd = ['logic','--capture',path.join(root,'revd/examples/greeting.vcd')]
    const a = json(0,cmd)
    assert.equal(a.signal,1)
    assert.equal(a.reference,null)
    assert.equal(a.channels.length,4)
    const b = json(1,[...cmd,'--channel','2','--reference','3'])
    assert(b.differentTicks>0)
    assert.equal(b.physical,false)
    json(2,[...cmd,'--channel','2','--reference','2'])
    json(3,[...cmd,'--channel','5'])
    json(2,[...cmd,'--practice'])
  })
  test('A command-line explanation matches the designer and rejects unsampled times', () => {
    const u = dock.fresh(api.start())
    const p = json(0,['explain','--at-ms','2220'])
    assert.deepEqual(p, {ok:true,mode:'explain',...dock.decisionReport(u,2220)})
    assert.deepEqual(p.delayOnly.remainingMs,[2220])
    assert.equal(p.matchesGoal,false)
    assert.equal(json(0,['explain','--at-ms','10','--preset','door']).goal,false)
    json(2,['explain','--at-ms','971'])
    json(2,['explain','--at-ms','4010'])
    json(2,['explain','--command','match timing'])
    json(2,['check','--at-ms','10'])
  })
  test('A pulse can pass at nominal values and fail its explicit stay-off goal', () => {
    const args = ['pulse','--input','A','--duration-ms','150']
    const p = json(1,[...args,'--expect-off','--out',inside('pulse.csv')])
    assert.equal(p.pulse.minimumTriggerMs,160)
    assert.equal(p.pulse.firstCommandMs,null)
    assert.equal(p.pulse.activated,8)
    assert.equal(p.trial.passed,17)
    assert.equal(p.trial.waitMs,160)
    assert(!p.trial.applied)
    const csv = fs.readFileSync(inside('pulse.csv'),'utf8')
    assert.equal(csv,p.csv)
    const design = api.presetF('fern')
    assert.equal(api.replayF(design,api.parseDriveF(csv,design)).errors.length,0)
    const t = json(0,['pulse','--preset','door','--duration-ms','510'])
    assert.equal(t.pulse.minimumTriggerMs,510)
    assert.equal(t.pulse.combinations,4)
    assert.equal(t.pulse.firstCommandMs,520)
    assert(!t.csv.includes('want'))
    json(2,['pulse','--duration-ms','151'])
    json(3,['pulse','--preset','door','--input','B'])
    json(4,[...args,'--out',inside('pulse.csv')])
    assert.equal(fs.readFileSync(inside('pulse.csv'),'utf8'),csv)
  })
  test('A measurement search keeps ambiguous reports and names unavailable points', () => {
    const base = ['isolate','--circuit',path.join(root,'examples/passive.asc'),'--readings','-']
    const notes = 'ac,out,100,-6,-58\n'
    const r = json(0,base,notes)
    assert.equal(r.status,'ambiguous')
    assert.deepEqual(r.candidates.map(g=>g.ref),['R1','C1'])
    assert(!r.hardwarePermit && !r.repairEvidence)
    const s = json(0,[...base,'--skip','net/out','--skip','part/C1'],notes)
    assert.equal(s.next.point,'R1')
    assert.equal(s.next.kind,'part')
    const p = json(0,base,notes+'part,R1,10k\n')
    assert.equal(p.status,'isolated')
    assert.equal(p.candidates[0].ref,'C1')
    const q = json(0,[...base,'--challenge','C1'],notes+'part,R1,10k\n')
    assert(q.alternative.fit.parallel && q.alternative.fit.peak<1e-9)
    json(3,[...base,'--challenge','R1'],notes+'part,R1,10k\n')
    assert.match(run(0,base,notes).stdout.toString(),/Conditional search/)
    json(3,base,'ac,out,100,0,\n')
    json(3,[...base,'--skip','part/UNKNOWN'],notes)
    json(3,base,notes+notes)
    json(3,base,' '.repeat(4097))
    json(2,[...base,'--practice'],notes)
    json(2,['layout','--readings','-'])
  })
  test('A sampled pair needs explicit measurement assumptions to become a note', () => {
    const csv=dock.toneSample(),args=['tone','--wave','-']
    const fit=json(0,args,csv)
    assert.equal(fit.hz,100)
    assert(Math.abs(fit.phase+58)<.01)
    assert(!fit.hardwarePermit&&!fit.repairEvidence&&!fit.plot)
    const isolate=['isolate','--circuit',path.join(root,'examples/passive.asc'),'--wave','-']
    const p=json(0,[...isolate,'--buffered','--point','out'],csv)
    assert.equal(p.status,'ambiguous')
    assert.equal(p.pair.fit.count,257)
    assert(p.pair.assumedBuffered&&p.pair.assumedSimultaneous)
    assert.equal(p.rows.length,1)
    json(2,isolate,csv)
    json(2,[...isolate,'--buffered','--point','out','--readings','-'],csv)
    json(3,[...isolate,'--buffered','--point','other'],csv)
    json(3,[...args,'--hz','138'],csv)
    json(3,args,'not a recording')
    json(2,[...args,'--out',inside('blocked.zip')],csv)
  })
  test('Later notes have to cover the first failure and the function', () => {
    const input=inside('initial.txt')
    fs.writeFileSync(input,'ac,out,100,-6,-58\npart,R1,10k\n',{flag:'wx'})
    const args=['isolate','--circuit',path.join(root,'examples/passive.asc'),'--readings',input,'--after','-']
    const retry=json(1,args,'dc,out,1')
    assert.equal(retry.comparison.verdict,'partial')
    const p=json(0,args,'ac,out,100,-1.445,-32.14\npart,R1,10k\ndc,out,1')
    assert.equal(p.comparison.verdict,'compatible')
    assert(!p.repairEvidence)
  })
  test('Reopen a paired comparison at a custom frequency without trusting the saved result', () => {
    const sample=name=>path.join(root,'studio/examples/recheck',name)
    const before=['isolate','--circuit',sample('ear.cir'),'--wave',sample('before.csv'),'--hz','67.245',
      '--buffered','--point','ear','--readings',sample('before.txt')]
    const after=['--after',sample('after.txt')]
    const both=[...before,'--after-wave',sample('after.csv')]
    const destination=inside('repeat.json')
    const got=json(0,[...both,...after,'--out',destination])
    assert.equal(got.status,'isolated')
    assert.equal(got.candidates[0].ref,'R32')
    assert.equal(got.comparison.verdict,'compatible')
    assert(got.artifact.bytes>0)
    for (const p of [got.pair,got.afterPair]) {
      assert.equal(p.point,'ear');assert.equal(p.fit.hz,67.245)
      assert(Math.abs(p.estimatedDriveV-.73)<1e-6)
      assert(p.assumedBuffered&&p.assumedSimultaneous&&!p.fit.plot)
    }
    assert(got.afterPair.normalizedOutputV>2*got.pair.normalizedOutputV)
    const file=JSON.parse(fs.readFileSync(destination,'utf8'))
    assert(!file.repairEvidence&&!file.hardwarePermit&&!file.pair)
    assert(!JSON.stringify(file).includes('ch1_v'))
    file.comparison.verdict='edited'
    const user=dock.fresh(api.start())
    dock.importData(user,JSON.stringify(file),'notes.json')
    dock.action(user,'confirm-file')
    assert.equal(dock.fxSession(user).follow.result.verdict,'compatible')
    assert.equal(json(1,both).comparison.verdict,'partial')
    const fail=json(1,[...before,...after,'--after-wave',sample('before.csv')])
    assert.equal(fail.comparison.verdict,'outside')
    json(3,[...before,'--after-wave','-','--out',inside('bad-pair.json')],dock.toneSample())
    assert(!fs.existsSync(inside('bad-pair.json')))
    json(3,[...both,'--after','-'],'ac,ear,67.245,-2,-36')
    json(2,['isolate','--circuit',sample('ear.cir'),'--after-wave',sample('after.csv')])
    json(2,[...before,'--after-wave','-','--after','-'])
  })
  test('A second explanation must stay distinct from a one-change classification', () => {
    const home=path.join(root,'studio/examples/recheck')
    const args=['isolate','--circuit',path.join(home,'ladder.cir'),'--node','ear',
      '--readings',path.join(home,'ladder.txt'),'--two-parts']
    const trial=inside('pair-view.json')
    const result=json(0,[...args,'--out',trial])
    assert.equal(result.status,'isolated')
    assert.equal(result.candidates[0].ref,'R17')
    assert.equal(result.twoParts.examples[0].comparison.part,'C47')
    const user=dock.fresh(api.start())
    dock.importData(user,fs.readFileSync(trial,'utf8'),'case.json')
    dock.action(user,'confirm-file')
    const s=dock.fxSession(user)
    assert.equal(s.pairResult.examples.length,1)
    assert(!s.generated&&!s.pairResult.exhaustive)
    assert.equal(json(0,[...args,'--skip','part/C47']).twoParts.examples[0].comparison.part,'R17')
    json(2,[...args,'--after','-'])
    json(2,['tone','--wave','-','--two-parts'])
    json(2,['preview','--two-parts'])
  })
  test('Choose and reopen an equivalent layout without transferring observations', () => {
    const base = ['layout','--circuit',path.join(root,'examples/passive.asc')]
    const p = json(0,[...base,'--min-mm','10.16','--pick','1','--out',inside('layout.json')])
    assert.equal(p.board,'guide')
    assert.equal(p.options[1].width,3)
    assert.equal(p.options[1].shortestResistorMm,10.16)
    assert.deepEqual(p.options[1].probes,['C5','A7','C6'])
    const reopened = json(0,['bench','--circuit',inside('layout.json')])
    assert.deepEqual(reopened.plan.layout,p.options[1].layout)
    assert.equal(reopened.observed,null)
    const m = json(0,[...base,'--board','mini'])
    assert.equal(m.board,'mini')
    assert.equal(m.options[0].width,12)
    json(2,[...base,'--min-mm','-2'])
    json(2,[...base,'--pick','1'])
    json(3,['layout','--circuit',path.join(root,'reve/examples/before.json')])
    json(3,[...base,'--min-mm','12.7','--pick','0','--out',inside('rejected.json')])
    assert(!fs.existsSync(inside('rejected.json')))
  })
  test('A write cannot replace a file or follow a dangling link', () => {
    const original = fs.readFileSync(inside('design.json'))
    json(4, ['preview', '--out', inside('design.json')])
    assert(fs.readFileSync(inside('design.json')).equals(original))
    fs.symlinkSync(inside('absent'), inside('link'))
    json(4, ['preview', '--out', inside('link')])
    assert(!fs.existsSync(inside('absent')))
    json(4, ['check', '--project', inside('absent')])
  })
} finally {
  for (const name of ['design.json', 'edited.json', 'forged.json', 'draft.zip', 'link', 'blocked.zip',
    'partial.json', 'absent', 'x', 'y', 'pulse.csv', 'layout.json', 'rejected.json', 'initial.txt', 'repeat.json', 'bad-pair.json', 'pair-view.json']) {
    try { fs.unlinkSync(inside(name)) } catch (e) { if (e.code !== 'ENOENT') throw e }
  }
}
console.log(JSON.stringify({groups: passed.length, tests: passed, physical: false}))
