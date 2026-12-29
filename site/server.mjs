import { createServer } from 'node:http'
import { readFile } from 'node:fs/promises'
import { existsSync } from 'node:fs'
import { extname } from 'node:path'
import { pathToFileURL } from 'node:url'
const types = {
  '.html': 'text/html; charset=utf-8',
  '.json': 'application/json',
  '.css': 'text/css',
  '.js': 'text/javascript',
  '.woff2': 'font/woff2',
  '.webp': 'image/webp',
  '.svg': 'image/svg+xml',
}
export function preview(folder = process.env.RELEASE_SITE || 'dist/site') {
  // Only the loopback preview can load these three optional, untracked fonts.
  const fonts = new Map()
  if (process.env.GPD_FONTS !== '0') {
    for (const [family, slug] of Object.entries({
      Vault: 'vault-alarm',
      Atkinson: 'atkinson-hyperlegible',
      Berkeley: 'berkeley-mono',
    })) {
      const url = '/private-fonts/' + slug + '-regular.woff2'
      if (existsSync('site' + url)) fonts.set(url, family)
    }
  }
  const faces = Array.from(
    fonts,
    ([url, family]) => `@font-face{font-family:${family};src:url(${url});font-display:swap}`,
  ).join('\n')
  return createServer(async (req, res) => {
    const path = new URL(req.url, 'http://localhost').pathname
    try {
      if (!/^\/[a-zA-Z0-9_./-]*$/.test(path) || path.includes('..') || path === '/404.html') throw Error()
      const file = fonts.has(path)
        ? 'site' + path
        : folder + path + (path.endsWith('/') ? 'index.html' : '')
      const bytes = await readFile(file)
      res.writeHead(200, { 'Content-Type': types[extname(file)] ?? 'application/octet-stream' })
      res.end(path === '/assets/GPD.css' ? faces + '\n' + bytes : bytes)
    } catch {
      res.writeHead(404, { 'Content-Type': types['.html'] })
      res.end(await readFile(folder + '/404.html').catch(() => 'Build the site first.'))
    }
  })
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const port = Number(process.env.PORT || 8080)
  preview().listen(port, '127.0.0.1', () => console.log('http://127.0.0.1:' + port + '/'))
}
