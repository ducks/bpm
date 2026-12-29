import {
  mkdirSync,
  writeFileSync,
  cpSync,
  existsSync,
  mkdtempSync,
  renameSync,
  rmSync,
  lstatSync,
} from 'node:fs'
import { dirname, join } from 'node:path'
import { survey } from './data.mjs'
import { research, countRoute } from './research.mjs'
import { display } from './monitor.mjs'
import { pins } from './evidence.mjs'
import { logo, tree } from './instrument.mjs'

const source = process.env.SURVEY ?? (existsSync('dist/survey') ? 'dist/survey' : '')
const data = survey(source, process.env.PARTIAL === '1')
const { rows, summary, label, date, revision } = data
const release = process.env.RELEASE_SITE
if ((release || process.env.EVIDENCE) && !data.launch) throw Error('Validated launch evidence required')
if (release && (!/^dist\/candidates\/[a-zA-Z0-9_-]+\/site$/.test(release) || existsSync(release)))
  throw Error('Expected a fresh candidate site')
const destination = release ?? (process.env.BPM_TEST_SITE === '1' ? 'build/site-fixture' : 'dist/site')
mkdirSync('dist', { recursive: true })
const stage = mkdtempSync(join(dirname(destination), '.bedside-'))
mkdirSync(join(stage, 'assets'))
for (const asset of [
  'mark.svg',
  'site.css',
  'GPD.css',
  'site.js',
  'monitor-light.webp',
  'monitor-dark.webp',
  'vault-alarm-regular.woff2',
  'atkinson-hyperlegible-regular.woff2',
  'berkeley-mono-regular.woff2',
  'PublicSans-Regular.woff2',
  'PublicSans-Black.woff2',
  'PublicSans-SemiBold.woff2',
  'LICENSE.md',
  'OFL.txt',
]) {
  if (!lstatSync('site/assets/' + asset).isFile()) throw Error('Invalid asset ' + asset)
  cpSync('site/assets/' + asset, join(stage, 'assets', asset))
}
const esc = (s) =>
  String(s)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;')
if (process.env.PARTIAL === '1' && !source) throw Error('Partial mode requires SURVEY')
const moist = 'https://research.getmoist.dev/'
const repo = 'https://github.com/ducks/bpm'
const arrow =
  '<svg class="ne" viewBox="0 0 16 16" aria-hidden="true"><path d="M2 14L14 2M3 2H14V13" fill="none" stroke="currentColor" stroke-width="2"/></svg>'
const copy = (cmd, short = cmd) =>
  `<button class="copy" data-copy="${esc(cmd)}" aria-label="Copy ${esc(cmd)}">${esc(short)} <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true"><rect x="8" y="6" width="12" height="16" rx="2"/><path d="M15 6V2H3V18H8"/></svg></button>`
const block = (cmd) => `<div class="code"><pre>${esc(cmd)}</pre>${copy(cmd, 'Copy')}</div>`
const routes = new Set()
function page(path, title, body) {
  if (routes.has(path)) throw Error('Duplicate path ' + path)
  routes.add(path)
  const link = (slug, text) =>
    `<a href="/${slug}/"${path.startsWith('/' + slug + '/') ? ' aria-current="page"' : ''}>${text}</a>`
  const file = join(stage, path, path.endsWith('/') ? 'index.html' : '')
  mkdirSync(dirname(file), { recursive: true })
  writeFileSync(
    file,
    `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><title>${esc(title)} · BPM</title>
${path === '/404.html' ? '' : '<link rel="canonical" href="https://bpm.getmoist.dev' + path + '">'}
<meta name="viewport" content="width=device-width,initial-scale=1">
<script>try{const t=localStorage.bpmTheme;if(t==='dark'||t==='light')document.documentElement.dataset.theme=t}catch{}</script>
<link rel="icon" href="/assets/mark.svg"><link rel="stylesheet" href="/assets/site.css"><link rel="stylesheet" href="/assets/GPD.css"><script defer src="/assets/site.js"></script></head>
<body><header><a aria-label="BPM home" href="/">${logo}BPM</a>
<nav>${link('packages', 'Packages')}${link('pulse', 'Pulse')}${link('docs', 'Docs')}<a href="${repo}">GitHub ${arrow}</a></nav>
<button class="theme" aria-label="Switch theme">
<svg viewBox="0 0 32 32" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2"><g class="day"><circle cx="16" cy="16" r="8"/><path d="M16 1v4m0 22v4M1 16h4m22 0h4M5 5l3 3m16 16 3 3M5 27l3-3M24 8l3-3"/></g><path class="night" d="M16 3a13 13 0 1 0 13 18A12 12 0 0 1 16 3Z"/></svg></button><a class="label moist" href="${moist}">Moist Research</a></header>
<main>${body}</main>
<footer>${link('install', 'Installation')}${link('capabilities', 'Capabilities')}${link('compatibility', 'Compatibility')}${link('research', 'Research')}<span><a href="${moist}">Moist Research</a> / BPM</span></footer>
<div id="notice" role="status"></div><dialog><p>Select the command and copy it manually.</p><textarea readonly aria-label="Command"></textarea><form method="dialog"><button>Close</button></form></dialog></body></html>`,
  )
}
const url = (p) => '/packages/' + p.id + '/'
const item = (p) => `<a href="${url(p)}">${esc(p.name)}</a>`
const example = rows.find((p) => p.name === 'git') ?? rows[0]
const snapshot = data.demo
  ? 'Demo only. No survey was supplied.'
  : `${label} · <time>${date}</time> · ${rows.length} records. ${example ? 'Inspect ' + item(example) + '.' : ''}`
