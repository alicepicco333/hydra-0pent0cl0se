// Tests the resolution on a screen like Alice's (1920 x 1080 at 125 %) and after res(). Firefox.
// Run from the project root: PW_DIR=<folder with node_modules/playwright> node test/sharp.mjs
import { createRequire } from 'node:module'
import path from 'node:path'
import { spawn } from 'node:child_process'
const { firefox } = createRequire(path.join(process.env.PW_DIR || path.resolve('.'), 'noop.js'))('playwright')
let fails = 0
const check = (n, ok, info = '') => { if (!ok) fails++; console.log((ok ? 'PASS ' : 'FAIL ') + n + '  ' + info) }
const server = spawn(process.execPath, ['server.mjs'])
const url = await new Promise(resolve => server.stdout.on('data', d => { const m = String(d).match(/http:\/\/127\.0\.0\.1:\d+/); if (m) resolve(m[0]) }))
const browser = await firefox.launch({ firefoxUserPrefs: { 'media.volume_scale': '0.0' } })
const page = await (await browser.newContext({ viewport: { width: 1536, height: 864 }, deviceScaleFactor: 1.25 })).newPage()
await page.goto(url); await page.waitForTimeout(800)
await page.locator('#s-silent').click(); await page.evaluate(() => window.__fungal.matter.quality(1.5)); await page.waitForTimeout(300)
await page.evaluate(() => { window.meltTime = 0; window.limiter(false); window.res(1); window.view('clean') })
const run = async c => { await page.evaluate(c => { const cm = window.__fungal.cm; cm.setValue(c); cm.focus() }, c); await page.keyboard.press('Control+Shift+Enter'); await page.waitForTimeout(2500) }
const size = s => page.evaluate(s => { const c = window[s].src; return [document.getElementById('hydra').width, document.getElementById('hydra').height, c.width, c.height, window[s].tex.width, window[s].tex.height].join() }, s)
const err = () => page.evaluate(() => document.getElementById('err').textContent.trim())
await run('sefirot().out()')
check('picture, diagram and texture are 1920 x 1080', await size('s64') === '1920,1080,1920,1080,1920,1080', await size('s64'))
await page.screenshot({ path: 'test/shots/sharp.png', clip: { x: 500, y: 0, width: 560, height: 420 } })
for (const [n, s] of [['cables', 's45'], ['moons', 's67'], ['flow', 's30'], ['sunburst', 's57'], ['eye', 's71']]) {
  await run(n + '().out()'); check(n + ' at 1080', (await size(s)).endsWith('1920,1080') && !(await err()), await size(s) + ' ' + await err())
}
await page.evaluate(() => window.res(0.5)); await page.waitForTimeout(1500)
check('res(0.5) lowers both', await size('s71') === '960,540,1280,720,1280,720', await size('s71'))
await page.evaluate(() => window.res(1)); await page.waitForTimeout(1500)
check('and back', (await size('s71')).endsWith('1920,1080') && !(await err()), await size('s71') + ' ' + await err())
await browser.close(); server.kill()
console.log(fails ? fails + ' FAILED' : 'all passed')
process.exit(fails ? 1 : 0)
