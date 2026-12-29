import assert from 'node:assert/strict'
import { readFileSync, lstatSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import { createHash } from 'node:crypto'

export const pins = readFileSync('scripts/launch/history.tsv', 'utf8')
  .trim()
  .split('\n')
  .map((line) => {
    const [day, commit, revision, tree, archive] = line.split(' ')
    return { day: +day, commit: +commit, revision, tree, archive }
  })
export const selections = ['lz4', 'git', 'walk', 'tui']
export const versions = ['0.0.23', '0.0.22']
export const shapes = {
  chain: [10, 100, 1000],
  diamond: [10, 100, 1000],
  fan: [100, 1000, 10000],
  wide: [100, 1000, 10000],
  cycle: [1, 10, 1000],
  isolated: [1, 10, 1000],
}
export const phases = ['resolution', 'check', 'discovery', 'test']
// The first rehearsal omitted the terminal audit sources. Keep it replayable.
const legacyTui = '6dd6fad48827338012fd34de0c854d078117bcf35f12aee15bfeca7f3a3a476f'
const inputs = [
  'a492cc29394654ec3cafe5160aa5b0cbdb7624a5b433e5729fed6f0e441bfc11',
  '82f339f6024c7363c72671d93c7da0fea3397fd6bda15401ba6b93145f5fb432',
  'a143e78a133d0531e9fe3ba9bc5c047eab47e069b268ae76afcc8aa57a2afa98',
  '3691dca24cf415ee191bee4e4bc762f72fc4c4d323eef49e145992a00f767641',
]
const keys = (o, s) =>
  assert.deepEqual(Object.keys(o).sort(), s.split(' ').sort(), 'Unexpected or missing public fields')
const int = (x) => assert(Number.isSafeInteger(x) && x >= 0)
const hex = (x, n = 64) => assert(typeof x === 'string' && x.length === n && /^[a-f0-9]+$/.test(x))
const stamp = (x) => {
  int(x)
  assert(x >= pins[0].commit && x <= Date.now() / 1000 + 60, 'Invalid observation time')
}
const hash = (b) => createHash('sha256').update(b).digest('hex')
export function verified(r) {
  if (r.discovery !== 'passed' || !r.compiler) return false
  // Blood 0.0.22 reports the embedded stage identity for --version and the
  // executable image for K2. Only this independently checked image qualifies.
  if (r.version === '0.0.22')
    return (
      r.image === 'sha256:1516641c063d31773af568624495c512f41967d723ec3e47a5d1339ad2910f7e' &&
      r.compiler === '22a8a91f7d16010d38c96600c58017a2bd5356c6097681fe182effcb2eb664e8' &&
      r.testCompiler === 'b214ed7c0065ab6acc4f2a07db1bf800a89e99ad08c1e0d5a4ab594fe6e64e59'
    )
  return r.version === '0.0.23' && r.testCompiler === r.compiler
}
function validatePulse(p) {
  keys(p, 'limit finished checks repeat')
  stamp(p.finished)
  int(p.limit)
  assert(p.limit > 0)
  assert.equal(p.checks.length, 8)
  assert.equal(p.repeat.length, 2)
  const workers = new Map()
  for (const [i, r] of [...p.checks, ...p.repeat].entries()) {
    keys(
      r,
      'name version input image compiler testCompiler observed resolution check discovery test listed executed passed failed',
    )
    const index = Math.floor((i % 8) / 2)
    assert.equal(r.version, versions[i % 2])
    assert.equal(r.name, selections[index])
    assert(r.input === inputs[index] || (r.name === 'tui' && r.input === legacyTui))
    if (i % 2) assert.equal(r.input, p.checks[index * 2].input)
    if (r.compiler !== null) {
      hex(r.compiler)
      assert.match(r.image, /^sha256:[0-9a-f]{64}$/)
      stamp(r.observed)
      assert(r.observed <= p.finished && p.finished - r.observed <= 86400)
      const worker = r.image + r.compiler
      if (workers.has(r.version)) assert.equal(worker, workers.get(r.version))
      workers.set(r.version, worker)
    } else
      assert(
        r.image === null &&
          r.observed === null &&
          ['infrastructure', 'unavailable', 'timeout', 'unknown'].includes(r.resolution),
      )
    if (r.testCompiler !== null) hex(r.testCompiler)
    let ready = true
    for (const phase of phases) {
      const state = r[phase]
      assert(
        [
          'passed',
          'failed',
          'unknown',
          'unavailable',
          'timeout',
          'infrastructure',
          'skipped',
          'no tests',
        ].includes(state),
      )
      assert.equal(state === 'skipped', !ready)
      if (state === 'no tests') assert(phase === 'discovery' && r.listed === 0)
      ready = state === 'passed'
    }
    for (const n of [r.listed, r.executed, r.passed, r.failed]) if (n !== null) int(n)
    if (r.discovery === 'passed') assert(r.listed > 0 && r.testCompiler)
    if (r.executed !== null) assert(r.executed <= r.listed && r.passed + r.failed <= r.executed)
    if (r.test === 'passed')
      assert(r.passed > 0 && r.passed === r.executed && r.executed === r.listed && r.failed === 0)
    if (r.test === 'failed') assert(r.failed > 0 && r.executed > 0)
  }
}
function validatePressure(p, binary) {
  keys(p, 'schema population binary observed limit cases')
  assert(p.schema === 1 && p.binary === binary && p.population === 'synthetic')
  stamp(p.observed)
  int(p.limit)
  const seen = new Set()
  for (const c of p.cases) {
    keys(c, 'shape size generation exit samples nodes edges depth cyclic unsupported failed')
    const { shape, size, exit, nodes, edges, cyclic, depth } = c
    assert(Object.hasOwn(shapes, shape) && shapes[shape].includes(size) && !seen.has(shape + size))
    seen.add(shape + size)
    assert(Number.isFinite(c.generation) && c.generation >= 0)
    assert(c.samples.length <= 9)
    for (const s of c.samples) {
      keys(s, 'wall rss')
      int(s.rss)
      assert(Number.isFinite(s.wall) && s.wall >= 0)
    }
    int(exit)
    if (![0, 3].includes(exit)) {
      assert([nodes, edges, cyclic, depth, c.unsupported, c.failed].every((n) => n === null))
      continue
    }
    assert(c.samples.length > 0)
    for (const n of [nodes, edges, cyclic, depth, c.unsupported, c.failed]) int(n)
    if (shape === 'wide' && size >= 1000 && exit === 3) {
      assert(nodes === size - 1 && edges === 0 && c.failed + c.unsupported === 1)
      continue
    }
    assert.equal(nodes, size)
    assert.equal(edges, { cycle: size, diamond: 2 * size - 3, isolated: 0 }[shape] ?? size - 1)
    assert.equal(cyclic, shape === 'cycle' ? size : 0)
    assert.equal(depth, { chain: size - 1, diamond: size - 1, cycle: 0, isolated: 0 }[shape] ?? 1)
    assert.equal(exit, shape === 'cycle' ? 3 : 0)
  }
}
export function evidence(dir, source, inventory, t) {
  assert(lstatSync(dir).isDirectory() && inventory.population === 'first-party' && t.not_attempted === 0)
  const load = (name) => {
    const path = join(dir, name),
      st = lstatSync(path)
    assert(st.isFile() && st.size < 2097152)
    return readFileSync(path)
  }
  const manifest = JSON.parse(load('manifest.json'))
  keys(manifest, 'schema survey files')
  assert.equal(manifest.schema, 1)
  assert.equal(manifest.survey, hash(readFileSync(join(source, 'manifest.json'))))
  const hasPressure = Object.hasOwn(manifest.files, 'pressure.json')
  keys(manifest.files, hasPressure ? 'launch.json pressure.json' : 'launch.json')
  assert.deepEqual(readdirSync(dir).sort(), ['manifest.json', ...Object.keys(manifest.files)].sort())
  function get(name) {
    const b = load(name)
    assert.equal(manifest.files[name], hash(b), 'Stale evidence file')
    return JSON.parse(b)
  }
  const report = get('launch.json')
  keys(report, 'schema identity findings inspection pulse history')
  assert.equal(report.schema, 1)
  const { identity: id, findings: f, inspection: self, pulse, history } = report
  keys(id, 'revision tree inventory source observed extractor bpm binary native target compiler policy')
  for (const k of ['inventory', 'source', 'native', 'extractor', 'revision', 'observed'])
    assert.equal(id[k], inventory[k])
  assert.equal(id.bpm, inventory.bpm_revision)
  hex(id.bpm, 40)
  hex(id.binary)
  hex(id.native)
  hex(id.extractor)
  stamp(id.observed)
  assert(
    id.revision === pins[0].revision &&
      id.tree === pins[0].tree &&
      id.compiler === '0.0.23' &&
      id.target === 'x86_64-linux' &&
      id.policy === 1,
  )
  keys(self, 'digest requests direct transitive grants agreed')
  hex(self.digest)
  assert(
    self.requests === '.Clock,.Env,.Fs,.Process,.Random,.Stdio' &&
      self.direct === 0 &&
      self.transitive === 0 &&
      self.grants === 0 &&
      self.agreed === 3,
  )
  const rows = inventory.packages,
    byId = new Map(rows.map((r) => [r.id, r]))
  keys(f, 'components distribution indirect_pairs filesystem network leaders maximum records')
  for (const n of [f.components, f.maximum, f.network, f.filesystem, f.indirect_pairs, ...f.distribution])
    int(n)
  assert(f.components > 0 && f.components <= rows.length)
  assert.equal(rows.length, f.records.length)
  assert.equal(
    f.indirect_pairs,
    rows.reduce((s, r) => s + r.transitive, 0),
  )
  assert.equal(f.maximum, Math.max(...rows.map((r) => r.reverse)))
  assert.deepEqual(
    f.leaders,
    rows.filter((r) => r.reverse === f.maximum).map((r) => r.id),
  )
  for (const [k, c] of [
    ['filesystem', '.Fs'],
    ['network', '.Net'],
  ])
    assert.equal(f[k], rows.filter((r) => r.caps.split(',').includes(c)).length)
  assert.equal(f.distribution.length, Math.max(...rows.map((r) => r.direct.length)) + 1)
  f.distribution.forEach((n, i) => assert.equal(n, rows.filter((r) => r.direct.length === i).length))
  for (const [i, w] of f.records.entries()) {
    keys(w, 'id parents paths path')
    const r = rows[i]
    assert.equal(w.id, r.id)
    assert.equal(w.path, 'pkg/' + (r.name === 'blood_core' ? 'core' : r.name.replaceAll('.', '/')))
    assert.deepEqual(
      w.parents,
      rows.filter((x) => x.direct.includes(w.id)).map((x) => x.id),
    )
    assert.equal(w.paths.length, r.transitive)
    assert.equal(new Set(w.paths.map((path) => path.at(-1))).size, w.paths.length)
    for (const path of w.paths) {
      assert(
        path.length >= 3 &&
          path[0] === r.id &&
          new Set(path).size === path.length &&
          !r.direct.includes(path.at(-1)),
      )
      path.slice(1).forEach((child, j) => assert(byId.get(path[j]).direct.includes(child)))
    }
  }
  let previous = pins[0].commit
  for (const h of history) {
    keys(
      h,
      'day commit revision tree archive observed source eligible complete partial failed unsupported timed_out not_attempted edges requests grants depth additions removals drift',
    )
    const pin = pins.find((p) => p.day === h.day)
    for (const k of Object.keys(pin)) assert.equal(h[k], pin[k])
    assert(h.commit < previous)
    previous = h.commit
    stamp(h.observed)
    hex(h.source)
    for (const k of 'eligible complete partial failed unsupported timed_out not_attempted edges requests grants depth'.split(
      ' ',
    ))
      int(h[k])
    assert.equal(
      h.eligible,
      h.complete + h.partial + h.failed + h.unsupported + h.timed_out + h.not_attempted,
    )
    assert.equal(typeof h.drift, 'boolean')
    assert.equal(new Set([...h.additions, ...h.removals]).size, h.additions.length + h.removals.length)
    for (const key of h.additions) assert(byId.has(key))
    for (const key of h.removals) {
      hex(key)
      assert(!byId.has(key))
    }
    if (h.eligible) assert.equal(h.eligible + h.additions.length - h.removals.length, t.eligible)
  }
  if (pulse) {
    validatePulse(pulse)
    assert(Math.abs(id.observed - pulse.finished) < 86400)
  }
  const pressure = hasPressure ? get('pressure.json') : null
  if (pressure) validatePressure(pressure, id.binary)
  return { ...report, pressure }
}
