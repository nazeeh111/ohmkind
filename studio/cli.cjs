#!/usr/bin/env node
'use strict'

// The application and its release gate live in the shipped designer. Only
// fixed action names cross this boundary. Guide requests remain plain text.
const fs = require('node:fs')
const { parseArgs } = require('node:util')
const { createHash } = require('node:crypto')
const api = require('./api.cjs')
const dock = api.DockBG
const presets = api.presetsF.map(([id]) => id)
const help = `BenchGuide · local simulation
  node studio/cli.cjs preview|check|package [options]
  node studio/cli.cjs pulse [--input A|B] [--duration-ms N] [--expect-off] [--preset ID | --project FILE] [--out NEW.csv] [--json]
  node studio/cli.cjs tone --wave FILE|- [--hz N] [--json]
  node studio/cli.cjs locate --circuit FILE [--node NET] --buffered --wave FILE|- [--also FILE|-]... [--readings FILE] [--json]
  node studio/cli.cjs isolate --circuit FILE [--node NET] [--readings FILE|-] [--after FILE|-] [--wave FILE|- --buffered --point NET] [--after-wave FILE|-] [--two-parts] [--out NOTES.json] [--use-sweeps] [--challenge REF] [--skip net/MID | --skip part/R1] [--json]
  node studio/cli.cjs layout --circuit FILE [--node NET] [--board mini|guide] [--min-mm N] [--pick N --out NEW.json] [--json]
  node studio/cli.cjs explain [--at-ms N] [--preset ID | --project FILE] [--signal FILE] [--json]
  node studio/cli.cjs logic --capture FILE [--channel N] [--reference N] [--json]
  node studio/cli.cjs bench --circuit FILE [--node NET] [--survey FILE] [--practice] [--meter REF] [--vary REF --value VALUE | --vary REF --target VOLTS] [--json]

  --input A|B       Sensor to exercise, default A
  --duration-ms N   Pulse length from 10 to 3000 ms in 10 ms steps
  --expect-off      Require no output command during the simulated test
  --board NAME      Choose a guide or mini layout before placing leads
  --min-mm N        Minimum resistor spacing in mm, 0, 7.62, 10.16 or 12.7
  --pick N          Save a listed layout by its zero-based index
  --at-ms N         Explain one simulation sample, 10 through 4000 in 10 ms steps
  --capture FILE    Read a VCD without opening a port or changing a project
  --channel N       One-based lane to inspect, default 1
  --reference N     Compare with a different lane, retaining gaps and short events
  --circuit FILE    SPICE, LTspice, supported KiCad netlist, project or converted survey
  --node NET        Select output when importing circuit text
  --survey FILE     Append a converted observation, in chronological order. Repeatable
  --wave FILE       Paired CSV of time in seconds and two voltages
  --also FILE       Another frequency with both channels unchanged. Up to five with locate.
  --hz N            Specify tone frequency, or omit to estimate
  --buffered        Model a simultaneous pair behind both strip receivers
  --point NET       Name the net at channel 2
  --after FILE      Recheck notes after a change. Use with isolate.
  --after-wave FILE Repeat --wave at the same point and frequency
  --two-parts       Look for examples with two changed values on a plan
  --readings FILE   Compare AC, DC and independent part notes (- for stdin)
  --use-sweeps      Include qualified sweeps from this timed record
  --challenge REF   Look for an electrically equivalent second explanation
  --skip POINT      Exclude a net or part from the next measurement
  --practice        Fill a practice layout and simulate an inspection
  --meter REF       Check an in-circuit passive sweep, such as C1
  --vary REF        Explore a single passive in the planned circuit
  --value VALUE     Compare a proposed substitution, such as 22k or 470nF
  --target VOLTS    Search nearby standard values for the output at 1 ms

  --preset ID       ${presets.join(', ')} (default fern)
  --project FILE    Open a local project instead of a preset
  --signal FILE     Load a sensor CSV after opening the project
  --command TEXT    Preview a Guide edit. Repeat with --apply
  --stdin           Read Guide edits from stdin, one per line
  --apply           Accept the proposed edits in memory
  --out FILE        Create new notes, design or layout JSON, pulse CSV or draft ZIP
  --json            Report as JSON. For package, also supply --out

check and package run a fresh simulation review. Without --out, package
writes ZIP bytes to piped stdout. See studio/CLI.md for examples.
`

