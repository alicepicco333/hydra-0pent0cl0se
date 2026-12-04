// Tests the live tools (app/live.js): projector window, set clock, beat, quant, MIDI, snapshots, recording,
// resolution and the flash limiter. MIDI uses a fake device.
// Run from the project root: PW_DIR=<folder with node_modules/playwright> node test/live.mjs . <chromium|firefox>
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
  ? await firefox.launch({ firefoxUserPrefs: { 'media.volume_scale': '0.0', 'media.navigator.streams.fake': true, 'media.navigator.permission.disabled': true, 'media.autoplay.default': 0, 'dom.disable_open_during_load': false } })
  : await chromium.launch({
      executablePath: process.env.CHROME || undefined,
      args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream', '--autoplay-policy=no-user-gesture-required'] })
const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 }, acceptDownloads: true })
// a fake MIDI controller with one input
await ctx.addInitScript(() => {
  const input = { name: 'Fake Controller', onmidimessage: null }
  window.__fakeMidi = data => input.onmidimessage && input.onmidimessage({ data })
  navigator.requestMIDIAccess = async () => ({ inputs: new Map([['in1', input]]), onstatechange: null })
})
const page = await ctx.newPage()
const pageErrors = []
page.on('pageerror', e => pageErrors.push(e.message))
let fails = 0
const check = (name, ok, info = '') => { if (!ok) fails++; console.log((ok ? 'PASS ' : 'FAIL ') + name + (info ? '  ' + info : '')) }
const setCode = c => page.evaluate(c => { const cm = window.__fungal.cm; cm.setValue(c); cm.setCursor(0, 0) }, c)
const runLine = async c => { await setCode(c); await page.locator('.CodeMirror').first().click(); await page.keyboard.press('Control+Enter') }
const ev = f => page.evaluate(f)
const err = () => ev(() => document.getElementById('err').textContent.trim())

await page.goto(url)
await ev(() => { try { localStorage.clear() } catch (e) {} })
await page.reload()
await page.waitForTimeout(900)
await page.getByRole('button', { name: /^start$/i }).first().click()
await page.waitForTimeout(600)
await ev(() => { window.meltTime = 0; window.res(1) })

// ---------- panel and set clock ----------
check('panel has the live rows, no tap button', await ev(() => !!document.getElementById('l-clock') && !document.getElementById('l-tap')))
await runLine('timer()')
await page.waitForTimeout(1300)
const next = await ev(() => document.getElementById('l-next').textContent)
check('timer() runs, next cue shown', /^next in 2:5\d$/.test(next), next)
check('clock moves', /^0:0[1-2]$/.test(await ev(() => document.getElementById('l-clock').textContent)))

// ---------- tap tempo, pulse, phase ----------
for (let i = 0; i < 4; i++) { await ev(() => window.tap()); await page.waitForTimeout(500) }
const bpm = await ev(() => window.bpm)
check('tap() x4 at 500 ms gives about 120 bpm', bpm >= 112 && bpm <= 128, String(bpm))
const pv = await ev(() => { const p = window.pulse(0.1)(), f = window.phase(4)(); return { p, f } })
check('pulse() and phase() in range', pv.p >= 0 && pv.p <= 0.1 && pv.f >= 0 && pv.f < 1, JSON.stringify(pv))
check('onKick, onBeat and stopBeats are gone', await ev(() => !window.onKick && !window.onBeat && !window.stopBeats))

// ---------- quant: the run waits for the next beat ----------
await ev(() => { window.quant = 1 })
const t0 = await ev(() => performance.now())
await runLine('window.__ran = performance.now(); osc(10).out()')
await page.waitForTimeout(800)
const ranAt = await ev(() => window.__ran)
const beatMs = 60000 / bpm
check('quant = 1 delays the run to the next beat', ranAt && ranAt - t0 >= 20 && ranAt - t0 <= beatMs + 120, `${Math.round(ranAt - t0)} ms of ${Math.round(beatMs)}`)
await ev(() => { window.quant = 0 })

// ---------- follow the kicks from a file ----------
await ev(async () => {
  window.follow()
  const b = await (await fetch('/test/fixtures/rehearsal.wav')).blob()
  await window.mic.useFile(new File([b], 'rehearsal.wav', { type: 'audio/wav' }))
  window.__h0 = window.mic.hits
})
await page.waitForTimeout(6000)
const k = await ev(() => ({ kicks: window.mic.hits - window.__h0, bpm: window.bpm }))
check('kicks are found and follow() sets a tempo from them', k.kicks >= 3 && k.bpm >= 70 && k.bpm <= 180, JSON.stringify(k))

// ---------- MIDI (fake controller) ----------
await runLine('midi()')
await page.waitForTimeout(300)
await ev(() => { window.__k = window.knob(21, 4, 200); window.__note = 0; window.onNote(36, () => { window.__note++ }) })
await ev(() => { window.__fakeMidi([0xb0, 21, 127]); window.__fakeMidi([0x90, 36, 100]) })
const m = await ev(() => ({ v: window.__k(), note: window.__note }))
check('knob(21, 4, 200) follows cc21, onNote fires', m.v === 200 && m.note === 1, JSON.stringify(m))
await page.waitForTimeout(200)
check('panel shows the MIDI device', /midi Fake Controller/.test(await ev(() => document.getElementById('l-flags').textContent)))

