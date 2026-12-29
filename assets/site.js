const $ = (s) => document.querySelector(s)
const root = document.documentElement
const prefers = matchMedia('(prefers-color-scheme:dark)')
let manual = Boolean(root.dataset.theme)
function theme(t) {
  root.dataset.theme = t
  $('.theme').setAttribute('aria-label', 'Switch to ' + (t === 'dark' ? 'light' : 'dark') + ' mode')
}
theme(root.dataset.theme || (prefers.matches ? 'dark' : 'light'))
$('.theme').onclick = () => {
  manual = true
  theme(root.dataset.theme === 'dark' ? 'light' : 'dark')
  try {
    localStorage.bpmTheme = root.dataset.theme
  } catch {}
}
prefers.onchange = (e) => {
  if (!manual) theme(e.matches ? 'dark' : 'light')
}
const unit = $('.unit')
if (unit) {
  const reduce = matchMedia('(prefers-reduced-motion:reduce)')
  const views = ['Diff', 'Tree', 'Inspect', 'Pulse']
  const speeds = ['paused', 'slow', 'normal', 'fast']
  const records = JSON.parse(unit.dataset.records ?? '[]')
  const pulseViews = ['Summary', 'Tree', 'Requests', 'Checks']
  let liveMode = records.length > 0,
    index = 0,
    observedView = 0
  let pending = true,
    view = 0,
    speed = reduce.matches ? 0 : 2,
    visible = false
  function animate() {
    unit.classList.toggle('paused', !speed || !visible || document.hidden)
  }
  function render() {
    const record = records[index]
    const mode = liveMode ? 'Pulse' : 'Demo'
    unit.dataset.mode = liveMode ? 'pulse' : 'demo'
    const selected = liveMode ? observedView : view
    const title = (liveMode ? pulseViews : views)[selected]
    const review = liveMode ? record.review : pending
    const action = liveMode ? 'Next package' : 'Toggle demo filesystem request'
    if (record) {
      $('#pulse').setAttribute('aria-pressed', String(liveMode))
      $('#demo').setAttribute('aria-pressed', String(!liveMode))
      $('#record').href = liveMode ? '/packages/' + record.id + '/' : '/capabilities/'
      $('#record').textContent = liveMode ? record.name + ' · ' + record.date + ' →' : 'Demo grants →'
    }
    const lines = liveMode
      ? record.views[selected]
      : [
          [
            '$ bpm diff',
            pending ? '+ filesystem' : 'No new request',
            '  app → markdown → fs',
            pending ? '1 pending request' : 'No pending review',
          ],
          ['$ bpm tree', 'app → markdown', '  └─ fs', pending ? 'Review fs request' : 'No pending review'],
          [
            '$ bpm inspect fs',
            'Requested access',
            pending ? '  filesystem' : '  none in demo',
            pending ? 'Grant pending' : 'No new grant',
          ],
          [
            'Pulse · demo snapshot',
            'app → markdown → fs',
            pending ? '  + filesystem' : '  no change',
            pending ? 'Review pending' : 'No pending review',
          ],
        ][view]
    document.querySelectorAll('output > *').forEach((el, i) => (el.textContent = lines[i]))
    unit.classList.toggle('clear', !review)
    $('output').setAttribute('aria-label', mode + ' output')
    unit.style.setProperty('--time', [2.6, 5, 2.6, 1.3][speed] + 's')
    $('.fault').title = action
    $('.fault').setAttribute('aria-label', action)
    for (const el of [$('.fault'), $('[data-for=fault]')]) {
      if (liveMode) el.removeAttribute('aria-pressed')
      else el.setAttribute('aria-pressed', String(pending))
    }
    $('[data-for=fault]').textContent = liveMode ? action : 'Toggle request'
    $('.cmd').style.setProperty('--turn', 30 + selected * 90 + 'deg')
    $('.speed').style.setProperty('--turn', -120 + speed * 75 + 'deg')
    $('.cmd').setAttribute('aria-label', 'Next view, currently ' + title)
    $('.speed').setAttribute('aria-label', 'Change sweep speed, currently ' + speeds[speed])
    for (const b of document.querySelectorAll('[data-for]')) {
      const el = $('.' + b.dataset.for)
      b.setAttribute('aria-label', el.getAttribute('aria-label'))
    }
    animate()
    const description = liveMode
      ? record.name + ' · ' + record.status + (review ? ' · Review' : '')
      : pending
        ? 'Request pending'
        : 'No new request'
    $('#status').textContent = [mode, title, description, 'Sweep ' + speeds[speed]].join(' · ')
  }
  if (records.length) {
    $('#pulse').onclick = () => {
      liveMode = true
      render()
    }
    $('#demo').onclick = () => {
      liveMode = false
      render()
    }
  }
  $('.cmd').onclick = () => {
    if (liveMode) observedView = (observedView + 1) % 4
    else view = (view + 1) % 4
    render()
  }
  $('.speed').onclick = () => {
    speed = (speed + 1) % 4
    render()
  }
  $('.fault').onclick = () => {
    if (liveMode) index = (index + 1) % records.length
    else pending = !pending
    render()
  }
  reduce.onchange = (e) => {
    if (e.matches) {
      speed = 0
      render()
    }
  }
  for (const b of document.querySelectorAll('[data-for]')) b.onclick = () => $('.' + b.dataset.for).click()
  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting
    animate()
  }).observe(unit)
  document.addEventListener('visibilitychange', animate)
  render()
}
let timer
for (const b of document.querySelectorAll('.copy'))
  b.onclick = async () => {
    clearTimeout(timer)
    $('#notice').textContent = ''
    try {
      await navigator.clipboard.writeText(b.dataset.copy)
      $('#notice').textContent = 'Command copied'
      timer = setTimeout(() => ($('#notice').textContent = ''), 1800)
    } catch {
      $('textarea').value = b.dataset.copy
      $('dialog').showModal()
      $('textarea').select()
    }
  }
const input = $('#q')
if (input) {
  const selects = [...document.querySelectorAll('.filter select')]
  function filter(push = false) {
    let count = 0
    const q = input.value.trim().toLowerCase()
    for (const row of document.querySelectorAll('.rows a')) {
      row.hidden =
        !row.firstChild.textContent.toLowerCase().includes(q) ||
        selects.some((s) => s.value && !row.dataset[s.name].split(' ').includes(s.value))
      if (!row.hidden) count++
    }
    $('#empty').hidden = count !== 0
    $('#count').textContent = count + (count === 1 ? ' result' : ' results')
    const url = new URL(location.href)
    for (const field of [input, ...selects]) {
      if (field.value) url.searchParams.set(field.name, field.value)
      else url.searchParams.delete(field.name)
    }
    if (url.href !== location.href) history[push ? 'pushState' : 'replaceState'](null, '', url)
  }
  function restore() {
    const params = new URLSearchParams(location.search)
    for (const field of [input, ...selects]) field.value = params.get(field.name) ?? ''
    filter()
  }
  window.addEventListener('popstate', restore)
  window.addEventListener('pageshow', restore)
  input.oninput = () => filter()
  for (const s of selects) s.onchange = () => filter(true)
  $('#clear').onclick = (e) => {
    e.preventDefault()
    for (const field of [input, ...selects]) field.value = ''
    filter(true)
    input.focus()
  }
  restore()
}
