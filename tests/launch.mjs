import assert from 'node:assert/strict'
import { cpSync, readFileSync, writeFileSync, mkdtempSync, rmSync, symlinkSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { join } from 'node:path'
import { evidence, verified } from '../site/evidence.mjs'
import { display } from '../site/monitor.mjs'
const root = process.argv[2],
  source = join(root, 'survey')
const read = (p) => JSON.parse(readFileSync(p))
const inventory = read(join(source, 'packages.json')),
  summary = read(join(source, 'summary.json'))
const tmp = mkdtempSync('build/launch-tests-')
try {
  const dir = join(tmp, 'evidence')
  cpSync(join(root, 'evidence'), dir, { recursive: true })
  const launch = join(dir, 'launch.json'),
    seal = join(dir, 'manifest.json')
  const manifest = read(seal),
    original = read(launch)
  function load() {
    return evidence(dir, source, inventory, summary)
  }
  assert.deepEqual(load().identity, original.identity)
  function change(fn, reseal = true) {
    const data = structuredClone(original)
    fn(data)
    const bytes = JSON.stringify(data) + '\n'
    writeFileSync(launch, bytes)
    if (reseal) {
      manifest.files['launch.json'] = createHash('sha256').update(bytes).digest('hex')
      writeFileSync(seal, JSON.stringify(manifest))
    }
  }
  change((x) => x.findings.components++, false)
  assert.throws(load, /Stale evidence/)
  for (const fn of [
    (x) => (x.schema = 2),
    (x) => (x.identity.revision = 'f'.repeat(40)),
    (x) => x.identity.observed++,
    (x) => (x.identity.inventory = '0'.repeat(64)),
    (x) => (x.identity.source = 'synthetic'),
    (x) => (x.identity.observed = Date.now()),
    (x) => (x.identity.private = '/home/secret'),
    (x) => (x.identity.target = 'mailto:private'),
    (x) => (x.findings.records[0].path = '../../escape'),
    (x) => x.findings.records[0].parents.push('missing'),
    (x) => (x.findings.records[1] = x.findings.records[0]),
    (x) => x.findings.distribution[0]++,
    (x) => (x.findings.records[0].path = '<script>alert(1)</script>'),
    (x) => x.history.push({ day: 7, revision: 'file:///tmp' }),
    ...(original.pulse
      ? [
          (x) => (x.pulse.checks[0].input = 'f'.repeat(64)),
          (x) => (x.pulse.checks[0].name = 'not-a-package'),
          (x) => (x.pulse.checks[0].test = 'green'),
          (x) => (x.pulse.checks[0].failed = 5000),
        ]
      : []),
  ]) {
    change(fn)
    assert.throws(load)
  }
  change((x) => (x.pulse = null))
  assert.equal(load().pulse, null)
  const byId = new Map(inventory.packages.map((p) => [p.id, p]))
  const checks = original.pulse?.checks.filter(verified) ?? []
  const render = (records) =>
    display({ ...inventory, rows: inventory.packages }, { current: records }, byId, (s) => s)
  assert.equal(render([]).active, false)
  if (checks.length) {
    assert(render([checks[0]]).active)
    assert.equal(render([{ ...checks[0], testCompiler: null }]).active, false)
    assert(render([{ ...checks[0], test: 'timeout' }]).html.includes('timeout'))
  }
  symlinkSync('../outside', join(dir, 'other.json'))
  assert.throws(load)
  console.log('Evidence integrity and monitor fallback checks passed')
} finally {
  rmSync(tmp, { recursive: true })
}
