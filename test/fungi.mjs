// Tests the looks (app/fungi.js, app/algo.js, app/diagrams.js) in the real kit.
// Run from the project root: PW_DIR=<folder with node_modules/playwright> node test/fungi.mjs . <chromium|firefox>
import { createRequire } from 'node:module'
import path from 'node:path'
const { chromium, firefox } = createRequire(path.join(process.env.PW_DIR || path.resolve('.'), 'noop.js'))('playwright')
import { spawn } from 'node:child_process'
import fs from 'node:fs'

const [kit, which = 'chromium'] = process.argv.slice(2)
fs.mkdirSync('test/shots', { recursive: true })
const server = spawn(process.execPath, ['server.mjs'], { cwd: kit })
const url = await new Promise((res, rej) => {
  const t = setTimeout(() => rej(new Error('no URL')), 10000)
  server.stdout.on('data', d => { const m = String(d).match(/http:\/\/127\.0\.0\.1:\d+/); if (m) { clearTimeout(t); res(m[0]) } })
})
const browser = which === 'firefox'
  ? await firefox.launch({ firefoxUserPrefs: { 'media.volume_scale': '0.0', 'media.navigator.streams.fake': true, 'media.navigator.permission.disabled': true, 'media.autoplay.default': 0 } })
  : await chromium.launch({
      executablePath: process.env.LOCALAPPDATA + '/ms-playwright/chromium-1243/chrome-win64/chrome.exe',
      args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream', '--autoplay-policy=no-user-gesture-required'] })
const page = await (await browser.newContext({ viewport: { width: 1280, height: 720 }, permissions: which === 'chromium' ? ['microphone', 'camera'] : [] })).newPage()
const pageErrors = []
page.on('pageerror', e => pageErrors.push(e.message))
await page.goto(url)
await page.evaluate(() => { try { localStorage.clear() } catch (e) {} })
await page.reload()
await page.waitForTimeout(1000)
await page.getByRole('button', { name: /^start$/i }).first().click()
await page.waitForTimeout(800)
await page.evaluate(async () => {
  const b = await (await fetch('/test/fixtures/rehearsal.wav')).blob()
  await window.mic.useFile(new File([b], 'rehearsal.wav', { type: 'audio/wav' }))
  window.meter(false); window.meltTime = 0
})
let fails = 0
const check = (name, ok, info = '') => { if (!ok) fails++; console.log((ok ? 'PASS ' : 'FAIL ') + name + (info ? '  ' + info : '')) }
const run = async code => {
  await page.evaluate(c => { const cm = document.querySelector('.CodeMirror').CodeMirror; cm.setValue(c); cm.setCursor(0, 0) }, code)
  await page.locator('.CodeMirror').first().click()
  await page.keyboard.press('Control+Shift+Enter')
}
const err = () => page.evaluate(() => document.getElementById('err').textContent.trim())
const hide = on => page.evaluate(v => document.documentElement.classList.toggle('code-hidden', v), on)

const names = await page.evaluate(() => window.fungi)
check('fungi lists 309 names (33 fungi.js, 11 algo.js, 15 diagrams.js, 18 tech.js, 12 esoteric.js, 10 shaders.js, 20 matter.js, 20 plates.js, 6 strudel.js, 59 flat.js, 105 vibes)', names.length === 309, names.join(' '))
check('all are functions', await page.evaluate(() => window.fungi.every(n => typeof window[n] === 'function')))

for (const n of names.filter(n => n !== 'fit')) {   // fit() is a helper, not a source
  const code = n === 'clip' ? "clip('mushrooms').out()" : n === 'cam' ? 'cam().out()' : `${n}().out()`
  await run('hush()'); await page.waitForTimeout(150)
  await run(code)
  await page.waitForTimeout(1500)
  const e = await err()
  check(`${n}() renders`, e === '', e)
}

// parameters: numbers and functions, and .melt()
for (const code of ['gills(0.15).out()', 'gills(0.5, 0.3, 0).out()', 'gills(0.5, () => 0.3 + a.fft[0] * 0.3, 1).out()',
  'net(0.9, 1, 0).out()', 'spores(0.8, -1).out()', 'colonies(1).out()', 'fur(0.8, 1).out()',
  'hyphae(1).out()', 'slime(0.2, 1).out()', 
  'gills(fit(0.5, 0, 1)).out()', 'osc(fit(() => a.fft[0], 1, 100)).out()', 'gills(7, -3).out()',
  'gills().melt().out()', "clip('slime-micro.webm').out()"]) {
  await run(code); await page.waitForTimeout(800)
  const e = await err()
  check(code, e === '', e)
}

// a clip is loaded once and reused; two clips at once; hush() then reload
await run('hush()'); await page.waitForTimeout(200)
await run('hyphae().out()'); await page.waitForTimeout(1200)
const first = await page.evaluate(() => { window.__v = s2.src; return !!s2.src })
await run('hyphae(1).out()'); await page.waitForTimeout(500)
check('clip reused, not reloaded', first && await page.evaluate(() => s2.src === window.__v))
await run('hyphae().blend(slime(), 0.5).out()'); await page.waitForTimeout(1500)
const both = await page.evaluate(() => ({ s2: !!(s2.src && s2.src.src.includes('hyphae')), s3: !!(s3.src && s3.src.src.includes('/slime.webm')), playing2: !s2.src.paused, playing3: !s3.src.paused }))
check('two clips at once on s2 and s3', both.s2 && both.s3 && both.playing2 && both.playing3, JSON.stringify(both))
await run('hush()'); await page.waitForTimeout(200)
check('hush clears the clip', await page.evaluate(() => s2.src === null))
await run('hyphae().out()'); await page.waitForTimeout(1200)
check('clip comes back after hush', await page.evaluate(() => !!(s2.src && s2.src.src.includes('hyphae'))))


// combinations for the tutorial
const seek = (s, t) => page.evaluate(async ([s, t]) => {
  for (let i = 0; i < 50 && !(window[s].src && window[s].src.readyState >= 1); i++) await new Promise(r => setTimeout(r, 100))
  if (window[s].src) window[s].src.currentTime = t
}, [s, t])
const COMBOS = [
  ['c01', 'gills().modulate(hyphae(), 0.1).out()', [['s2', 50]]],
  ['c02', 'slime().add(net(0.75), 0.6).out()', [['s3', 40]]],
  ['c04', 'osc(30, 0.05).modulate(net(), 0.3).color(0.84, 0.84, 0.9).out()', []],
  ['c05', 'slime().mask(colonies(0.5, 1)).out()', [['s3', 40]]],
  ['c06', 'hyphae().diff(gills(0.15)).out()', [['s2', 50]]]
]
for (const [name, code, seeks] of COMBOS) {
  await hide(false)
  await run('hush()'); await page.waitForTimeout(200)
  await run(code)
  for (const [s, t] of seeks) await seek(s, t)
  await page.waitForTimeout(2500)
  const e = await err()
  check(`combo ${name}: ${code}`, e === '', e)
  await hide(true)
  await page.screenshot({ path: `test/shots/fungi-${which}-${name}.jpg`, type: 'jpeg', quality: 84 })
}
// the newer looks: shapes rings pores caps lichen, functions decay mycelium bloom creep (also as chain methods)
// each must run without an error and show something (mean brightness of the frame above 0.01)
await page.evaluate(() => {
  window.__mean = () => new Promise(resolve => {
    window.__fungal.hydra.getScreenImage(async blob => {
      const bm = await createImageBitmap(blob)
      const c = document.createElement('canvas'); c.width = 64; c.height = 36
      const g = c.getContext('2d'); g.drawImage(bm, 0, 0, 64, 36)
      const d = g.getImageData(0, 0, 64, 36).data
      let s = 0
      for (let i = 0; i < d.length; i += 4) s += (0.2126 * d[i] + 0.7152 * d[i + 1] + 0.0722 * d[i + 2]) / 255
      resolve(s / (d.length / 4))
    })
  })
})
// min: parameter extremes may draw very little (rings(0, 0, 0) is one hairline ring), so they only need some light
const shows = async (label, code, wait = 1500, min = 0.01, seeks = []) => {
  await hide(false)
  await run('hush()'); await page.waitForTimeout(150)
  await run(code)
  for (const [s, t] of seeks) await seek(s, t)
  await page.waitForTimeout(wait)
  const e = await err()
  const m = await page.evaluate(() => window.__mean())
  check(label, e === '' && m > min, e || `mean ${m.toFixed(3)}`)
}
for (const n of ['rings', 'pores', 'caps', 'lichen']) await shows(`${n}() renders, not black`, `${n}().out()`)
for (const code of ['rings(0, 0, 0).out()', 'rings(1, 1, 1).out()', 'pores(0, 1, 1).out()', 'pores(1, 0, 0).out()',
  'caps(0, 1).out()', 'caps(1, 0, 0).out()', 'lichen(1, 1).out()', 'lichen(0.2, 0, 0).out()', 'lichen(7, -3).out()',
  'pores(() => a.fft[0], _, 1).out()', 'rings(slider(0.3)).out()',
 
 
 
  'caps().modulate(pores(), 0.05).out()',
  'lichen().diff(rings(0.3, 0.6)).out()']) {
  // rings(0, 0, 0) is one hairline ring moving outward: it may be off screen when the frame is read, so it only
  // has to run without an error
  await shows(code, code, 900, code.startsWith('rings(0, 0, 0)') ? -1 : 0.001)
}
// the five newer clips: each primitive on its own source (s12..s16), and the footage scenes 18 to 22
for (const [n, s] of [['ink', 's12'], ['berries', 's13'], ['shiitake', 's14'], ['crust', 's15'], ['nucleus', 's16'],
  ['honey', 's22'], ['sponge', 's23'], ['antler', 's24'], ['maze', 's25'], ['fractal', 's27']]) {
  await shows(`${n}() plays its clip on ${s}, not black`, `${n}().out()`, 2500, ['fractal'].includes(n) ? 0.002 : 0.01)
  check(`${n}() uses ${s}`, await page.evaluate(s => !!(window[s].src && /footage\//.test(window[s].src.src)), s))
}
// the algorithmic looks (app/algo.js): each shows something, also at its parameter extremes and with the chain functions
const ALGO = ['grid', 'scan', 'radar', 'wave', 'life', 'graph', 'glyphs', 'bars', 'coral', 'puff', 'bracket']
check('fungi lists the 11 algorithmic looks', ALGO.every(n => names.includes(n)), ALGO.filter(n => !names.includes(n)).join(' '))
// radar graph coral puff bracket are hairline drawings on black: their mean brightness is low by design
const HAIR = ['bars', 'radar', 'graph', 'coral', 'puff', 'bracket']
for (const n of ALGO) await shows(`${n}() renders, not black`, `${n}().out()`, 1500, HAIR.includes(n) ? 0.001 : 0.01)
// the five drawn looks at once: each canvas on its own source, s17..s21
await shows('the five drawn looks at once', 'wave().add(life()).add(graph()).add(glyphs()).add(coral()).out()', 1500)
check('drawn looks on their own sources s17..s21', await page.evaluate(() =>
  ['s17', 's18', 's19', 's20', 's21'].every(s => !!(window[s].src && window[s].src.tagName === 'CANVAS'))))
for (const code of ['grid(0, 0, 0).out()', 'grid(1, 1, 1).out()', 'scan(0, 0, 0).out()', 'scan(1, 1, 1).out()',
  'radar(0, 0, 0).out()', 'radar(1, 1, 1).out()', 'wave(0, 0, 0).out()', 'wave(1, 1, 1).out()', 'life(0, 0, 0).out()', 'life(1, 1, 1).out()',
  'graph(0, 0, 0).out()', 'graph(1, 1, 1).out()', 'glyphs(0, 0, 0).out()', 'glyphs(1, 1, 1).out()', 'bars(0, 0, 1).out()', 'bars(1, 1, 1).out()',
  'coral(0, 0, 0).out()', 'coral(1, 1, 1).out()', 'puff(0, 1, 0).out()', 'puff(1, 1, 1).out()', 'bracket(0, 0, 0).out()', 'bracket(1, 1, 1).out()',
  'grid(7, -3).out()', 'life(slider(0.4)).out()', 'radar(() => a.fft[0]).out()', 'bars(_, _, () => 0.5).out()',
  'life().add(grow(), 0.5).out()',
  'scan().modulate(wave(), 0.02).out()',
  'life.reset().out()', 'graph.reset().out()', 'coral.reset().out()', 'graph.pulse().out()', "life.seed('acorn', 0.5, 0.5).out()"]) {
  await shows(code, code, code.startsWith('coral.reset') ? 2500 : 900, 0.001)   // coral grows from nothing after a reset
}
// a drawn look comes back after hush(), and its simulation rests while nothing shows it
await run('life().out()'); await page.waitForTimeout(800)
await run('hush()'); await page.waitForTimeout(2200)
const rest = await page.evaluate(() => [window.life.stats.resting, window.life.stats.generations])
await page.waitForTimeout(600)
check('life rests while no output shows it', rest[0] === true && (await page.evaluate(() => window.life.stats.generations)) === rest[1], JSON.stringify(rest))
await shows('life() comes back after hush()', 'life().out()', 1200, 0.005)
const algoStats = await page.evaluate(() => ['wave', 'life', 'graph', 'glyphs', 'coral'].map(n => `${n} ${window[n].stats.ms}ms`).join(', '))
console.log('drawn looks, ms a frame: ' + algoStats)
check('no page errors', pageErrors.length === 0, pageErrors.join(' | '))
console.log(fails ? `${fails} FAILED` : 'all passed')
await browser.close(); server.kill()