// ---------- snapshots ----------
await setCode('gills(24).out()')
await ev(() => { window.a.setScale(7); window.snap('t1') })
await setCode('noise(3).out()')
await ev(() => window.a.setScale(12))
await ev(() => window.recall('t1'))
await page.waitForTimeout(300)
const sn = await ev(() => ({ code: window.__fungal.cm.getValue(), scale: window.a.scale, sheet: !!document.querySelector('#cheats [data-insert="recall(\'t1\')"]') }))
check('recall() brings back code and scale, the cheatsheet lists it', sn.code === 'gills(24).out()' && sn.scale === 7 && sn.sheet, JSON.stringify(sn))
check('unsnap() removes it', await ev(() => window.unsnap('t1') && !document.querySelector('#cheats [data-insert="recall(\'t1\')"]')))

// ---------- resolution ----------
await ev(() => window.res(0.5))
await page.waitForTimeout(300)
const half = await ev(() => document.getElementById('hydra').width)
await ev(() => window.res(1))
await page.waitForTimeout(300)
const full = await ev(() => document.getElementById('hydra').width)
check('res(0.5) renders at half width, res(1) back', half === 640 && full === 1280, `${half} ${full}`)

// ---------- flash limiter ----------
await runLine('solid(() => Math.floor(time * 10) % 2, () => Math.floor(time * 10) % 2, () => Math.floor(time * 10) % 2).out()')
await page.waitForTimeout(2000)
const lim = await ev(() => ({ floor: window.__fungal.meltFloor, dim: getComputedStyle(document.getElementById('limiter')).opacity, flag: document.getElementById('l-flags').textContent }))
check('a 5 Hz strobe turns the flash limiter on', lim.floor === 0.85 && Number(lim.dim) > 0.3 && /flash limiter/.test(lim.flag), JSON.stringify(lim))
await runLine('solid(0.2, 0.2, 0.2).out()')
await page.waitForTimeout(2600)
check('it turns off when the flashing stops', await ev(() => window.__fungal.meltFloor === 0))
await ev(() => window.limiter(false))
await runLine('solid(() => Math.floor(time * 10) % 2, 0, 0).out()')
await page.waitForTimeout(1500)
check('limiter(false) leaves it off', await ev(() => window.__fungal.meltFloor === 0))
await ev(() => window.limiter(true))

// ---------- recording ----------
await runLine('gills().out()')
const dl = page.waitForEvent('download', { timeout: 15000 })
await ev(() => window.rec())
await page.waitForTimeout(2500)
check('panel shows rec', /rec 0:0[2-3]/.test(await ev(() => document.getElementById('l-flags').textContent)))
await ev(() => window.rec())
const download = await dl
const file = path.join('test/shots', `live-${which}-rec.webm`)
await download.saveAs(file)
const size = fs.statSync(file).size
const name = download.suggestedFilename()
check('rec() saves a WebM', /^0pent0cl0se-rec-\d{8}-\d{6}\.webm$/.test(name) && size > 20000, `${name} ${size} bytes`)

// ---------- projector window ----------
await setCode('gills(30).out()')
const popupP = page.waitForEvent('popup', { timeout: 10000 })
await page.locator('.CodeMirror').first().click()
await page.keyboard.press('End')
await page.keyboard.type('\nprojector()')
await page.keyboard.press('Control+Enter')
const popup = await popupP
await popup.waitForLoadState()
await page.waitForTimeout(1500)
const p1 = await popup.evaluate(() => {
  const v = document.getElementById('v')
  return { stream: !!v.srcObject, playing: !v.paused, w: v.videoWidth, code: document.getElementById('code').hidden === false && document.getElementById('code').textContent.includes('gills(30)') }
})
check('projector window shows the image stream and the code', p1.stream && p1.playing && p1.w > 0 && p1.code, JSON.stringify(p1))
await page.locator('.CodeMirror').first().click()
await page.keyboard.press('Control+Shift+KeyH')
await page.waitForTimeout(300)
const p2 = await popup.evaluate(() => document.getElementById('code').hidden)
const laptopCode = await ev(() => !document.documentElement.classList.contains('code-hidden'))
check('Ctrl+Shift+H hides the code on the projector only', p2 === true && laptopCode)
await setCode('blackout(0.1)')
await page.locator('.CodeMirror').first().click()
await page.keyboard.press('Control+Enter')
await page.waitForTimeout(500)
// the target value: a popup in the background may not run its transition until it is shown
check('blackout() reaches the projector', await popup.evaluate(() => document.getElementById('black').style.opacity === '1'))
await ev(() => window.blackout(0))
await popup.screenshot({ path: `test/shots/live-${which}-projector.png` })
await popup.close()
await page.waitForTimeout(1300)
check('closing it clears the flag', !/projector/.test(await ev(() => document.getElementById('l-flags').textContent)))

await page.screenshot({ path: `test/shots/live-${which}-panel.png`, clip: { x: 980, y: 300, width: 300, height: 420 } })
check('no error line', (await err()) === '', await err())
check('no page errors', pageErrors.length === 0, pageErrors.join(' | '))
console.log(fails ? `${fails} FAILED` : 'all passed')
await browser.close(); server.kill()
