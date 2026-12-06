// Named settings (app/named.js): gills + Tab writes every setting by name; named and old calls both run;
// spin, tilt and distance change a 3D look; a wrong name is reported. Muted browser, silent.
// Run from the project root: PW_DIR=<folder with node_modules/playwright> node test/named.mjs .
import { createRequire } from 'node:module'
import { spawn } from 'node:child_process'
import path from 'node:path'
const { chromium } = createRequire(path.join(process.env.PW_DIR || path.resolve('.'), 'noop.js'))('playwright')

const [kit = '.'] = process.argv.slice(2)
const server = spawn(process.execPath, ['server.mjs'], { cwd: kit })
const url = await new Promise(res => server.stdout.on('data', d => { const m = String(d).match(/http:\/\/127\.0\.0\.1:\d+/); if (m) res(m[0]) }))
const browser = await chromium.launch({ executablePath: process.env.CHROME || undefined, args: ['--mute-audio', '--autoplay-policy=no-user-gesture-required'] })
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } })
const errs = []
page.on('pageerror', e => errs.push(e.message))
let fails = 0
const check = (name, ok, info = '') => { console.log((ok ? 'PASS ' : 'FAIL ') + name + (info ? '  ' + info : '')); if (!ok) fails++ }
const wait = ms => page.waitForTimeout(ms)
const err = () => page.evaluate(() => document.getElementById('err').textContent)
// a small grey copy of the image, to compare two pictures
const pic = () => page.evaluate(() => new Promise(r => requestAnimationFrame(() => {
  const c = document.createElement('canvas'); c.width = 32; c.height = 18; const x = c.getContext('2d')
  x.drawImage(document.getElementById('hydra'), 0, 0, 32, 18); r([...x.getImageData(0, 0, 32, 18).data].filter((_, i) => i % 4 === 0))
})))
const diff = (a, b) => a.reduce((s, v, i) => s + Math.abs(v - b[i]), 0) / a.length
try {
  await page.goto(url); await wait(1200)
  await page.locator('#s-silent').click(); await wait(1500)
  const n = await page.evaluate(() => window.__fungal.named.ready)
  check('the looks get their names', n > 250, String(n))
  await page.evaluate(() => { window.meltTime = 0; const cm = window.__fungal.cm; cm.setValue('gills'); cm.setCursor({ line: 0, ch: 5 }) })
  await page.locator('.CodeMirror').first().click(); await page.evaluate(() => window.__fungal.cm.setCursor({ line: 0, ch: 5 }))
  await page.keyboard.press('Tab')
  const code = await page.evaluate(() => window.__fungal.cm.getValue())
  check('gills + Tab writes every setting by name', /^gills\(\{ count: [\d.]+, size: [\d.]+, react: [\d.]+, spin: [-\d.]+, tilt: [-\d.]+, distance: [\d.]+, cut: false \}\)$/.test(code), code)
  const sel = await page.evaluate(() => window.__fungal.cm.getSelection())
  check('the first number is selected for typing', sel === '0.5', sel)
  await page.evaluate(() => window.__fungal.run('gills({ count: 0.9, size: () => 0.4, spin: 0 }).out()')); await wait(1500)
  check('a named call runs', !(await err()), await err())
  await page.evaluate(() => window.__fungal.run('gills(0.7, 0.4).out()')); await wait(800)
  check('the old way still runs', !(await err()), await err())
  await page.evaluate(() => window.__fungal.run('amanita({ spin: 0, distance: 2 }).out()')); await wait(3000)
  const near = await pic()
  await page.evaluate(() => window.__fungal.run('amanita({ spin: 0, distance: 7 }).out()')); await wait(800)
  const far = await pic()
  check('distance changes the picture', diff(near, far) > 3, diff(near, far).toFixed(1))
  await page.evaluate(() => window.__fungal.run('swarm({ tilt: 1.4 }).out()')); await wait(1500)
  check('tilt works on particles too', !(await err()), await err())
  await page.evaluate(() => window.__fungal.run('gills({ cont: 0.9 }).out()')); await wait(300)
  check('a wrong name is reported', /no setting cont/.test(await err()), await err())
  await page.evaluate(() => window.__fungal.run("solid(0, 0, 1).layer(amanita({ material: 'metal', cut: { size: 0.6, x: 0.4 } })).out()")); await wait(2500)
  check('material and cut inside the call', !(await err()) && await page.evaluate(() => window.amanita.look.mat === 3), await err())
  const blue = await page.evaluate(() => new Promise(r => requestAnimationFrame(() => { const c = document.createElement('canvas'); c.width = c.height = 8; const x = c.getContext('2d'); x.drawImage(document.getElementById('hydra'), 0, 0, 8, 8); const d = x.getImageData(0, 0, 1, 1).data; r(d[2] > 200 && d[0] < 60) })))
  check('cut: the background stays see-through', blue)
  await page.evaluate(() => window.__fungal.run('amanita({ cut: true }).out()')); await wait(400)
  check('material goes back to its own when not given', await page.evaluate(() => window.amanita.look.mat === undefined))
  await page.evaluate(() => window.__fungal.run("gills({ material: 'metal' }).out()")); await wait(300)
  check('material on a look that has none is reported', /no setting material/.test(await err()), await err())
  const s = await page.evaluate(() => window.settings('gills'))
  check("settings('gills') lists them", /count: .*\n.*size/.test(s) && /distance/.test(s), JSON.stringify(s.slice(0, 80)))
  const ex = await page.evaluate(() => window.__fungal.named.nameExample('amanita(0.3, 0.7).cut()'))
  check('a sheet example goes in by name', /^amanita\(\{ spread: 0\.3, skin: 0\.7, react: [\d.]+, spin.*material: 'own', cut: false \}\)\.cut\(\)$/.test(ex), ex)
  check('no page errors', errs.length === 0, errs.join(' | '))
} finally { await browser.close(); server.kill() }
console.log(fails ? `${fails} failed` : 'all passed')
process.exit(fails ? 1 : 0)
