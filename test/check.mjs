// Browser check for the Hydra 0pent0cl0se page.
//   node test/check.mjs [chromium|firefox|all]
// Needs the playwright npm package; set PW_DIR to the folder whose node_modules holds it.
import { createRequire } from 'node:module'
import { spawn } from 'node:child_process'
import http from 'node:http'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const HERE = path.dirname(fileURLToPath(import.meta.url))
const ROOT = path.resolve(HERE, '..')
const SHOTS = path.join(HERE, 'shots')
const FIX = path.join(HERE, 'fixtures')
const PW_DIR = process.env.PW_DIR      // a folder where playwright is installed
const { chromium, firefox } = createRequire(path.join(PW_DIR, 'package.json'))('playwright')
const which = process.argv[2] && !process.argv[2].startsWith('--') ? process.argv[2] : 'all'
fs.mkdirSync(SHOTS, { recursive: true })

// ---------- rehearsal file: 120 bpm kick, off-beat hats, a held chord ----------
const WAV = path.join(FIX, 'rehearsal.wav')
if (!fs.existsSync(WAV)) {
  const sr = 44100, secs = 12, n = sr * secs
  const data = Buffer.alloc(44 + n * 2)
  data.write('RIFF', 0); data.writeUInt32LE(36 + n * 2, 4); data.write('WAVE', 8)
  data.write('fmt ', 12); data.writeUInt32LE(16, 16); data.writeUInt16LE(1, 20); data.writeUInt16LE(1, 22)
  data.writeUInt32LE(sr, 24); data.writeUInt32LE(sr * 2, 28); data.writeUInt16LE(2, 32); data.writeUInt16LE(16, 34)
  data.write('data', 36); data.writeUInt32LE(n * 2, 40)
  let seed = 1
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647) * 2 - 1
  let phase = 0
  for (let i = 0; i < n; i++) {
    const t = i / sr, beat = t % 0.5, off = (t + 0.25) % 0.5
    const f = 45 + 110 * Math.exp(-beat * 30)
    phase += (2 * Math.PI * f) / sr
    const kick = Math.sin(phase) * Math.exp(-beat * 9) * 0.9
    const hat = rnd() * Math.exp(-off * 60) * 0.25
    const pad = (Math.sin(2 * Math.PI * 330 * t) + Math.sin(2 * Math.PI * 440 * t)) * 0.06
    const v = Math.max(-1, Math.min(1, kick + hat + pad))
    data.writeInt16LE(Math.round(v * 32000), 44 + i * 2)
  }
  fs.writeFileSync(WAV, data)
}

// ---------- server ----------
function startServer () {
  return new Promise((resolve, reject) => {
    const child = spawn(process.execPath, ['server.mjs'], { cwd: ROOT, stdio: ['ignore', 'pipe', 'pipe'] })
    let out = ''
    child.stdout.on('data', d => {
      out += d
      const m = /running at (http:\/\/[^\s]+)/.exec(out)
      if (m) resolve({ child, url: m[1] })
    })
    child.stderr.on('data', d => { out += d })
    child.on('exit', code => reject(new Error('server exited ' + code + '\n' + out)))
  })
}

function rawGet (url, rawPath) {
  const u = new URL(url)
  return new Promise(resolve => {
    const req = http.request({ host: u.hostname, port: u.port, path: rawPath, method: 'GET' }, res => {
      res.resume()
      res.on('end', () => resolve({ status: res.statusCode, type: res.headers['content-type'], cache: res.headers['cache-control'] }))
    })
    req.on('error', e => resolve({ status: 'ERR ' + e.message }))
    req.end()
  })
}

const results = []
const check = (browser, name, ok, detail = '') => {
  results.push({ browser, name, ok: !!ok, detail })
  console.log(`${ok ? 'PASS' : 'FAIL'}  [${browser}] ${name}${detail ? '  ' + detail : ''}`)
}

