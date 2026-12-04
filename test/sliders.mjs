// Tests the inline sliders (app/sliders.js) in the real kit.
// Run from the project root: PW_DIR=<folder with node_modules/playwright> node test/sliders.mjs . <chromium|firefox>
import { createRequire } from 'node:module'
import { spawn } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'
const { chromium, firefox } = createRequire(path.join(process.env.PW_DIR || path.resolve('.'), 'noop.js'))('playwright')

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
      executablePath: process.env.CHROME || undefined,
      args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream', '--autoplay-policy=no-user-gesture-required'] })
const page = await (await browser.newContext({ viewport: { width: 1280, height: 720 } })).newPage()
const pageErrors = []
page.on('pageerror', e => pageErrors.push(e.message))
await page.goto(url)
await page.evaluate(() => { try { localStorage.clear() } catch (e) {} })
await page.reload()
await page.waitForTimeout(1000)
await page.getByRole('button', { name: /^start$/i }).first().click()
await page.waitForTimeout(800)
await page.evaluate(() => { window.meltTime = 0; window.meter(false) })

let fails = 0
const check = (name, ok, info = '') => { if (!ok) fails++; console.log((ok ? 'PASS ' : 'FAIL ') + name + (info ? '  ' + info : '')) }
const setCode = c => page.evaluate(c => { const cm = window.__fungal.cm; cm.setValue(c); cm.setCursor(0, 0) }, c)
const key = async k => { await page.locator('.CodeMirror').first().click(); await page.keyboard.press(k) }
const code = () => page.evaluate(() => window.__fungal.cm.getValue())
const count = () => page.evaluate(() => document.querySelectorAll('.cm-slider fs-slider').length)
const err = () => page.evaluate(() => document.getElementById('err').textContent.trim())
const drag = (i, v) => page.evaluate(([i, v]) => {
  const el = document.querySelectorAll('.cm-slider fs-slider')[i]
  el.value = String(v)
  el.dispatchEvent(new Event('input', { bubbles: true }))
  el.dispatchEvent(new Event('change', { bubbles: true }))
}, [i, v])

// 1. a slider as a parameter: widget appears, drag changes the value live and rewrites the code
await setCode('gills(slider(60, 4, 200)).out()')
await page.evaluate(() => window.__fungal.cm.setCursor(0, 0))
await key('Control+Shift+Enter')
await page.waitForTimeout(600)
check('widget appears', await count() === 1)
check('no error', await err() === '', await err())
await drag(0, 24)
await page.waitForTimeout(300)
check('code rewritten to 24', (await code()) === 'gills(slider(24, 4, 200)).out()', await code())
const live = await page.evaluate(() => [...window.__fungal.sliders.values()][0].value)
check('live value is 24', live === 24, String(live))
await page.locator('.CodeMirror').first().click(); await page.keyboard.press('End'); await page.waitForTimeout(200)
await page.evaluate(() => document.documentElement.classList.remove('code-hidden'))
await page.screenshot({ path: `test/shots/sliders-${which}-1.png` })

// 2. running again replaces the widget, does not add one
await key('Control+Shift+Enter')
await page.waitForTimeout(500)
check('re-run keeps one widget', await count() === 1, String(await count()))

// 3. a named slider mixed with the bass, two lines, Alt+Enter on the block
await setCode('size = slider(0.4, 0.1, 0.8)\ngills(60, () => size() + a.fft[0] * 0.1).out()')
await page.evaluate(() => window.__fungal.cm.setCursor(1, 0))
await key('Alt+Enter')
await page.waitForTimeout(600)
check('named slider: one widget, no error', await count() === 1 && await err() === '', await err())
await drag(0, 0.25)
await page.waitForTimeout(300)
check('decimal written back', (await code()).startsWith('size = slider(0.25, 0.1, 0.8)'), (await code()).split('\n')[0])
check('size() reads the slider', await page.evaluate(() => window.size()) === 0.25)

// 4. several sliders on one line, Ctrl+Enter on that line only
await setCode('osc(slider(20, 1, 100), slider(0.1, 0, 1)).kaleid(slider(4, 1, 12, 1)).out()')
await page.evaluate(() => window.__fungal.cm.setCursor(0, 0))
await key('Control+Enter')
await page.waitForTimeout(600)
check('three widgets on one line', await count() === 3, String(await count()))
await drag(2, 7)
await page.waitForTimeout(300)
check('third slider written back', (await code()).includes('kaleid(slider(7, 1, 12, 1))'), await code())