const byId = new Map(rows.map((p) => [p.id, p]))
const study = data.launch ? research(data, item, article, block) : null
if (study) {
  const write = (name, obj) => writeFileSync(join(stage, 'research', name), JSON.stringify(obj) + '\n')
  const { pressure, ...launch } = data.launch
  write('launch.json', launch)
  write('packages.json', { schema: 1, revision, observed: launch.identity.observed, packages: rows })
  if (pressure) write('blood-pressure/results.json', pressure)
  write('day-0.json', { ...pins[0], ...summary })
  for (const h of launch.history) write('day-' + h.day + '.json', h)
}
const screen = display(data, study, byId, esc)
const diff = 'build/bpm diff --from fixtures/A --to fixtures/B'
page(
  '/',
  'Blood Package Manager',
  `<section class="hero"><div class="intro">
<div class="label kicker">Blood package manager</div>
<h1>Keep your<br>dependencies<br><span>alive.</span></h1>
<p>Inspect packages, trace permissions,<br>and review updates before you install.</p>
<a class="primary" href="/install/">Get started ${arrow}</a><a class="browse" href="/packages/">Browse packages →</a></div>${screen.html}</section>
<section class="inspection"><div class="bar">${study ? `<span>01 / ${summary.eligible} packages</span><a href="${countRoute}">First report ${arrow}</a>` : `<span>01　/ Package inspection</span><a href="/docs/">View docs ${arrow}</a>`}</div>
<div class="feature">${tree}<div><h2>What changed?</h2><p>See which dependency requested access and who granted it.</p></div>${copy(diff, 'bpm diff')}</div></section>
<section class="instructions"><h2 class="label">02　/ Monitor controls</h2>
${screen.active ? '<p>Pulse tests packages across Blood versions. The monitor shows a saved result for each workspace. Use the red switch to select the next package. Amber means its tests need review. Turn the left dial for the tree, requests and checks. The right dial only changes the sweep speed. Follow the package link for the dated record.</p>' : '<p>Verified Pulse checks are unavailable. This monitor shows the demo.</p>'}
<p>The demo abbreviates commands. The switch toggles a filesystem request. Amber means review is pending. Turn the left dial to change views and the right dial to set the sweep speed.</p>
<div class="controls"><button data-for="fault">Toggle request</button><button data-for="cmd">Next view</button><button data-for="speed">Sweep speed</button></div>
<p id="status" role="status">${screen.active ? 'Pulse · Observed snapshot' : 'Demo · Diff · Request pending · Paused'}</p>
<p><a href="/capabilities/">How grants work →</a></p></section>
<section class="instructions"><h2 class="label">03　/ Survey snapshot</h2><p>${snapshot}</p>${study ? `<p><a href="/packages/?state=complete">${summary.complete} complete</a> · <a href="/packages/?state=partial">${summary.partial} partial</a> · <a href="/capabilities/">${summary.requests} requests</a></p>` : ''}<a href="/pulse/">How Pulse works →</a></section>`,
)
function article(route, title, content, tag = 'Blood package manager') {
  page(
    route,
    title,
    `<article><div class="label">${esc(tag)}</div><h1>${esc(title)}</h1>${content}</article>`,
  )
}
article(
  '/install/',
  'Installation',
  `<p>Use x86_64 Linux with an x86-64-v3 CPU, Git and Nix. Enable nix-command and flakes. The first build may download pinned dependencies, including Blood 0.0.23.</p>
<h2>Build from source</h2>${block('git clone ' + repo + '.git\ncd bpm\nnix build .\n./result/bin/bpm --version')}
<p>The version command prints a date-based build number. Keep the Nix closure available while using the binary.</p>
<h2>Work in the development shell</h2>${block('nix develop\nmake build\nbuild/bpm --version')}
<a href="/docs/">Inspect a dependency →</a>`,
)
article(
  '/docs/',
  'First inspection',
  `<p>Start with a clean checkout using the <a href="/install/">installation steps</a>. From the repository root, enter the development shell and build BPM.</p>
${block('nix develop\nmake build\nbuild/bpm tree --project fixtures/A\nbuild/bpm inspect helper --project fixtures/A')}
<h2>Review a new request</h2>${block(diff)}
<p>The helper requests .Fs. Its parent, report, has yet to grant it. Compare the approved fixture next.</p>
${block('build/bpm diff --from fixtures/B --to fixtures/C\nbuild/bpm why helper --project fixtures/C')}
<p>Look for the grant on report → helper. The parent app has a separate edge to report. Read <a href="/capabilities/">Capabilities</a> and <a href="/compatibility/">Compatibility</a>, then explore ${example ? item(example) : '<a href="/packages/">packages</a>'}.</p>`,
)
const filters = {
  state: ['Inspection', 'complete', 'partial'],
  deps: ['Dependencies', 'none', 'direct', 'indirect'],
  caps: ['Requests', 'filesystem', 'network', 'empty', 'unknown'],
  check: ['Tests', 'passed', 'failed', 'timeout', 'skipped', 'unavailable', 'infrastructure', 'unknown'],
}
const selects = Object.entries(filters)
  .map(
    ([key, [label, ...values]]) =>
      `<label>${label} <select name="${key}"><option value="">All</option>${values.map((v) => '<option>' + v + '</option>').join('')}</select></label>`,
  )
  .join('')