async function serverChecks (url) {
  const b = 'server'
  const idx = await rawGet(url, '/')
  check(b, 'index.html served, no-store', idx.status === 200 && /text\/html/.test(idx.type) && idx.cache === 'no-store', JSON.stringify(idx))
  for (const [p, t] of [['/app/kit.js', 'text/javascript'], ['/app/kit.css', 'text/css'], ['/vendor/fonts/jetbrains-mono-latin-400-normal.woff2', 'font/woff2'], ['/setlist.json', 'application/json']]) {
    const r = await rawGet(url, p)
    check(b, `MIME ${p}`, r.status === 200 && r.type.startsWith(t), JSON.stringify(r))
  }
  for (const p of ['/../../../Windows/win.ini', '/..%2f..%2fWindows%2fwin.ini', '/%2e%2e/%2e%2e/x', '/.git', '/app/', '/vendor', '/..\\..\\x', '/C:/Windows/win.ini']) {
    const r = await rawGet(url, p)
    check(b, `blocked ${p}`, r.status === 403 || r.status === 404 || r.status === 400, String(r.status))
  }
}

// ---------- page helpers ----------
const helpers = () => {
  window.__px = (x, y) => new Promise(resolve => {
    window.__fungal.hydra.getScreenImage(async blob => {
      const bm = await createImageBitmap(blob)
      const c = document.createElement('canvas'); c.width = bm.width; c.height = bm.height
      const g = c.getContext('2d'); g.drawImage(bm, 0, 0)
      resolve(Array.from(g.getImageData(x == null ? bm.width >> 1 : x, y == null ? bm.height >> 1 : y, 1, 1).data))
    })
  })
}

async function setCode (page, code, cursorLine = 0) {
  await page.evaluate(([c, l]) => { const cm = window.__fungal.cm; cm.setValue(c); cm.focus(); cm.setCursor({ line: l, ch: 0 }) }, [code, cursorLine])
}
const errText = page => page.evaluate(() => { const e = document.getElementById('err'); return e.hidden ? '' : e.textContent })
const micSnap = page => page.evaluate(() => Object.fromEntries(Object.entries(window.mic).map(([k, v]) => [k, typeof v === 'number' ? +v.toFixed(3) : v])))

