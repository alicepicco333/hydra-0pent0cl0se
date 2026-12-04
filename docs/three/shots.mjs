// Pictures for 0pent0cl0se-three-beamers.pdf, made from the real kit: the test cards, three() on the laptop and
// as the beamers show it (each third stretched back to a full image), and the mirrored-sides trick.
// Run from the project root: PW_DIR=<folder with node_modules/playwright> node docs/three/shots.mjs
import { createRequire } from 'node:module'
import { spawn } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'

const root = path.resolve('.')
const out = path.join(root, 'docs/three/img')
fs.mkdirSync(out, { recursive: true })
const { chromium } = createRequire(path.join(process.env.PW_DIR || root, 'noop.js'))('playwright')
const server = spawn(process.execPath, ['server.mjs'], { cwd: root })
const url = await new Promise((resolve, reject) => {
  const t = setTimeout(() => reject(new Error('server did not start')), 10000)
  server.stdout.on('data', d => { const m = String(d).match(/http:\/\/127\.0\.0\.1:\d+/); if (m) { clearTimeout(t); resolve(m[0]) } })
})
const browser = await chromium.launch({
  executablePath: process.env.CHROME || undefined,
  args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream', '--autoplay-policy=no-user-gesture-required']
})
const page = await (await browser.newContext({ viewport: { width: 1280, height: 720 } })).newPage()
const run = code => page.evaluate(c => window.__fungal.run(c, 0, { line: 0, ch: 0 }), code)
const save = (name, b64) => fs.writeFileSync(path.join(out, name), Buffer.from(b64, 'base64'))
// the image as it is, and recomposed in the page: 'beamers' = each third stretched to 16:9, side by side;
// 'flip' = the whole image three times, the side ones mirrored as a beamer's rear-projection setting does
async function shoot (name, how) {
  const png = (await page.screenshot({ type: 'png' })).toString('base64')
  const jpg = await page.evaluate(async ([b64, how]) => {
    const img = new Image(); img.src = 'data:image/png;base64,' + b64; await img.decode()
    const W = 640, H = 360, gap = 16
    const c = document.createElement('canvas')
    const g = c.getContext('2d')
    if (how === 'as is') { c.width = img.width; c.height = img.height; g.drawImage(img, 0, 0) } else {
      c.width = W * 3 + gap * 2; c.height = H
      g.fillStyle = '#D5D6DB'; g.fillRect(0, 0, c.width, c.height)
      for (let k = 0; k < 3; k++) {
        g.save()
        if (how === 'beamers') g.drawImage(img, k * img.width / 3, 0, img.width / 3, img.height, k * (W + gap), 0, W, H)
        else {
          const mirror = k !== 1
          g.translate(k * (W + gap) + (mirror ? W : 0), 0); g.scale(mirror ? -1 : 1, 1)
          g.drawImage(img, 0, 0, W, H)
        }
        g.restore()
      }
    }
    return c.toDataURL('image/jpeg', 0.86).split(',')[1]
  }, [png, how])
  save(name, jpg)
  console.log(name, 'ok')
}

await page.goto(url)
await page.evaluate(() => { try { localStorage.clear() } catch (e) {} })
await page.reload()
await page.waitForTimeout(1200)
await page.getByRole('button', { name: /^start$/i }).first().click()
await page.waitForTimeout(800)
await page.evaluate(async () => {
  const b = await (await fetch('/test/fixtures/rehearsal.wav')).blob()
  await window.mic.useFile(new File([b], 'rehearsal.wav', { type: 'audio/wav' }))
  window.res(1); window.limiter(false); window.meltTime = 0; window.view('clean')
})
await page.waitForTimeout(1200)

await run('testcard().out()'); await page.waitForTimeout(1200)
await shoot('card.jpg', 'as is')
await run('testcard(3).out()'); await page.waitForTimeout(1200)
await shoot('card3-laptop.jpg', 'as is')
await shoot('card3-beamers.jpg', 'beamers')
await page.evaluate(() => window.testcard.off())

await run('hush()'); await page.waitForTimeout(200)
await run('veins().out(o1)\ngills().out(o2)\nnet().out(o3)\nthree().out()')
await page.evaluate(async () => { for (let i = 0; i < 50 && !(s5.src && s5.src.readyState >= 2); i++) await new Promise(r => setTimeout(r, 100)); s5.src.currentTime = 10 })
await page.waitForTimeout(2500)
await shoot('three-laptop.jpg', 'as is')
await shoot('three-beamers.jpg', 'beamers')

await run('hush()'); await page.waitForTimeout(200)
await run('crust(0.6).out()')
await page.evaluate(async () => { for (let i = 0; i < 50 && !(s15.src && s15.src.readyState >= 2); i++) await new Promise(r => setTimeout(r, 100)); s15.src.currentTime = 30 })
await page.waitForTimeout(2500)
await shoot('flip.jpg', 'flip')
await run('hush()'); await page.waitForTimeout(200)
await run('gills(0.4, 0.6).out()'); await page.waitForTimeout(2000)
await shoot('flip-gills.jpg', 'flip')

await browser.close()
server.kill()