class Failure extends Error {
  constructor(status, message) { super(message); this.status = status }
}
function usage(message) { throw new Failure(2, message) }
function reject(message) { throw new Failure(3, message) }
function io(message, error) { throw new Failure(4, message + (error?.code ? ' (' + error.code + ')' : '')) }
function clean(text) {
  return String(text).replace(/[\x00-\x1f\x7f-\x9f\u2028-\u202e\u2066-\u2069]/g, ' ')
}
function options(args) {
  const str = {type: 'string'}, bool = {type: 'boolean'}
  let parsed
  try {
    parsed = parseArgs({args, allowPositionals: true, tokens: true, options: {
      input: str, 'duration-ms': str, 'expect-off': bool, board: str, 'min-mm': str, pick: str,
      'at-ms': str, capture: str, channel: str, reference: str,
      wave: str, also: {...str, multiple: true}, 'after-wave': str, 'two-parts': bool, hz: str, buffered: bool, point: str,
      circuit: str, readings: str, after: str, 'use-sweeps': bool, challenge: str, skip: {...str, multiple: true}, node: str, practice: bool, meter: str, vary: str, value: str, target: str, survey: {...str, multiple: true},
      preset: str, project: str, signal: str, command: {...str, multiple: true},
      stdin: bool, apply: bool, out: str, json: bool, help: {...bool, short: 'h'}
    }})
  } catch (e) { usage(e.message) }
  const {values: v, positionals, tokens} = parsed
  if (v.help) return v
  const seen = new Set()
  for (const t of tokens) if (t.kind === 'option') {
    if (seen.has(t.name) && t.name !== 'command' && t.name !== 'survey' && t.name !== 'skip' && t.name !== 'also') usage('Repeated --' + t.name)
    if (t.value === '') usage('Empty --' + t.name)
    seen.add(t.name)
  }
  const [mode] = positionals
  if (mode === 'locate') {
    if (positionals.length !== 1 || !v.circuit || v.circuit === '-' || !v.wave || !v.buffered ||
        (v.also||[]).length>5 || [...seen].some(n=>!['node','json','circuit','wave','also','buffered','readings'].includes(n)))
      usage('Use locate --circuit FILE [--node NET] --buffered --wave FILE|- with up to five --also FILE|- options.')
    if ([v.readings,v.wave,...v.also||[]].filter(k=>k==='-').length>1) usage('Only one recording can use stdin.')
    return {...v,mode}
  }
  if (v.also) usage('Use --also with locate.')
  if (mode === 'tone') {
    if (positionals.length !== 1 || !v.wave || [...seen].some(n=>!['wave','hz','json'].includes(n)))
      usage('Use tone --wave FILE|- [--hz N] [--json].')
    return {...v,mode}
  }
  if (mode === 'isolate') {
    if (!!v.wave !== !!v.buffered || !!v.wave !== !!v.point || v.hz && !v.wave)
      usage('Use --wave, --buffered and --point together for a simultaneous buffered pair.')
    if (v['two-parts']&&(v.after||v['after-wave']||v['use-sweeps'])) usage('Use --two-parts with one set of unverified notes.')
    if (v['after-wave'] && !v.wave) usage('Pair --after-wave with --wave, --point and --buffered.')
    if ([v.wave,v.readings,v.after,v['after-wave']].filter(k=>k==='-').length>1) usage('Only one input can use stdin.')
    if (positionals.length !== 1 || !v.circuit || [...seen].some(n => !['node','json','circuit','readings','skip','challenge','use-sweeps','after','wave','hz','buffered','point','after-wave','two-parts','out'].includes(n)))
      usage('Use isolate with a circuit, optional --node, --readings and --skip. See --help.')
    if (v.skip && new Set(v.skip).size !== v.skip.length) usage('Do not repeat the same exclusion.')
    return {...v, mode}
  }
  if (v['two-parts']) usage('Use --two-parts with isolate.')
  if (v.wave || v['after-wave'] || v.point || v.buffered || v.hz) usage('Use waveform options with tone or isolate.')
  if (seen.has('readings') || seen.has('after') || seen.has('use-sweeps') || seen.has('skip') || seen.has('challenge')) usage('Use --readings, --challenge and --skip with isolate.')
  const pulseKeys = ['input','duration-ms','expect-off']
  if (mode === 'pulse') {
    if (positionals.length !== 1 || [...seen].some(n => ![...pulseKeys,'json','preset','project','out'].includes(n)))
      usage('Use pulse with a project or preset and a single input change. See --help.')
    if (v.project && v.preset) usage('Choose either --project or --preset.')
    if (v.preset && !presets.includes(v.preset)) usage('Choose a listed preset.')
    if (v.input && !['A','B'].includes(v.input)) usage('Choose input A or B.')
    if (v['duration-ms'] && (!/^[1-9]\d{0,2}0$/.test(v['duration-ms']) || +v['duration-ms'] > 3000))
      usage('Choose a multiple of 10 from 10 through 3000 ms.')
    return {...v, mode}
  }
  if (pulseKeys.some(k => seen.has(k))) usage('Use --input, --duration-ms and --expect-off with pulse.')
  const layoutKeys = ['board','min-mm','pick']
  if (mode === 'layout') {
    if (positionals.length !== 1 || !v.circuit || [...seen].some(n => ![...layoutKeys,'json','circuit','node','out'].includes(n)))
      usage('Use layout with --circuit FILE and optional layout settings. See --help.')
    if (v.board && !['guide','mini'].includes(v.board)) usage('Choose guide or mini.')
    if (v['min-mm'] && !['0','7.62','10.16','12.7'].includes(v['min-mm']))
      usage('Choose 0, 7.62, 10.16 or 12.7 mm.')
    if (seen.has('pick') !== seen.has('out') || v.pick && !/^[012]$/.test(v.pick))
      usage('Specify --pick 0, 1 or 2 and a new --out destination together.')
    return {...v, mode}
  }
  if (layoutKeys.some(k => seen.has(k))) usage('Use --board, --min-mm and --pick with layout.')
  if (mode === 'explain') {
    if (positionals.length !== 1 || [...seen].some(n => !['json','signal','preset','project','at-ms'].includes(n)))
      usage('Use explain with optional --preset or --project, --signal, --at-ms and --json.')
    if (v.project && v.preset) usage('Choose either --project or --preset.')
    if (v.preset && !presets.includes(v.preset)) usage('Choose a listed preset.')
    if (seen.has('at-ms') && (!/^[1-9]\d{0,2}0$/.test(v['at-ms']) || Number(v['at-ms']) > 4000))
      usage('Specify a multiple of 10 from 10 through 4000 ms.')
    return {...v, mode}
  }
  if (seen.has('at-ms')) usage('Use --at-ms with explain.')
  const logicKeys = ['capture','channel','reference']
  if (mode === 'logic') {
    if (positionals.length !== 1 || !v.capture || [...seen].some(n => n !== 'json' && !logicKeys.includes(n)))
      usage('Use logic with --capture FILE and optional --channel and --reference.')
    for (const k of ['channel','reference']) if (v[k] && !/^(?:[1-9]|[12]\d|3[0-2])$/.test(v[k]))
      usage('Use one-based channel numbers from 1 to 32.')
    if (v.reference === (v.channel || '1')) usage('Use different channels.')
    return {...v, mode}
  }
  if (logicKeys.some(k => seen.has(k))) usage('Use --capture, --channel and --reference only with logic.')
  const benchKeys = ['circuit','node','practice','survey','meter','vary','value','target']
  if (mode === 'bench') {
    if (positionals.length !== 1 || !v.circuit || [...seen].some(n => n !== 'json' && !benchKeys.includes(n)))
      usage('Use bench with --circuit FILE. See --help.')
    if (v.practice && v.survey) usage('A supplied survey and a practice simulation are separate.')
    if (v.survey?.length > 23) usage('Provide up to 23 follow-up surveys.')
    if (seen.has('vary') || seen.has('value') || seen.has('target')) {
      if (!/^[RLC][A-Za-z0-9_]{1,30}$/i.test(v.vary || '') || seen.has('value') === seen.has('target'))
        usage('Choose a passive with --vary REF and exactly one of --value and --target.')
    }
    if (v.meter && !/^[RLC][A-Za-z0-9_]{1,30}$/i.test(v.meter)) usage('Use a passive reference such as C1.')
    return {...v, mode}
  }
  if (benchKeys.some(k => seen.has(k))) usage('Use --circuit, --node, --survey, --practice or --meter only with bench.')
  if (positionals.length !== 1 || !['preview', 'check', 'package'].includes(mode))
    usage('Choose preview, check or package. See --help.')
  if (v.project && v.preset) usage('Choose either --project or --preset.')
  if (v.preset && !presets.includes(v.preset)) usage('Choose a preset from ' + presets.join(', ') + '.')
  if (v.stdin && v.command) usage('Choose either --stdin or --command.')
  if (v.apply && !v.stdin && !v.command) usage('Supply edits with --apply.')
  if ((v.stdin || v.command) && !v.apply && (mode !== 'preview' || v.out))
    usage('Inspect a single proposal with preview or add --apply to accept edits.')
  if (mode === 'check' && v.out) usage('Use preview to save a design or package to save a ZIP.')
  if (mode === 'package' && !v.out && (v.json || process.stdout.isTTY))
    usage('Provide --out NEW.zip or pipe binary stdout without --json.')
  return {...v, mode}
}

