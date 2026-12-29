export const logo =
  '<svg viewBox="0 0 48 48" aria-hidden="true"><circle cx="24" cy="24" r="24" fill="var(--red)"/><path d="M0 24H11L14 21L17 24H20L24 10L29 35L33 21L36 24H48" stroke="#fbf1c7" stroke-width="3" stroke-linejoin="round" fill="none"/></svg>'
export const tree =
  '<svg viewBox="0 0 140 74" preserveAspectRatio="none" fill="var(--bg)" stroke="var(--red)" stroke-width="2" aria-hidden="true"><path fill="none" d="M70 9V39M20 39V24H120V39M20 39V53H8V66M20 53H33V66M120 39V53H107V66M120 53H132V66"/>' +
  [
    [70, 8],
    [20, 39],
    [70, 39],
    [120, 39],
    [8, 66],
    [33, 66],
    [107, 66],
    [132, 66],
  ]
    .map(([x, y]) => '<rect x="' + (x - 6) + '" y="' + (y - 6) + '" width="12" height="12"/>')
    .join('') +
  '</svg>'
export const monitor = `<figure>
<div class="unit paused">
<svg viewBox="0 0 418 416" class="housing" aria-hidden="true">
<defs><clipPath id="case"><path fill-rule="evenodd" clip-rule="evenodd" d="M19 75 Q20 44 43 42 L93 40 Q100 10 118 11 L278 5 Q306 3 311 16 L320 36 Q339 35 355 45 L390 62 Q401 66 401 83 V333 Q402 350 382 363 L381 377 L356 378 Q347 390 328 391 L326 403 Q325 412 315 411 L300 411 Q289 411 289 401 L288 390 L73 388 L71 400 Q69 407 60 407 L44 407 Q35 407 35 387 Q5 385 6 356 Z M121 39 L122 28 Q123 24 129 24 L279 20 Q288 20 291 36 Z"/></clipPath></defs>
<g clip-path="url(#case)"><image class="day" href="/assets/monitor-light.webp" width="418" height="416"/><image class="night" href="/assets/monitor-dark.webp" width="418" height="416"/></g></svg>
<div class="crt">
<svg viewBox="0 0 250 90" aria-hidden="true"><defs><path id="wave" d="M0 58H35q5-8 10 0h9l3 4 4-46 4 55 4-13h4q6-13 12 0h5"/><g id="strip" transform="scale(.9 1)"><use href="#wave"/><use href="#wave" x="90"/><use href="#wave" x="180"/></g></defs><use href="#strip" opacity=".45"/><use class="scan" href="#strip"/></svg>
<output aria-live="off" aria-label="Simulated command output"><span>$ bpm diff</span><span>+ filesystem</span><span>  app → markdown → fs</span><b>1 pending request</b></output></div>
<span class="lamp"></span>
<button class="fault" title="Toggle demo filesystem request" aria-label="Toggle demo filesystem request" aria-pressed="true"></button>
<button class="dial cmd" title="Next view" aria-label="Next view, current diff"></button>
<button class="dial speed" title="Change sweep speed" aria-label="Change sweep speed, currently paused"></button>
</div>
<figcaption><span class="demo">Demo</span> Fig. 01　 /　 Dependency monitor</figcaption>
</figure>`