function attributes(p) {
  if (!study) return ''
  const caps = p.caps?.split(',') ?? []
  const check = study.current.find((c) => c.name === p.name)?.test ?? 'unavailable'
  return `data-state="${esc(p.status)}" data-deps="${p.direct.length ? 'direct' : 'none'}${p.transitive ? ' indirect' : ''}" data-caps="${!p.caps ? 'unknown' : p.caps === '[]' ? 'empty' : ''} ${caps.includes('.Fs') ? 'filesystem' : ''} ${caps.includes('.Net') ? 'network' : ''}" data-check="${check}"`
}
article(
  '/packages/',
  'Packages',
  `<p>${snapshot}</p><form class="filter" action="/packages/"><label for="q">Filter packages</label><input id="q" name="q" type="search" autocomplete="off">${study ? selects : ''}<a href="/packages/" id="clear">Clear</a></form>
<p role="status" id="count">${rows.length} results</p><p id="empty" ${rows.length ? 'hidden' : ''}>No matching packages. Try a shorter search.</p>
<div class="rows">${rows.map((p) => `<a ${attributes(p)} href="${url(p)}"><span>${esc(p.name)}</span><small>${esc(p.status)} →</small></a>`).join('')}</div>`,
  label,
)

const list = (ids) =>
  ids === undefined ? 'Unknown' : ids.length ? ids.map((id) => item(byId.get(id))).join(', ') : 'None'
