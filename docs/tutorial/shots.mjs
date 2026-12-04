// Screenshots for the tutorial, made from the real kit with test/fixtures/rehearsal.wav playing.
// Run from the project root: PW_DIR=<folder with node_modules/playwright> node docs/tutorial/shots.mjs
import { createRequire } from 'node:module'
import { spawn } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'

const root = path.resolve('.')
const out = path.join(root, 'docs/tutorial/img')
fs.mkdirSync(out, { recursive: true })
const require = createRequire(path.join(process.env.PW_DIR || root, 'noop.js'))
const { chromium } = require('playwright')
// the primitives written out in plain Hydra (chapters 05 to 07), from docs/tutorial/chains
const chain = name => fs.readFileSync(path.join(root, 'docs/tutorial/chains', name + '.js'), 'utf8')

// [file, code, seconds to wait, optional video seek in seconds]
const STILLS = [
  ['s01', chain('spores'), 4], ['s02', chain('net'), 4], ['s03', chain('gills'), 3], ['s04', chain('colonies'), 3],
  // clips live on their own sources (app/fungi.js): hyphae s2, slime s3, penicillium s6, mushrooms s7
  ['s06', chain('fur'), 4], ['s07', chain('hyphae'), 3, 50], ['s08', chain('slime'), 3, 40, 's3'], ['s09', chain('mould'), 3, 58, 's6'],
  // live edits
  ['e01', chain('spores').replace('0.8 - a.fft', '0.6 - a.fft'), 4],
  ['e02', chain('net').replaceAll('voronoi(10', 'voronoi(20').replace('0.08)', '0.2)'), 4],
  ['e03', chain('gills').replace('kaleid(60)', 'kaleid(24)'), 3],
  ['e04', chain('colonies').replace('repeat(3, 2)', 'repeat(5, 3)'), 3],
  ['e06', chain('fur').replace('0.75 - a.fft', '0.65 - a.fft').replace('brightness(-0.04)', 'brightness(-0.02)'), 4],
  ['e07', chain('hyphae').replace('contrast(3)', 'contrast(5)'), 3, 50],
  ['e08', chain('slime').replace('contrast(1.8)', 'contrast(3)'), 3, 40, 's3'],
  ['e09', chain('mould').replace('scale(() => 1 + a.fft', 'scale(() => 2 + a.fft'), 3, 58, 's6'],
  // building blocks
  ['b01', 'noise(200, 0.05).out()', 2],
  ['b02', 'noise(200, 0.05).thresh(0.6, 0.01).out()', 2],
  ['b03', 'noise(200, 0.05).thresh(0.6, 0.01)\n  .mult(noise(1.5, 0.05).thresh(0.1, 0.3))\n  .out()', 2],
  ['b04', 'osc(400, 0, 0).rotate(1.57).kaleid(60).out()', 2],
  ['b05', 'osc(400, 0, 0).rotate(1.57).kaleid(60)\n  .mask(shape(99, 0.4, 0.01))\n  .scale(1, height / width, 1)\n  .out()', 2],
  ['b06', 'voronoi(10, 0.05, 0).out()', 2],
  ['b07', 'voronoi(10, 0.05, 0).thresh(0.5, 0)\n  .diff(voronoi(10, 0.05, 0).thresh(0.5, 0).scroll(0.003, 0.003))\n  .out()', 2],
  ['b08', 'voronoi(10, 0.05, 0).thresh(0.5, 0)\n  .diff(voronoi(10, 0.05, 0).thresh(0.5, 0).scroll(0.003, 0.003))\n  .modulate(noise(3, 0.05), 0.08)\n  .out()', 2],
  ['b09', "clip('slime').out()", 3, 40, 's3'],
  ['b10', "clip('slime').saturate(0).contrast(1.8).out()", 3, 40, 's3'],
  // named scenes combined (chapter 08); [file, code, wait, seek, source]
  ['c01', 'gills().modulate(hyphae(), 0.1).out()', 3, 50, 's2'],
  ['c02', 'slime().add(net(0.75), 0.6).out()', 3, 40, 's3'],
  ['c04', 'osc(30, 0.05).modulate(net(), 0.3).color(0.84, 0.84, 0.9).out()', 3],
  ['c05', 'slime().mask(colonies(0.5, 1)).out()', 3, 40, 's3'],
  ['c06', 'hyphae().diff(gills(0.15)).out()', 3, 50, 's2'],
  // living sources (app/living.js): simulations that keep their state
  ['l01', 'grow.reset()\ngrow().out()', 12],
  ['l02', 'physarum.reset()\nphysarum().out()', 9],
  ['l03', 'glow().out()', 3],
  ['lc1', 'physarum().diff(grow()).out()', 4],
  ['lc2', 'glow().add(grow(), 0.8).out()', 4]
]