// 5. Ctrl+Z after dragging undoes the drag in one step
await drag(0, 50)
await page.waitForTimeout(150)
await drag(0, 60)
await page.waitForTimeout(300)
await key('Control+z')
await page.waitForTimeout(200)
check('one undo step for the drags', (await code()).startsWith('osc(slider(20, 1, 100)'), (await code()).slice(0, 30))

// 6. replacing the code removes the sliders; deleting the call removes its slider
await page.evaluate(() => window.__fungal.cm.setValue('osc().out()'))
await page.waitForTimeout(400)
check('new code clears sliders', await count() === 0, String(await count()))
await setCode('noise(slider(3, 1, 20)).out()')
await key('Control+Shift+Enter')
await page.waitForTimeout(500)
await page.evaluate(() => { const cm = window.__fungal.cm; cm.setValue('noise(3).out()') })
await page.waitForTimeout(200)
check('deleted call clears its slider', await count() === 0)

// 7. a slider in a comment is ignored; an expression first argument is not overwritten
await setCode('// slider(1, 0, 2)\nx = 0.3\nshape(4, slider(x, 0, 1)).out()')
await key('Control+Shift+Enter')
await page.waitForTimeout(500)
check('comment ignored, expression kept', await count() === 1 && await err() === '', await err())
await drag(0, 0.7)
await page.waitForTimeout(300)
check('expression argument not rewritten', (await code()).includes('slider(x, 0, 1)'))

// an empty slider() gets its value written in, so running the code again keeps it
await setCode('net(slider()).out()')
await key('Control+Shift+Enter')
await page.waitForTimeout(500)
await drag(0, 0.73)
await page.waitForTimeout(300)
check('empty slider() writes its value in', (await code()) === 'net(slider(0.73)).out()', await code())
await key('Control+Shift+Enter')
await page.waitForTimeout(500)
const kept = await page.evaluate(() => [...window.__fungal.sliders.values()].map(s => s.value))
check('running it again keeps 0.73', kept.length === 1 && kept[0] === 0.73, JSON.stringify(kept))

// pick(): buttons, the choice written in as the first number, kept on a rerun
await setCode('osc(10).kaleid(pick(6, 3, 6, 12)).out()')
await key('Control+Shift+Enter')
await page.waitForTimeout(500)
const opts = await page.evaluate(() => [...document.querySelectorAll('.cm-pick .cm-opt')].map(b => b.textContent + (b.getAttribute('aria-pressed') === 'true' ? '*' : '')))
check('pick shows 3 6 12 with 6 chosen', JSON.stringify(opts) === '["3","6*","12"]', JSON.stringify(opts))
await page.locator('.cm-pick .cm-opt', { hasText: '12' }).click()
await page.waitForTimeout(200)
check('a click picks 12 and writes it in', (await code()) === 'osc(10).kaleid(pick(12, 3, 6, 12)).out()' && await page.evaluate(() => [...window.__fungal.sliders.values()][0].value) === 12, await code())
await page.keyboard.press('End')
await page.keyboard.type(' // k')
check('keys go back to the code after a pick', (await code()).endsWith('.out() // k'), await code())
await key('Control+Shift+Enter')
await page.waitForTimeout(500)
const opts2 = await page.evaluate(() => [...document.querySelectorAll('.cm-pick .cm-opt')].map(b => b.getAttribute('aria-pressed')))
check('the choice stays after a rerun', JSON.stringify(opts2) === '["false","false","true"]', JSON.stringify(opts2))

// toggle(): off / on
await setCode('osc(10).invert(toggle(0)).out()')
await key('Control+Shift+Enter')
await page.waitForTimeout(500)
await page.locator('.cm-pick .cm-opt', { hasText: 'on' }).click()
await page.waitForTimeout(200)
check('toggle: on writes 1', (await code()) === 'osc(10).invert(toggle(1)).out()' && await page.evaluate(() => [...window.__fungal.sliders.values()][0].value) === 1, await code())
await setCode('osc(10).invert(toggle(0, 0.2, 0.9)).out()')
await key('Control+Shift+Enter')
await page.waitForTimeout(500)
const tl = await page.evaluate(() => [...document.querySelectorAll('.cm-pick .cm-opt')].map(b => b.textContent + (b.getAttribute('aria-pressed') === 'true' ? '*' : '')))
check('toggle(0, 0.2, 0.9) shows 0.2 and 0.9, starts at 0.2', JSON.stringify(tl) === '["0.2*","0.9"]', JSON.stringify(tl))
check('no error from pick and toggle', await err() === '', await err())

check('no page errors', pageErrors.length === 0, pageErrors.join(' | '))
console.log(fails ? `${fails} FAILED` : 'all passed')
await browser.close(); server.kill()