async function read(file, limit, name='') {
  const chunks = []
  let bytes = 0
  try {
    if (file && !fs.lstatSync(file).isFile()) reject('Choose a regular input file.')
    const stream = file ? fs.createReadStream(file, {
      flags: fs.constants.O_RDONLY | fs.constants.O_NOFOLLOW | fs.constants.O_NONBLOCK
    }) : process.stdin
    for await (const chunk of stream) {
      bytes += chunk.length
      if (bytes > limit) reject('Input exceeds ' + limit + ' bytes.')
      chunks.push(chunk)
    }
  } catch (e) {
    if (e instanceof Failure) throw e
    io('Cannot read ' + (file || 'stdin'), e)
  }
  if (name) return api.decodeInput(Buffer.concat(chunks),name)
  try { return new TextDecoder('utf-8', {fatal: true}).decode(Buffer.concat(chunks)) }
  catch { reject('Use UTF-8 text.') }
}

async function load(u, file, kind) {
  const text = await read(file, 8_000_000)
  try {
    dock.importData(u, text, kind === 'project' ? 'design.json' : 'signal.csv')
    if (kind === 'project' ? !u.imported?.project : u.imported?.kind !== 'csv')
      reject('Expected a supported ' + (kind === 'project' ? 'project JSON.' : 'sensor CSV.'))
    dock.action(u, 'confirm-file')
  } catch (e) { reject('Invalid ' + kind + '. ' + e.message) }
}

async function edits(u, v) {
  const lines = v.stdin ? (await read(null, 16_384)).split(/\r?\n/).filter(s => s.trim()) : v.command
  if (!lines) return []
  if (!lines.length || lines.length > 16) reject('Supply one to 16 edits.')
  if (!v.apply && lines.length !== 1) usage('Preview one edit at a time or use --apply.')
  return lines.map((text, i) => {
    try {
      if (!text.trim() || text.length > 240 || clean(text) !== text)
        reject('Use one line of up to 240 characters.')
      dock.talk(u, text)
      const p = u.trial
      if (!p) {
        const reply = u.chat.at(-1)
        reject('No proposed design change.' + (reply && !reply.me ? ' ' + reply.text : ''))
      }
      const result = {kind: p.kind, label: p.label, changes: p.change, next: p.next,
        goalMismatches: p.replay?.errors.length ?? null, applied: !!v.apply}
      if (v.apply) dock.action(u, 'accept')
      return result
    } catch (e) { reject('Edit ' + (i + 1) + '. ' + e.message) }
  })
}

function save(file, data) {
  // Exclusive creation also refuses a dangling symlink at the destination.
  try { fs.writeFileSync(file, data, {flag: 'wx', mode: 0o600}) }
  catch (e) { io('Cannot create ' + file, e) }
  return {bytes: Buffer.byteLength(data), sha256: createHash('sha256').update(data).digest('hex')}
}
function describe(report) {
  const {design, revision, goal, review, artifact} = report
  const lines = [design.name + ' · revision ' + revision + ' · simulation only',
    design.lanes.map((l,i) => `${l.id} R${i+1} ${l.r} Ω C${i+1} ${l.c} nF`).join(' · '),
    `${design.output} · wait ${design.wait} ms · ` + (goal ? goal.mismatches + ' goal mismatches' : 'no recorded goal')]
  for (const edit of report.edits) {
    lines.push((edit.applied ? 'Applied ' : 'Proposed ') + edit.label)
    for (const c of edit.changes) lines.push(`  ${c.label}   ${c.from} → ${c.to}`)
    if (edit.goalMismatches !== null) lines.push('  Goal mismatches after edit   ' + edit.goalMismatches)
  }
  if (review) for (const r of review.results)
    lines.push((r.passed === null ? 'SKIP' : r.passed ? 'PASS' : 'FAIL') + '  ' + r.title + ' · ' + r.detail)
  if (review?.study) {
    const {exact,total,within10ms} = review.study
    lines.push(`Independent timing study · ${exact}/${total} exact, ${within10ms}/${total} within 10 ms`)
  }
  if (artifact) lines.push('Saved ' + artifact.bytes + ' bytes · SHA-256 ' + artifact.sha256)
  return lines.map(clean).join('\n') + '\n'
}

