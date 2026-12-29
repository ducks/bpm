import { pins, phases, verified } from './evidence.mjs'
export const dateOf = (t) => new Date(t * 1000).toISOString().slice(0, 10)
const utc = (t) => new Date(t * 1000).toISOString().replace('T', ' ').replace('.000Z', ' UTC')
export const countRoute = '/research/complete-blood-count/'
const historyRoute = '/research/two-weeks-in-the-bloodstream/'
const stressRoute = '/research/blood-pressure/'
const source = 'https://github.com/anomalyco/blood'
const pinLink = (rev) => `<a href="${source}/tree/${rev}"><code>${rev.slice(0, 10)}</code></a>`
const table = (caption, headers, rows) =>
  `<div class="scroll" tabindex="0" role="region" aria-label="${caption}"><table><caption>${caption}</caption><thead><tr>${headers.map((x) => '<th scope="col">' + x + '</th>').join('')}</tr></thead><tbody>${rows.map(([name, ...cells]) => '<tr><th scope="row">' + name + '</th>' + cells.map((x) => '<td>' + x + '</td>').join('') + '</tr>').join('')}</tbody></table></div>`
export function research(data, item, article, block) {
  const { rows, summary: t, launch: l, date } = data
  const { identity: id, findings: f, history, pulse, pressure, inspection: self } = l
  const row = (k) => rows.find((p) => p.id === k)
  const named = (n) => rows.find((p) => p.name === n)
  const links = (ids) => ids.map((k) => item(row(k))).join(', ')
  const checks = pulse?.checks ?? []
  const current = checks.filter((c) => c.version === id.compiler)
  const hasHistory = history.some((h) => h.eligible)
  const provenance = `<p>Observed ${date} · ${t.eligible} first-party packages · Blood ${pinLink(id.revision)}</p>`
  const method = `<p><a href="${countRoute}">Complete Blood Count →</a> · <a href="/research/launch.json" download>Download evidence</a></p>`
  const matrix = (records) =>
    table(
      'Library workspace observations · x86_64 Linux',
      ['Package', 'Blood', 'Resolution', 'Check', 'Discovery', 'Tests', 'Passed / run', 'Worker identity'],
      records.map((c) => [
        item(named(c.name)),
        c.version,
        c.resolution,
        c.check,
        c.discovery + (c.listed === null ? '' : ' · ' + c.listed),
        c.test,
        c.executed === null ? 'Unknown' : c.passed + ' / ' + c.executed,
        c.testCompiler === null ? 'No test identity' : verified(c) ? 'Verified' : 'Unverified',
      ]),
    )
  const notes = `<p>The unit is a library workspace including its dependencies. Worker outcomes apply to that entire workspace. Check means compiler checking, with compilation exercised by native tests. No standalone binary or separate runtime probe was attempted. Tests can fail in a dependency or because a fixture is missing.</p>
 <p>Skipped means a prerequisite stopped the run. Infrastructure means the worker could not complete the phase. Timeouts, missing observations and zero discovered tests give no passing verdict.</p>`
  const linksToStudies = `<ul><li><a href="${countRoute}">Complete Blood Count</a> · ${t.eligible} packages</li>${hasHistory ? `<li><a href="${historyRoute}">Bloodstream history</a> · two comparable snapshots</li>` : ''}${pressure ? `<li><a href="${stressRoute}">Blood Pressure</a> · synthetic measurements</li>` : ''}</ul>`
  const launch = `<p>An independent survey of the Blood package ecosystem.</p>${provenance}
 <h2>What we could verify</h2>
 <p>I compared ${t.compared} of ${t.eligible} manifests with the compiler’s package information. The readers agreed on ${t.agreed} of ${t.comparable} comparable fields. ${3 * t.eligible - t.comparable} fields remained unknown.</p>
 <p>${rows
   .filter((p) => !p.caps)
   .map(item)
   .join(
     ', ',
   )} omit capability requests. Blood reports an empty list in each case. Treating omission as an explicit empty set would overstate coverage.</p>
 ${table(
   'Inspection coverage',
   ['Measure', 'Observed', 'Population'],
   [
     ['Complete', t.complete, t.eligible],
     ['Partial', t.partial, t.eligible],
     ['Failed', t.failed, t.eligible],
     ['Unsupported', t.unsupported, t.eligible],
     ['Timed out', t.timed_out, t.eligible],
     ['Unattempted', t.not_attempted, t.eligible],
     ['Native name and dependency checks', t.compared, t.eligible],
     ['Explicit capability comparisons', t.comparable - 2 * t.compared, t.eligible],
   ],
 )}
 <h2>Shared dependencies</h2><p>${links(f.leaders)} tie at ${f.maximum} direct dependents each. I counted ${t.edges} resolved regular edges, ${t.shared} shared children, ${f.indirect_pairs} distinct indirect-only parent and child pairs and ${f.components} weakly connected components.</p>
 <p>One package can reach the same destination in two ways. Follow ${['grpc', 'http', 'tls.io', 'tls'].map((n) => item(named(n))).join(' → ')}. The shorter route through http goes straight to tls. The longest path spans ${t.depth} edges after collapsing strongly connected components. Package pages show one shortest witness for each indirect-only destination. We found ${t.cyclic} cyclic nodes and ${t.unresolved} unresolved declarations.</p>
 ${table(
   'Direct dependency distribution',
   ['Dependencies per package', 'Packages'],
   f.distribution.map((n, i) => [i, n]),
 )}
 <p><a href="/capabilities/">Review capability counts →</a></p>
 <h2>Can BPM inspect itself?</h2><p>Yes. In a separate copy, BPM found ${self.direct} direct dependencies, ${self.transitive} indirect dependencies and ${self.grants} edge grants. It requested <code>${self.requests}</code>. Blood confirmed ${self.agreed} of 3 fields. The worktree status and source snapshot were unchanged. I also found that an earlier BPM export printed a fixed base revision. I corrected the exporter and repeated the survey with the revision attached. This checks inspection only.</p>
 ${block('build/bpm tree --project .\nbuild/bpm inspect bpm --project .')}
 <h2>Method and limits</h2><p>I froze the manifest population before parsing and reconciled it with the package guide. The first-party profile excludes ${t.excluded} roots including applications, examples, tests and tools. Unsupported inputs stay in the denominator. IDs follow directory identity. Moving a package may look like removal and addition.</p>
 <p>Two serial reads matched after excluding elapsed time. Blood ${id.compiler} independently checked names, regular dependency names and explicit capability sets. This covers one distribution revision. It cannot establish actual access, general compatibility or security.</p>
 <p>BPM base <code>${id.bpm}</code> with extractor <code>${id.extractor}</code>. The binary SHA-256 is <code>${id.binary}</code>. Use the matching Blood archive and BPM sources described in docs/first-pulse.md.</p>
 ${block('make launch-rehearsal BLOOD_SRC="$BLOOD_SRC" BLOOD_ARCHIVE="$BLOOD_ARCHIVE"')}
 <p><a href="/research/packages.json" download>Package observations</a> · <a href="/research/launch.json" download>Methods and results JSON</a> · <a href="/pulse/">Pulse outcomes</a></p>`
  article(countRoute, 'Complete Blood Count', launch, 'Moist Research')
  const studies = provenance + linksToStudies
  if (hasHistory) {
    const h = history.find((x) => x.eligible)
    const snapLink = (x) => `<a href="/research/day-${x.day}.json">${utc(x.commit)}</a>`
    const timeline = table(
      'First-parent cutoffs · UTC',
      ['Days before pin', 'Requested', 'Selected commit', 'Gap (s)', 'Coverage'],
      [0, 1, 3, 7, 14].map((day) => {
        const target = pins[0].commit - day * 86400
        const x = day === 0 ? { ...pins[0], ...t } : history.find((p) => p.day === (day === 7 ? 3 : day))
        return [
          day,
          utc(target),
          x ? snapLink(x) : 'Unavailable',
          x ? target - x.commit : '—',
          x ? (x.eligible ? x.complete + ' / ' + x.eligible : 'No catalog') : 'No snapshot',
        ]
      }),
    )
    article(
      historyRoute,
      'Two snapshots in the Bloodstream',
      `<p>The requested two-week window yielded one comparable interval of ${pins[0].commit - h.commit} seconds. These are retrospective reads. Dates below are commit times.</p>${timeline}
  <p>The 3- and 7-day cutoffs select the same pre-catalog tree. No first-parent commit reaches the 14-day cutoff. Both measured snapshots use the same metadata policy. We counted a directory move as a potential removal and addition.</p>
  ${table(
    'Same extractor · metadata only',
    ['Measure', pinLink(h.revision), pinLink(id.revision)],
    [
      'eligible',
      'complete',
      'partial',
      'failed',
      'unsupported',
      'timed_out',
      'not_attempted',
      'edges',
      'depth',
      'requests',
      'grants',
    ].map((k) => [k.replaceAll('_', ' '), h[k], t[k]]),
  )}
  <p>Added ${links(h.additions) || 'none'}. Removed ${h.removals.length}. A newly observed package does not establish adoption.</p>
  ${h.drift ? `<h2>A request and a grant changed together</h2><p>${item(named('quic'))} added .Fs to its declared requests. ${item(named('http.h3'))} added .Fs to the corresponding edge grant. To check it, compare the <a href="${source}/compare/${h.revision}...${id.revision}">pinned manifests</a> or replay the survey comparison.</p>${block('build/bpm survey compare "$RUN/count/day1" "$RUN/count/base"')}` : ''}${method}`,
      'Moist Research',
    )
  }
  if (pressure) {
    const stats = pressure.cases.map((c) => {
      const times = c.samples.map((s) => s.wall).sort((a, b) => a - b),
        n = times.length
      const median = n
        ? Number(((times[Math.floor(n / 2)] + times[Math.floor((n - 1) / 2)]) / 2).toFixed(3))
        : '—'
      return [
        c.shape,
        c.size,
        c.nodes ?? '—',
        c.edges ?? '—',
        c.generation,
        n,
        median,
        n ? times[0] + '–' + times.at(-1) : '—',
        n ? Math.max(...c.samples.map((s) => s.rss)) : '—',
        c.exit === 124
          ? 'Timeout'
          : c.exit === 0
            ? 'Complete'
            : c.cyclic
              ? 'Cycle'
              : c.unsupported
                ? 'Unsupported'
                : c.failed
                  ? 'Read limit'
                  : 'Stopped',
      ]
    })
    article(
      stressRoute,
      'Blood Pressure',
      `<p>Synthetic study · ${utc(pressure.observed)}. These measurements are separate from the package survey.</p>
  <p>Sharing one child and listing every dependency in one manifest exercise different limits. Check the named node count before interpreting an edge count. A rejected root leaves an incomplete graph.</p>
  ${table('Serial synthetic workloads', ['Shape', 'Inputs', 'Named', 'Edges', 'Generate (s)', 'Runs', 'Median (s)', 'Range (s)', 'Peak KiB', 'Outcome'], stats)}
  <p>Deterministic shapes use ascending node IDs and no random seed. Fan means a shared child. Wide means one root with many children. Diamond adds a second forward edge where possible. Cycle includes the single-node loop. Each fresh survey follows one warm-up, with warm filesystem caches and no reused observations. GNU time measured wall seconds and maximum RSS on x86_64 Linux. The limit was ${pressure.limit} seconds per analysis and 1,536 MiB of virtual memory.</p>
  ${block('mkdir -p runs\nNEW_RUN=$(mktemp -d runs/pressure-XXXXXXXX)\nmake launch-pressure RUN="$NEW_RUN"')}<a href="/research/blood-pressure/results.json" download>Download timings and samples</a>`,
      'Moist Research',
    )
  }
  const splitIdentity = checks.some((c) => c.version === '0.0.22' && c.testCompiler)
  const repeat = pulse?.repeat.filter(
    (c) =>
      verified(c) &&
      c.test === 'passed' &&
      checks.some(
        (a) =>
          a.name === c.name &&
          a.version === c.version &&
          a.passed === c.passed &&
          a.test === 'passed' &&
          a.input === c.input &&
          verified(a),
      ),
  )
  const diagnosis = []
  if (current.some((r) => r.name === 'git' && r.discovery === 'infrastructure'))
    diagnosis.push('The git worker stopped during discovery. No git test result was recorded.')
  if (current.some((r) => r.name === 'walk' && r.test === 'failed'))
    diagnosis.push(
      'A walk test failed in the isolated worker. Reproduce its filesystem and process prerequisites before attributing it to Blood.',
    )
  if (current.some((r) => r.name === 'tui' && r.test === 'timeout'))
    diagnosis.push('The tui workspace exceeded the time limit. Its tests have no verdict.')
  const successful = current.filter((r) => verified(r) && r.test === 'passed')
  const outcomes = [
    'passed',
    'failed',
    'no tests',
    'skipped',
    'timeout',
    'infrastructure',
    'unknown',
    'unavailable',
  ]
  const totals = table(
    'Phase counts by outcome · ' + current.length + ' selected workspaces',
    ['Phase', ...outcomes],
    phases.map((k) => [k, ...outcomes.map((state) => current.filter((r) => r[k] === state).length)]),
  )
  const coverage = pulse
    ? `<p>Completed campaign ${utc(pulse.finished)}. I selected ${current.length} of ${t.eligible} packages before testing. lz4 is a pure library, git declares grants, walk uses native interfaces and tui has transitive dependencies. This sample cannot estimate distribution-wide compatibility.</p>
 ${matrix(current)}${totals}${notes}
 <p>${diagnosis.join(' ')}</p>
 <p>${successful.length} of ${current.length} selected workspaces have a verified passing test result. ${successful.length ? 'Last successful workspace observation began ' + utc(Math.max(...successful.map((r) => r.observed))) + '.' : ''}</p>
 ${repeat.map((c) => `<p>On Blood ${c.version}, ${item(named(c.name))} passed ${c.passed} of ${c.executed} tests twice in fresh workspaces. This repeated the outcome. Artifact reproducibility was not measured.</p>`).join('')}
 <p>For a reproducible run use the pinned archive in the BPM checkout. The worker selection and workspace members are in scripts/launch/pulse.sh.</p>
 ${block('mkdir -p runs\nNEW_RUN=$(mktemp -d runs/workers-XXXXXXXX)\nmake launch-pulse RUN="$NEW_RUN" BLOOD_ARCHIVE="$BLOOD_ARCHIVE"')}
 <p>Workers used read-only inputs, no network and a ${pulse.limit}-second phase budget. Older results may be stale. <a href="/compatibility/">See both compiler versions →</a></p>`
    : '<p>Pulse workers unavailable.</p>'
  return {
    studies,
    method,
    coverage,
    checks,
    current,
    provenance,
    compatibility: checks.length
      ? matrix(checks) +
        notes +
        (splitIdentity
          ? '<p>Blood 0.0.22 can report different hashes for the version command and test runner. Verification requires the exact worker image and both reviewed hashes. Unverified results cannot establish a regression.</p>'
          : '')
      : '<p>Paired observations unavailable.</p>',
    capabilities: `<p>${t.requests} regular requests and ${t.grants} individual grants across ${t.edges} regular edges. ${f.filesystem} of ${t.eligible} packages request .Fs, ${f.network} request .Net and ${t.eligible - t.comparable + 2 * t.compared} have unknown requests.</p><p>Follow ${item(named('git'))} → ${item(named('walk'))} to see the .Fs and .Env grant. Observed runtime access remains unknown.</p>${method}`,
    detail: (p) => {
      const w = f.records.find((x) => x.id === p.id)
      const matched = checks.filter((c) => c.name === p.name)
      return `<p>Required by ${links(w.parents) || 'no regular dependents'}.</p>${w.paths.map((path) => '<p>' + path.map((k) => item(row(k))).join(' → ') + '</p>').join('')}
 <h2>Observed checks</h2>${matched.length ? matrix(matched) + '<p><a href="/compatibility/">Worker identity and scope</a></p>' : '<p>Outside the selected worker sample. Test outcomes are unknown.</p>'}
 <h2>Reproduce</h2><p><a href="${source}/blob/${id.revision}/${w.path}/package.blood">Pinned package manifest</a>. After the <a href="${countRoute}">first-party run</a>, inspect this record.</p>
 ${block('build/bpm survey explain "$RUN/count/base" ' + p.name + ' --json')}`
    },
  }
}
