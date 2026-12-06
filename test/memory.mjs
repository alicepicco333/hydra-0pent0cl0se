// The memory check (app/memory.js): memory() reports; spare hidden outputs are given back; a video not shown for a
// minute is paused and plays again when shown; growth over half an hour is found, ups and downs are not.
// Muted browser, silent. Run from the project root: PW_DIR=<folder with node_modules/playwright> node test/memory.mjs .
import { createRequire } from 'node:module'
import { spawn } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'
const { chromium } = createRequire(path.join(process.env.PW_DIR || path.resolve('.'), 'noop.js'))('playwright')

const [kit = '.'] = process.argv.slice(2)
const clean = () => { for (const d of ['footage', 'trash']) for (const n of fs.existsSync(path.join(kit, d)) ? fs.readdirSync(path.join(kit, d)) : []) if (/^zz_/.test(n)) fs.rmSync(path.join(kit, d, n), { force: true }) }
clean()
const server = spawn(process.execPath, ['server.mjs'], { cwd: kit })
const url = await new Promise(res => server.stdout.on('data', d => { const m = String(d).match(/http:\/\/127\.0\.0\.1:\d+/); if (m) res(m[0]) }))
const browser = await chromium.launch({ executablePath: process.env.CHROME || undefined, args: ['--mute-audio', '--autoplay-policy=no-user-gesture-required', '--enable-precise-memory-info'] })
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } })
const errs = []
page.on('pageerror', e => errs.push(e.message))
let fails = 0
const check = (name, ok, info = '') => { console.log((ok ? 'PASS ' : 'FAIL ') + name + (info ? '  ' + info : '')); if (!ok) fails++ }
const wait = ms => page.waitForTimeout(ms)
const run = c => page.evaluate(c => window.__fungal.run(c), c)
try {
  await page.goto(url); await wait(1200)
  await page.locator('#s-silent').click(); await wait(1500)
  await page.evaluate(() => { window.meltTime = 0; window.quant = 0 })
  const text = await page.evaluate(() => window.memory())
  check('memory() says what is in use', /browser memory\s+\d+ MB/.test(text) && /graphics card\s+\d+ images/.test(text), JSON.stringify(text.split('\n')[1]))
  // given back means given back: a 3D look shown and left, three times, ends where it started (textures too)
  const tex = () => page.evaluate(() => window.__fungal.hydra.regl.stats.textureCount)
  const base = await tex(), seen = []
  for (let k = 0; k < 3; k++) { await run('gills().out()'); await wait(1200); await run('solid(0, 0, 0).out()'); await wait(7000); seen.push(await tex()) }
  check('a 3D look given back frees its texture', seen.every(n => n === base), `${base} -> ${seen.join(', ')}`)
  // six cut images use six hidden outputs; when they are gone, all but two spare ones are given back
  await run('solid(0, 0, 0).layer(osc(10).cut(0.3)).layer(osc(20).cut(0.3, 0.5)).layer(noise(3).cut(0.3, -0.5)).layer(voronoi(5).cut(0.3, 0, 0.5)).layer(shape(4).cut(0.3, 0, -0.5)).layer(gradient().cut(0.2)).out()'); await wait(1500)
  const busy = await page.evaluate(() => window.__fungal.memory.sample())
  await run('solid(0, 0, 0).out()'); await wait(3600)
  const s = await page.evaluate(() => window.__fungal.memory.check())
  check('spare hidden outputs are given back, with their textures', busy.hidden >= 6 && s.spare === 2 && s.trimmed >= 4 && s.framebuffers < busy.framebuffers && s.textures <= busy.textures - 8, `in use ${busy.hidden}, then spare ${s.spare}, trimmed ${s.trimmed}, framebuffers ${busy.framebuffers} -> ${s.framebuffers}, textures ${busy.textures} -> ${s.textures}`)
  // a video: a two-second test pattern (test/fixtures/clip.webm), added like a dropped file
  const up = await page.evaluate(b64 => window.__fungal.api.upload(new File([Uint8Array.from(atob(b64), c => c.charCodeAt(0))], 'zz_clip.webm')).then(r => r.word, e => e.message), fs.readFileSync(path.join(kit, 'test/fixtures/clip.webm')).toString('base64'))
  await page.waitForFunction(() => typeof window.zz_clip === 'function', null, { timeout: 5000 }).catch(() => {})
  await run('zz_clip().out()'); await wait(1500)
  const playing = await page.evaluate(() => window.__fungal.memory.sample().playing)
  await run('solid(0, 0, 0).out()'); await wait(300)
  await page.evaluate(() => { for (const s of window.__fungal.hydra.s) s.__seen = s.__seen && performance.now() - 120000 })   // as if a minute had passed
  const after = await page.evaluate(() => window.__fungal.memory.check())
  check('a video not shown for a minute is paused', up === 'zz_clip' && playing === 1 && after.paused === 1 && after.rested === 1, `${up}: playing ${playing}, then paused ${after.paused}`)
  await run('zz_clip().out()'); await wait(800)
  check('it plays again when shown', await page.evaluate(() => window.__fungal.memory.sample().playing) === 1)
  // growth: steady rise is found; ups and downs, or a small rise, are not
  const g = await page.evaluate(() => {
    const m = window.__fungal.memory, mk = f => Array.from({ length: 30 }, (_, i) => ({ textures: f(i) }))
    return [m.growing('textures', 80, mk(i => 100 + i * 10)), m.growing('textures', 80, mk(i => 100 + (i % 2) * 150)), m.growing('textures', 80, mk(i => 100 + i))]
  })
  check('steady growth over half an hour is found, ups and downs are not', g[0] && !g[1] && !g[2], JSON.stringify(g))
  check('no page errors', errs.length === 0, errs.join(' | '))
} finally { await browser.close(); server.kill(); clean() }
console.log(fails ? `${fails} failed` : 'all passed')
process.exit(fails ? 1 : 0)
