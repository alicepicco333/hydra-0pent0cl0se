// Your own 3D models (tools/model2js.mjs, server.mjs, app/build.js): an .obj dropped on the page becomes models/<word>.js
// and a word that draws like the kit's models, with named settings; a broken file says where; a model file is read
// as data and never run; remove takes the .obj and the .js away. Muted browser, silent.
// Run from the project root: PW_DIR=<folder with node_modules/playwright> node test/models.mjs . [picture.png]
import { createRequire } from 'node:module'
import { spawn } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'
import { convert } from '../tools/model2js.mjs'
const flat = s => s.replace(/\s*\/\/[^\n]*/g, '').replace(/\s*\n\s*/g, ' ')   // a call written over lines, on one line without its notes
const { chromium } = createRequire(path.join(process.env.PW_DIR || path.resolve('.'), 'noop.js'))('playwright')

const [kit = '.', shot] = process.argv.slice(2)
const W = 'zz_ring', models = path.join(kit, 'models')
const clean = () => { for (const d of ['models', 'trash']) for (const n of fs.existsSync(path.join(kit, d)) ? fs.readdirSync(path.join(kit, d)) : []) if (/^zz_/.test(n)) fs.rmSync(path.join(kit, d, n), { force: true }) }
clean()
const server = spawn(process.execPath, ['server.mjs'], { cwd: kit })
const url = await new Promise(res => server.stdout.on('data', d => { const m = String(d).match(/http:\/\/127\.0\.0\.1:\d+/); if (m) res(m[0]) }))
const browser = await chromium.launch({ executablePath: process.env.CHROME || undefined, args: ['--mute-audio', '--autoplay-policy=no-user-gesture-required'] })
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } })
const errs = []
page.on('pageerror', e => errs.push(e.message))
let fails = 0
const check = (name, ok, info = '') => { console.log((ok ? 'PASS ' : 'FAIL ') + name + (info ? '  ' + info : '')); if (!ok) fails++ }
const wait = ms => page.waitForTimeout(ms)
const err = () => page.evaluate(() => document.getElementById('err').textContent)
const lit = () => page.evaluate(() => new Promise(r => requestAnimationFrame(() => {
  const c = document.createElement('canvas'); c.width = 64; c.height = 36; const x = c.getContext('2d')
  x.drawImage(document.getElementById('hydra'), 0, 0, 64, 36); const d = x.getImageData(0, 0, 64, 36).data
  let n = 0; for (let i = 0; i < d.length; i += 4) if (d[i] + d[i + 1] + d[i + 2] > 60) n++; r(n / (64 * 36))
})))
const upload = (name, text) => page.evaluate(([name, text]) => window.__fungal.api.upload(new File([text], name)).then(r => r, e => ({ error: e.message })), [name, text])
const uploadBytes = (name, file) => page.evaluate(([name, b64]) => window.__fungal.api.upload(new File([Uint8Array.from(atob(b64), c => c.charCodeAt(0))], name)).then(r => r, e => ({ error: e.message })), [name, fs.readFileSync(file).toString('base64')])
// the converter alone: the same ring as .obj, binary .stl (z up) and .glb (a node moves the stem) gives the same model
{
  const box = js => { const d = JSON.parse(js.slice(js.indexOf('model3d(') + 8, js.lastIndexOf(')'))); return [0, 1, 2].map(c => { const v = d.points.filter((_, i) => i % 3 === c); return Math.min(...v).toFixed(2) + '..' + Math.max(...v).toFixed(2) }).join(' ') }
  const got = ['ring.obj', 'ring.stl', 'ring.glb'].map(f => { const r = convert(fs.readFileSync(path.join(kit, 'test/fixtures', f)), { word: 'ring', from: f }); return r.info.triangles + ' ' + box(r.js) })
  check('.obj, .stl and .glb give the same model', got.every(g => g === got[0]), got.join(' | '))
  const ascii = convert(Buffer.from(["solid t", "facet normal 0 0 1", "outer loop", "vertex 0 0 0", "vertex 1 0 0", "vertex 0 0 1", "endloop", "endfacet", "endsolid t"].join(String.fromCharCode(10))), { from: "t.stl" })
  check('a text .stl is read too', ascii.info.triangles === 1)
  let msg = ''
  try { convert(Buffer.from('{"asset":{"version":"2.0"},"extensionsRequired":["KHR_draco_mesh_compression"]}'), { from: 'x.gltf' }) } catch (e) { msg = e.message }
  check('a compressed glTF says so', /without compression/.test(msg), msg)
}
try {
  await page.goto(url); await wait(1200)
  await page.locator('#s-silent').click(); await wait(1500)
  await page.evaluate(() => { window.meltTime = 0 })
  const r = await upload(W + '.obj', fs.readFileSync(path.join(kit, 'test/fixtures/ring.obj'), 'utf8'))
  check('an .obj is turned into a model', r.word === W && r.model && r.model.triangles === 1452 && r.model.parts === 2, JSON.stringify(r))
  const js = fs.readFileSync(path.join(models, W + '.js'), 'utf8')
  check(`models/${W}.js is written, data in a model3d() call`, /^\/\/ zz_ring: a 3D look made from zz_ring\.obj/.test(js) && js.includes('model3d({'))
  await page.waitForFunction(w => typeof window[w] === 'function', W, { timeout: 5000 }).catch(() => {})
  check('it is a word', await page.evaluate(w => typeof window[w] === 'function', W))
  await page.evaluate(w => window.__fungal.run(`${w}({ spin: 0, tilt: 0.3, distance: 3 }).out()`), W); await wait(2500)
  const seen = await lit()
  if (shot) await page.locator('#hydra').screenshot({ path: shot })
  check('it draws, with named settings', seen > 0.03 && !(await err()), 'lit ' + seen.toFixed(3) + ' ' + await err())
  await page.evaluate(w => window.__fungal.run(`${w}(0.5, 0.7).halftone().out()`), W); await wait(1200)
  check('the old way and effects work on it', !(await err()), await err())
  const call = await page.evaluate(w => window.__fungal.named.call(w, [], false), W)
  check('Tab writes its settings by name', /^zz_ring\(\{ spread: 0, skin: 0, spin: 0\.15, tilt: 0\.18, distance: 3\.2, x: 0, y: 0, scale: 1, material: 'own', color: 'own', light: 0\.5, fog: 0, react: 0\.5, listen: 'bass', polygons: (\d+|'all'), cut: false \}\)$/.test(flat(call)), call)
  const media = await page.evaluate(() => fetch('/__media').then(r => r.json()))
  const row = media.model.find(m => m.word === W)
  check('the media list shows it', row && /1452 triangles in 2 parts/.test(row.info), JSON.stringify(row))
  const st = await uploadBytes('zz_print.stl', path.join(kit, 'test/fixtures/ring.stl'))
  const gl = await uploadBytes('zz_scene.glb', path.join(kit, 'test/fixtures/ring.glb'))
  check('.stl and .glb dropped on the page become models', st.model && st.model.triangles === 1452 && gl.model && gl.model.parts === 2, JSON.stringify([st.model || st.error, gl.model || gl.error]))
  await page.waitForFunction(() => typeof window.zz_scene === 'function', null, { timeout: 5000 }).catch(() => {})
  await page.evaluate(() => window.__fungal.run("zz_scene({ spin: 0, material: 'metal' }).out()")); await wait(2500)
  check('a .glb model draws', (await lit()) > 0.03 && !(await err()), await err())
  // a broken file: the line where reading stopped
  const bad = await upload('zz_bad.obj', 'v 0 0 0\nv 1 0 0\nv 0 1 0\nf 1 2 7\n')
  check('a broken .obj says the line', /line 4/.test(bad.error || ''), bad.error)
  // a model file with code in it is read as data: it fails to read, nothing runs
  fs.writeFileSync(path.join(models, 'zz_evil.js'), '// zz_evil\n\nmodel3d({"points":[0,0,0],"parts":[]}); window.__evil = 1; (0)\n')
  await page.waitForFunction(() => typeof window.zz_evil === 'function', null, { timeout: 5000 }).catch(() => {})
  await page.evaluate(() => window.__fungal.run('zz_evil().out()')); await wait(1500)
  check('a model file is never run', await page.evaluate(() => window.__evil === undefined))
  // remove: the .obj and the .js go to trash/
  await page.evaluate(w => window.__fungal.api.post('/__remove', { file: `models/${w}.js` }), W); await wait(600)
  check('remove takes both files away', !fs.existsSync(path.join(models, W + '.js')) && !fs.existsSync(path.join(models, W + '.obj')))
  await page.waitForFunction(w => window[w] === undefined, W, { timeout: 3000 }).catch(() => {})
  check('and the word goes', await page.evaluate(w => window[w] === undefined, W))
  check('no page errors', errs.length === 0, errs.join(' | '))
} finally { await browser.close(); server.kill(); clean() }
console.log(fails ? `${fails} failed` : 'all passed')
process.exit(fails ? 1 : 0)
