// The long run: a bank of scenes for hours, silently, with the memory measured every minute. It fails if memory keeps
// growing (browser memory, images or framebuffers on the graphics card), if the page breaks, or if it stops drawing.
//   PW_DIR=<folder with node_modules/playwright> node test/soak.mjs . [minutes=180] [samples.csv]
// A muted browser on this computer; nothing is played aloud and nothing leaves the computer. It adds a model and a
// clip named zz_soak* and removes them at the end.
import { createRequire } from 'node:module'
import { spawn } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'
const { chromium } = createRequire(path.join(process.env.PW_DIR || path.resolve('.'), 'noop.js'))('playwright')

const [kit = '.', minArg = '180', csv] = process.argv.slice(2)
const MINUTES = Math.max(4, Number(minArg) || 180), SWITCH = 15000, WARMUP = 3
const clean = () => { for (const d of ['footage', 'models', 'trash']) for (const n of fs.existsSync(path.join(kit, d)) ? fs.readdirSync(path.join(kit, d)) : []) if (/^zz_soak/.test(n)) fs.rmSync(path.join(kit, d, n), { force: true }) }
clean()
fs.copyFileSync(path.join(kit, 'test/fixtures/ring.glb'), path.join(kit, 'models/zz_soak_ring.glb'))
fs.copyFileSync(path.join(kit, 'test/fixtures/clip.webm'), path.join(kit, 'footage/zz_soak_clip.webm'))
const server = spawn(process.execPath, ['server.mjs'], { cwd: kit })
const url = await new Promise(res => server.stdout.on('data', d => { const m = String(d).match(/http:\/\/127\.0\.0\.1:\d+/); if (m) res(m[0]) }))
const browser = await chromium.launch({ executablePath: process.env.CHROME || undefined, args: ['--mute-audio', '--autoplay-policy=no-user-gesture-required', '--enable-precise-memory-info'] })
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } })
const errs = []
page.on('pageerror', e => errs.push(e.message))
let fails = 0
const check = (name, ok, info = '') => { console.log((ok ? 'PASS ' : 'FAIL ') + name + (info ? '  ' + info : '')); if (!ok) fails++ }
const wait = ms => page.waitForTimeout(ms)
const BANK = [
  'drift', 'fold', 'line_grid', 'pulse_rings', 'scanline', 'static_field', 'tide_lines', 'twin_orbit',
  'gills({ count: 0.7, spin: 0.2 }).out()',
  "amanita({ material: 'glass', skin: 0.4 }).out()",
  "zz_soak_ring({ material: 'metal', spin: 0.3 }).modulate(noise(3), 0.05).out()",
  'swarm({ tilt: 0.8 }).kaleid(4).out()',
  "osc(10, 0.1).layer(heart({ cut: { size: 0.6, x: 0.4 } })).layer(zz_soak_ring({ cut: 0.4 })).out()",
  'noise(4).edge().out()',
  'zz_soak_clip().modulate(osc(8), 0.1).out()',
  'voronoi(6).add(zz_soak_clip(), 0.5).out(); render()',
  'net().blend(o0, 0.9).out()',
  'solid(0, 0, 0).out(o1); src(o1).out(); render(o0)'
]
const samples = []
try {
  await page.goto(url); await wait(1200)
  await page.locator('#s-silent').click(); await wait(2500)
  await page.evaluate(() => { window.meltTime = 1; window.quant = 0 })
  await page.waitForFunction(() => typeof window.zz_soak_ring === 'function' && typeof window.zz_soak_clip === 'function', null, { timeout: 20000 })
  const t0 = Date.now(), end = t0 + MINUTES * 60000
  let i = 0, nextSample = t0
  while (Date.now() < end) {
    await page.evaluate(c => window.__fungal.run(c), BANK[i++ % BANK.length])
    await wait(SWITCH)
    if (Date.now() >= nextSample) {
      nextSample += 60000
      const s = await page.evaluate(() => new Promise(r => { let n = 0; const t = performance.now(); const f = () => { n++; if (performance.now() - t < 1000) requestAnimationFrame(f); else r({ ...window.__fungal.memory.check(), fps: n }) }; requestAnimationFrame(f) }))
      s.minute = Math.round((Date.now() - t0) / 60000)
      samples.push(s)
      console.log(`min ${String(s.minute).padStart(3)}  heap ${s.heap} MB  textures ${s.textures}  framebuffers ${s.framebuffers}  buffers ${s.buffers}  hidden ${s.hidden}+${s.spare}  looks ${s.looks}  videos ${s.playing}/${s.paused}  fps ${s.fps}`)
      if (csv) fs.writeFileSync(csv, 'minute,heap,textures,framebuffers,buffers,hidden,spare,looks,playing,paused,fps\n' + samples.map(x => [x.minute, x.heap, x.textures, x.framebuffers, x.buffers, x.hidden, x.spare, x.looks, x.playing, x.paused, x.fps].join(',')).join('\n') + '\n')
    }
  }
  const after = samples.filter(s => s.minute >= WARMUP), third = Math.max(1, Math.floor(after.length / 3))
  const rise = k => Math.min(...after.slice(-third).map(s => s[k])) - Math.max(...after.slice(0, third).map(s => s[k]))
  for (const [k, max, unit] of [['heap', 150, ' MB'], ['textures', 60, ''], ['framebuffers', 30, '']]) {
    const r = rise(k)
    check(`${k} does not keep growing`, r < max, `${r > 0 ? '+' : ''}${r}${unit} from the first to the last third (limit ${max})`)
  }
  check('it keeps drawing', samples.every(s => s.fps > 5), 'lowest ' + Math.min(...samples.map(s => s.fps)) + ' fps')
  check('the page never broke', errs.length === 0, errs.slice(0, 3).join(' | '))
} finally { await browser.close(); server.kill(); clean() }
console.log(fails ? `${fails} failed` : `all passed (${MINUTES} minutes)`)
process.exit(fails ? 1 : 0)
