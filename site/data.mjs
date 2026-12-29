import { evidence } from './evidence.mjs'
import { existsSync, lstatSync, readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'

const demo = [
  { name: 'app', direct: ['markdown'], caps: '[]' },
  { name: 'markdown', direct: ['fs'], caps: '[]' },
  { name: 'fs', direct: [], caps: '.Fs' },
].map((p) => ({ ...p, id: p.name, status: 'Example' }))

function read(dir, file) {
  const path = join(dir, file)
  const stat = lstatSync(path)
  if (!stat.isFile() || stat.size > 16777216) throw Error('Invalid survey file ' + file)
  const data = JSON.parse(readFileSync(path, 'utf8'))
  if (data?.schema !== 1) throw Error('Unsupported schema in ' + file)
  return data
}

export function survey(dir, partial = false) {
  if (!dir) return { label: 'Demo packages', rows: demo, demo: true }
  if (!lstatSync(dir).isDirectory()) throw Error('Expected a survey directory')
  // Never downgrade a damaged sealed bundle to a partial input.
  if (partial) {
    if (readdirSync(dir).join() !== 'packages.json')
      throw Error('Partial mode accepts only an isolated packages.json')
  } else {
    if (!existsSync(join(dir, 'manifest.json'))) throw Error('Missing survey manifest')
    if (process.argv[2] !== '--validated') throw Error('Use make site for validated survey builds')
  }
  const data = read(dir, 'packages.json')
  const summary = partial ? null : read(dir, 'summary.json')
  const rows = data.packages
  const synthetic = data.population === 'synthetic'
  const hex = (x) => typeof x === 'string' && /^[a-f0-9]{64}$/.test(x)
  if (
    (!synthetic && data.population !== 'first-party') ||
    !Array.isArray(rows) ||
    rows.length > 1500 ||
    (!partial && rows.length !== summary.eligible) ||
    !(synthetic ? data.revision === 'local' : /^[a-f0-9]{40}$/.test(data.revision)) ||
    !Number.isSafeInteger(data.observed) ||
    data.observed <= 0 ||
    !hex(data.source) ||
    typeof data.revision !== 'string'
  )
    throw Error('Invalid survey population, revision, date or source')
  const ids = new Set(),
    names = new Set()
  for (const p of rows) {
    if (
      !hex(p.id) ||
      ids.has(p.id) ||
      typeof p.name !== 'string' ||
      !/^[a-z][a-z0-9_.-]{0,80}$/.test(p.name) ||
      names.has(p.name)
    )
      throw Error('Unsafe or duplicate package name or ID')
    ids.add(p.id)
    names.add(p.name)
  }
  for (const p of rows) {
    if (
      p.direct !== undefined &&
      (!Array.isArray(p.direct) ||
        new Set(p.direct).size !== p.direct.length ||
        p.direct.some((id) => !ids.has(id)))
    )
      throw Error('Invalid dependency reference in ' + p.id)
    if (partial) {
      // An unsealed selection has no trusted facts or public display names.
      p.name = 'Record ' + p.id.slice(0, 12)
      p.status = 'Unknown'
      p.caps = ''
      p.comparison = ''
      p.declarations = []
    }
  }
  const launch = process.env.EVIDENCE ? evidence(process.env.EVIDENCE, dir, data, summary) : null
  rows.sort((a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0))
  const label = [partial ? 'Partial index' : '', synthetic ? 'Synthetic examples' : 'First-party survey']
    .filter(Boolean)
    .join(' · ')
  return {
    rows,
    summary,
    launch,
    partial,
    synthetic,
    label,
    revision: data.revision,
    date: new Date(data.observed * 1000).toISOString().replace('T', ' ').replace('.000Z', ' UTC'),
  }
}