async function runBrowser (name, launcher, launchOpts) {
  const browser = await launcher.launch(launchOpts)
  const context = await browser.newContext({ viewport: { width: 1280, height: 720 }, acceptDownloads: true })
  const page = await context.newPage()
  const consoleMsgs = []
  page.on('console', m => { if (m.type() === 'error' || m.type() === 'warning') consoleMsgs.push(`${m.type()}: ${m.text()}`) })
  page.on('pageerror', e => consoleMsgs.push('pageerror: ' + e.message))
  const B = name

  await page.goto(url)
  await page.waitForFunction(() => window.__fungal && window.__fungal.cm && window.mic)
  await page.waitForFunction(() => !/asking/.test(document.getElementById('s-status').textContent), null, { timeout: 15000 }).catch(() => {})
  await page.waitForTimeout(800)
  const start = await page.evaluate(() => ({
    options: [...document.querySelectorAll('#s-input option')].map(o => o.textContent),
    selected: document.getElementById('s-input').selectedOptions[0].textContent,
    status: document.getElementById('s-status').textContent,
    font: document.fonts.check('15px "JetBrains Mono"'),
    width: window.width, height: window.height, iw: innerWidth, ih: innerHeight
  }))
  await page.screenshot({ path: path.join(SHOTS, `${B}-01-start.png`) })
  check(B, 'start screen lists inputs', start.options.length >= 1, JSON.stringify(start))
  check(B, 'globals width/height = canvas size', start.width === start.iw && start.height === start.ih, `${start.width}x${start.height}`)
  check(B, 'JetBrains Mono loaded', start.font)
  const loadErrors = consoleMsgs.slice()
  check(B, 'no console errors or warnings on load', loadErrors.length === 0, loadErrors.join(' | '))

  // --- start with the (fake) live input
  await page.click('#s-go')
  await page.waitForTimeout(1500)
  const m1 = await micSnap(page)
  const m2 = await page.evaluate(() => new Promise(resolve => {
    const mx = { level: 0, mid: 0, high: 0 }, t0 = performance.now()
    const f = () => { for (const k in mx) mx[k] = Math.max(mx[k], window.mic[k]); if (performance.now() - t0 < 2500) requestAnimationFrame(f); else resolve(mx) }
    f()
  }))
  check(B, 'live input started', m1.source && !/none|starting|no input/.test(m1.source), m1.source)
  check(B, 'mic moves with fake input (max over 2.5 s)', m2.level > 0.05, JSON.stringify(m2))
  const panel = await page.evaluate(() => ({ vals: document.getElementById('f-vals').textContent, cutoff: document.getElementById('f-cutoff-v').value }))
  check(B, 'sound panel shows a.fft values and cutoff', /^\d*\.\d\d( \d*\.\d\d)+$/.test(panel.vals) && panel.cutoff !== '', JSON.stringify(panel))
  check(B, 'no error after start', (await errText(page)) === '', await errText(page))
  await page.evaluate(helpers)

  // --- run all
  await setCode(page, 'osc(8, 0.1, 1.2).color(1, 0.4, 0.2).out()\nwindow.__ranAll = 1')
  await page.keyboard.press('Control+Shift+Enter')
  const flashed = await page.evaluate(() => document.querySelectorAll('.cm-eval').length > 0)
  await page.waitForTimeout(400)
  check(B, 'Ctrl+Shift+Enter runs all', await page.evaluate(() => window.__ranAll === 1))
  check(B, 'flash mark appears, then clears', flashed && await page.evaluate(() => document.querySelectorAll('.cm-eval').length === 0))
  const px = await page.evaluate(() => window.__px())
  check(B, 'hydra renders the code', px[0] + px[1] + px[2] > 30, JSON.stringify(px))
  await page.screenshot({ path: path.join(SHOTS, `${B}-02-osc.png`) })

  // --- line and block
  await setCode(page, 'window.__l1 = 1\nwindow.__l2 = 2\n\nwindow.__b1 = 1\nwindow.__b2 = 2\nwindow.__b3 = 3\n\nwindow.__after = 1', 1)
  await page.keyboard.press('Control+Enter')
  await page.waitForTimeout(100)
  const line = await page.evaluate(() => [window.__l1, window.__l2])
  check(B, 'Ctrl+Enter runs only the current line', line[0] === undefined && line[1] === 2, JSON.stringify(line))
  check(B, 'Ctrl+Enter does not insert a newline', await page.evaluate(() => window.__fungal.cm.lineCount()) === 8)
  await page.evaluate(() => window.__fungal.cm.setCursor({ line: 4, ch: 3 }))
  await page.keyboard.press('Alt+Enter')
  await page.waitForTimeout(100)
  const block = await page.evaluate(() => [window.__l1, window.__b1, window.__b2, window.__b3, window.__after])
  check(B, 'Alt+Enter runs the block', block.join() === ',1,2,3,', JSON.stringify(block))
  await page.evaluate(() => { const cm = window.__fungal.cm; cm.setSelection({ line: 0, ch: 0 }, { line: 0, ch: 15 }) })
  await page.keyboard.press('Control+Enter')
  await page.waitForTimeout(100)
  check(B, 'Ctrl+Enter runs the selection', await page.evaluate(() => window.__l1 === 1))

  // --- errors
  await setCode(page, 'osc(10)\n  .ot()')
  await page.keyboard.press('Control+Shift+Enter')
  await page.waitForTimeout(150)
  const e1 = await errText(page)
  check(B, 'runtime error shown with line', /ot/.test(e1), e1)
  await page.screenshot({ path: path.join(SHOTS, `${B}-03-error.png`) })
  await setCode(page, 'osc(10.out()')
  await page.keyboard.press('Control+Shift+Enter')
  await page.waitForTimeout(150)
  const e2 = await errText(page)
  check(B, 'syntax error shown', /SyntaxError/.test(e2), e2)
  await setCode(page, 'osc(4).out()')
  await page.keyboard.press('Control+Shift+Enter')
  await page.waitForTimeout(150)
  check(B, 'successful run clears the error line', (await errText(page)) === '')
  await setCode(page, 'window.__aw = await new Promise(r => setTimeout(() => r(7), 50))')
  await page.keyboard.press('Control+Shift+Enter')
  await page.waitForTimeout(300)
  check(B, 'top-level await runs', await page.evaluate(() => window.__aw === 7), await errText(page))
  await setCode(page, 'setTimeout(() => { throw new Error("late boom") }, 10)')
  await page.keyboard.press('Control+Shift+Enter')
  await page.waitForTimeout(200)
  check(B, 'async error shown', /late boom/.test(await errText(page)), await errText(page))
  await setCode(page, 'Promise.reject(new Error("rejected boom")); 1')
  await page.keyboard.press('Control+Shift+Enter')
  await page.waitForTimeout(200)
  check(B, 'unhandled rejection shown', /rejected boom/.test(await errText(page)), await errText(page))
  await setCode(page, 'osc(() => notDefinedAnywhere * 2).out()')
  await page.keyboard.press('Control+Shift+Enter')
  await page.waitForTimeout(300)
  const e3 = await errText(page)
  check(B, 'error inside a hydra uniform function shown (tick)', /notDefinedAnywhere/.test(e3), e3)
  const frames0 = await page.evaluate(() => window.time)
  await page.waitForTimeout(300)
  check(B, 'render loop keeps going after the error', (await page.evaluate(() => window.time)) > frames0)
  await setCode(page, 'solid(1, 0, 0).out()')
  await page.keyboard.press('Control+Shift+Enter')
  await page.waitForTimeout(300)
  await setCode(page, "setFunction({ name: 'broken', type: 'src', inputs: [], glsl: 'return vec4(nope, 1.0);' })\nbroken().out()")
  await page.keyboard.press('Control+Shift+Enter')
  await page.waitForTimeout(300)
  const e4 = await errText(page)
  check(B, 'shader compile error shown', /shader/i.test(e4), e4)
  const keep = await page.evaluate(() => window.__px())
  check(B, 'broken shader keeps the last good picture (red stays)', keep[0] > 200 && keep[1] < 30, JSON.stringify(keep))
  await page.keyboard.press('Control+Shift+Enter')
  await page.waitForTimeout(300)
  check(B, 'same shader error shown again on re-run', /shader/i.test(await errText(page)), await errText(page))
  await setCode(page, 'update = () => { undefinedInUpdate() }')
  await page.keyboard.press('Control+Shift+Enter')
  await page.waitForTimeout(300)
  check(B, 'error in update() shown', /undefinedInUpdate/.test(await errText(page)), await errText(page))
  await page.evaluate(() => { window.update = () => {} })

  // --- P5
  await setCode(page, [
    'myc = new P5()',
    'window.__p5w = myc.canvas && myc.canvas.width',
    'window.__p5h = myc.height',
    'myc.hide()',
    'myc.background(255, 0, 0)',
    's0.init({ src: myc.canvas })',
    'src(s0).out()'
  ].join('\n'))
  await page.keyboard.press('Control+Shift+Enter')
  await page.waitForTimeout(500)
  const p5 = await page.evaluate(() => ({ w: window.__p5w, h: window.__p5h, iw: innerWidth, ih: innerHeight, vis: myc.canvas.style.visibility, inst: myc instanceof window.P5, layer: myc.canvas.parentNode.id, density: myc.pixelDensity() }))
  check(B, 'new P5() has a full-window canvas synchronously', p5.w === p5.iw && p5.h === p5.ih && p5.density === 1, JSON.stringify(p5))
  check(B, 'P5 hide() and layer', p5.vis === 'hidden' && p5.layer === 'p5-layer', JSON.stringify(p5))
  const red = await page.evaluate(() => window.__px())
  check(B, 'P5 canvas feeds hydra (s0 red)', red[0] > 200 && red[1] < 40 && red[2] < 40, JSON.stringify(red))
  await setCode(page, 'p5 = new P5()\nq = new P5()\nwindow.__ok = typeof p5.background === "function" && q.canvas.width > 0\nmyc.clear()\nq.draw = () => { throw new Error("draw boom") }')
  await page.keyboard.press('Control+Shift+Enter')
  await page.waitForTimeout(400)
  const fc0 = await page.evaluate(() => q.frameCount)
  await page.waitForTimeout(400)
  const p5b = await page.evaluate(() => ({ ok: window.__ok, fc: q.frameCount, err: document.getElementById('err').textContent, n: document.querySelectorAll('#p5-layer canvas').length }))
  check(B, 'global p5 reassigned, P5 still works', p5b.ok, JSON.stringify(p5b))
  check(B, 'error in p5 draw shown and loop continues', /draw boom/.test(p5b.err) && p5b.fc > fc0, JSON.stringify({ fc0, ...p5b }))
  await page.evaluate(() => { for (const k of ['myc', 'q', 'p5']) { try { window[k] && window[k].remove && window[k].remove() } catch (e) {} } })


  // --- commands
  await setCode(page, 'help()')
  await page.keyboard.press('Control+Enter')
  await page.waitForTimeout(100)
  const helpOpen = await page.evaluate(() => document.getElementById('cheats').classList.contains('open'))
  await page.screenshot({ path: path.join(SHOTS, `${B}-05-help.png`) })
  await page.keyboard.press('Escape')
  const helpClosed = await page.evaluate(() => !document.getElementById('cheats').classList.contains('open'))
  check(B, 'help() opens, Escape closes', helpOpen && helpClosed)
  await page.keyboard.press('Control+Shift+KeyH')
  const hidden = await page.evaluate(() => document.documentElement.classList.contains('code-hidden') && getComputedStyle(document.getElementById('editor')).opacity === '0')
  await page.keyboard.press('Control+Shift+KeyH')
  const shownAgain = await page.evaluate(() => !document.documentElement.classList.contains('code-hidden'))
  check(B, 'Ctrl+Shift+H hides and shows the code', hidden && shownAgain)
  await setCode(page, 'meter()')
  await page.keyboard.press('Control+Enter')
  const meterOff = await page.evaluate(() => getComputedStyle(document.getElementById('meter')).display === 'none')
  await setCode(page, 'meter(true)')
  await page.keyboard.press('Control+Enter')
  const meterOn = await page.evaluate(() => getComputedStyle(document.getElementById('meter')).display !== 'none')
  check(B, 'meter() toggles, meter(true) sets', meterOff && meterOn)
  await setCode(page, 'a.setBins(6)\na.setCutoff(3)\na.setScale(8)\na.setSmooth(0.7)\na.show()\nwindow.__fft = a.fft.length')
  await page.keyboard.press('Control+Shift+Enter')
  await page.waitForTimeout(100)
  const hydraA = await page.evaluate(() => ({
    fft: window.__fft, a5: typeof window.a5 === 'function' && typeof window.a5(2)() === 'number',
    settings: window.a.settings[0], err: document.getElementById('err').textContent,
    shown: getComputedStyle(document.getElementById('a-bins')).display
  }))
  await page.evaluate(() => window.a.hide())
  const hiddenA = await page.evaluate(() => getComputedStyle(document.getElementById('a-bins')).display)
  check(B, 'a works like Hydra: setBins(6) + a0..a5, setters, show(), hide() keeps the panel, no error',
    hydraA.fft === 6 && hydraA.a5 && hydraA.settings.cutoff === 3 && hydraA.settings.scale === 8 && hydraA.settings.smooth === 0.7 &&
    hydraA.err === '' && hydraA.shown === 'block' && hiddenA === 'block', JSON.stringify(hydraA))   // the sound panel stays on
  await page.evaluate(() => { window.a.setBins(4); window.a.setCutoff(2); window.a.setScale(10); window.a.setSmooth(0.4) })
  await setCode(page, 'blackout(0.3)')
  await page.keyboard.press('Control+Enter')
  await page.waitForTimeout(600)
  const black = await page.evaluate(() => getComputedStyle(document.getElementById('black')).opacity)
  await page.screenshot({ path: path.join(SHOTS, `${B}-06-blackout.png`) })
  await page.keyboard.press('Control+Enter')
  await page.waitForTimeout(600)
  const unblack = await page.evaluate(() => getComputedStyle(document.getElementById('black')).opacity)
  check(B, 'blackout() fades out and back', black === '1' && unblack === '0', `${black} -> ${unblack}`)
  await setCode(page, 'shot()')
  const dl = page.waitForEvent('download', { timeout: 5000 }).catch(() => null)
  await page.keyboard.press('Control+Enter')
  const d = await dl
  const fname = d ? d.suggestedFilename() : ''
  if (d) await d.saveAs(path.join(SHOTS, `${B}-07-${fname}`))
  const size = d ? fs.statSync(path.join(SHOTS, `${B}-07-${fname}`)).size : 0
  check(B, 'shot() downloads a PNG', /^0pent0cl0se-\d{8}-\d{6}\.png$/.test(fname) && size > 1000, `${fname} ${size} bytes`)
  await setCode(page, 'full()')
  await page.keyboard.press('Control+Enter')
  await page.waitForTimeout(600)
  const fs1 = await page.evaluate(() => !!document.fullscreenElement)
  await page.keyboard.press('Control+Enter')
  await page.waitForTimeout(600)
  const fs2 = await page.evaluate(() => !!document.fullscreenElement)
  check(B, 'full() enters and leaves fullscreen', fs1 && !fs2, `${fs1} -> ${fs2}; err: ${await errText(page)}`)
  await page.waitForTimeout(400)
  const afterResize = await page.evaluate(() => [window.width, window.height, innerWidth, innerHeight])
  check(B, 'width/height follow the window after fullscreen', afterResize[0] === afterResize[2] && afterResize[1] === afterResize[3], JSON.stringify(afterResize))

  // --- drop a rehearsal file
  await setCode(page, '// drop test')
  const drop = await page.evaluate(async () => {
    const blob = await (await fetch('/test/fixtures/rehearsal.wav')).blob()
    const file = new File([blob], 'rehearsal.wav', { type: 'audio/wav' })
    const dt = new DataTransfer()
    dt.items.add(file)
    const target = document.querySelector('.CodeMirror-lines')
    target.dispatchEvent(new DragEvent('dragenter', { dataTransfer: dt, bubbles: true, cancelable: true }))
    target.dispatchEvent(new DragEvent('dragover', { dataTransfer: dt, bubbles: true, cancelable: true }))
    const ev = new DragEvent('drop', { dataTransfer: dt, bubbles: true, cancelable: true })
    target.dispatchEvent(ev)
    return { prevented: ev.defaultPrevented }
  })
  const hits0 = await page.evaluate(() => window.mic.hits)
  await page.waitForTimeout(4000)
  const md = await micSnap(page)
  const editorAfterDrop = await page.evaluate(() => window.__fungal.cm.getValue())
  check(B, 'dropped file becomes the source', md.source === 'rehearsal.wav', JSON.stringify(drop) + ' ' + md.source)
  check(B, 'kicks detected in the rehearsal file', md.hits - hits0 >= 3, `hits +${md.hits - hits0}, low ${md.low}, grown ${md.grown}`)
  check(B, 'editor text untouched by the drop', editorAfterDrop === '// drop test')
  await page.screenshot({ path: path.join(SHOTS, `${B}-08-meter-file.png`) })
  await setCode(page, 'mic.useInput()')
  await page.keyboard.press('Control+Enter')
  await page.waitForTimeout(2000)
  const back = await micSnap(page)
  check(B, 'mic.useInput() goes back to the live input', back.source !== 'rehearsal.wav' && !/none|no input/.test(back.source), back.source)

  // --- persistence
  await setCode(page, '// persisted ' + B)
  await page.waitForTimeout(2300)
  await page.reload()
  await page.waitForFunction(() => window.__fungal && window.__fungal.cm)
  const kept = await page.evaluate(() => window.__fungal.cm.getValue())
  check(B, 'editor text restored after reload', kept === '// persisted ' + B, kept)

  // --- start without audio
  await page.click('#s-silent')
  await page.waitForTimeout(300)
  const silent = await micSnap(page)
  check(B, 'start without audio: mic all zero, no error', silent.level === 0 && silent.source === 'none' && (await errText(page)) === '', JSON.stringify(silent))


  // frame rate (software GL in headless: indicative only)
  const fps = await page.evaluate(() => new Promise(r => { let n = 0; const t0 = performance.now(); const f = () => { n++; if (performance.now() - t0 < 2000) requestAnimationFrame(f); else r(n / 2) }; requestAnimationFrame(f) }))
  console.log(`[${B}] rAF rate with the current code: ${fps.toFixed(1)} fps (headless, software GL)`)

  // --- input choice: Scarlett preselected, unavailable device falls back, remembered choice
  const ctxS = await browser.newContext({ viewport: { width: 1280, height: 720 } })
  await ctxS.addInitScript(() => {
    const md = navigator.mediaDevices
    const enumerate = md.enumerateDevices.bind(md)
    md.enumerateDevices = async () => {
      const list = await enumerate()
      if (!list.some(d => d.label)) return list
      return [...list, { deviceId: 'scarlett-id', groupId: 'g', kind: 'audioinput', label: 'Focusrite USB (Scarlett 2i2 4th Gen)', toJSON () { return this } }]
    }
  })
  const ps = await ctxS.newPage()
  await ps.goto(url)
  await ps.waitForFunction(() => /found|named/.test(document.getElementById('s-status').textContent), null, { timeout: 15000 }).catch(() => {})
  const pre = await ps.evaluate(() => ({ sel: document.getElementById('s-input').selectedOptions[0].textContent, status: document.getElementById('s-status').textContent }))
  check(B, 'Scarlett preselected', /Scarlett/.test(pre.sel) && /Scarlett found/.test(pre.status), JSON.stringify(pre))
  await ps.click('#s-go')
  await ps.waitForTimeout(2500)
  const fb = await ps.evaluate(() => ({ src: window.mic.source, err: document.getElementById('err').textContent }))
  check(B, 'unavailable input falls back to the default and says so', !/none|no input|starting/.test(fb.src) && /not available/.test(fb.err), JSON.stringify(fb))
  // Firefox sample-rate mismatch: first createMediaStreamSource throws NotSupportedError
  await ps.evaluate(() => {
    const orig = AudioContext.prototype.createMediaStreamSource
    let n = 0
    window.__rates = []
    AudioContext.prototype.createMediaStreamSource = function (s) {
      window.__rates.push(this.sampleRate)
      if (n++ === 0) throw new DOMException('Connecting AudioNodes from AudioContexts with different sample-rate is currently not supported.', 'NotSupportedError')
      return orig.call(this, s)
    }
  })
  await ps.evaluate(() => window.mic.useInput(''))
  await ps.waitForTimeout(2000)
  const rr = await ps.evaluate(() => ({ rates: window.__rates, src: window.mic.source, err: document.getElementById('err').textContent, lvl: window.mic.level }))
  check(B, 'NotSupportedError: retried with a new AudioContext', rr.rates.length === 2 && !/no input/.test(rr.src), JSON.stringify(rr))
  await ps.evaluate(() => {
    AudioContext.prototype.createMediaStreamSource = function () { throw new DOMException('different sample-rate', 'NotSupportedError') }
  })
  await ps.evaluate(() => window.mic.useInput(''))
  await ps.waitForTimeout(2000)
  const rf = await ps.evaluate(() => ({ src: window.mic.source, err: document.getElementById('err').textContent }))
  check(B, 'NotSupportedError twice: shown in the error line', /NotSupportedError/.test(rf.err) && rf.src === 'no input', JSON.stringify(rf))
  await ctxS.close()

  const ctxR = await browser.newContext({ viewport: { width: 1280, height: 720 } })
  const pr = await ctxR.newPage()
  await pr.goto(url)
  await pr.waitForFunction(() => /found|named/.test(document.getElementById('s-status').textContent), null, { timeout: 15000 }).catch(() => {})
  const opts = await pr.evaluate(() => [...document.querySelectorAll('#s-input option')].map(o => o.value))
  if (opts.length > 2) {
    await pr.selectOption('#s-input', opts[2])
    await pr.click('#s-go')
    await pr.waitForTimeout(1500)
    await pr.reload()
    await pr.waitForFunction(() => /found|named/.test(document.getElementById('s-status').textContent), null, { timeout: 15000 }).catch(() => {})
    const again = await pr.evaluate(() => document.getElementById('s-input').value)
    check(B, 'chosen input remembered after reload', again === opts[2], `${again} vs ${opts[2]}`)
  } else {
    console.log(`[${B}] only one named input: remembered-input check skipped`)
  }
  await ctxR.close()

  // --- 390 px
  const small = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1 })
  const sp = await small.newPage()
  await sp.goto(url)
  await sp.waitForFunction(() => window.__fungal && window.__fungal.cm)
  await sp.waitForTimeout(1200)
  const fresh = await sp.evaluate(() => window.__fungal.cm.getValue())
  check(B, 'empty storage starts with the key list and solid()', /Ctrl\+Enter/.test(fresh) && /solid\(0, 0, 0\)\.out\(\)/.test(fresh), fresh.slice(0, 30))
  await sp.screenshot({ path: path.join(SHOTS, `${B}-09-390-start.png`) })
  await sp.click('#s-silent')
  await sp.evaluate(() => { window.__fungal.cm.setValue('osc(30, 0.05, 1.4).kaleid(5)\n  .out()\n// a long comment line that has to wrap on a narrow phone screen to stay readable'); window.__fungal.run('osc(30, 0.05, 1.4).kaleid(5).out()'); window.__fungal.run('nope()') })
  await sp.waitForTimeout(500)
  const layout = await sp.evaluate(() => {
    const r = id => { const b = document.getElementById(id).getBoundingClientRect(); return [Math.round(b.left), Math.round(b.top), Math.round(b.right), Math.round(b.bottom)] }
    return { err: r('err'), meter: r('meter'), sw: document.documentElement.scrollWidth }
  })
  const overlap = !(layout.err[3] <= layout.meter[1] || layout.err[2] <= layout.meter[0])
  check(B, '390 px: error line and meter do not overlap, no horizontal scroll', !overlap && layout.sw <= 390, JSON.stringify(layout))
  await sp.screenshot({ path: path.join(SHOTS, `${B}-10-390-editor.png`) })
  await small.close()

  const late = consoleMsgs.filter(m => !/^warning: ERROR JSHandle|Error during tick|late boom|rejected boom|draw boom|undefinedInUpdate|nope|shader|scene 9|notDefinedAnywhere|ot is not|\.ot|SyntaxError|missing \)|mic replaces|404|fullscreen/i.test(m))
  check(B, 'no unexpected console errors during the run', late.length === 0, late.slice(0, 6).join(' | '))
  await browser.close()
}

