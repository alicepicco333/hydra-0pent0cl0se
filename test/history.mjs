// History of runs (app/history.js): Ctrl+Alt+Z goes back to the run before that worked, Ctrl+Alt+Shift+Z forward;
// Ctrl+Z goes back only outside the editor; runs are kept across a reload; runs() lists them and runs one again.
// Muted browser, silent. Run from the project root: PW_DIR=<folder with node_modules/playwright> node test/history.mjs . [picture.png]
import { createRequire } from 'node:module'
import { spawn } from 'node:child_process'
import path from 'node:path'
const { chromium } = createRequire(path.join(process.env.PW_DIR || path.resolve('.'), 'noop.js'))('playwright')

const [kit = '.', shot] = process.argv.slice(2)
const server = spawn(process.execPath, ['server.mjs'], { cwd: kit })
const url = await new Promise(res => server.stdout.on('data', d => { const m = String(d).match(/http:\/\/127\.0\.0\.1:\d+/); if (m) res(m[0]) }))
const browser = await chromium.launch({ executablePath: process.env.CHROME || undefined, args: ['--mute-audio', '--autoplay-policy=no-user-gesture-required'] })
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } })
const errs = []
page.on('pageerror', e => errs.push(e.message))
let fails = 0
const check = (name, ok, info = '') => { console.log((ok ? 'PASS ' : 'FAIL ') + name + (info ? '  ' + info : '')); if (!ok) fails++ }
const wait = ms => page.waitForTimeout(ms)
const colour = () => page.evaluate(() => new Promise(r => requestAnimationFrame(() => {
  const c = document.createElement('canvas'); c.width = c.height = 4; const x = c.getContext('2d')
  x.drawImage(document.getElementById('hydra'), 0, 0, 4, 4); const d = x.getImageData(1, 1, 1, 1).data
  r(d[0] > 150 && d[1] < 80 && d[2] < 80 ? 'red' : d[2] > 150 && d[0] < 80 ? 'blue' : d[1] > 150 && d[0] < 80 ? 'green' : `${d[0]},${d[1]},${d[2]}`)
})))
const run = code => page.evaluate(c => window.__fungal.run(c), code)
const start = async () => { await page.locator('#s-silent').click(); await wait(1500); await page.evaluate(() => { window.meltTime = 0; window.quant = 0 }) }
try {
  await page.goto(url); await wait(1200)
  await page.evaluate(() => window.runs.clear())
  await start()
  for (const c of ['solid(1, 0, 0).out()', 'solid(0, 0, 1).out()', 'solid(0, 1, 0).out()', 'solid(1, 1, 1).oops().out()']) { await run(c); await wait(250) }
  check('a broken run keeps the image', await colour() === 'green')
  await page.keyboard.press('Control+Alt+KeyZ'); await wait(300)
  check('Ctrl+Alt+Z goes back past the broken run, to the one before that worked', await colour() === 'blue', await colour())
  await page.keyboard.press('Control+Alt+KeyZ'); await wait(300)
  check('again: further back', await colour() === 'red')
  await page.keyboard.press('Control+Alt+Shift+KeyZ'); await wait(300)
  check('Ctrl+Alt+Shift+Z: forward again', await colour() === 'blue')
  // Ctrl+Z in the editor undoes typing and leaves the image alone
  await page.evaluate(() => { const cm = window.__fungal.cm; cm.setValue('abc'); cm.clearHistory(); cm.focus(); cm.setCursor({ line: 0, ch: 3 }) })
  await page.keyboard.type('def'); await wait(100)
  await page.keyboard.press('Control+KeyZ'); await wait(300)
  check('Ctrl+Z in the editor undoes typing, the image stays', await page.evaluate(() => window.__fungal.cm.getValue()) === 'abc' && await colour() === 'blue', await page.evaluate(() => window.__fungal.cm.getValue()))
  await page.evaluate(() => { window.__fungal.cm.getInputField().blur(); document.body.focus() })
  await page.keyboard.press('Control+KeyZ'); await wait(300)
  check('Ctrl+Z outside the editor goes back', await colour() === 'red')
  // a new run after going back: going forward has nothing newer
  await run('solid(0, 1, 0).out()'); await wait(300)
  check('a new run after going back is the newest', await page.evaluate(() => window.runs.forward()) === false)
  // kept across a reload
  await page.reload(); await wait(1200)
  const kept = await page.evaluate(() => window.runs.list().then(l => l.map(r => r.code + (r.ok ? '' : ' (error)'))))
  check('runs are kept across a reload, errors marked', kept.length === 5 && kept[3].endsWith('(error)'), kept.join(' | '))
  await start()
  await page.evaluate(() => window.runs())
  await wait(500)
  const rows = await page.evaluate(() => [...document.querySelectorAll('#history .h-row')].map(r => r.textContent))
  check('runs() lists them, newest first', rows.length === 5 && /solid\(0, 1, 0\)/.test(rows[0]), rows.slice(0, 2).join(' | '))
  if (shot) await page.screenshot({ path: shot })
  await page.locator('#history .h-row').nth(3).click(); await wait(400)
  check('a click runs one again', await colour() === 'blue', await colour())
  await page.locator('#history .h-search').press('Escape'); await wait(200)
  check('Escape closes it', await page.evaluate(() => document.getElementById('history').hidden))
  await page.evaluate(() => window.runs.clear())
  check('no page errors', errs.length === 0, errs.join(' | '))
} finally { await browser.close(); server.kill() }
console.log(fails ? `${fails} failed` : 'all passed')
process.exit(fails ? 1 : 0)
