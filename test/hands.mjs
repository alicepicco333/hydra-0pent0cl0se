// Hands (app/hands.js): the MediaPipe files are served and pass the fingerprints; hands() starts with Chrome's fake
// camera (a test picture, no hands), the tracker runs, hand.cam works in src(), hands.show() shows the corner,
// hands(false) stops the camera; the numbers from hand points made up here (open, fist, pinch, left/right).
// Muted, silent. Run from the project root: PW_DIR=<folder with node_modules/playwright> node test/hands.mjs .
import { createRequire } from 'node:module'
import { spawn } from 'node:child_process'
import path from 'node:path'
import os from 'node:os'
import fs from 'node:fs'
import { spawnSync } from 'node:child_process'
const { chromium } = createRequire(path.join(process.env.PW_DIR || path.resolve('.'), 'noop.js'))('playwright')

const [kit = '.'] = process.argv.slice(2)
const server = spawn(process.execPath, ['server.mjs'], { cwd: kit })
const url = await new Promise(res => server.stdout.on('data', d => { const m = String(d).match(/http:\/\/127\.0\.0\.1:\d+/); if (m) res(m[0]) }))
// the camera: a short test picture made with ffmpeg (Chrome's own fake camera gives 2 x 2 pixels here); without ffmpeg, Chrome's
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), '0pent0cl0se-cam-')), y4m = path.join(tmp, 'cam.y4m')
const made = spawnSync('ffmpeg', ['-v', 'error', '-f', 'lavfi', '-i', 'testsrc=size=320x240:rate=15', '-t', '2', '-pix_fmt', 'yuv420p', y4m]).status === 0
const browser = await chromium.launch({ executablePath: process.env.CHROME || undefined, args: ['--mute-audio', '--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream', ...(made ? ['--use-file-for-fake-video-capture=' + y4m] : [])] })
const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 }, permissions: ['camera'] })
const page = await ctx.newPage()
const errs = [], csp = []
page.on('pageerror', e => errs.push(e.message))
page.on('console', m => { if (/Content Security Policy|Refused to/.test(m.text())) csp.push(m.text()) })
let fails = 0
const check = (name, ok, info = '') => { console.log((ok ? 'PASS ' : 'FAIL ') + name + (info ? '  ' + info : '')); if (!ok) fails++ }
const wait = ms => page.waitForTimeout(ms)
const err = () => page.evaluate(() => document.getElementById('err').textContent)
try {
  // the files: served with the right type, and the server's fingerprint check lets them through
  for (const [f, type] of [['vision_bundle.mjs', 'javascript'], ['vision_wasm_internal.js', 'javascript'], ['vision_wasm_internal.wasm', 'application/wasm'], ['hand_landmarker.task', 'octet-stream']]) {
    const r = await fetch(`${url}/vendor/mediapipe/${f}`, { headers: { host: new URL(url).host } })
    check(`${f} is served`, r.ok && (r.headers.get('content-type') || '').includes(type), `${r.status} ${r.headers.get('content-type')}`)
  }
  await page.goto(url); await wait(1200)
  await page.locator('#s-silent').click(); await wait(1500)

  // the numbers, from made-up points: wrist low in the middle, the hand pointing up
  const nums = await page.evaluate(() => {
    const H = window.__fungal.hands
    const P = (x, y) => ({ x, y, z: 0 })
    const base = () => { const p = Array.from({ length: 21 }, () => P(0.5, 0.6)); p[0] = P(0.5, 0.8); p[5] = P(0.45, 0.6); p[9] = P(0.5, 0.6); p[13] = P(0.55, 0.6); p[17] = P(0.6, 0.62); return p }
    const open = base(); open[4] = P(0.3, 0.55); open[8] = P(0.44, 0.32); open[12] = P(0.5, 0.3); open[16] = P(0.56, 0.32); open[20] = P(0.63, 0.38)
    const fist = base(); fist[4] = P(0.47, 0.64); fist[8] = P(0.46, 0.66); fist[12] = P(0.5, 0.66); fist[16] = P(0.54, 0.66); fist[20] = P(0.58, 0.67)
    const pinch = base(); pinch[4] = P(0.42, 0.45); pinch[8] = P(0.42, 0.45); pinch[12] = P(0.5, 0.3); pinch[16] = P(0.56, 0.32); pinch[20] = P(0.63, 0.38)
    const left = open.map(p => P(p.x + 0.3, p.y))                     // on the camera's right = your left
    return { open: H.read(open), fist: H.read(fist), pinch: H.read(pinch), left: H.read(left),
      fed: (() => { for (let i = 0; i < 30; i++) H.feed({ landmarks: [left], handednesses: [[{ categoryName: 'Right' }]] }); return { x: window.hand.x, seen: window.hand.seen, lx: window.hand.left.seen, rx: window.hand.right.seen } })(),
      gone: (() => { for (let i = 0; i < 120; i++) H.feed({ landmarks: [] }); return { seen: window.hand.seen, x: window.hand.x } })() }
  })
  check('an open hand: open near 1', nums.open.open > 0.85, nums.open.open.toFixed(2))
  check('a fist: open near 0', nums.fist.open < 0.15, nums.fist.open.toFixed(2))
  check('a pinch: pinch 1, apart: near 0', nums.pinch.pinch > 0.95 && nums.open.pinch < 0.2, `${nums.pinch.pinch.toFixed(2)} ${nums.open.pinch.toFixed(2)}`)
  check('the hand pointing up: turn near 0', Math.abs(nums.open.turn) < 0.15, nums.open.turn.toFixed(2))
  check('x is mirrored: the camera\'s right is your left (minus)', nums.left.x < -0.4, nums.left.x.toFixed(2))
  check('MediaPipe "Right" is your left hand', nums.fed.lx > 0.9 && nums.fed.rx < 0.1, JSON.stringify(nums.fed))
  check('the numbers follow a hand', nums.fed.seen > 0.9 && nums.fed.x < -0.4, JSON.stringify(nums.fed))
  check('without a hand they glide back to rest', nums.gone.seen === 0 && Math.abs(nums.gone.x) < 0.01, JSON.stringify(nums.gone))

  // the real thing, with the fake camera
  const said = await page.evaluate(() => window.hands())
  check('hands() starts the camera and the tracker', /hands on/.test(said), said)
  await wait(6000)                     // the first frame sets the tracker up on the graphics card (a few seconds)
  const f = await page.evaluate(() => window.__fungal.hands.frames())
  check('the tracker runs on the camera picture', f > 10, `${f} frames, ${(await page.evaluate(() => window.__fungal.hands.cost())).toFixed(1)} ms each`)
  check('no hand in the test picture: hand.seen 0', await page.evaluate(() => window.hand.seen) === 0)
  await page.evaluate(() => window.__fungal.run('src(hand.cam).out()')); await wait(800)
  const lit = await page.evaluate(() => new Promise(r => requestAnimationFrame(() => {
    const c = document.createElement('canvas'); c.width = 32; c.height = 18; const x = c.getContext('2d')
    x.drawImage(document.getElementById('hydra'), 0, 0, 32, 18); const d = x.getImageData(0, 0, 32, 18).data; let s = 0
    for (let i = 0; i < d.length; i += 4) s += d[i] + d[i + 1] + d[i + 2]; r(s / (d.length / 4))
  })))
  if (!made) console.log('(no ffmpeg: the camera picture is not checked)')
  else check('src(hand.cam) shows the camera', !(await err()) && lit > 20, `${lit.toFixed(0)} ${await err()}`)
  await page.evaluate(() => window.hands.show())
  await wait(300)
  check('hands.show() shows the corner', await page.evaluate(() => { const p = document.getElementById('hands-panel'); return !!p && !p.hidden && p.getBoundingClientRect().width > 100 }))
  await page.evaluate(() => window.__fungal.run('gills({ size: () => hand.open, spin: () => hand.x }).out()')); await wait(600)
  check('the numbers work in a look', !(await err()), await err())
  // snippets
  await page.evaluate(() => { const cm = window.__fungal.cm; cm.setValue('gills({ size: hp })'); cm.focus(); cm.setCursor({ line: 0, ch: 16 }) })
  await page.keyboard.press('Tab'); await wait(100)
  const code = await page.evaluate(() => window.__fungal.cm.getValue())
  check('hp + Tab -> () => hand.pinch', code === 'gills({ size: () => hand.pinch })', code)
  // off
  const off = await page.evaluate(() => { const r = window.hands(false); return r })
  await wait(300)
  check('hands(false) stops the camera', off === 'hands off' && await page.evaluate(() => !window.hands.isOn()))
  check('it is not started again after a reload once it is off', await page.evaluate(() => localStorage.getItem('0pent0cl0se.hands')) === null)
  check("MediaPipe's log lines stay out of the error line", !/\.cc:\d+\]/.test(await err()), await err())
  check('nothing against the security rules', csp.length === 0, csp.slice(0, 2).join(' | '))
  check('no page errors', errs.length === 0, errs.join(' | '))
} catch (e) { console.log('FAIL ' + (e.message || e)); fails++ }
await browser.close(); server.kill(); fs.rmSync(tmp, { recursive: true, force: true })
console.log(fails ? `${fails} failed` : 'all passed')
process.exit(fails ? 1 : 0)
