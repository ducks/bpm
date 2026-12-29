import assert from 'node:assert/strict'
import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'

export async function links(base) {
  const paths = new Set()
  const titles = new Set()
  for (const file of readdirSync('dist/site', { recursive: true }).filter((f) => f.endsWith('.html'))) {
    const text = readFileSync(join('dist/site', file), 'utf8')
    const title = text.match(/<title>(.*?)<\/title>/)[1]
    assert(!titles.has(title), title)
    titles.add(title)
    assert.equal((text.match(/<h1[ >]/g) ?? []).length, 1, file)
    for (const [, url] of text.matchAll(/(?:href|src)="([^"]+)"/g)) {
      if (url.startsWith('#')) {
        assert(text.includes('id="' + url.slice(1) + '"'))
        continue
      }
      if (url.startsWith('https://github.com/')) continue
      assert(url.startsWith('/') && !url.startsWith('//'), url)
      paths.add(url)
    }
  }
  for (const path of paths) {
    const res = await fetch(base + path)
    assert.equal(res.status, 200, path)
    await res.arrayBuffer()
  }
  console.log(titles.size, 'titles and', paths.size, 'internal destinations passed')
}

export async function exercise(browser, page, base) {
  page.setDefaultTimeout(4000)
  const $ = (s) => page.locator(s)
  const press = (s, key = 'Enter') => $(s).press(key)
  const text = (s) => $(s).innerText()
  const theme = () => page.evaluate(() => document.documentElement.dataset.theme)
  await page.emulateMedia({ colorScheme: 'light', reducedMotion: 'reduce' })
  await page.goto(base)
  assert.equal(await theme(), 'light')
  await page.emulateMedia({ colorScheme: 'dark' })
  await page.waitForFunction(() => document.documentElement.dataset.theme === 'dark')
  assert.match(await text('#status'), /paused/)
  for (const view of ['Diff', 'Tree', 'Inspect', 'Pulse']) {
    assert.match(await text('#status'), new RegExp(view))
    const before = await text('output')
    await press('.fault', 'Space')
    assert.notEqual(await text('output'), before)
    assert.match(await text('#status'), /No new request/)
    assert(await $('.unit').evaluate((el) => el.classList.contains('clear')))
    await press('.fault')
    assert.equal(await text('output'), before)
    await press('.cmd')
  }
  for (const [speed, duration] of Object.entries({
    slow: '5s',
    normal: '2.6s',
    fast: '1.3s',
    paused: null,
  })) {
    await press('.speed', 'Space')
    assert((await text('#status')).endsWith(speed))
    if (duration) {
      assert.equal(await $('.scan').evaluate((el) => getComputedStyle(el).animationDuration), duration)
      await page.waitForSelector('.unit:not(.paused)')
      await page.setViewportSize({ width: 1024, height: 400 })
      await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight))
      await page.waitForSelector('.unit.paused')
      await $('.speed').scrollIntoViewIfNeeded()
      await page.waitForSelector('.unit:not(.paused)')
    } else {
      await page.waitForSelector('.unit.paused')
    }
  }
  await press('.cmd')
  await press('.theme')
  assert.equal(await theme(), 'light')
  assert.match(await text('#status'), /Tree/)
  await page.emulateMedia({ colorScheme: 'light' })
  await page.emulateMedia({ colorScheme: 'dark' })
  assert.equal(await theme(), 'light')
  await page.setViewportSize({ width: 320, height: 800 })
  for (const route of [
    'docs',
    'install',
    'capabilities',
    'research',
    'pulse',
    'compatibility',
    'packages',
  ]) {
    await page.goto(base + '/' + route + '/')
    await page.evaluate(() => document.fonts.ready)
    assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), route)
  }
  await page.reload()
  assert.equal(await theme(), 'light')
  const name = await $('.rows a span').first().textContent()
  await $('#q').fill('no-such-package!')
  assert(await $('#empty').isVisible())
  await press('#clear')
  assert.equal(await $('#q').inputValue(), '')
  await $('#q').fill(name)
  assert(new URL(page.url()).searchParams.get('q') === name)
  await page.reload()
  assert.equal(await $('#q').inputValue(), name)
  await $('.rows a:visible').first().click()
  await page.waitForURL('**/packages/*/')
  await page.reload()
  assert.equal(await text('h1'), name)
  await page.goBack()
  assert.equal(await $('#q').inputValue(), name)
  await page.goto(base + '/install/')
  await page.evaluate(() =>
    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      value: { writeText: async (s) => (window.copied = s) },
    }),
  )
  await $('.copy').first().click()
  await page.waitForFunction(() => document.querySelector('#notice').textContent === 'Command copied')
  assert.match(await page.evaluate(() => window.copied), /nix build/)
  await page.evaluate(() => Object.defineProperty(navigator, 'clipboard', { value: undefined }))
  await $('.copy').first().click()
  await $('dialog').waitFor()
  assert.equal(await text('#notice'), '')
  await press('dialog button')
  const blocked = await browser.newPage({ viewport: { width: 320, height: 800 } })
  await blocked.addInitScript(() =>
    Object.defineProperty(window, 'localStorage', {
      get() {
        throw Error('denied')
      },
    }),
  )
  await blocked.route('**/*.woff2', (r) => r.abort())
  await blocked.goto(base)
  await blocked.locator('.theme').click()
  assert(await blocked.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
  await blocked.close()
  const plain = await browser.newPage({ javaScriptEnabled: false })
  for (const path of ['/missing/', '/packages/not-a-package/']) {
    assert.equal((await plain.goto(base + path)).status(), 404)
    assert.equal(await plain.locator('h1').innerText(), 'No pulse detected.')
    await plain.locator('article a').click()
    await plain.waitForURL(base + '/')
    assert.match(await plain.locator('output').textContent(), /pending request/)
  }
  await plain.close()
}
