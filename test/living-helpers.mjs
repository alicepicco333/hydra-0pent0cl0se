// The living-source helpers (grow.spore, grow.reset, grow.pulse, physarum.feed, physarum.reset) chain like a source.
// Run from the project root: PW_DIR=<folder with node_modules/playwright> node test/living-helpers.mjs . <firefox|chromium>
import { createRequire } from 'node:module'
import path from 'node:path'
const { firefox, chromium } = createRequire(path.join(process.env.PW_DIR || path.resolve('.'), 'noop.js'))('playwright')
import { spawn } from 'node:child_process'

const [kit, which = 'firefox'] = process.argv.slice(2)
const server = spawn(process.execPath, ['server.mjs'], { cwd: kit })
const url = await new Promise((res, rej) => {
  const t = setTimeout(() => rej(new Error('no URL')), 10000)
  server.stdout.on('data', d => { const m = String(d).match(/http:\/\/127\.0\.0\.1:\d+/); if (m) { clearTimeout(t); res(m[0]) } })
})
const browser = which === 'firefox'
  ? await firefox.launch({ firefoxUserPrefs: { 'media.volume_scale': '0.0', 'media.navigator.streams.fake': true, 'media.navigator.permission.disabled': true } })
  : await chromium.launch({ executablePath: process.env.CHROME || undefined, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream'] })
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } })
const errors = []
page.on('pageerror', e => errors.push(e.message))
await page.goto(url)
await page.evaluate(() => { try { localStorage.clear() } catch (e) {} })
await page.reload()
await page.waitForTimeout(900)
await page.getByRole('button', { name: /^start$/i }).first().click()
await page.waitForTimeout(600)
let fails = 0
for (const code of ['grow(1, 1).out()', 'grow.spore(0.5, 0.5).out()', 'grow.spore(0.2, 0.8).melt().out()', 'grow.pulse().out()',
  'grow.reset().melt().out()', 'physarum(0.6, 0.1).out()', 'physarum.feed(0.5, 0.5).out()', 'physarum.reset().out()',
  'physarum.feed(0.3, 0.3).diff(grow.spore(0.7, 0.7)).out()']) {
  await page.evaluate(c => { const cm = window.__fungal.cm; cm.setValue(c); cm.setCursor(0, 0) }, code)
  await page.locator('.CodeMirror').first().click()
  await page.keyboard.press('Control+Enter')
  await page.waitForTimeout(700)
  const err = await page.evaluate(() => document.getElementById('err').textContent.trim())
  const ok = err === ''
  if (!ok) fails++
  console.log((ok ? 'PASS ' : 'FAIL ') + code + (ok ? '' : '  ' + err))
}
// grow(1, 1) settings survive the helpers
const kept = await page.evaluate(() => { window.grow(1, 1, 0.5); window.grow.spore(0.4, 0.4); return window.grow.stats })
console.log('stats after spore', JSON.stringify(kept).slice(0, 160))
console.log('page errors:', errors.length ? errors : 'none')
console.log(fails || errors.length ? 'FAILED' : 'all passed')
await browser.close(); server.kill()
