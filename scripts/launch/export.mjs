// Project only measured, public fields. Never forward diagnostics or raw process output.
import assert from 'node:assert/strict'
import { readFileSync, writeFileSync, existsSync, lstatSync, mkdirSync } from 'node:fs'
import { join } from 'node:path'
import { createHash } from 'node:crypto'
import { checkSuite } from './suite.mjs'
import { pins, selections, versions, shapes } from '../../site/evidence.mjs'

const [run, dest] = process.argv.slice(2)
function read(path) {
  const st = lstatSync(path)
  assert(st.isFile() && st.size <= 16777216, path)
  return readFileSync(path, 'utf8').trim()
}
const raw = (p) => read(join(run, p))
const json = (p) => JSON.parse(raw(p))
const survey = JSON.parse(read(join(dest, 'survey/packages.json')))
const data = (p) => json('count/' + p + '.json').data
const base = json('count/base/inventory.json')
const inv = base.inventory
assert.equal(inv.profile, 'first-party')
assert.equal(base.seal, survey.inventory)
assert.equal(base.started, survey.observed)
assert.equal(raw('count/worktree.diff'), '')
assert.equal(raw('count/native/after.sha256'), raw('count/native/before.sha256'))
assert.equal(raw('count/identity'), [inv.bpm, inv.extractor, inv.revision, pins[0].tree].join(' '))
const identity = {
  revision: inv.revision,
  tree: pins[0].tree,
  inventory: base.seal,
  source: inv.source,
  observed: base.started,
  extractor: inv.extractor,
  bpm: inv.bpm,
  binary: raw('count/binary').split(' ')[0],
  native: inv.native,
  target: inv.platform,
  compiler: inv.compiler,
  policy: 1,
}
const findings = data('findings').findings
const roots = new Map(inv.roots.map((r) => [r.id, r]))
for (const w of findings.records) w.path = roots.get(w.id).dir
const self = data('self').observation
assert.equal(self.name, 'bpm')
assert.equal(self.comparison, 'agreement')
const inspection = {
  digest: self.digest,
  requests: self.caps,
  direct: self.direct.length,
  transitive: self.transitive,
  grants: self.declarations.length,
  agreed: self.agreed,
}
const history = []
for (const pin of pins.slice(1)) {
  const dir = 'count/day' + pin.day
  if (!existsSync(join(run, dir + '.json'))) continue
  const c = json(dir + '/inventory.json')
  assert.equal(c.inventory.revision, pin.revision)
  assert.equal(c.inventory.profile, 'first-party')
  assert.equal(c.inventory.extractor, inv.extractor)
  const t = json(dir + '.json').data.survey
  const change = t.eligible ? data('change' + pin.day).lines : []
  const additions = change.filter((s) => /^added [0-9a-f]{64}$/.test(s)).map((s) => s.slice(6))
  const removals = change.filter((s) => /^removed [0-9a-f]{64}$/.test(s)).map((s) => s.slice(8))
  const drift =
    change.includes('removed http.h3 -> quic deps grants=.Clock,.Net ffi=true callbacks=') &&
    change.includes('added http.h3 -> quic deps grants=.Clock,.Fs,.Net ffi=true callbacks=') &&
    change.includes('quic requests .Clock,.Net -> .Clock,.Fs,.Net')
  const {
    eligible,
    complete,
    partial,
    failed,
    unsupported,
    timed_out,
    not_attempted,
    edges,
    requests,
    grants,
    depth,
  } = t
  history.push({
    ...pin,
    observed: c.started,
    source: c.inventory.source,
    eligible,
    complete,
    partial,
    failed,
    unsupported,
    timed_out,
    not_attempted,
    edges,
    requests,
    grants,
    depth,
    additions,
    removals,
    drift,
  })
}
function observation(sample, v) {
  const name = sample.split('-')[0]
  const path = 'pulse/' + sample + '/' + v + '/'
  const input = raw('pulse/' + sample + '/input')
  const rec = {
    name,
    version: v,
    input,
    image: null,
    testCompiler: null,
    compiler: null,
    observed: null,
    resolution: 'unavailable',
    check: 'skipped',
    discovery: 'skipped',
    test: 'skipped',
    listed: null,
    executed: null,
    passed: null,
    failed: null,
  }
  let discovery
  for (const phase of ['version', 'resolution', 'check', 'discovery', 'test']) {
    const prefix = path + phase
    if (!existsSync(join(run, prefix + '.rc'))) break
    const rc = Number(raw(prefix + '.rc'))
    const status = rc === 124 ? 'timeout' : [125, 126, 127, 137, 143].includes(rc) ? 'infrastructure' : null
    if (status) {
      rec[phase === 'version' ? 'resolution' : phase] = status
      break
    }
    let result
    try {
      result = json(prefix + '.json')
    } catch (e) {
      if (!rc) throw e
      rec[phase === 'version' ? 'resolution' : phase] = 'unknown'
      break
    }
    if (phase === 'version') {
      if (rc || !result.ok || result.version !== v) break
      rec.compiler = result.compiler
      rec.image = raw(path + 'image')
      rec.observed = Number(raw(prefix + '.time'))
      continue
    }
    if (phase === 'resolution' && !rc) {
      assert.equal(result.name, name)
      assert.equal(result.source.path, 'pkg/' + name)
    }
    if (phase === 'check' && !rc) assert(result.packages.includes(name))
    if (phase === 'discovery') discovery = result
    if (phase === 'test' && result.executed > 0) checkSuite(discovery, result)
    if (['discovery', 'test'].includes(phase) && result.compiler_hash) {
      if (rec.testCompiler) assert.equal(result.compiler_hash, rec.testCompiler)
      rec.testCompiler = result.compiler_hash
      assert.equal(result.target, 'x86_64-unknown-linux-gnu')
    }
    rec[phase] = rc === 0 && result.ok === true ? 'passed' : result.ok === false ? 'failed' : 'unknown'
    if (phase === 'discovery' && Number.isInteger(result.listed)) {
      rec.listed = result.listed
      if (!rec.listed && result.picked === 0 && [0, 2].includes(rc)) rec.discovery = 'no tests'
    }
    if (phase === 'test') {
      for (const key of ['executed', 'passed', 'failed']) rec[key] = result[key] ?? null
      rec.test =
        rec.executed > 0 && rec.failed > 0
          ? 'failed'
          : rec.executed > 0 &&
              rec.executed === rec.passed &&
              rec.executed === rec.listed &&
              !rc &&
              result.ok
            ? 'passed'
            : 'unknown'
    }
    if (rec[phase] !== 'passed') break
  }
  return rec
}
let pulse = null
if (existsSync(join(run, 'pulse/finished'))) {
  assert.deepEqual(raw('pulse/selection').split('\n'), [...selections, 'lz4'])
  pulse = {
    limit: Number(raw('pulse/limit')),
    finished: Number(raw('pulse/finished')),
    checks: selections.flatMap((p) => versions.map((v) => observation(p, v))),
    repeat: versions.map((v) => observation('lz4-repeat', v)),
  }
}
let pressure = null
if (existsSync(join(run, 'bench/finished'))) {
  assert.equal(raw('bench/binary'), raw('count/binary'))
  const cases = []
  for (const [shape, sizes] of Object.entries(shapes))
    for (const size of sizes) {
      const key = 'bench/' + shape + '-' + size
      if (!existsSync(join(run, key + '.0.rc'))) continue
      const generation = Number(raw(key + '.generate').split(' ')[0])
      const samples = []
      let exit = 0
      for (let i = 0; i <= 9; i++) {
        const p = key + '.' + i
        if (!existsSync(join(run, p + '.rc'))) break
        exit = Number(raw(p + '.rc'))
        if (![0, 3].includes(exit)) break
        const [wall, rss] = raw(p + '.time')
          .split(' ')
          .map(Number)
        if (i) samples.push({ wall, rss })
      }
      const t = [0, 3].includes(exit) ? json(key + '.0.normal') : null
      if (t) assert.equal(t.eligible, size)
      cases.push({
        shape,
        size,
        generation,
        exit,
        samples,
        nodes: t?.nodes ?? null,
        edges: t?.edges ?? null,
        depth: t?.depth ?? null,
        cyclic: t?.cyclic ?? null,
        unsupported: t?.unsupported ?? null,
        failed: t?.failed ?? null,
      })
    }
  pressure = {
    schema: 1,
    population: 'synthetic',
    binary: identity.binary,
    observed: Number(raw('bench/start')),
    limit: Number(raw('bench/limit')),
    cases,
  }
}
const out = join(dest, 'evidence')
mkdirSync(out)
const files = {}
const hash = (s) => createHash('sha256').update(s).digest('hex')
for (const [name, obj] of Object.entries({
  'launch.json': { schema: 1, identity, inspection, findings, history, pulse },
  'pressure.json': pressure,
})) {
  if (!obj) continue
  const bytes = JSON.stringify(obj) + '\n'
  files[name] = hash(bytes)
  writeFileSync(join(out, name), bytes)
}
writeFileSync(
  join(out, 'manifest.json'),
  JSON.stringify({ schema: 1, files, survey: hash(readFileSync(join(dest, 'survey/manifest.json'))) }) +
    '\n',
)