const { child, url } = await startServer()
console.log('server at', url)
try {
  await serverChecks(url)
  const chromeExe = path.join(process.env.LOCALAPPDATA, 'ms-playwright', 'chromium-1243', 'chrome-win64', 'chrome.exe')
  if (which === 'all' || which === 'chromium') {
    await runBrowser('chromium', chromium, {
      executablePath: chromeExe,
      args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream', '--autoplay-policy=no-user-gesture-required']
    }).catch(e => check('chromium', 'run completed', false, e.stack))
  }
  if (which === 'all' || which === 'firefox') {
    await runBrowser('firefox', firefox, {
      firefoxUserPrefs: {
        'media.navigator.streams.fake': true,
        'media.navigator.permission.disabled': true,
        'media.autoplay.default': 0,
        'media.autoplay.block-webaudio': false,
        'webgl.force-enabled': true
      }
    }).catch(e => check('firefox', 'run completed', false, e.stack))
  }
} finally {
  child.kill()
}
const failed = results.filter(r => !r.ok)
console.log(`\n${results.length - failed.length}/${results.length} passed`)
if (failed.length) { console.log('failed:'); failed.forEach(f => console.log(`  [${f.browser}] ${f.name}  ${f.detail}`)) }
process.exit(failed.length ? 1 : 0)