// Read a planned circuit or existing survey with the very same intake and
// revision rules as the visual bench. There is no hardware or export command.
function pulse(u, v) {
  let result, csv
  try {
    const f = dock.product(u)
    dock.action(u, 'pulse:open')
    dock.action(u, 'pulse:lane:' + (v.input === 'B' ? 1 : 0))
    if (v['duration-ms']) dock.action(u, 'pulse:set:' + v['duration-ms'])
    const p = u.pulse.v
    csv = p.csv
    const sense = f.d.lanes[p.lane]
    const entry = {input:v.input || 'A', sensor:sense.id, durationMs:p.ms, waitMs:f.d.wait,
      resistorOhms:sense.r, capacitanceNf:sense.c, sampleMs:10, stimulusStartMs:100, recordMs:4000,
      minimumTriggerMs:p.edge, searchMaxMs:3000, gateMs:p.gateMs, ruleMs:p.met,
      firstCommandMs:p.on, commandOffMs:p.off, peakRuleMs:p.held, longestTestedRuleMs:p.peak,
      combinations:p.hits.length, activated:p.count, requestedOff:!!v['expect-off']}
    let trial = null
    if (entry.requestedOff) {
      // Give the hypothetical test its own list. No saved requirement,
      // recording, attached evidence or input project is replaced.
      const isolated = {...u, tests: [], testCache: null}
      dock.action(isolated, 'pulse:test')
      csv = isolated.tests[0].csv
      const test = dock.testResults(isolated)[0]
      if (test.pass === p.trips) reject('The pulse and saved replay disagree.')
      if (p.trips && p.peak < 2000) {
        dock.action(isolated, 'pulse:delay')
        const t = isolated.trial, replay = dock.testResults(isolated, t.next)[0]
        if (!replay.pass) reject('The candidate wait failed replay.')
        trial = {waitMs:t.next.wait, passed:replay.passed, settings:replay.settings, applied:false,
          originalRecordingMismatches:t.replay?.errors.length ?? null}
      }
    }
    result = {ok:!entry.requestedOff || !p.trips, mode:'pulse', simulation:true, physical:false,
      hardwareVerified:false, revision:f.rev, pulse:entry, trial, csv, artifact:null}
  } catch (e) { reject(e.message) }
  if (v.out) result.artifact = save(v.out, csv)
  const p = result.pulse
  const lines = [
    'Simulation · input ' + p.input + ' · ' + p.sensor + ' for ' + p.durationMs + ' ms',
    p.minimumTriggerMs == null ? 'No nominal trigger through 3000 ms.' :
      'Shortest nominal pulse that triggers the command · ' + p.minimumTriggerMs + ' ms',
    p.firstCommandMs == null ? 'The nominal command stays off.' :
      'First nominal on command · ' + p.firstCommandMs + ' ms after the sensor change',
    'On in ' + p.activated + ' of ' + p.combinations + ' part tolerance combinations.'
  ]
  if (p.requestedOff) lines.push(result.ok ? 'Stay-off test passed.' : 'Stay-off test failed.')
  if (result.trial) lines.push('Preview only · wait ' + result.trial.waitMs + ' ms. Recheck other goals before applying.')
  if (result.artifact) lines.push('Created pulse CSV · ' + result.artifact.bytes + ' bytes')
  if (!result.ok) process.exitCode = 1
  process.stdout.write((v.json ? JSON.stringify(result) : lines.join('\n')) + '\n')
}

async function openBenchFile(u, file, attach) {
  const name = require('node:path').basename(file)
  const text = await read(file, 8_000_000, name)
  if (attach) dock.action(u, 'lab:attach')
  dock.importData(u, text, name)
  if (u.imported?.kind !== (attach ? 'attach' : 'circuit'))
    reject('Choose a supported circuit, bench or converted survey.')
  dock.action(u, 'confirm-file')
}

async function fitTone(v) {
  const data = await read(v.wave==='-'?null:v.wave,1800000)
  try {
    const {plot,...fit} = dock.toneRead(data,v.hz || '')
    return fit
  } catch (err) { reject(err.message) }
}

async function locate(u,v) {
  try {
    u.outNode=v.node||''
    await openBenchFile(u,v.circuit,false)
    dock.action(u,'fx:open')
    const work=dock.fxSession(u),w=work.board
    if (work.record || work.example || w.readOnly || w.report || w.evidence || w.observed?.length)
      reject('Open the circuit alone. Do not combine unassigned channels with a survey.')
    const fits=[]
    for (const wave of [v.wave,...v.also||[]]) fits.push(await fitTone({wave}))
    const r=dock.portStudy(work.bank,fits)
    const counterexamples=r.status==='limited'?null:dock.portRivals(work.bank,fits,r)
    const notes=v.readings?await read(v.readings==='-'?null:v.readings,4096):''
    const independent=v.readings?dock.fxParse(work.bank.d,notes,work.bank.load,work.bank).rows:[]
    const jointDiagnosis=dock.jointReport(work.bank,r.observations,independent)
    const virtualTest=dock.branchPlan(work.bank,jointDiagnosis,r.observations)
    const result={ok:true,mode:'locate',jointDiagnosis,virtualTest,counterexamples,simulation:true,revision:w.rev,netlist:work.bank.d.normalized,...r}
    const lines=['Within marked tolerances · '+r.status+' · '+fits.length+' paired recording'+(fits.length===1?'':'s')]
    for (const p of r.possibilities) lines.push('Channel '+p.reference+' at '+r.source+' · channel '+(3-p.reference)+' at '+p.node)
    for (const p of r.unknown) lines.push('Unchecked · '+p.node+' · '+p.reason)
    if (r.next) lines.push('Compare a separate recording of the same points at '+r.next.hz+' Hz.')
    for (const p of counterexamples||[]) lines.push('Another possibility with a changed part · channel '+p.reference+' input · '+p.node+' if '+p.ref+' = '+p.value.toPrecision(5)+' '+({R:'ohm',C:'F',L:'H'})[p.ref[0]])
    if (r.status==='unexplained') lines.push('No matching locations. Check the model, channel settings and connections.')
    lines.push('Allowing one changed part · '+jointDiagnosis.status+(jointDiagnosis.cause?' · '+jointDiagnosis.cause:''))
    for(const p of jointDiagnosis.all)lines.push('CH'+(3-p.reference)+' at '+p.node+' · '+(p.stop?'Unchecked':p.causes.map(c=>c.ref||'As drawn').join(', ')||'Excluded'))
    if(virtualTest)lines.push('Virtual model only · +'+virtualTest.addedNF+' nF across '+virtualTest.addTo+' at '+virtualTest.hz+' Hz separates the predicted ranges.')
    lines.push(r.assumption,'Model only. No probe position, contact or repair confirmed.')
    process.stdout.write((v.json?JSON.stringify(result):lines.join('\n'))+'\n')
  } catch (e) {
    if (e instanceof Failure) throw e
    reject(e.message)
  }
}

