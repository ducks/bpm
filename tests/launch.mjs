import assert from 'node:assert/strict'
import { cpSync, readFileSync, writeFileSync, mkdtempSync, rmSync, symlinkSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { join } from 'node:path'
import { evidence, verified } from '../site/evidence.mjs'
import { display } from '../site/monitor.mjs'
import { checkSuite } from '../scripts/launch/suite.mjs'

const choices = ['one', 'two'].map((name, i) => ({ name, id: '7:' + i, cone: 'cone' + i }))
const discovery = { head: 'workspace', compiler_hash: 'compiler', choices, listed: 2 }
const result = { ...discovery, choices: [...choices].reverse() }
checkSuite(discovery, result)
for (const key of ['head', 'compiler_hash'])
  assert.throws(() => checkSuite(discovery, { ...result, [key]: null }))
for (const key of ['id', 'name', 'cone']) {
  const changed = structuredClone(result)
  changed.choices[0][key] = 'other'
  assert.throws(() => checkSuite(discovery, changed))
}

const reviewed = {
  version: '0.0.22',
  discovery: 'passed',
  image: 'sha256:1516641c063d31773af568624495c512f41967d723ec3e47a5d1339ad2910f7e',
  compiler: '22a8a91f7d16010d38c96600c58017a2bd5356c6097681fe182effcb2eb664e8',
  testCompiler: 'b214ed7c0065ab6acc4f2a07db1bf800a89e99ad08c1e0d5a4ab594fe6e64e59',
}
assert(verified(reviewed))
for (const key of Object.keys(reviewed)) assert(!verified({ ...reviewed, [key]: 'unknown' }))
assert(!verified({ ...reviewed, testCompiler: reviewed.compiler }))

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
          (x) => (x.pulse.checks[7].input = x.pulse.checks[6].input.startsWith('3691')
            ? '6dd6fad48827338012fd34de0c854d078117bcf35f12aee15bfeca7f3a3a476f'
            : '3691dca24cf415ee191bee4e4bc762f72fc4c4d323eef49e145992a00f767641'),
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
