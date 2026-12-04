// Tests the p5 diagrams (app/diagrams.js): each runs without error, shows something, and a contact sheet of them.
// Run from the project root: PW_DIR=<folder with node_modules/playwright> node test/diagrams.mjs . <chromium|firefox>
import { createRequire } from 'node:module'
import path from 'node:path'
import { spawn } from 'node:child_process'
import fs from 'node:fs'
const { chromium, firefox } = createRequire(path.join(process.env.PW_DIR || path.resolve('.'), 'noop.js'))('playwright')

const [kit = '.', which = 'chromium'] = process.argv.slice(2)
fs.mkdirSync('test/shots', { recursive: true })
const server = spawn(process.execPath, ['server.mjs'], { cwd: kit })
const url = await new Promise((res, rej) => {
  const t = setTimeout(() => rej(new Error('no URL')), 10000)
  server.stdout.on('data', d => { const m = String(d).match(/http:\/\/127\.0\.0\.1:\d+/); if (m) { clearTimeout(t); res(m[0]) } })
})
const browser = which === 'firefox'
  ? await firefox.launch({ firefoxUserPrefs: { 'media.volume_scale': '0.0' } })
  : await chromium.launch({ executablePath: process.env.LOCALAPPDATA + '/ms-playwright/chromium-1243/chrome-win64/chrome.exe', args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required'] })
const page = await (await browser.newContext({ viewport: { width: 1280, height: 720 } })).newPage()
const pageErrors = []
page.on('pageerror', e => pageErrors.push(e.message))
await page.goto(url)
await page.evaluate(() => { try { localStorage.clear() } catch (e) {} })
await page.reload()
await page.waitForTimeout(1000)
await page.locator('#s-silent').click()
await page.waitForTimeout(500)
await page.evaluate(async () => {
  const b = await (await fetch('/test/fixtures/rehearsal.wav')).blob()
  await window.mic.useFile(new File([b], 'rehearsal.wav', { type: 'audio/wav' }))
  window.meter(false); window.meltTime = 0; window.view('clean')
})
let fails = 0
const check = (name, ok, info = '') => { if (!ok) fails++; console.log((ok ? 'PASS ' : 'FAIL ') + name + (info ? '  ' + info : '')) }
const run = async code => {
  await page.evaluate(c => { const cm = window.__fungal.cm; cm.setValue(c) }, code)
  await page.evaluate(() => window.__fungal.cm.focus())
  await page.keyboard.press('Control+Shift+Enter')
}
const err = () => page.evaluate(() => document.getElementById('err').textContent.trim())
const ALL = ['tree', 'flow', 'spiral', 'contour', 'matrix', 'plot', 'polar', 'chord', 'arc', 'venn', 'loop', 'sankey', 'orbit', 'isotype', 'timeline', 'neural', 'cables', 'circuit', 'logic', 'ridge', 'lissa', 'wire', 'smith', 'dials', 'magnet', 'punch', 'steps', 'flowchart', 'sunburst', 'treemap', 'parallel', 'stream', 'candle', 'sigil', 'zodiac', 'sefirot', 'metatron', 'star', 'moons', 'iching', 'runes', 'seal', 'eye', 'kamea', 'geomancy', 'chladni', 'moire', 'truchet', 'hexes', 'tunnel', 'flower', 'mandala', 'ripple', 'weave', 'gasket']
const NAMES = process.argv[4] ? ALL.slice(...process.argv[4].split('-').map(Number)) : ALL       // optional part: 15-55
check('all are in fungi', await page.evaluate(n => n.every(x => window.fungi.includes(x)), NAMES))
const shots = []
for (const n of NAMES) {
  await run('hush()'); await page.waitForTimeout(150)
  await run(`${n}().out()`)
  await page.waitForTimeout(n === 'tree' ? 6000 : 3500)
  const e = await err()
  const buf = await page.screenshot({ type: 'png' })
  const mean = await page.evaluate(async b64 => {
    const img = new Image(); img.src = 'data:image/png;base64,' + b64; await img.decode()
    const c = document.createElement('canvas'); c.width = 160; c.height = 90
    const g = c.getContext('2d'); g.drawImage(img, 0, 0, 160, 90)
    const d = g.getImageData(0, 0, 160, 90).data; let s = 0
    for (let i = 0; i < d.length; i += 4) s += d[i] + d[i + 1] + d[i + 2]
    return s / (d.length / 4) / 765
  }, buf.toString('base64'))
  check(`${n}() runs and shows something`, !e && mean > 0.004, `${e} mean ${mean.toFixed(4)}`)
  shots.push([n, buf.toString('base64')])
  await run(`${n}(0, 0, 0).out()`); await page.waitForTimeout(500)
  check(`${n}(0, 0, 0) runs`, !(await err()), await err())
  await run(`${n}(1, 1, 1).add(gills(), 0.3).out()`); await page.waitForTimeout(500)
  check(`${n}(1, 1, 1) in a chain runs`, !(await err()), await err())
}
// contact sheet
await page.setContent('<body style="margin:0;background:#0E0E10;display:grid;grid-template-columns:repeat(5,256px);gap:6px;padding:6px;font:11px monospace;color:#9D9EA5">' +
  shots.map(([n, b]) => `<div><img src="data:image/png;base64,${b}" width="256"><div>${n}()</div></div>`).join('') + '</body>')
await page.setViewportSize({ width: 1316, height: 10 + Math.ceil(shots.length / 5) * 168 })
await page.screenshot({ path: 'test/shots/diagrams.png' })
check('no page errors', pageErrors.length === 0, pageErrors.join(' | '))
console.log(fails ? `${fails} FAILED` : 'all passed')
await browser.close(); server.kill()
process.exit(fails ? 1 : 0)
