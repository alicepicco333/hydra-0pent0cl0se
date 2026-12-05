// The media panel (F5): pictures of sketches and images, search, Alt+1 to Alt+9. Muted browser, silent.
//   PW_DIR=<folder with playwright> CHROME=<chrome.exe> node test/media.mjs [picture.png]
import { spawn } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'
import { createRequire } from 'node:module'
import { fileURLToPath } from 'node:url'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const { chromium } = createRequire(path.join(process.env.PW_DIR, 'noop.js'))('playwright')
const made = [path.join(ROOT, 'sketches', 'aa_grey.js'), path.join(ROOT, 'sketches', 'aa_side.js'), path.join(ROOT, 'images', 'zz_dot.png')]
fs.writeFileSync(made[0], '// @about plain grey for the test\nsolid(0.5, 0.5, 0.5).out()\n')
fs.writeFileSync(made[1], 'speed = 3\nosc(4).out()\n')
fs.writeFileSync(made[2], Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAIAAACQd1PeAAAADElEQVR4nGP4z8AAAAMBAQDJ/pLvAAAAAElFTkSuQmCC', 'base64'))
const server = spawn(process.execPath, ['server.mjs'], { cwd: ROOT })
const url = await new Promise(r => server.stdout.on('data', d => { const m = String(d).match(/http:\/\/127\.0\.0\.1:\d+/); if (m) r(m[0]) }))
const b = await chromium.launch({ executablePath: process.env.CHROME, args: ['--mute-audio', '--autoplay-policy=no-user-gesture-required'] })
const p = await b.newPage({ viewport: { width: 1600, height: 900 } })
const errs = []
p.on('pageerror', e => errs.push(e.message))
let fails = 0
const ok = (c, what) => { console.log((c ? 'PASS ' : 'FAIL ') + what); if (!c) fails++ }
const wait = ms => p.waitForTimeout(ms)
try {
  await p.goto(url); await wait(1200); await p.locator('#s-silent').click(); await wait(2000)
  await p.evaluate(() => { window.meltTime = 0; window.fadeTime = 0; window.__fungal.run('solid(0, 0, 0).out()') })
  await p.keyboard.press('F5'); await wait(3500)
  const rows = await p.evaluate(() => [...document.querySelectorAll('#media .m-row')].map(r => ({ w: r.querySelector('.m-word').textContent, img: !!r.querySelector('.m-thumb img'), key: (r.querySelector('.m-key') || {}).textContent || '' })))
  const grey = rows.find(r => r.w === 'aa_grey'), side = rows.find(r => r.w === 'aa_side'), dot = rows.find(r => r.w === 'zz_dot()')
  ok(grey && grey.img && grey.key === '1', `a sketch gets a picture and key 1 (${JSON.stringify(grey)})`)
  ok(side && !side.img, 'a sketch that changes settings gets no picture (drawing it would change the set)')
  ok(await p.evaluate(() => window.speed) === 1, 'making the pictures changed nothing in the set (speed is still 1)')
  ok(dot && dot.img, 'an image gets a picture')
  const pix = await p.evaluate(() => new Promise(r => { const i = [...document.querySelectorAll('#media .m-row')].find(r => r.querySelector('.m-word').textContent === 'aa_grey').querySelector('img'); const c = document.createElement('canvas'); c.width = c.height = 4; const x = c.getContext('2d'); x.drawImage(i, 0, 0, 4, 4); r(x.getImageData(1, 1, 1, 1).data[0]) }))
  ok(pix > 100 && pix < 160, `the picture shows the sketch (grey ${pix})`)
  if (process.argv[2]) await p.locator('#media').screenshot({ path: process.argv[2] })
  await p.locator('#media .m-search').fill('plain grey'); await wait(200)
  const found = await p.evaluate(() => [...document.querySelectorAll('#media .m-row .m-word')].map(w => w.textContent))
  ok(found.length === 1 && found[0] === 'aa_grey', `search finds by what a sketch is about (${found})`)
  await p.locator('#media .m-search').press('Enter'); await wait(800)
  const runs = await p.evaluate(() => window.__fungal.recover.session().runs)
  ok(runs[runs.length - 1] === 'play("aa_grey")', 'Enter in the search runs the first sketch found, and the run is kept')
  await p.locator('#media .m-search').fill(''); await p.keyboard.press('F5'); await wait(200)
  await p.evaluate(() => window.__fungal.run('solid(0, 0, 0).out()')); await wait(400)
  await p.keyboard.down('Alt'); await p.keyboard.press('Digit1'); await p.keyboard.up('Alt'); await wait(1000)
  const g = await p.evaluate(() => new Promise(r => requestAnimationFrame(() => { const c = document.createElement('canvas'); c.width = c.height = 4; const x = c.getContext('2d'); x.drawImage(document.querySelector('#hydra'), 0, 0, 4, 4); r(x.getImageData(1, 1, 1, 1).data[0]) })))
  ok(g > 100 && g < 160, `Alt+1 runs the first sketch (grey ${g})`)
  ok(errs.length === 0, 'no page errors' + (errs.length ? ': ' + errs.join(' | ') : ''))
} finally { await b.close(); server.kill(); for (const f of made) fs.rmSync(f, { force: true }) }
console.log(fails ? `${fails} failed` : 'all passed')
process.exit(fails ? 1 : 0)