const server = spawn(process.execPath, ['server.mjs'], { cwd: root })
const url = await new Promise((resolve, reject) => {
  const t = setTimeout(() => reject(new Error('server did not start')), 10000)
  server.stdout.on('data', d => { const m = String(d).match(/http:\/\/127\.0\.0\.1:\d+/); if (m) { clearTimeout(t); resolve(m[0]) } })
})
const browser = await chromium.launch({
  executablePath: process.env.CHROME || undefined,
  args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream', '--autoplay-policy=no-user-gesture-required']
})
const page = await (await browser.newContext({ viewport: { width: 1280, height: 720 } })).newPage()
const shot = name => page.screenshot({ path: path.join(out, name + '.jpg'), type: 'jpeg', quality: 84 })
const setCode = async code => {
  await page.evaluate(c => { const cm = document.querySelector('.CodeMirror').CodeMirror; cm.setValue(c); cm.setCursor(0, 0) }, code)
  await page.locator('.CodeMirror').first().click()
}
const runAll = async code => { await setCode(code); await page.keyboard.press('Control+Shift+Enter') }
const seek = (s, which = 's2') => page.evaluate(async ([t, w]) => {
  const ok = () => window[w] && window[w].src && window[w].src.readyState >= 1
  for (let i = 0; i < 50 && !ok(); i++) await new Promise(r => setTimeout(r, 100))
  if (ok()) window[w].src.currentTime = t
}, [s, which])
const hidden = on => page.evaluate(v => document.documentElement.classList.toggle('code-hidden', v), on)

await page.goto(url)
await page.evaluate(() => { try { localStorage.clear() } catch (e) {} })
await page.reload()
await page.waitForTimeout(1200)
await shot('start')
await page.screenshot({ path: path.join(out, 'start-crop.jpg'), type: 'jpeg', quality: 88, clip: { x: 380, y: 170, width: 520, height: 380 } })
await page.getByRole('button', { name: /^start$/i }).first().click()
await page.waitForTimeout(800)
await page.evaluate(async () => {
  const b = await (await fetch('/test/fixtures/rehearsal.wav')).blob()
  await window.mic.useFile(new File([b], 'rehearsal.wav', { type: 'audio/wav' }))
  // full resolution and no limiter dimming, so the software renderer's low frame rate cannot change the pictures
  if (window.res) window.res(1)
  if (window.limiter) window.limiter(false)
})
await page.waitForTimeout(1500)

