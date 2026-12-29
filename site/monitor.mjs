import { monitor } from './instrument.mjs'
import { verified } from './evidence.mjs'
import { dateOf } from './research.mjs'

// Compact, text-only view models. No package graph or executable input in the browser.
export function display(data, study, byId, esc) {
  const records = (study?.current ?? []).filter(verified).map((c) => {
    const p = data.rows.find((x) => x.name === c.name)
    const review = c.test !== 'passed'
    const status =
      c.test === 'passed'
        ? c.passed + ' tests passed'
        : c.test === 'failed'
          ? c.failed + ' failed / ' + c.executed
          : 'Tests · ' + c.test
    const caps = p.caps === '[]' ? 'Explicitly empty' : p.caps || 'Unknown'
    const date = dateOf(c.observed)
    const names = p.direct.map((id) => byId.get(id).name)
    const short = p.name.length > 12 ? p.name.slice(0, 11) + '…' : p.name
    const title = short + ' · ' + c.version
    return {
      name: p.name,
      id: p.id,
      review,
      status,
      date,
      views: [
        [title, date, 'rev ' + data.revision.slice(0, 10), status],
        [
          short + ' · tree',
          names.length ? names.slice(0, 2).join(' · ') : 'No direct deps',
          names.length > 2 ? names.slice(2).join(' · ') : p.transitive + ' indirect',
          p.direct.length + ' direct',
        ],
        [short + ' · requests', caps, 'Runtime unknown', 'Grants on record'],
        [title, 'Check ' + c.check, c.listed + ' discovered', status],
      ],
    }
  })
  if (!records.length) return { html: monitor, active: false }
  const first = records[0]
  const html = monitor
    .replace(
      'class="unit paused"',
      `class="unit paused ${first.review ? '' : 'clear'}" data-mode="pulse" data-records="${esc(JSON.stringify(records))}"`,
    )
    .replace(
      /<output.*?<\/output>/,
      `<output aria-live="off" aria-label="Observed package">${first.views[0].map((s, i) => (i === 3 ? '<b>' + esc(s) + '</b>' : '<span>' + esc(s) + '</span>')).join('')}</output>`,
    )
    .replace(
      /<button class="fault".*?<\/button>/,
      '<button class="fault" title="Next package" aria-label="Next package"></button>',
    )
    .replace(
      /<figcaption>.*?<\/figcaption>/,
      `<figcaption class="selector"><span class="modes" role="group" aria-label="Monitor mode"><button id="pulse" aria-pressed="true">Pulse</button><button id="demo" aria-pressed="false">Demo</button></span><a id="record" href="/packages/${first.id}/">${esc(first.name)} · ${first.date} →</a></figcaption>`,
    )
  return { html, active: true }
}
