import assert from 'node:assert/strict'
import { readFileSync, readdirSync, lstatSync } from 'node:fs'
import { join } from 'node:path'
import { evidence } from '../../site/evidence.mjs'
const root = process.argv[2]
const read = (p) => readFileSync(join(root, p), 'utf8')
const json = (p) => JSON.parse(read(p))
const inventory = json('survey/packages.json')
const t = json('survey/summary.json')
const launch = evidence(join(root, 'evidence'), join(root, 'survey'), inventory, t)
const rows = inventory.packages
const listing = read('site/packages/index.html')
const home = read('site/index.html')
assert.equal(rows.length, t.eligible)
assert.equal(rows.filter((p) => p.status === 'complete').length, t.complete)
assert.equal(
  rows.reduce((n, p) => n + p.direct.length, 0),
  t.edges,
)
assert.equal(rows.length, readdirSync(join(root, 'site/packages')).length - 1)
assert.equal((listing.match(/data-state="/g) ?? []).length, t.eligible)
assert(home.includes(t.eligible + ' packages') && home.includes(t.complete + ' complete'))
assert(home.includes(new Date(inventory.observed * 1000).toISOString().slice(0, 10)))
assert.deepEqual(json('site/research/launch.json'), json('evidence/launch.json'))
assert.deepEqual(
  json('site/research/packages.json').packages,
  [...rows].sort((a, b) => (a.name < b.name ? -1 : 1)),
)
if (launch.pressure) assert.deepEqual(json('site/research/blood-pressure/results.json'), launch.pressure)
for (const p of rows) {
  const path = 'packages/' + p.id + '/'
  assert(listing.includes('href="/' + path + '"'))
  const detail = read('site/' + path + 'index.html')
  assert(detail.includes('<h1>' + p.name + '</h1>') && detail.includes(inventory.revision))
}
for (const name of ['site', 'survey', 'evidence']) {
  for (const file of readdirSync(join(root, name), { recursive: true })) {
    const stat = lstatSync(join(root, name, file))
    if (stat.isDirectory()) continue
    assert(stat.isFile() && stat.size < 16777216, file)
    assert(!/(private-fonts|\.log$|\.zip$|\.tar|\.env|node_modules|\.git\/|\.blood$)/.test(file), file)
    if (/\.woff2$/.test(file)) {
      assert(/^assets\/(PublicSans-(Regular|SemiBold|Black)|(vault-alarm|atkinson-hyperlegible|berkeley-mono)-regular)\.woff2$/.test(file))
      continue
    }
    if (/\.webp$/.test(file)) continue
    const text = read(name + '/' + file)
    assert(
      !/(?:\/home\/|\/Users\/|\/nix\/store|\/tmp\/|\/runs\/|file:\/\/|PRIVATE KEY|gh[pousr]_[a-zA-Z0-9]{20}|[\w.-]+@[\w.-]+\.\w+|Synthetic examples|Demo packages|TOKEN-secret)/.test(
        text,
      ),
      file,
    )
    if (file.endsWith('.html')) {
      for (const [, url] of text.matchAll(/(?:href|src)="([^"]+)"/g)) {
        assert(
          url === 'https://research.getmoist.dev/' ||
          /^(?:\/(?!\/)|#|https:\/\/(?:github\.com\/(?:ducks\/(?:bloodwork|bpm)|anomalyco\/blood)|bpm\.getmoist\.dev\/))/.test(
            url,
          ),
          url,
        )
      }
    }
  }
}
console.log('Candidate audit passed ·', rows.length, 'records ·', t.edges, 'regular edges')