// the library's pictures (docs/library/library.json), 320 x 180 jpg in docs/library/thumbs
const LIB = JSON.parse(fs.readFileSync(path.join(root, 'docs/library/library.json'), 'utf8'))
const thumbDir = path.join(root, 'docs/library/thumbs')
fs.mkdirSync(thumbDir, { recursive: true })
// one 320 x 180 jpg of the current image into docs/library/thumbs
async function writeThumb (name) {
  const b64 = (await page.screenshot({ type: 'png' })).toString('base64')
  const jpg = await page.evaluate(async b64 => {
    const img = new Image(); img.src = 'data:image/png;base64,' + b64; await img.decode()
    const c = document.createElement('canvas'); c.width = 320; c.height = 180
    const g = c.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(img, 0, 0, 320, 180)
    return c.toDataURL('image/jpeg', 0.82).split(',')[1]
  }, b64)
  fs.writeFileSync(path.join(thumbDir, name), Buffer.from(jpg, 'base64'))
  const err = await page.evaluate(() => document.getElementById('err').textContent.trim())
  console.log('thumb', name, err ? 'ERROR ' + err : 'ok')
}
await page.evaluate(() => { window.meltTime = 0; window.view('clean') })
// primitives (p-), effects (e-) and footage (v-) as listed in docs/library/library.json
const LIB_THUMBS = LIB.groups.flatMap(g => g.items.map(it => [`${g.prefix}-${it.name}`, it.thumb.code, it.thumb.wait || 2500, it.thumb.seek]))
// THUMBS=neural,cables: only these pictures, then stop
const ONLY = (process.env.THUMBS || '').split(',').filter(Boolean)
for (const [name, code, wait, at] of LIB_THUMBS) {
  if (ONLY.length && !ONLY.includes(name.slice(2))) continue
  await runAll('hush()')
  await page.waitForTimeout(200)
  await runAll(code)
  if (at) await seek(...at)
  await page.waitForTimeout(wait)
  await writeThumb(name + '.jpg')
}
if (ONLY.length) { await browser.close(); server.kill(); process.exit(0) }
await page.evaluate(() => window.view('code'))

// the whole screen: code and the sound panel
await runAll('hush()')
await runAll('gills(0.6, 0.5, 0.6)\n  .add(net(), 0.4)\n  .melt()\n  .out()')
await page.evaluate(() => { window.meter(true); window.help(false); if (window.timer) window.timer() })
await page.waitForTimeout(3000)
await hidden(false)
await shot('ui')
// close-up of the sound panel (bottom right)
const box = await page.locator('#meter').boundingBox()
await page.screenshot({ path: path.join(out, 'ui-meter.jpg'), type: 'jpeg', quality: 88,
  clip: { x: box.x - 8, y: box.y - 8, width: box.width + 16, height: box.height + 16 } })

// stills, code hidden, no meter, no melt
await page.evaluate(() => { window.a.hide(); window.meter(false); window.meltTime = 0 })
for (const [name, code, wait, at, src] of STILLS) {
  await hidden(false)
  await runAll('hush()')
  await page.waitForTimeout(200)
  await runAll(code)
  if (at !== undefined) await seek(at, src)
  await page.waitForTimeout(wait * 1000)
  await hidden(true)
  await shot(name)
  const err = await page.evaluate(() => document.getElementById('err').textContent.trim())
  console.log(name, err ? 'ERROR ' + err : 'ok')
}

// melt: gills dissolving into the net
await hidden(false)
await page.evaluate(() => { window.meltTime = 3 })
await runAll('hush()')
await runAll(chain('gills'))
await page.waitForTimeout(3500)
await runAll(chain('net'))
const t0 = Date.now()
for (const t of [0.3, 1.0, 1.8, 3.2]) {
  const wait = t * 1000 - (Date.now() - t0)
  if (wait > 0) await page.waitForTimeout(wait)
  await hidden(true)
  await shot('melt-' + String(t).replace('.', ''))
  await hidden(false)
}
console.log('melt ok')

// inline sliders (chapter 08): code visible, cropped to the top of the screen
await page.evaluate(() => { window.meltTime = 0 })
await runAll('hush()')
await page.waitForTimeout(200)
await runAll([
  'gills(slider(0.15), slider(0.4), slider(0.8))',
  '  .modulate(hyphae(), slider(0.05, 0, 0.3))',
  '  .out()'
].join('\n'))
await seek(50, 's2')
await page.waitForTimeout(2500)
await hidden(false)
await page.evaluate(() => { const cm = window.__fungal.cm; cm.setCursor(2, 8) })
await page.screenshot({ path: path.join(out, 'slider.jpg'), type: 'jpeg', quality: 86, clip: { x: 0, y: 0, width: 1280, height: 460 } })
console.log('slider', await page.evaluate(() => document.querySelectorAll('.cm-slider fs-slider').length) === 4 ? 'ok' : 'MISSING')
await browser.close()
server.kill()
