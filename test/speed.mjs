// How long a look freezes the page the first time, and its frame time after that. Firefox, WITHOUT SOUND.
// PW_DIR=... node test/speed.mjs name,name
import { createRequire } from 'node:module'
import path from 'node:path'
import { spawn } from 'node:child_process'
const { firefox } = createRequire(path.join(process.env.PW_DIR || path.resolve('.'), 'noop.js'))('playwright')
const server = spawn(process.execPath, ['server.mjs'])
const url = await new Promise(r => server.stdout.on('data', d => { const m = String(d).match(/http:\/\/127\.0\.0\.1:\d+/); if (m) r(m[0]) }))
for (const n of process.argv[2].split(',')) {
  const browser = await firefox.launch({ firefoxUserPrefs: { 'media.volume_scale': '0.0' } })
  try {
    const page = await (await browser.newContext({ viewport: { width: 1280, height: 720 } })).newPage()
    page.setDefaultTimeout(60000)
    await page.goto(url); await page.waitForTimeout(1200); await page.locator('#s-silent').click()
    const r = await page.evaluate(async n => {
      window.limiter(false); window.res(1); window.meter(false); window.view('clean')
      const M = window.__fungal.matter, gl = M.regl._gl, px = new Uint8Array(4)
      const dbg = gl.getExtension('WEBGL_debug_renderer_info')
      const t0 = performance.now()
      window[n]().out()
      const frame = () => new Promise(requestAnimationFrame)
      await frame(); await frame(); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px)
      const first = performance.now() - t0
      await new Promise(r => setTimeout(r, 400))
      const t1 = performance.now(); for (let i = 0; i < 12; i++) { await frame(); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px) }
      return { first, ms: (performance.now() - t1) / 12, gpu: gl.getParameter(dbg ? dbg.UNMASKED_RENDERER_WEBGL : gl.RENDERER), err: document.getElementById('err').textContent.trim().slice(0, 400) }
    }, n)
    console.log(n.padEnd(10), 'first', Math.round(r.first) + ' ms', ' frame', r.ms.toFixed(1) + ' ms', r.err, r.gpu)
  } catch (e) { console.log(n, 'CRASH', e.message.split('\n')[0]) }
  await browser.close().catch(() => {})
}
server.kill()
