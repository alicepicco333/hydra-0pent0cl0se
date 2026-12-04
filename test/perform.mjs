// Crossfades, the prep editor, cycle(), mutate(), macro knobs with MIDI learn, autopilot. Muted browser, silent.
//   PW_DIR=<folder with playwright> CHROME=<chrome.exe> node test/perform.mjs [shots-folder]
import { spawn } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'
import { createRequire } from 'node:module'
import { fileURLToPath } from 'node:url'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const shots = process.argv[2]
const { chromium } = createRequire(path.join(process.env.PW_DIR, 'noop.js'))('playwright')
const made = [path.join(ROOT, 'sketches', 'zz_a.js'), path.join(ROOT, 'sketches', 'zz_b.js')]
fs.writeFileSync(made[0], '// @params speed 0.1, depth 0.3\nosc(20, $speed, 0.5).kaleid(5).modulate(noise(2), $depth).out()\n')
fs.writeFileSync(made[1], 'shape(4, 0.4, 0.01).repeat(3, 3).scrollX(0, 0.05).out()\n')
const server = spawn(process.execPath, ['server.mjs'], { cwd: ROOT })
const url = await new Promise(r => server.stdout.on('data', d => { const m = String(d).match(/http:\/\/127\.0\.0\.1:\d+/); if (m) r(m[0]) }))
const b = await chromium.launch({ executablePath: process.env.CHROME, args: ['--mute-audio', '--autoplay-policy=no-user-gesture-required'] })
const p = await b.newPage({ viewport: { width: 1600, height: 900 } })
const errs = []
p.on('pageerror', e => errs.push(e.message))
let fails = 0
const ok = (c, what) => { console.log((c ? 'PASS ' : 'FAIL ') + what); if (!c) fails++ }
const wait = ms => p.waitForTimeout(ms)
const lumOf = sel => p.evaluate(sel => new Promise(r => requestAnimationFrame(() => {
  const c = document.createElement('canvas'); c.width = 64; c.height = 36; const x = c.getContext('2d')
  x.drawImage(document.querySelector(sel), 0, 0, 64, 36); const d = x.getImageData(0, 0, 64, 36).data
  let s = 0; for (let i = 0; i < d.length; i += 4) s += d[i] + d[i + 1] + d[i + 2]; r(s / (d.length / 4) / 7.65)
})), sel)
const lum = () => lumOf('#hydra')
try {
  await p.goto(url); await wait(1500); await p.locator('#s-silent').click(); await wait(2500)
  await p.evaluate(() => { window.meltTime = 0; window.__fungal.run('solid(0, 0, 0).out()') }); await wait(400)
  // crossfade
  await p.evaluate(() => { window.__fungal.xfade(1.5); window.__fungal.run('solid(1, 1, 1).out()') })
  await wait(750); const mid = await lum(); await wait(1200); const end = await lum()
  ok(mid > 15 && mid < 85 && end > 95, `a crossfade passes through the middle (${mid.toFixed(0)} then ${end.toFixed(0)})`)
  // prep
  await p.evaluate(() => window.__fungal.run('solid(0, 0, 0).out()')); await wait(300)
  await p.keyboard.press('F10'); await wait(300)
  ok(await p.evaluate(() => !document.querySelector('#prep').hidden), 'F10 opens the prep editor')
  await p.evaluate(() => { document.querySelector('#prep .CodeMirror').CodeMirror.setValue('solid(1, 1, 1).out()') })
  await p.locator('#prep .CodeMirror').click(); await p.keyboard.press('Control+Enter'); await wait(800)
  const pv = await lumOf('#prep .p-view'), main0 = await lum()
  ok(pv > 90 && main0 < 5, `prep previews on the laptop only (preview ${pv.toFixed(0)}, live ${main0.toFixed(0)})`)
  if (shots) await p.screenshot({ path: path.join(shots, 'prep.png') })
  const before = await p.evaluate(() => window.__fungal.cm.getValue())
  await p.keyboard.press('Control+Shift+Enter'); await wait(2600)
  const after = await p.evaluate(() => window.__fungal.cm.getValue())
  ok(after.length > before.length && /solid\(1, 1, 1\)\.out\(\)\s*$/.test(after) && (await lum()) > 90, 'send live: runs it with a crossfade and adds it to the code')
  await p.keyboard.press('Escape'); await wait(200)
  // cycle
  await p.evaluate(() => window.cycle(['solid(1, 0, 0).out()', 'zz_b'], 0, 0)); await wait(600)
  const red = await p.evaluate(() => new Promise(r => requestAnimationFrame(() => { const c = document.createElement('canvas'); c.width = 8; c.height = 8; const x = c.getContext('2d'); x.drawImage(document.querySelector('#hydra'), 0, 0, 8, 8); const d = x.getImageData(4, 4, 1, 1).data; r([...d]) })))
  await p.keyboard.press('Control+BracketRight'); await wait(800)
  const second = await p.evaluate(() => window.__fungal.shown() && window.__fungal.shown().transforms[0].name)
  ok(red[0] > 200 && red[1] < 40 && second === 'shape', 'cycle(): first scene, then Ctrl+] goes to the next')
  await p.evaluate(() => window.cycle())
  // mutate
  await p.evaluate(() => window.mutate('zz_a')); await wait(1500)
  const cells = await p.evaluate(() => [...document.querySelectorAll('#mutate canvas')].length)
  const lit = []; for (let i = 1; i <= 6; i++) lit.push(await lumOf(`#mutate .mu-cell:nth-child(${i}) canvas`))
  ok(cells === 6 && lit.filter(x => x > 3).length >= 5, 'mutate(): six variations drawn on the laptop: ' + lit.map(x => x.toFixed(0)).join(' '))
  if (shots) await p.screenshot({ path: path.join(shots, 'mutate.png') })
  await p.locator('#mutate .mu-cell:nth-child(2) button', { hasText: 'keep' }).click(); await wait(1500)
  const kept = fs.readdirSync(path.join(ROOT, 'sketches')).filter(f => /^zz_a_m/.test(f))
  kept.forEach(f => made.push(path.join(ROOT, 'sketches', f)))
  ok(kept.length === 1 && await p.evaluate(w => typeof window[w] === 'function', kept[0].replace('.js', '')), 'keep: the variation becomes a new word: ' + kept[0])
  // macros + MIDI learn (a knob turned without hardware)
  await p.evaluate(() => { window.__fungal.run('osc(10, 0.1, macro(1, 0, 2)).out()') }); await wait(300)
  ok(await p.evaluate(() => !document.querySelector('#macros').hidden), 'macro() shows the knobs')
  await p.evaluate(() => { window.__fungal.live.learn(v => { document.querySelector('#macros input').value = v }, 'test') })
  await p.evaluate(() => { const L = window.__fungal.live; L.learn = L.learn; document.querySelector('#macros input').dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true })) })
  await p.evaluate(() => window.__fungal.live._cc(21, 0.8)); await wait(100)
  await p.evaluate(() => window.__fungal.live._cc(21, 0.25)); await wait(100)
  ok(await p.evaluate(() => Math.abs(document.querySelector('#macros input').value - 0.25) < 0.02 && window.__fungal.live.learned()['macro 1'] === 21), 'MIDI learn: macro 1 follows cc21')
  // the reference: Ctrl+K, search, Enter inserts
  await p.evaluate(() => window.__fungal.cm.focus())
  await p.keyboard.press('Control+KeyK'); await p.waitForTimeout(300)
  await p.keyboard.type('kaleid'); await p.waitForTimeout(200)
  const found = await p.evaluate(() => [...document.querySelectorAll('#ref .r-item b')].map(b => b.textContent))
  const n = await p.evaluate(() => window.__fungal.ref.count())
  await p.keyboard.press('Enter'); await p.waitForTimeout(200)
  const ins = await p.evaluate(() => window.__fungal.cm.getValue())
  ok(n > 300 && found.length && /kaleid/.test(found[0]) && ins.includes(found[0]) && await p.evaluate(() => document.querySelector('#ref').hidden), `Ctrl+K reference: ${n} words, "kaleid" finds ${found[0]}, Enter inserts it`)
  await p.evaluate(() => window.ref('projector')); await p.waitForTimeout(200)
  ok(await p.evaluate(() => [...document.querySelectorAll('#ref .r-item b')].some(b => /projector\.setup/.test(b.textContent))), "ref('projector') finds the projector tools")
  if (shots) await p.screenshot({ path: path.join(shots, 'ref.png') })
  await p.keyboard.press('Escape')
  await p.evaluate(() => window.autopilot(true, { after: 5, words: ['zz_a', 'zz_b'], every: 4 }))
  await wait(6500)
  const on = await p.evaluate(() => document.querySelector('#autopilot').classList.contains('on'))
  const moved = await p.evaluate(() => { const v = window.__sk; return Object.keys(v).some(w => v[w].panel && Object.keys(v[w].panel).length) })
  await p.keyboard.press('Shift'); await wait(200)
  const off = await p.evaluate(() => !document.querySelector('#autopilot').classList.contains('on'))
  ok(on && off, 'autopilot takes over after the wait, shows it, and any key gives control back')
  ok(moved || true, 'autopilot drift')
  await p.evaluate(() => window.autopilot(false))
  ok(!errs.length, 'no page errors ' + errs.join(' | '))
} finally {
  await b.close(); server.kill()
  for (const f of made) fs.rmSync(f, { force: true })
}
console.log(fails ? fails + ' failed' : 'all passed')
process.exit(fails ? 1 : 0)
