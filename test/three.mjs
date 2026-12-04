// Tests the three-beamer tools (app/three.js) by reading the pixels of the image.
// Run from the project root: PW_DIR=<folder with node_modules/playwright> node test/three.mjs . <chromium|firefox>
import { createRequire } from 'node:module'
import { spawn } from 'node:child_process'
import path from 'node:path'
const { chromium, firefox } = createRequire(path.join(process.env.PW_DIR || path.resolve('.'), 'noop.js'))('playwright')

const [kit, which = 'chromium'] = process.argv.slice(2)
const server = spawn(process.execPath, ['server.mjs'], { cwd: kit })
const url = await new Promise((res, rej) => {
  const t = setTimeout(() => rej(new Error('no URL')), 10000)
  server.stdout.on('data', d => { const m = String(d).match(/http:\/\/127\.0\.0\.1:\d+/); if (m) { clearTimeout(t); res(m[0]) } })
})
const browser = which === 'firefox'
  ? await firefox.launch({ firefoxUserPrefs: { 'media.volume_scale': '0.0', 'media.navigator.streams.fake': true, 'media.navigator.permission.disabled': true } })
  : await chromium.launch({ executablePath: process.env.CHROME || undefined, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream'] })
const page = await (await browser.newContext({ viewport: { width: 960, height: 540 } })).newPage()
const pageErrors = []
page.on('pageerror', e => pageErrors.push(e.message))
let fails = 0
const check = (name, ok, info = '') => { if (!ok) fails++; console.log((ok ? 'PASS ' : 'FAIL ') + name + (info ? '  ' + info : '')) }
const run = code => page.evaluate(c => window.__fungal.run(c, 0, { line: 0, ch: 0 }), code)
const err = () => page.evaluate(() => document.getElementById('err').textContent.trim())
// brightness (0..1) at points given as fractions of the image, read from a screenshot (WebGL clears its own buffer)
async function lum (points) {
  const b64 = (await page.screenshot()).toString('base64')
  return page.evaluate(async ([b64, points]) => {
    const img = new Image(); img.src = 'data:image/png;base64,' + b64; await img.decode()
    const c = document.createElement('canvas'); c.width = img.width; c.height = img.height
    const g = c.getContext('2d'); g.drawImage(img, 0, 0)
    return points.map(([x, y]) => { const d = g.getImageData(Math.round(x * (img.width - 1)), Math.round(y * (img.height - 1)), 1, 1).data; return +((d[0] + d[1] + d[2]) / 765).toFixed(2) })
  }, [b64, points])
}

await page.goto(url)
await page.evaluate(() => { try { localStorage.clear() } catch (e) {} })
await page.reload()
await page.waitForTimeout(900)
await page.getByRole('button', { name: /^start$/i }).first().click()
await page.waitForTimeout(600)
await page.evaluate(() => { window.meltTime = 0; window.view('clean') })

await run('three(solid(1, 1, 1), solid(0, 0, 0), solid(1, 1, 1)).out()')
await page.waitForTimeout(500)
let l = await lum([[1 / 6, 0.5], [0.5, 0.5], [5 / 6, 0.5]])
check('three(): each chain in its own third (white, black, white)', l[0] > 0.9 && l[1] < 0.1 && l[2] > 0.9, JSON.stringify(l))
await run('three(gradient(0).r(), solid(0, 0, 0), solid(0, 0, 0)).out()')
await page.waitForTimeout(400)
l = await lum([[0.01, 0.5], [0.3, 0.5]])
check('a full-frame ramp is squeezed into the left third (dark at its left, bright at its right)', l[0] < 0.15 && l[1] > 0.8, JSON.stringify(l))
await run('three(solid(1, 1, 1), solid(1, 1, 1), solid(1, 1, 1)).out()')
await page.evaluate(() => window.blackout(0, 3))
await page.waitForTimeout(300)
l = await lum([[1 / 6, 0.5], [0.5, 0.5], [5 / 6, 0.5]])
check('blackout(0, 3) darkens only beamer 3', l[0] > 0.9 && l[1] > 0.9 && l[2] < 0.05, JSON.stringify(l))
await page.evaluate(() => window.blackout(0, 3))
await page.waitForTimeout(300)
l = await lum([[5 / 6, 0.5]])
check('blackout(0, 3) again: beamer 3 back', l[0] > 0.9, JSON.stringify(l))
check('blackout(n) leaves the whole-screen blackout alone', await page.evaluate(() => !document.documentElement.classList.contains('black')))

await run('osc(10, 0.1).melt(o1).out(o1)\nnoise(3).melt(o2).out(o2)\nvoronoi(5).melt(o3).out(o3)\nthree().out()')
await page.waitForTimeout(500)
check('per-beamer code: .melt(o1) and three() with o1 o2 o3 run', await err() === '', await err())

await run('testcard().out()')
await page.waitForTimeout(800)
l = await lum([[0.46, 0.74], [0.05, 0.3]])
check('testcard(): runs; white swatch white, background dark', await err() === '' && l[0] > 0.9 && l[1] < 0.15, JSON.stringify(l) + ' ' + await err())
await run('testcard(3).out()')
await page.waitForTimeout(800)
check('testcard(3): three cards', await err() === '' && await page.evaluate(() => window.s28.src && window.s28.src.width === 1920), await err())
await page.screenshot({ path: `test/shots/three-${which}-testcard.png` })
await page.evaluate(() => window.testcard.off())

check('no page errors', pageErrors.length === 0, pageErrors.join(' | '))
console.log(fails ? `${fails} FAILED` : 'all passed')
await browser.close(); server.kill()
