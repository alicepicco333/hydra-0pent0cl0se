// Tests the living sources (app/living.js) in the real kit: grow(), physarum(), glow().
// Run from the project root: PW_DIR=<folder with node_modules/playwright> node test/living.mjs . <chromium|firefox>
// CHROME=<path to chrome.exe> picks the Chromium build (default: Playwright's chromium-1243).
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
  ? await firefox.launch({ firefoxUserPrefs: { 'media.volume_scale': '0.0', 'media.navigator.streams.fake': true, 'media.navigator.permission.disabled': true, 'media.autoplay.default': 0 } })
  : await chromium.launch({
      executablePath: process.env.CHROME || process.env.LOCALAPPDATA + '/ms-playwright/chromium-1243/chrome-win64/chrome.exe',
      args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream', '--autoplay-policy=no-user-gesture-required'] })
const page = await (await browser.newContext({ viewport: { width: 1280, height: 720 }, permissions: which === 'chromium' ? ['microphone', 'camera'] : [] })).newPage()
const pageErrors = []
page.on('pageerror', e => pageErrors.push(e.message))
await page.goto(url)
await page.evaluate(() => { try { localStorage.clear() } catch (e) {} })
await page.reload()
await page.waitForTimeout(1000)
await page.getByRole('button', { name: /^start$/i }).first().click()
await page.waitForTimeout(800)
// app/living.js is not in index.html yet: load it the same way
if (!(await page.evaluate(() => typeof window.grow === 'function'))) {
  await page.addScriptTag({ url: '/app/living.js' })
  console.log('note: app/living.js injected (not in index.html)')
}
await page.evaluate(async () => {
  const b = await (await fetch('/test/fixtures/rehearsal.wav')).blob()
  await window.mic.useFile(new File([b], 'rehearsal.wav', { type: 'audio/wav' }))
  window.meter(false); window.meltTime = 0
  if (window.limiter) window.limiter(false)
  // time the texture uploads Hydra does for s10 and s11
  for (const n of ['s10', 's11']) {
    const s = window[n], tick = s.tick.bind(s)
    s.__ms = 0
    s.tick = t => { const t0 = performance.now(); tick(t); const d = performance.now() - t0; if (s.src) s.__ms = s.__ms ? s.__ms * 0.95 + d * 0.05 : d }
  }
})
let fails = 0
const check = (name, ok, info = '') => { if (!ok) fails++; console.log((ok ? 'PASS ' : 'FAIL ') + name + (info ? '  ' + info : '')) }
const run = async code => {
  await page.evaluate(c => { const cm = document.querySelector('.CodeMirror').CodeMirror; cm.setValue(c); cm.setCursor(0, 0) }, code)
  await page.locator('.CodeMirror').first().click()
  await page.keyboard.press('Control+Shift+Enter')
}
const err = () => page.evaluate(() => document.getElementById('err').textContent.trim())
const hide = on => page.evaluate(v => document.documentElement.classList.toggle('code-hidden', v), on)
const stats = n => page.evaluate(n => window[n].stats, n)
const shot = name => page.screenshot({ path: `test/shots/living-${which}-${name}.png` })
const fps = () => page.evaluate(() => new Promise(res => {
  let n = 0, t0 = 0
  const f = t => { if (!t0) t0 = t; if (++n < 61) requestAnimationFrame(f); else res(+(60000 / (t - t0)).toFixed(1)) }
  requestAnimationFrame(f)
}))

check('living lists 3 names', await page.evaluate(() => JSON.stringify(window.living)) === '["grow","physarum","glow"]')
check('reset and stats exist', await page.evaluate(() => typeof grow.reset === 'function' && typeof physarum.reset === 'function' && !!grow.stats && !!physarum.stats))

// each renders on its own
for (const code of ['grow().out()', 'physarum().out()', 'glow().out()']) {
  await run('hush()'); await page.waitForTimeout(150)
  await run(code); await page.waitForTimeout(1200)
  const e = await err()
  check(`${code} renders`, e === '', e)
}

// parameters: numbers, functions, .melt()
for (const code of ['grow(1).out()', 'grow(0.8, 0.9, 0).out()', 'grow(() => 0.2 + a.fft[0] * 0.8).out()', 'grow().melt().out()',
  'physarum(0.8).out()', 'physarum(0.5, 0.1, 0).out()', 'physarum(0.5, () => a.fft[0], 1).out()',
  'glow(0.5).out()', 'glow(0.1, 1, 0.9, 0).out()', 'glow(() => 0.2 + a.fft[0]).out()',
  'grow().modulate(noise(3), 0.02).out()', 'grow(() => a.fft[7]).out()', "physarum('x').out()",
  'grow.spore(0.2, 0.3); grow.spore(); grow.pulse(); grow().out()', 'physarum.feed(0.5, 0.5); physarum.feed(); physarum().out()']) {
  await run(code); await page.waitForTimeout(500)
  const e = await err()
  check(code, e === '', e)
}

// grow keeps its state across runs; reset works; hush then grow() comes back
await run('grow.reset(); grow().out()'); await page.waitForTimeout(3000)
const g1 = await stats('grow')
await page.evaluate(() => { window.__g = s10.src; window.__gt = s10.tex })
await run('grow(0.9).out()'); await page.waitForTimeout(600)
const g2 = await stats('grow')
check('grow: second call keeps growing (no reset)', g2.resets === g1.resets && g2.grown >= g1.grown && g2.frames > g1.frames,
  `grown ${g1.grown} -> ${g2.grown}, resets ${g1.resets} -> ${g2.resets}`)
check('grow: same canvas on s10', await page.evaluate(() => s10.src === window.__g))
await run('hush()'); await page.waitForTimeout(300)
const gh = await stats('grow')
check('grow: keeps growing after hush', gh.frames > g2.frames && gh.grown >= g2.grown)
await run('grow().out()'); await page.waitForTimeout(300)
check('grow: back on s10 after hush', await page.evaluate(() => s10.src === window.__g))
check('grow: same texture after hush (nothing left behind)', await page.evaluate(() => s10.tex === window.__gt))
await run('grow.reset()'); await page.waitForTimeout(200)
const g3 = await stats('grow')
check('grow.reset() starts again', g3.resets === g2.resets + 1 && g3.grown < gh.grown, `grown ${gh.grown} -> ${g3.grown}`)

// physarum the same
await run('physarum().out()'); await page.waitForTimeout(1500)
const p1 = await stats('physarum')
await page.evaluate(() => { window.__p = s11.src })
await run('physarum(0.6, 0.75).out()'); await page.waitForTimeout(500)
const p2 = await stats('physarum')
check('physarum: second call keeps running (no reset)', p2.resets === p1.resets && p2.frames > p1.frames, JSON.stringify(p2))
check('physarum: same canvas on s11', await page.evaluate(() => s11.src === window.__p))
await run('physarum.reset()'); await page.waitForTimeout(200)
const p3 = await stats('physarum')
check('physarum.reset() starts again', p3.resets === p2.resets + 1)

// the looks, after they have had time to grow
const peak = { grow: { ms: 0 }, physarum: { ms: 0 } }
const LOOKS = [
  ['grow', 'grow.reset(); grow().out()', 9000],
  ['grow-dense', 'grow.reset(); grow(1, 1).out()', 3500],
  ['physarum', 'physarum.reset(); physarum().out()', 8000],
  ['glow', 'glow().out()', 2500]
]
for (const [name, code, wait] of LOOKS) {
  await hide(false)
  await run('hush()'); await page.waitForTimeout(150)
  await run(code)
  await hide(true)
  // sample the cost while it grows: the worst moment counts
  for (let t = 0; t < wait; t += 500) {
    await page.waitForTimeout(500)
    const st = await page.evaluate(() => ({ g: grow.stats, p: physarum.stats }))
    if (name.startsWith('grow') && st.g.ms > peak.grow.ms) peak.grow = st.g
    if (name === 'physarum' && st.p.ms > peak.physarum.ms) peak.physarum = st.p
  }
  check(`look ${name}`, (await err()) === '', await err())
  await shot(name)
  if (name === 'grow') {
    // a pulse travelling out along the mycelium, as on a kick
    await page.evaluate(() => grow.pulse()); await page.waitForTimeout(350)
    const ps = await stats('grow')
    check('grow.pulse() sends a pulse along the threads', ps.pulses >= 1, `${ps.pulses} pulse(s) travelling`)
    await shot('grow-pulse')
  }
}

// combinations
const COMBOS = [
  ['c1', 'physarum().diff(grow()).out()'],
  ['c2', 'glow().add(grow(), 0.8).out()']
]
for (const [name, code] of COMBOS) {
  await hide(false)
  await run('hush()'); await page.waitForTimeout(150)
  await run(code)
  await hide(true)
  await page.waitForTimeout(3000)
  check(`combo ${name}: ${code}`, (await err()) === '', await err())
  await shot(name)
}

// cost per frame, both simulations running and shown
await run('physarum().diff(grow()).out()'); await hide(true)
await page.waitForTimeout(4000)
const cost = await page.evaluate(() => ({ grow: grow.stats, physarum: physarum.stats, up10: +s10.__ms.toFixed(3), up11: +s11.__ms.toFixed(3) }))
const f = await fps()
console.log(`TIME ${which}: both running: grow ${cost.grow.ms} ms (${cost.grow.tips} tips, ${cost.grow.size.join('x')}), physarum ${cost.physarum.ms} ms (${cost.physarum.agents} agents, map ${cost.physarum.map.join('x')}), Hydra upload s10 ${cost.up10} ms, s11 ${cost.up11} ms, ${f} fps`)
console.log(`TIME ${which}: worst while growing: grow ${peak.grow.ms} ms (${peak.grow.tips} tips), physarum ${peak.physarum.ms} ms (${peak.physarum.agents} agents)`)
check('grow under 4 ms per frame', peak.grow.ms < 4 && cost.grow.ms < 4, peak.grow.ms + ' ms at worst')
check('physarum under 4 ms per frame', peak.physarum.ms < 4 && cost.physarum.ms < 4, peak.physarum.ms + ' ms at worst')
check('no page errors', pageErrors.length === 0, pageErrors.join(' | '))
console.log(fails ? `${fails} FAILED` : 'all passed')
await browser.close(); server.kill()
