// Coming back: the runs are kept, a reload offers "Resume the set", and a lost graphics context reloads and resumes.
// Muted browser with a fake microphone, silent.
//   PW_DIR=<folder with playwright> CHROME=<chrome.exe> node test/recover.mjs
import { spawn } from 'node:child_process'
import path from 'node:path'
import { createRequire } from 'node:module'
import { fileURLToPath } from 'node:url'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const { chromium } = createRequire(path.join(process.env.PW_DIR, 'noop.js'))('playwright')
const server = spawn(process.execPath, ['server.mjs'], { cwd: ROOT })
const url = await new Promise(r => server.stdout.on('data', d => { const m = String(d).match(/http:\/\/127\.0\.0\.1:\d+/); if (m) r(m[0]) }))
const b = await chromium.launch({ executablePath: process.env.CHROME, args: ['--mute-audio', '--autoplay-policy=no-user-gesture-required', '--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream'] })
const p = await b.newPage({ viewport: { width: 1400, height: 800 } })
const errs = []
p.on('pageerror', e => errs.push(e.message))
let fails = 0
const ok = (c, what) => { console.log((c ? 'PASS ' : 'FAIL ') + what); if (!c) fails++ }
const wait = ms => p.waitForTimeout(ms)
const pixel = () => p.evaluate(() => new Promise(r => requestAnimationFrame(() => {
  const c = document.createElement('canvas'); c.width = 8; c.height = 8; const x = c.getContext('2d')
  x.drawImage(document.querySelector('#hydra'), 0, 0, 8, 8); const d = x.getImageData(0, 0, 8, 8).data; r([d[0], d[1], d[2]])
})))
try {
  await p.goto(url); await wait(1200)
  await p.evaluate(() => localStorage.removeItem('0pent0cl0se.session'))
  await p.reload(); await wait(1200)
  ok(!(await p.$('#s-resume')), 'no resume button without a set to resume')
  await p.locator('#s-silent').click(); await wait(2000)
  await p.evaluate(() => { window.meltTime = 0; window.__fungal.run('solid(0, 0, 0).out()') })
  await p.evaluate(() => window.__fungal.run('solid(1, 1, 1).out(o1)\nrender(o1)')); await wait(500)
  await p.evaluate(() => window.__fungal.run('2 + 2'))
  const s = await p.evaluate(() => window.__fungal.recover.session())
  ok(s && s.runs.length === 2 && !s.runs.includes('2 + 2'), `runs that change the image are kept, others not (${s && s.runs.length})`)
  await p.reload(); await wait(1500)
  const label = await p.evaluate(() => { const e = document.querySelector('#s-resume'); return e && e.textContent })
  ok(/Resume the set \(2 runs/.test(label || ''), `the start screen offers to resume (${label})`)
  await p.locator('#s-resume').click(); await wait(2500)
  const w = await pixel()
  ok(w[0] > 200 && w[2] > 200, `resume brings the image back (white from o1: ${w})`)
  // the graphics card resets: the page reloads and resumes by itself
  await p.evaluate(() => window.__fungal.run('solid(0, 0, 1).out()\nrender(o0)')); await wait(400)
  await p.evaluate(() => document.querySelector('#hydra').getContext('webgl').getExtension('WEBGL_lose_context').loseContext())
  await wait(6000)
  const start = await p.evaluate(() => getComputedStyle(document.querySelector('#start')).display)
  const l = await pixel()
  ok(start === 'none' && l[2] > 200 && l[0] < 60, `after a lost graphics context it reloads and resumes by itself (start screen ${start}, colour ${l})`)
  ok(errs.length === 0, 'no page errors' + (errs.length ? ': ' + errs.join(' | ') : ''))
} finally { await b.close(); server.kill() }
console.log(fails ? `${fails} failed` : 'all passed')
process.exit(fails ? 1 : 0)
