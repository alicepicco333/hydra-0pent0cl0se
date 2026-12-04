// Tests app/matter.js and app/plates.js WITHOUT SOUND: the bands are faked, nothing is played.
// Run from the project root: PW_DIR=<folder with node_modules/playwright> node test/matter.mjs [name,name]
import { createRequire } from 'node:module'
import path from 'node:path'
import fs from 'node:fs'
import { spawn } from 'node:child_process'
const { firefox } = createRequire(path.join(process.env.PW_DIR || path.resolve('.'), 'noop.js'))('playwright')
fs.mkdirSync('test/shots', { recursive: true })
let fails = 0
const check = (n, ok, info = '') => { if (!ok) fails++; console.log((ok ? 'PASS ' : 'FAIL ') + n + '  ' + info) }
const server = spawn(process.execPath, ['server.mjs'])
const url = await new Promise(resolve => server.stdout.on('data', d => { const m = String(d).match(/http:\/\/127\.0\.0\.1:\d+/); if (m) resolve(m[0]) }))
const browser = await firefox.launch({ firefoxUserPrefs: { 'media.volume_scale': '0.0' } })
const page = await (await browser.newContext({ viewport: { width: 1280, height: 720 } })).newPage()
const pageErrors = []
page.on('pageerror', e => pageErrors.push(e.message))
await page.goto(url); await page.waitForTimeout(1500)
await page.locator('#s-silent').click(); await page.evaluate(() => window.__fungal.matter.quality(1.5)); await page.waitForTimeout(300)
await page.evaluate(() => {
  // fake notes and a fake wave for app/strudel.js
  window.mic.notes = () => [0, 4, 7, 11].map((k, i) => ({ midi: 48 + k + 5 * Math.floor(performance.now() / 900 + i) % 24, v: 0.4 + 0.6 * Math.random() })).filter(() => Math.sin(performance.now() / 180) > -0.4)
  window.mic.wave = () => Float32Array.from({ length: 512 }, (_, i) => 0.18 * Math.sin(i / 14) + 0.08 * Math.sin(i / 5))
  window.mic.spectrum = n => Array.from({ length: n }, (_, i) => Math.max(0, 0.8 * Math.sin(i / 7 + performance.now() / 500) * Math.exp(-i / 60)))
  window.meltTime = 0; window.limiter(false); window.res(1); window.meter(false); window.view('clean')
  Object.defineProperty(window.a, 'fft', { configurable: true, set: () => {}, get: () => Array.from({ length: 12 }, (_, i) => Math.max(0, 0.5 * Math.sin(performance.now() / 300 + i) + 0.2 + 0.3 * Math.exp(-i))) })
})
const run = async c => { await page.evaluate(c => { const cm = window.__fungal.cm; cm.setValue(c); cm.focus() }, c); await page.keyboard.press('Control+Shift+Enter') }
const err = () => page.evaluate(() => document.getElementById('err').textContent.trim())
const all = await page.evaluate(() => window.__fungal.matter.looks.filter(l => !l.hidden).map(l => l.name))
const LIB = JSON.parse(fs.readFileSync('docs/library/library.json', 'utf8')).groups.flatMap(g => g.items.map(i => ({ ...i, prefix: g.prefix })))
const CODE = {}
for (const i of LIB) CODE[i.name] = i
const NAMES = process.argv[2] ? process.argv[2].split(',') : all
if (process.env.THUMBS) {                                  // THUMBS=1: only write docs/library/thumbs for the names given, silently
  for (const n of NAMES) {
    await run('hush()'); await page.waitForTimeout(150); await run(CODE[n].thumb.code); await page.waitForFunction(n => { const L = window.__fungal.matter.looks.find(q => q.name === n); return !L || !L.count || L.count() > 0 }, n, { timeout: 25000 }).catch(() => {}); await page.waitForTimeout(CODE[n].thumb.wait)
    const png = (await page.screenshot({ type: 'png' })).toString('base64')
    const jpg = await page.evaluate(async b64 => { const i = new Image(); i.src = 'data:image/png;base64,' + b64; await i.decode(); const c = document.createElement('canvas'); c.width = 448; c.height = 252; const g = c.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(i, 0, 0, 448, 252); return c.toDataURL('image/jpeg', 0.85).split(',')[1] }, png)
    fs.writeFileSync(`docs/library/thumbs/${CODE[n].prefix}-${n}.jpg`, Buffer.from(jpg, 'base64'))
    const e = await err(); check('thumb ' + n, !e, e.slice(0, 200))
  }
  await browser.close(); server.kill(); process.exit(fails ? 1 : 0)
}
const cells = []
for (const n of NAMES) {
  await run('hush()'); await page.waitForTimeout(150)
  const code = process.env.CODE ? process.env.CODE.replace('NAME', n) : /^(halftone|dither|ascii|slice|streak|trails)$/.test(n) ? CODE[n].thumb.code : `${n}().out()`
  await run(code); await page.waitForFunction(n => { const L = window.__fungal.matter.looks.find(q => q.name === n); return !L || !L.count || L.count() > 0 }, n, { timeout: 25000 }).catch(() => {}); await page.waitForTimeout(2500)
  const e = await err()
  const buf = (await page.screenshot({ type: 'png' })).toString('base64')
  const mean = await page.evaluate(async b64 => { const i = new Image(); i.src = 'data:image/png;base64,' + b64; await i.decode(); const c = document.createElement('canvas'); c.width = 160; c.height = 90; const g = c.getContext('2d'); g.drawImage(i, 0, 0, 160, 90); const d = g.getImageData(0, 0, 160, 90).data; let s = 0; for (let k = 0; k < d.length; k += 4) s += d[k] + d[k + 1] + d[k + 2]; return s / (d.length / 4) / 765 }, buf)
  check(n, !e && mean > 0.002 && mean < 0.7, `${e.slice(0, 300)} mean ${mean.toFixed(3)}`)
  cells.push([n, buf])
  if (code !== `${n}().out()`) continue
  await run(`${n}(0, 0, 0).out()`); await page.waitForTimeout(350); const e0 = await err()
  await run(`${n}(1, 1, 1).modulate(noise(2), 0.02).out()`); await page.waitForTimeout(350)
  check(n + ' at both ends', !e0 && !(await err()), e0 + await err())
}
await run('melencolia().out()'); await page.waitForTimeout(1500); await run('rose().out(o1)'); await page.waitForTimeout(500)
await run('hush()'); await page.waitForTimeout(8000)
check('unused looks give their memory back', await page.evaluate(() => window.__fungal.matter.looks.filter(l => l.fbo).length) === 0)
await run('melencolia().out()'); await page.waitForTimeout(2000)
check('and come back', await page.evaluate(() => window.__fungal.matter.looks.filter(l => l.fbo).length) === 1 && !(await err()))
check('no page errors', !pageErrors.length, pageErrors.join(' | ').slice(0, 300))
await page.setContent('<body style="margin:0;background:#0E0E10;display:grid;grid-template-columns:repeat(4,400px);gap:6px;padding:6px;font:13px monospace;color:#9D9EA5">' + cells.map(([n, b]) => `<div><img src="data:image/png;base64,${b}" width="400"><div>${n}()</div></div>`).join('') + '</body>')
await page.setViewportSize({ width: 1636, height: 20 + Math.ceil(cells.length / 4) * 252 })
await page.screenshot({ path: 'test/shots/matter.png' })
await browser.close(); server.kill()
console.log(fails ? fails + ' FAILED' : 'all passed')
process.exit(fails ? 1 : 0)
