import { exercise, links } from './interactions.mjs'
import { chromium, firefox } from 'playwright'
import { preview } from './server.mjs'
import { once } from 'node:events'
import assert from 'node:assert/strict'
import { mkdirSync } from 'node:fs'
const server = preview().listen(0, '127.0.0.1')
await once(server, 'listening')
const base = 'http://127.0.0.1:' + server.address().port
const captures = process.env.GPD_FONTS === '0' ? 'build/bedside-fallback' : 'build/bedside'
mkdirSync(captures, { recursive: true })
await links(base)
for (const engine of [chromium, firefox]) {
  const browser = await engine.launch({
    executablePath: process.env[engine.name().toUpperCase()] || undefined,
  })
  try {
    const page = await browser.newPage({ reducedMotion: 'reduce' })
    const issues = []
    page.on('pageerror', (e) => issues.push(e.message))
    page.on('response', (r) => {
      if (r.status() >= 400) issues.push(r.url())
    })
    page.on('console', (m) => {
      if (m.type() === 'error') issues.push(m.text())
    })
    for (const width of [320, 390, 740, 741, 768, 1024, 1060, 1061, 1440, 1920, 1536]) {
      for (const colorScheme of ['light', 'dark']) {
        await page.setViewportSize({ width, height: 1024 })
        await page.emulateMedia({ colorScheme })
        await page.goto(base)
        await page.evaluate(() => document.fonts.ready)
        if (width === 320 && colorScheme === 'light' && process.env.GPD_FONTS !== '0') {
          const loaded = await page.evaluate(() =>
            Array.from(document.fonts).filter((face) => face.status === 'loaded').map((face) => face.family),
          )
          for (const family of ['Vault', 'Atkinson', 'Berkeley']) assert(loaded.includes(family), family)
        }
        const layout = await page.evaluate(() => {
          const h = document.querySelector('.intro h1')
          const lines = Math.round(h.offsetHeight / parseFloat(getComputedStyle(h).lineHeight))
          const stacked =
            document.querySelector('figure').getBoundingClientRect().top >=
            document.querySelector('.intro').getBoundingClientRect().bottom
          return { lines, stacked }
        })
        assert.deepEqual(layout, { lines: 3, stacked: width <= 1060 }, String(width))
        await page.screenshot({
          path: `${captures}/${engine.name()}-${width}-${colorScheme}.png`,
          fullPage: width <= 1060,
        })
        assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), String(width))
      }
    }
    // At 200% browser zoom a 1440px window has a 720 CSS pixel layout viewport.
    const zoom = await browser.newPage({
      viewport: { width: 720, height: 512 },
      deviceScaleFactor: 2,
      hasTouch: true,
    })
    await zoom.goto(base)
    await zoom.evaluate(() => document.fonts.ready)
    assert(await zoom.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
    const original = await zoom.locator('output').textContent()
    await zoom.locator('.fault').tap()
    assert.notEqual(await zoom.locator('output').textContent(), original)
    await zoom.locator('.cmd').tap()
    await zoom.locator('.speed').tap()
    await zoom.close()
    await exercise(browser, page, base)
    assert.deepEqual(issues, [])
    console.log(engine.name(), 'screenshots passed')
  } finally {
    await browser.close()
  }
}
server.close()