async function tone(v) {
  const fit = await fitTone(v)
  const result = {ok:true,mode:'tone',source:'supplied-csv',simulation:null,
    hardwarePermit:false,physical:false,repairEvidence:false,units:'seconds, Hz, peak volts, dB, degrees',...fit}
  const lines = [fit.hz.toPrecision(6)+' Hz · '+fit.count+' paired samples',
    'Channel 2 / channel 1 · '+fit.db.toFixed(4)+' dB · '+fit.phase.toFixed(3)+' degrees',
    'Unverified recording. Calibration, simultaneous timing and loading are unknown.']
  process.stdout.write((v.json?JSON.stringify(result):lines.join('\n'))+'\n')
}

// Use the same measurement key, receiver correction and frequency check
// as the visual checklist. The second recording cannot replace a note.
async function recheckPair(u, work, args, original, notes) {
  dock.action(u,'fx:after')
  const second=work.follow
  if (notes.trim()) {
    dock.action(u,'fx:bulk')
    second.text=notes
    dock.action(u,'fx:grid')
    if (second.error) reject(second.error)
  }
  const index=second.sheet.findIndex(f=>f.r.hz===original.hz && f.r.node===args.point)
  if (index<0) reject('The original point and frequency are missing.')
  dock.action(u,'fx:pair:'+index)
  if (second.error) reject(second.error)
  const name=args['after-wave']
  work.tone.text=await read(name==='-'?null:name,1800000)
  dock.action(u,'tone:fit')
  if (!work.tone.answer) reject(work.tone.error)
  const {plot,...fit}=work.tone.answer
  dock.action(u,'tone:use')
  dock.action(u,'fx:check')
  if (!second.result) reject(second.error)
  return fit
}

