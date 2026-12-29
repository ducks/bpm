import assert from 'node:assert/strict'
import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'

export async function links(base) {
  const paths = new Set()
  const titles = new Set()
  for (const file of readdirSync(process.env.RELEASE_SITE || 'dist/site', { recursive: true }).filter((f) =>
    f.endsWith('.html'),
  )) {
    const text = readFileSync(join(process.env.RELEASE_SITE || 'dist/site', file), 'utf8')
    if (file !== '404.html') {
      const path = '/' + file.replace(/index\.html$/, '')
      assert(text.includes('rel="canonical" href="https://bpm.getmoist.dev' + path + '"'), file)
    }
    assert(text.includes('class="label moist" href="https://research.getmoist.dev/"'), file)
    assert(/href="\/research\/"(?: aria-current="page")?>Research<\/a>/.test(text), file)
    if (file === 'pulse/index.html') assert(text.includes('How Pulse checks a package'))
    const title = text.match(/<title>(.*?)<\/title>/)[1]
    assert(!titles.has(title), title)
    titles.add(title)
    assert.equal((text.match(/<h1[ >]/g) ?? []).length, 1, file)
    for (const [, url] of text.matchAll(/(?:href|src)="([^"]+)"/g)) {
      if (url.startsWith('#')) {
        assert(text.includes('id="' + url.slice(1) + '"'))
        continue
      }
      if (url === 'https://research.getmoist.dev/') continue
      if (url.startsWith('https://github.com/') || url.startsWith('https://bpm.getmoist.dev/')) continue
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
  const pulse = await $('#pulse').count()
  if (pulse) {
    const records = JSON.parse(await $('.unit').getAttribute('data-records'))
    for (const record of records) {
      assert.equal(await $('#record').getAttribute('href'), '/packages/' + record.id + '/')
      for (const lines of record.views) {
        assert.deepEqual(await $('output > *').allTextContents(), lines)
        await press('.cmd', 'Space')
      }
      await press('.fault')
    }
    await press('.speed')
    await press('.theme')
    assert.deepEqual(await $('output > *').allTextContents(), records[0].views[0])
    await press('.theme')
    for (let i = 0; i < 3; i++) await press('.speed')
    await press('#demo')
    await press('.fault')
    await press('#pulse')
    assert.deepEqual(await $('output > *').allTextContents(), records[0].views[0])
    await $('#record').click()
    await page.waitForURL('**/packages/*/')
    assert.equal(await text('h1'), records[0].name)
    await page.goto(base)
    await press('#demo')
  }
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
  if (await $('select[name=state]').count()) {
    await $('select[name=state]').selectOption('partial')
    assert.equal(await $('.rows a:visible').count(), 3)
    await $('select[name=caps]').selectOption('unknown')
    await page.goBack()
    await page.waitForFunction(() => document.querySelector('[name=caps]').value === '')
    await page.goForward()
    await page.reload()
    assert.equal(await $('select[name=caps]').inputValue(), 'unknown')
    await press('#clear')
    await $('select[name=deps]').selectOption('indirect')
    assert((await $('.rows a:visible').count()) > 0)
    await press('#clear')
    if (pulse) {
      await $('select[name=check]').selectOption('passed')
      assert((await $('.rows a:visible').count()) > 0)
      await press('#clear')
    }
    for (const href of await page
      .locator('footer a[href="/research/"]')
      .evaluateAll((els) => els.map((a) => a.href))) {
      await page.goto(href)
      for (const path of await page.locator('article li a').evaluateAll((els) => els.map((a) => a.href))) {
        await page.goto(path)
        assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), path)
      }
    }
    await page.goto(base + '/packages/')
  }
  const name = await $('.rows a span').first().textContent()
  await $('#q').fill('no-such-package!')
  assert(await $('#empty').isVisible())
  await press('#clear')
  assert.equal(await $('#q').inputValue(), '')
  await $('#q').fill(name)
  await page.waitForURL((url) => url.searchParams.get('q') === name)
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
  for (const width of [320, 1061, 1536]) {
    await blocked.setViewportSize({ width, height: 800 })
    assert(await blocked.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
  }
  assert(await blocked.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
  await blocked.close()
  const plain = await browser.newPage({ javaScriptEnabled: false })
  for (const path of ['/missing/', '/packages/not-a-package/']) {
    assert.equal((await plain.goto(base + path)).status(), 404)
    assert.equal(await plain.locator('h1').innerText(), 'No pulse detected.')
    await plain.locator('article a').click()
    await plain.waitForURL(base + '/')
    if (pulse) assert(await plain.locator('#record').isVisible())
    else assert.match(await plain.locator('output').textContent(), /pending request/)
  }
  await plain.close()
}