const caps = (s) => (s === '[]' ? 'Explicitly empty' : esc(s || 'Unknown'))
for (const p of rows) {
  const visited = new Set([p.id, ...(p.direct ?? [])])
  const pending = [...(p.direct ?? [])]
  if (!study)
    for (const id of pending) {
      for (const child of byId.get(id).direct ?? [])
        if (!visited.has(child)) {
          visited.add(child)
          pending.push(child)
        }
    }
  const indirect = study
    ? data.launch.findings.records.find((w) => w.id === p.id).paths.map((path) => path.at(-1))
    : p.direct && !data.partial
      ? pending.slice(p.direct.length)
      : undefined
  const grants = (p.declarations ?? [])
    .filter((d) => d.caps || d.ffi)
    .map((d) => `<li>${esc(d.name)} (${esc(d.kind)}) — ${caps(d.caps)}${d.ffi ? ', allow_ffi' : ''}</li>`)
    .join('')
  article(
    url(p),
    p.name,
    `<p>${data.demo ? 'Illustrative monitor record. No measured outcome or revision.' : `${date} · ${esc(p.status)}<br>Revision <code>${esc(revision)}</code>`}</p>
  <h2>Dependencies</h2><p>Direct — ${list(p.direct)}</p><p>Transitive only — ${list(indirect)}</p>
  <h2>Declared access</h2><p>Requests — ${caps(p.caps)}</p>${study ? '<p>Explicit grants and FFI permissions</p>' : ''}${grants ? '<ul>' + grants + '</ul>' : study ? '<p>No explicit edge grants recorded.</p>' : ''}
  <h2>Evidence</h2><p>${p.comparable > 0 ? esc(p.comparison) + ' · ' + p.agreed + ' of ' + p.comparable + ' comparable fields agree.' : 'Independent comparison unavailable.'} ${!p.caps ? 'Capability requests are unknown.' : ''} Runtime access remains unknown.</p>${study ? study.detail(p) : ''}
  <p><a href="/research/">Survey method</a> · <a href="/packages/">All packages</a></p>`,
    label,
  )
}
article(
  '/capabilities/',
  'Capabilities',
  `${study?.capabilities ?? ''}<h2>Demo · app → markdown → fs</h2><p>The fs helper requests filesystem access (.Fs). The amber lamp means that request needs review. Only a grant on markdown → fs can authorize that edge. The app must separately allow the access needed by markdown.</p>
<p>A declared request, a caller’s grant and observed runtime behavior answer different questions. An omitted field leaves a gap.</p><a href="/">Try the monitor →</a>`,
)
article(
  '/compatibility/',
  'Compatibility',
  study
    ? study.compatibility + study.method
    : `<p>Compare the same package revision, inputs and hardware target under two identified toolchains. A build failure prevents a test run. A test failure requires a test that ran. An unavailable worker or missing report leaves the outcome unknown.</p><h2>Current evidence</h2><p>No paired toolchain results are available for this population. <a href="/pulse/">Check survey coverage</a>.</p>`,
)
const pulseIntro = `<p>Will your dependencies still work if you upgrade Blood? Pulse runs the same package revision through different versions of the Blood compiler and records where each one succeeds or fails.</p>
<h2>How Pulse checks a package</h2>
<p>For each compiler version, Pulse starts with the same source files in an isolated workspace without network access. It resolves dependencies, checks the code, lists the tests and runs them. A workspace includes the package and its dependencies, so a failure can come from either.</p>
<p>Suppose the older compiler passes every test but the newer one can’t load a dependency. Pulse records where the check stopped and marks the tests as skipped. If the worker times out, the result stays unknown. Only tests that ran can count as failures.</p>
<h2>Reading the monitor</h2>
<p>The <a href="/">homepage monitor</a> shows a dated snapshot. The speed dial changes only the animation. In Pulse mode, use the red switch to cycle through workspaces and open a package record to inspect the result.</p>
<p>Use <a href="/compatibility/">Compatibility</a> to compare compiler versions side by side. You can also review a saved Pulse CLI report offline with <code>bpm upgrade --preview --report report.json</code>. The preview leaves your toolchain unchanged.</p>
<h2>What we tested</h2>`
article(
  '/pulse/',
  'Pulse',
  pulseIntro + (study
    ? study.provenance + study.coverage + study.method
    : `<p>${snapshot}</p><h2>Inspection coverage</h2><p>${summary ? `${summary.complete} of ${summary.eligible} complete. ${summary.partial} partial. Native comparisons cover ${summary.compared} records.` : 'Coverage is unavailable.'}</p>
<p>This static snapshot has no matching Pulse reports. An older observation may be stale. Use the report timestamp to decide when to retest.</p><a href="/compatibility/">Read compatibility results →</a>`),
  label,
)
article(
  '/research/',
  'Research',
  `${study?.studies ?? ''}<p>BPM is an independent <a href="${moist}">Moist Research</a> project for <a href="https://github.com/anomalyco/blood">Blood</a>. <a href="https://github.com/ducks/bloodwork">Bloodwork</a> contributes research examples and workloads.</p>
<h2>Survey method</h2><p>${snapshot}</p><p>The first-party survey freezes the package inventory from one Blood checkout and checks it against the package guide. Native comparisons cover package names, regular dependencies and explicit capability requests. Missing declarations stay unknown.</p>
<p>Examples, tests and separately authored projects stay outside the headline. These observations cannot establish ecosystem-wide coverage or runtime safety.</p><a href="/packages/">Explore the records →</a>`,
  'Moist Research',
)
article(
  '/404.html',
  'No pulse detected.',
  '<p>We were unable to resuscitate this page.</p><a class="primary" href="/">Return home →</a>',
)
if (existsSync(destination)) {
  if (!lstatSync(destination).isDirectory() || !existsSync(join(destination, 'assets/monitor-light.webp')))
    throw Error('Refusing to replace unrelated directory ' + destination)
  rmSync(destination, { recursive: true })
}
renameSync(stage, destination)
console.log(`${routes.size} documents · ${label} · ${destination}`)