async function isolate(u, v) {
  try {
    u.outNode = v.node || ''
    await openBenchFile(u, v.circuit, false)
    dock.action(u,'fx:open')
    const work = dock.fxSession(u)
    if (work.record && v.out) reject('Only manual notes can be saved with isolate. Preserve the original surveys.')
    if (work.record && (v.readings || v.wave)) reject('Keep notes separate from a timed recording. Open the plan alone.')
    if (!work.record && !v.readings && !v.wave) reject('Add --readings FILE or open a bench with qualified readings.')
    let input
    if (v.readings || v.wave) {
      work.notes = v.readings ? await read(v.readings === '-' ? null : v.readings, 4096) : ''
      if (v.wave) {
        if (!work.bank.nodes.includes(v.point)) reject('Choose a signal point on this circuit.')
        input = await fitTone(v)
        const extra = dock.toneLine(input,v.point,work.bank.load)
        work.notes = [work.notes.trim(),extra].filter(Boolean).join('\n')
      }
      dock.action(u,'fx:read')
      if (work.error) reject(work.error)
    }
    if (v['use-sweeps']) {
      if (!work.record) reject('Use a timed record with qualified sweeps.')
      dock.action(u,'fx:reuse')
    }
    const {bank, rows} = work
    const skip = v.skip || []
    const available = new Set([...bank.nodes.map(n=>'net/'+n),
      ...bank.parts.filter(p=>p.kind!=='E').map(p=>'part/'+p.ref)])
    if (skip.some(s=>!available.has(s))) reject('Choose a known net/NAME or part/ID to exclude.')
    const result = {ok:true, mode:'isolate', simulation:true, physical:false, revision:work.board.rev,
      origin:work.record?'timed record · '+work.record.origin:'unverified notes',
      ...dock.fxReport(bank,rows,skip)}
    const lines = ['Conditional search · ' + result.status + ' · ' + rows.length + ' readings']
    if (result.review) lines.push('Review line '+result.review.line+' · '+result.review.point+' · '+result.review.detail)
    for (const g of result.candidates) {
      const pair = g.ranges.map(([a,b])=>a.toPrecision(4)+' to '+b.toPrecision(4)).join(' or ')
      lines.push(g.ref ? g.ref + ' · ' + pair + ' ' +
        ({R:'ohm',C:'F',L:'H'})[bank.parts.find(p=>p.ref===g.ref).kind] : 'All parts within tolerance')
    }
    if (v.challenge) {
      const g = work.answer.groups.find(g=>g.ref===v.challenge)
      if (!g) reject('Choose a part that still fits the readings.')
      const fit = dock.fxChallenge(bank,rows,g)
      result.alternative = {ref:g.ref,fit,parts:bank.d.parts}
      if (!fit) lines.push('No fixed-neighbor example found. Hidden paths are still possible.')
      else {
        lines.push('Example · ' + fit.ref + ' at ' + fit.value.toPrecision(5) + ' or the marked part with ' +
          fit.extra.toPrecision(5) + ' ' + ({R:'ohm',C:'F',L:'H'})[fit.kind] + ' in ' + (fit.parallel?'parallel':'series'))
        lines.push('Peak voltage difference · ' + fit.peak.toPrecision(4) + ' V across ' + fit.count + ' modeled points')
        if (fit.direct==='different') lines.push('Your independent part reading rules out the second explanation.')
      }
    }
    const summarizePair=(fit,label)=>{
      const correction=dock.toneRatio(fit,bank.load)
      const pair={fit,point:v.point,assumedSimultaneous:true,assumedBuffered:true,
        estimatedDriveV:correction.inputPeak,designDriveV:bank.src.value,
        normalizedOutputV:bank.src.value*10**(correction.db/20)}
      lines.push(label+' · '+v.point+' at '+fit.hz+' Hz · estimated drive '+
        pair.estimatedDriveV.toPrecision(5)+' V · scaled to '+pair.designDriveV+' V for comparison')
      return pair
    }
    if (input) result.pair=summarizePair(input,'First pair')
    if (v.after || v['after-wave']) {
      if (work.record) reject('Compare two recorded surveys with bench or recheck.py.')
      const notes = v.after?await read(v.after==='-'?null:v.after,4096):''
      if (v['after-wave']) {
        const fit=await recheckPair(u,work,v,input,notes)
        result.afterPair=summarizePair(fit,'Later pair')
      } else work.follow={text:notes,result:dock.followCompare(work,notes)}
      result.comparison = work.follow.result
      result.ok = result.comparison.verdict==='compatible'
      if (!result.ok) process.exitCode = 1
      lines.push('After the change · ' + result.comparison.verdict + ' · unverified notes')
      for (const row of result.comparison.checks) lines.push(row.key + ' · ' + row.status)
    }
    const c = result.next
    if (v['two-parts']) {
      if (work.record) reject('Use manual observations from an editable plan.')
      dock.action(u,'fx:pairs')
      const study=work.pairResult
      const plan=dock.readingPlan(work,skip)
      if (v.out&&!plan.screened&&plan.names.length>2) work.duo.plan={result:plan,skip,index:0}
      result.twoParts={...study,plan,examples:study.examples.map((e,i)=>({...e,comparison:dock.pairNext(work,i,skip)}))}
      lines.push('Two-part examples · '+study.examples.length+' · incomplete search, each fit is conditional')
      if (plan.steps.length) {
        lines.push('Suggested checks · '+plan.steps.map(t=>t.part?'independent '+t.part:t.node+' at '+(t.hz?t.hz+' Hz':'DC')).join(' then '))
        lines.push(plan.separated+' of '+plan.total+' comparisons separated across these modeled ranges. Recompute after each reading.')
      }
      if (study.normalAllowed) lines.push('Ordinary tolerances also fit. No fault is required.')
      if (study.screened) lines.push('These signals cannot support this comparison. Review the receiver model.')
      if (study.conflict) lines.push('One-change conflict · lines '+study.conflict.lines.join(', '))
      for (const e of result.twoParts.examples) {
        lines.push(Object.entries(e.values).map(([r,value])=>r+' '+value.toPrecision(6)+' '+({R:'Ω',C:'F',L:'H'})[r[0]]).join(' + '))
        if (e.neighbors) for (const [ref,n] of Object.entries(e.neighbors))
          lines.push('  Within tolerance · '+ref+' '+n.toPrecision(6)+' '+({R:'Ω',C:'F',L:'H'})[ref[0]])
        const t=e.comparison
        if(t) lines.push('  Compare with '+t.label+' · '+(t.part?'independent '+t.part:t.node+' at '+(t.hz?t.hz+' Hz':'DC')))
      }
    }
    if (v.out) {
      const file=dock.action(u,'fx:export').file
      result.artifact=save(v.out,file.body)
      lines.push('Reopenable circuit and notes saved. No survey or raw samples included.')
    }
    if (c && !result.comparison && !result.twoParts) lines.push('Next · ' + (c.kind==='part'?'independent value of '+c.point:c.point+' at '+(c.hz?c.hz+' Hz':'DC')))
    if (result.revisitLines.length) lines.push('Review lines ' + result.revisitLines.join(', '))
    lines.push(result.assumption + ' Model only. No instrument control.')
    process.stdout.write((v.json ? JSON.stringify(result) : lines.join('\n')) + '\n')
  } catch (e) {
    if (e instanceof Failure) throw e
    reject(e.message)
  }
}

