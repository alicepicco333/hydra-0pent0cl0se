// Tests the snippets (app/snippets.js) with real typing: a word, then Tab.
// Run from the project root: PW_DIR=<folder with node_modules/playwright> node test/snippets.mjs . <chromium|firefox>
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
const page = await (await browser.newContext({ viewport: { width: 1280, height: 720 } })).newPage()
const pageErrors = []
page.on('pageerror', e => pageErrors.push(e.message))
let fails = 0
const check = (name, ok, info = '') => { if (!ok) fails++; console.log((ok ? 'PASS ' : 'FAIL ') + name + (info ? '  ' + info : '')) }
const code = () => page.evaluate(() => window.__fungal.cm.getValue())
const sel = () => page.evaluate(() => window.__fungal.cm.getSelection())
const fresh = async (text = '') => {
  await page.evaluate(t => { const cm = window.__fungal.cm; cm.setValue(t); cm.setCursor(cm.lineCount() - 1, 999) }, text)
  await page.locator('.CodeMirror').first().click()
  await page.evaluate(() => { const cm = window.__fungal.cm; cm.setCursor(cm.lineCount() - 1, 999); cm.focus() })
}

await page.goto(url)
await page.evaluate(() => { try { localStorage.clear() } catch (e) {} })
await page.reload()
await page.waitForTimeout(900)
await page.getByRole('button', { name: /^start$/i }).first().click()
await page.waitForTimeout(600)

await fresh('gills(')
await page.keyboard.type('ff')
await page.keyboard.press('Tab')
check('ff + Tab -> () => a.fft[0] with the 0 selected', (await code()) === 'gills(() => a.fft[0]' && (await sel()) === '0', `${await code()} | ${await sel()}`)
await page.keyboard.type('2')
await page.keyboard.press('Tab')
await page.keyboard.type(').out()')
check('type 2, Tab leaves the snippet at its end', (await code()) === 'gills(() => a.fft[2]).out()', await code())

await fresh('net(')
await page.keyboard.type('sin1')
await page.keyboard.press('Tab')
check('sin1 + Tab -> a wave from 0 to 1, the speed selected', (await code()) === 'net(() => 0.5 + 0.5 * Math.sin(time * 1)' && (await sel()) === '1', `${await code()} | ${await sel()}`)

await fresh('osc(10)')
await page.keyboard.type('md')
await page.keyboard.press('Tab')
check('md + Tab -> .modulate(noise(3), 0.1), 3 selected', (await code()) === 'osc(10).modulate(noise(3), 0.1)' && (await sel()) === '3', `${await code()} | ${await sel()}`)
await page.keyboard.press('Tab')
check('Tab again: the next spot (0.1)', (await sel()) === '0.1', await sel())
await page.keyboard.press('Shift+Tab')
check('Shift+Tab: back to 3', (await sel()) === '3', await sel())
await page.keyboard.press('Escape')

await fresh('gills(')
await page.keyboard.type('sl')
await page.keyboard.press('Tab')
check('sl + Tab -> slider(), cursor after it', (await code()) === 'gills(slider()' && (await sel()) === '', await code())

await fresh('')
await page.keyboard.press('Tab')
check('Tab on an empty line still indents', (await code()) === '  ', JSON.stringify(await code()))
await fresh('gills')
await page.keyboard.press('Tab')
check('Tab after a word that is not a snippet indents (no change to the word)', (await code()).startsWith('gills'), JSON.stringify(await code()))

const msg = await page.evaluate(() => window.snippet('wob', '() => Math.sin(time * ${4}) * 0.1'))
await fresh('net(')
await page.keyboard.type('wob')
await page.keyboard.press('Tab')
check('your own snippet: wob + Tab', (await code()) === 'net(() => Math.sin(time * 4) * 0.1' && (await sel()) === '4', `${msg} | ${await code()}`)

await page.evaluate(() => window.help(true))
await page.waitForTimeout(200)
await page.locator('#cheats [data-tab="keys"]').click()
const rows = await page.locator('#cheats .c-snip .ins').count()
check('the cheatsheet lists the snippets', !!rows)
check('no page errors', pageErrors.length === 0, pageErrors.join(' | '))
console.log(fails ? `${fails} FAILED` : 'all passed')
await browser.close(); server.kill()
