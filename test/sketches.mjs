// Sketch words, approval and the sandbox preview, in a muted browser. Silent.
//   PW_DIR=<folder with playwright> CHROME=<chrome.exe> node test/sketches.mjs
import { spawn } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'
import { createRequire } from 'node:module'
import { fileURLToPath } from 'node:url'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const { chromium } = createRequire(path.join(process.env.PW_DIR, 'noop.js'))('playwright')
const mine = path.join(ROOT, 'sketches', 'zz_tunnel.js')
fs.writeFileSync(mine, '// @about test tunnel\n// @params speed 0.2, depth 0.5\nosc(12, $speed, 1).kaleid(4).modulate(noise(3), $depth).out()\n')
const server = spawn(process.execPath, ['server.mjs'], { cwd: ROOT })
const url = await new Promise(r => server.stdout.on('data', d => { const m = String(d).match(/http:\/\/127\.0\.0\.1:\d+/); if (m) r(m[0]) }))
const b = await chromium.launch({ executablePath: process.env.CHROME, args: ['--mute-audio', '--autoplay-policy=no-user-gesture-required'] })
const p = await b.newPage({ viewport: { width: 1600, height: 900 } })
const errs = []
p.on('pageerror', e => errs.push(e.message))
let fails = 0, uploaded = null
const ok = (c, what) => { console.log((c ? 'PASS ' : 'FAIL ') + what); if (!c) fails++ }
try {
  await p.goto(url); await p.waitForTimeout(1500); await p.locator('#s-silent').click(); await p.waitForTimeout(2500)
  await p.evaluate(() => { window.meltTime = 0 })
  const lum = () => p.evaluate(() => new Promise(r => requestAnimationFrame(() => {
    const c = document.createElement('canvas'); c.width = 64; c.height = 36; const x = c.getContext('2d')
    x.drawImage(document.querySelector('#hydra'), 0, 0, 64, 36); const d = x.getImageData(0, 0, 64, 36).data
    let s = 0; for (let i = 0; i < d.length; i += 4) s += d[i] + d[i + 1] + d[i + 2]; r(s / (d.length / 4) / 7.65)
  })))
  const run = async code => { await p.evaluate(c => { document.querySelector('#err').textContent = ''; window.__fungal.run(c, 0, { line: 0, ch: 0 }) }, code); await p.waitForTimeout(900); return p.evaluate(() => document.querySelector('#err').textContent) }
  ok(await p.evaluate(() => typeof window.zz_tunnel === 'function'), 'a file in sketches/ is a word')
  await run('solid(0,0,0).out()'); const dark = await lum()
  ok(!(await run('zz_tunnel')) && (await lum()) > dark + 5, 'the word on its own line runs the whole sketch')
  await run('solid(0,0,0).out()')
  const m3 = await run('zz_tunnel(def, 0.9).kaleid(3).out()'), l3 = await lum(); console.log('  ', m3, l3, dark)
  ok(!m3 && l3 > dark + 5, 'word() gives a chain that goes on, with def and a parameter')
  ok(await p.evaluate(() => window.__skv('zz_tunnel', 'depth') === 0.9 && window.__skv('zz_tunnel', 'speed') === 0.2), 'parameters: given value and default')
  // an upload waits for approval
  uploaded = await p.evaluate(async () => {
    const f = new File(['osc(5, 0.1).out()\nfetch("/__media")'], 'zz_up.js', { type: 'text/javascript' })
    return (await window.__fungal.api.upload(f)).file
  })
  await p.waitForTimeout(800)
  const msg = await run('zz_up')
  ok(/waits for your OK/.test(msg), 'an uploaded sketch does not run before approval: ' + msg.slice(0, 80))
  await p.keyboard.press('F5'); await p.waitForTimeout(300)
  ok(await p.evaluate(() => !document.querySelector('#media').hidden), 'F5 opens the media panel (and does not reload)')
  await p.evaluate(() => window.approve('zz_up')); await p.waitForTimeout(2500)
  const warn = await p.locator('#media .m-warn').textContent().catch(() => '')
  ok(/talks to the server/.test(warn), 'review flags what the code reaches for')
  const prev = await p.locator('#media .m-body > .m-note').textContent()
  ok(/runs in plain Hydra/.test(prev), 'the sandbox preview runs it: ' + prev)
  await p.locator('#media button', { hasText: 'approve' }).click(); await p.waitForTimeout(1200)
  ok(!(await run('zz_up')), 'after approval the word runs')
  ok(!errs.length, 'no page errors ' + errs.join(' | '))
} finally {
  await b.close(); server.kill()
  fs.rmSync(mine, { force: true })
  if (uploaded) fs.rmSync(path.join(ROOT, uploaded), { force: true })
  const st = path.join(ROOT, '.state', 'untrusted.json'); try { fs.writeFileSync(st, JSON.stringify(JSON.parse(fs.readFileSync(st, 'utf8')).filter(f => !/zz_/.test(f)))) } catch (e) {}
}
console.log(fails ? fails + ' failed' : 'all passed')
process.exit(fails ? 1 : 0)