async function layout(u, v) {
  let result, data
  try {
    u.outNode = v.node || ''
    await openBenchFile(u, v.circuit, false)
    const original = dock.currentLab(u).core.w
    if (original.readOnly || original.waitingE || original.conflict || original.report || original.evidence)
      reject('Layout comparison needs an editable plan without a current inspection or placement conflict.')
    const surface = original.surface || 'guide'
    if (v.board && v.board !== surface) {
      if (Object.keys(original.placed).length) reject('Use the original board to keep the installed leads fixed.')
      dock.action(u, 'lab:surface')
    }
    const w = dock.currentLab(u).core.w
    dock.action(u, 'arrange:open')
    const min = Number(v['min-mm'] || '0')
    if (min) dock.action(u, 'arrange:space:' + ['0','7.62','10.16','12.7'].indexOf(v['min-mm']))
    const options = u.arrange.options.map(({kind,map,metrics,changed,probes}, index) => {
      if (!api.provePlan(w.d,map) || Object.entries(w.placed).some(([pin,site]) => map[pin] !== site))
        reject('A candidate changed the circuit or moved a fixed lead.')
      return {index,kind,equivalent:true,meetsMinimum:metrics.resistor == null || metrics.resistor >= min,
        layout:map, changed, probes, width:metrics.width, totalSpanMm:metrics.span, crossings:metrics.crossings,
        shortestResistorMm:metrics.resistor, underSpan:metrics.blocked}
    })
    const ok = options.some(p => p.meetsMinimum)
    let picked = null
    if (v.out) {
      const item = options[Number(v.pick)]
      if (!item?.meetsMinimum) reject('Choose a listed layout that meets the requested spacing.')
      if (item.index) {
        dock.action(u, 'arrange:choose:' + item.index)
        dock.action(u, 'arrange:apply')
      } else dock.action(u, 'close')
      picked = item.index
      data = dock.action(u, 'lab:save:project').file.body
    }
    result = {ok, mode:'layout', simulation:true, physical:false, hardwareVerified:false,
      board:w.surface || 'guide', revision:w.rev, fixed:w.placed, minimumResistorMm:min,
      options, picked, artifact:null}
  } catch (e) {
    if (e instanceof Failure) throw e
    reject(e.message)
  }
  if (data) result.artifact = save(v.out, data)
  const lines = ['Plan only · ' + result.board + ' · ' + Object.keys(result.fixed).length + ' fixed leads']
  for (const p of result.options) {
    lines.push(p.index + ' · ' + p.kind + ' · ' + p.width + ' columns · ' + p.totalSpanMm + ' mm total span' +
      (p.shortestResistorMm == null ? '' : ' · shortest resistor ' + p.shortestResistorMm + ' mm') +
      (p.meetsMinimum ? '' : ' · below minimum'))
  }
  lines.push('Geometric suggestions only. Check the body and lead spacing separately.')
  if (result.artifact) lines.push('Created a separate plan · option ' + result.picked)
  if (!result.ok) process.exitCode = 1
  process.stdout.write((v.json ? JSON.stringify(result) : lines.join('\n')) + '\n')
}

async function bench(u, v) {
  let value
  try {
    u.outNode = v.node || ''
    await openBenchFile(u, v.circuit, false)
    for (const file of v.survey || []) await openBenchFile(u, file, true)
    if (v.practice) {
      const q = dock.currentLab(u)
      if (q.core.w.readOnly || q.core.w.waitingE || q.core.w.conflict || dock.assessedLab(q).facts.current)
        reject('Practice requires an uninspected circuit without a placement conflict.')
      dock.action(u, 'lab:fill')
      dock.action(u, 'lab:inspect')
    }
    const q = dock.currentLab(u)
    const {w, facts, waiting, planned, state, raw} = dock.assessedLab(q)
    const analysis = facts.signals && facts.timed ? dock.diagnosticMetrics(w) : null
    const meter = v.meter ? dock.meterResult(q, v.meter.toUpperCase()) : null
    let comparison
    if (v.vary) {
      dock.action(u, 'compare:open')
      dock.action(u, 'compare:part:' + v.vary.toUpperCase())
      if (v.target !== undefined) {
        u.comparison.goal = v.target
        dock.action(u, 'compare:fit')
      } else {
        u.comparison.text = v.value
        dock.action(u, 'compare:value')
      }
      dock.action(u, 'compare:separate')
      comparison = dock.comparisonData(u.comparison, u)
    }
    const observed = !facts.current ? null : {
      origin: facts.origin, finding: facts.finding, occupied: facts.occupied,
      uncertain: facts.uncertain, contacts: facts.good, poor: facts.poor,
      identified: facts.identities, connected: !!facts.matched, netlist: facts.netlist,
      leads: w.report.graph.leads, checks: w.report.checks,
      timing: facts.timed ? {pair: raw.capture.pair, simultaneousWithinBlock: true,
        sequentialBlocks: raw.capture.blockTimes.length} : null, analysis
    }
    const ok = !!(planned && !waiting && (!w.readOnly || facts.current) &&
      (!facts.current || (facts.finding === 'healthy' && facts.matched && facts.netlist &&
      facts.signals && (!analysis || analysis.status === 'inside') &&
      (w.observed.length < 2 || !w.trace || facts.accepted))) &&
      (!meter || meter.status === 'identified' && meter.decision === 'Within design tolerance'))
    value = {mode: 'bench', ok, physical: false, simulation: facts.origin !== 'external',
      hardwareVerified: false, state, revision: w.rev,
      plan: {equivalent: planned, ideal: !!w.d.modelOnly, parts: facts.expected, pins: facts.n,
        output: w.d.out, netlist: w.d.normalized, layout: w.plan.map},
      observed, meter, comparison, waiting, recheck: facts.current && w.trace ? {
         before: w.trace.from, after: w.trace.to, repeated: w.trace.repeat, accepted: facts.accepted
      } : null}
  } catch (err) {
    if (err instanceof Failure) throw err
    reject('Bench intake. ' + err.message)
  }
  if (!value.ok) process.exitCode = 1
  if (v.json) return process.stdout.write(JSON.stringify(value) + '\n')
  const {plan, observed, recheck, meter} = value
  const lines = [value.state + ' · revision ' + value.revision + ' · hardware unverified',
    'Plan ' + (plan.equivalent ? 'matches' : 'conflict') + ' · ' + plan.parts + ' parts · ' +
    plan.pins + ' pins' + (plan.ideal ? ' · ideal model' : '')]
  if (observed) {
    lines.push(observed.finding + ' · occupied ' + observed.occupied + ' · good contacts ' +
      observed.contacts + ' · identified parts ' + observed.identified +
      ' · connectivity ' + (observed.connected ? 'matches' : 'unresolved or different'))
    if (observed.analysis) lines.push(observed.analysis.reason)
    if (observed.netlist) lines.push('Reconstructed SPICE', ...observed.netlist.trim().split('\n'))
  } else lines.push('No current observation.')
  if (value.comparison) {
    const m = value.comparison
    lines.push('Simulation · ' + m.part + ' ' + m.original + ' → ' + m.proposed + ' ' + m.unit.value,
        'At 1 ms, ' + m.node + ' ' + m.before.step[19].toPrecision(5) + ' → ' + m.after.step[19].toPrecision(5) + ' V')
    const sample = m.separation?.selected
    if (sample) {
      const at = sample.seconds !== null ? ' at ' + Number((1000 * sample.seconds).toFixed(4)) + ' ms'
        : sample.hz !== null ? ' at ' + sample.hz + ' Hz' : ''
      lines.push('Separate ranges · ' + sample.mode + at + ' · gap ' + Number(sample.gap.toPrecision(5)) + ' ' + sample.unit)
      const seen = m.separation.reading
      if (seen) lines.push('Current record · revision ' + seen.revision + ' · ' + Number(seen.value.toPrecision(5)) + ' ' + sample.unit)
    } else if (m.separation) lines.push('No clear sample. ' + m.separation.detail)
    if (m.search) lines.push('Target ' + m.search.target + ' V · ' + m.search.choices +
        ' nominal choices · ' + m.search.corners + ' corners per finalist')
  }
  if (meter) lines.push(meter.ref + ' · ' + (meter.status === 'identified'
    ? meter.value.toPrecision(5) + ' ' + ({C:'F',R:'Ω',L:'H'})[meter.estimated] + ' · ' + meter.decision
    : meter.status + ' · ' + meter.reason))
  if (recheck) lines.push('Recheck ' + recheck.before + ' → ' + recheck.after + (recheck.accepted ? ' passed' : ' incomplete or failed'))
  return process.stdout.write(lines.map(clean).join('\n') + '\n')
}

