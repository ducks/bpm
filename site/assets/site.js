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
  let pending = true,
    view = 0,
    speed = reduce.matches ? 0 : 2,
    visible = false
  function animate() {
    unit.classList.toggle('paused', !speed || !visible || document.hidden)
  }
  function render() {
    const lines = [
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
    unit.classList.toggle('clear', !pending)
    unit.style.setProperty('--time', [2.6, 5, 2.6, 1.3][speed] + 's')
    $('.fault').setAttribute('aria-pressed', String(pending))
    $('.cmd').style.setProperty('--turn', 30 + view * 90 + 'deg')
    $('.speed').style.setProperty('--turn', -120 + speed * 75 + 'deg')
    $('.cmd').setAttribute('aria-label', 'Next view, currently ' + views[view])
    $('.speed').setAttribute('aria-label', 'Change sweep speed, currently ' + speeds[speed])
    for (const b of document.querySelectorAll('[data-for]')) {
      const el = $('.' + b.dataset.for)
      b.setAttribute('aria-label', el.getAttribute('aria-label'))
      if (el === $('.fault')) b.setAttribute('aria-pressed', String(pending))
    }
    animate()
    $('#status').textContent =
      'Demo · ' +
      views[view] +
      ' · ' +
      (pending ? 'Request pending' : 'No new request') +
      ' · Sweep ' +
      speeds[speed]
  }
  $('.cmd').onclick = () => {
    view = (view + 1) % 4
    render()
  }
  $('.speed').onclick = () => {
    speed = (speed + 1) % 4
    render()
  }
  $('.fault').onclick = () => {
    pending = !pending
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
  function filter() {
    let count = 0
    const q = input.value.trim().toLowerCase()
    for (const row of document.querySelectorAll('.rows a')) {
      row.hidden = !row.firstChild.textContent.toLowerCase().includes(q)
      if (!row.hidden) count++
    }
    $('#empty').hidden = count !== 0
    $('#count').textContent = count + (count === 1 ? ' result' : ' results')
    const url = new URL(location.href)
    if (input.value) url.searchParams.set('q', input.value)
    else url.searchParams.delete('q')
    history.replaceState(null, '', url)
  }
  input.value = new URLSearchParams(location.search).get('q') ?? ''
  input.oninput = filter
  $('#clear').onclick = (e) => {
    e.preventDefault()
    input.value = ''
    filter()
    input.focus()
  }
  filter()
}
