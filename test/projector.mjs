// Projector windows (two side by side, edge blend, corner pin, masks, colour) and the playlist. Muted, silent:
// the playlist test uses a file of silence. System sound is not tested here: it needs a person to pick a screen.
//   PW_DIR=<folder with playwright> CHROME=<chrome.exe> node test/projector.mjs [shots-folder]
import { spawn } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'
import { createRequire } from 'node:module'
import { fileURLToPath } from 'node:url'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const shots = process.argv[2]
const { chromium } = createRequire(path.join(process.env.PW_DIR, 'noop.js'))('playwright')
// two seconds of silence, 16-bit mono 8 kHz
const wav = (n => { const b = Buffer.alloc(44 + n * 2); b.write('RIFF', 0); b.writeUInt32LE(36 + n * 2, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22); b.writeUInt32LE(8000, 24); b.writeUInt32LE(16000, 28); b.writeUInt16LE(2, 32); b.writeUInt16LE(16, 34); b.write('data', 36); b.writeUInt32LE(n * 2, 40); return b })(16000)
const made = ['zz_quiet_a.wav', 'zz_quiet_b.wav'].map(f => path.join(ROOT, 'sounds', f))
for (const f of made) fs.writeFileSync(f, wav)
const server = spawn(process.execPath, ['server.mjs'], { cwd: ROOT })
const url = await new Promise(r => server.stdout.on('data', d => { const m = String(d).match(/http:\/\/127\.0\.0\.1:\d+/); if (m) r(m[0]) }))
const b = await chromium.launch({ executablePath: process.env.CHROME, args: ['--mute-audio', '--autoplay-policy=no-user-gesture-required'] })
const ctx = await b.newContext({ viewport: { width: 1600, height: 900 } })
const p = await ctx.newPage()
const errs = []
p.on('pageerror', e => errs.push(e.message))
let fails = 0
const ok = (c, what) => { console.log((c ? 'PASS ' : 'FAIL ') + what); if (!c) fails++ }
try {
  await p.goto(url); await p.waitForTimeout(1500); await p.locator('#s-silent').click(); await p.waitForTimeout(2000)
  await p.evaluate(() => { window.meltTime = 0; window.__fungal.run('osc(30, 0.05, 1).kaleid(4).out()') })
  const pops = []
  ctx.on('page', q => { q.on('pageerror', e => errs.push('projector: ' + e.message)); pops.push(q) })
  await p.evaluate(() => window.projector(2)); await p.waitForTimeout(2500)
  ok(pops.length === 2, 'projector(2) opens two windows')
  const [w1, w2] = pops
  const info = q => q.evaluate(() => ({ left: document.getElementById('wall').style.left, width: document.getElementById('wall').style.width, bl: !document.getElementById('blend-l').hidden, br: !document.getElementById('blend-r').hidden, code: !document.getElementById('code').hidden, playing: !document.getElementById('v').paused }))
  const i1 = await info(w1), i2 = await info(w2)
  ok(i1.left === '0%' && parseFloat(i2.left) < 0 && i1.br && !i1.bl && i2.bl && !i2.br, `each window shows its slice, with a soft edge where they meet (${i1.width}, ${i2.left})`)
  ok(i1.playing && i2.playing, 'both play the stream')
  await p.evaluate(() => window.projector.setup(true)); await p.waitForTimeout(300)
  await w1.evaluate(() => { const h = document.querySelector('#handles button'); h.focus() })
  for (let k = 0; k < 5; k++) await w1.keyboard.press('Shift+ArrowRight')
  const tf = await w1.evaluate(() => document.getElementById('stage').style.transform)
  ok(/matrix3d/.test(tf) && !/^matrix3d\(1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1\)$/.test(tf.replace(/\s/g, '')), 'corner pin: moving a corner warps the picture')
  await w1.keyboard.down('Shift')
  for (const [x, y] of [[100, 100], [300, 120], [200, 300]]) await w1.mouse.click(x, y)
  await w1.keyboard.up('Shift')
  await w1.keyboard.press('Enter')
  ok(await w1.evaluate(() => document.querySelectorAll('#masks .m').length === 1), 'a mask from three Shift+clicks')
  if (shots) await w1.screenshot({ path: path.join(shots, 'projector-setup.png') })
  await w1.keyboard.press('KeyS')
  const look = await p.evaluate(() => window.projector.look({ brightness: 0.8, gamma: 1.2, red: 0.9 }, 2))
  const filt = await w2.evaluate(() => document.getElementById('stage').style.filter)
  ok(look.length === 1 && /brightness\(0\.8\)/.test(filt), 'projector.look() sets brightness and colour of one projector')
  const kept = await w1.evaluate(() => JSON.parse(localStorage.getItem('0pent0cl0se.projector.1')))
  ok(kept && kept.masks.length === 1 && kept.corners[0][0] > 0, 'settings are kept per projector')
  if (shots) { await w1.screenshot({ path: path.join(shots, 'projector-1.png') }); await w2.screenshot({ path: path.join(shots, 'projector-2.png') }) }
  await p.evaluate(() => { window.projector.reset(); window.projector(false) }); await p.waitForTimeout(500)
  ok(pops.every(q => q.isClosed()), 'projector(false) closes them')
  // playlist
  await p.waitForTimeout(500)
  const pl = await p.evaluate(() => window.playlist(['zz_quiet_a', 'zz_quiet_b'], { loop: false }))
  await p.waitForTimeout(800)
  const src1 = await p.evaluate(() => window.mic.source)
  await p.waitForTimeout(2600)
  const src2 = await p.evaluate(() => window.mic.source)
  ok(pl === 'zz_quiet_a > zz_quiet_b' && src1 === 'zz_quiet_a' && src2 === 'zz_quiet_b', `playlist plays the files one after the other (${src1} then ${src2})`)
  await p.evaluate(() => window.playlist.stop())
  ok(await p.evaluate(() => { const s = document.querySelector('#s-input'); return [...s.options].some(o => o.value === '__system') }), 'the input list offers system sound')
  ok(!errs.length, 'no page errors ' + errs.join(' | '))
} finally {
  await b.close(); server.kill()
  for (const f of made) fs.rmSync(f, { force: true })
}
console.log(fails ? fails + ' failed' : 'all passed')
process.exit(fails ? 1 : 0)