async function readLogic(u, v) {
  const name = require('node:path').basename(v.capture)
  const text = await read(v.capture, 8_000_000, name)
  let result
  try {
    u.modal = 'eventView'
    u.eventView = dock.openEvents(text, name)
    dock.traceAdjust(u, 'ref', '-1')
    dock.traceAdjust(u, 'lane', String(Number(v.channel || 1) - 1))
    if (v.reference) dock.traceAdjust(u, 'ref', String(Number(v.reference) - 1))
    result = dock.traceReport(u.eventView)
  } catch (e) { reject('Digital capture. ' + e.message) }
  const same = !result.incomplete && result.differences.length === 0
  result = {mode:'logic',ok:!v.reference || same,source:'supplied-vcd',simulation:null,...result}
  if (!result.ok) process.exitCode = 1
  if (v.json) return process.stdout.write(JSON.stringify(result) + '\n')
  const lines = ['Logic recording · ' + result.channels.length + ' lanes · ' +
      result.durationTicks + ' ticks at ' + result.secondsPerTick + ' seconds per tick',
    'Lane ' + result.signal + ' · ' + result.changes + ' transitions']
  if (v.reference) lines.push('Compared with ' + result.reference + ' · ' +
    result.differences.length + ' disagreements · ' + result.differentTicks + ' ticks')
  if (result.incomplete) lines.push('Incomplete coverage or same-tick changes. No agreement claim.')
  process.stdout.write(lines.join('\n') + '\n')
}

async function main(args) {
  const v = options(args)
  if (v.help) return process.stdout.write(help)
  const u = dock.fresh(api.start(v.preset || 'fern'))
  if (v.mode === 'locate') return locate(u, v)
  if (v.mode === 'tone') return tone(v)
  if (v.mode === 'isolate') return isolate(u, v)
  if (v.mode === 'layout') return layout(u, v)
  if (v.mode === 'bench') return bench(u, v)
  if (v.mode === 'logic') return readLogic(u, v)
  if (v.project) await load(u, v.project, 'project')
  if (v.mode === 'pulse') return pulse(u, v)
  if (v.signal) await load(u, v.signal, 'signal')
  if (v.mode === 'explain') {
    let p
    try { p = dock.decisionReport(u, v['at-ms'] ? Number(v['at-ms']) : undefined) }
    catch (e) { reject(e.message) }
    const lines = [p.timeMs + ' ms · ' + p.title, p.reason]
    for (const s of p.sensors) lines.push(s.name + ' · ' + s.source + ' → ' + s.filteredV.toFixed(4) +
      ' V at ' + s.capacitor + ' · ' + (s.active ? 'active' : 'inactive'))
    if (p.delayOnly) lines.push('Wait alone · ' + p.delayOnly.bestWaitMs + ' ms leaves ' +
      p.delayOnly.remainingMs.length + ' differing sample' + (p.delayOnly.remainingMs.length === 1 ? '' : 's') + ' out of 400.')
    return process.stdout.write((v.json ? JSON.stringify({ok:true,mode:'explain',...p}) : lines.join('\n')) + '\n')
  }
  const changes = await edits(u, v)
  const f = dock.product(u), target = dock.activeTarget(f)
  const goal = target && {samples: target.trace.length, mismatches: target.errors.length,
    firstMismatchMs: target.trace[target.errors[0]]?.ms ?? null}
  const report = {ok: true, mode: v.mode, simulation: true, physical: false, revision: f.rev,
    design: f.d, goal, edits: changes, review: null, artifact: null}
  if (v.mode !== 'preview') {
    dock.action(u, 'review')
    const {pass, results, study, practice, named} = dock.currentReview(u)
    report.review = {pass, results, study, practice, named}
    report.ok = pass
    if (!pass) process.exitCode = 1
  }
  if (v.mode === 'package' && report.ok) {
    const {body} = dock.action(u, 'download:packet').file
    if (!v.out) return process.stdout.write(body)
    report.artifact = save(v.out, body)
  } else if (v.mode === 'preview' && v.out) {
    report.artifact = save(v.out, dock.portable(u).body)
  }
  const out = v.mode === 'package' && !v.out ? process.stderr : process.stdout
  out.write(v.json ? JSON.stringify(report) + '\n' : describe(report))
}

process.stdout.on('error', () => { process.exitCode = 4 })
main(process.argv.slice(2)).catch(e => {
  const status = e.status || 70
  const message = clean(e.message)
  process.exitCode = status
  process.stderr.write(process.argv.slice(2).includes('--json')
    ? JSON.stringify({ok: false, status, error: message}) + '\n' : 'BenchGuide · ' + message + '\n')
})
