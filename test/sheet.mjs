// Tests the cheatsheet, the fonts and the Strudel pictures inside the code. Firefox, WITHOUT SOUND.
// Run from the project root: PW_DIR=<folder with node_modules/playwright> node test/sheet.mjs
import { createRequire } from 'node:module'
import path from 'node:path'
import { spawn } from 'node:child_process'
const { firefox } = createRequire(path.join(process.env.PW_DIR || path.resolve('.'), 'noop.js'))('playwright')
let fails = 0
const check = (n, ok, info = '') => { if (!ok) fails++; console.log((ok ? 'PASS ' : 'FAIL ') + n + '  ' + info) }
const server = spawn(process.execPath, ['server.mjs'])
const url = await new Promise(resolve => server.stdout.on('data', d => { const m = String(d).match(/http:\/\/127\.0\.0\.1:\d+/); if (m) resolve(m[0]) }))
const browser = await firefox.launch({ firefoxUserPrefs: { 'media.volume_scale': '0.0' } })
const page = await (await browser.newContext({ viewport: { width: 1536, height: 864 }, deviceScaleFactor: 1.25 })).newPage()
const errors = []; const warns = []
page.on('pageerror', e => errors.push(e.message)); page.on('console', m => { if (m.type() === 'warning' && /0pent0cl0se/.test(m.text())) warns.push(m.text()) })
await page.goto(url); await page.waitForTimeout(1500)
await page.locator('#s-silent').click(); await page.evaluate(() => window.__fungal.matter.quality(1.5)); await page.waitForTimeout(300)
await page.evaluate(() => { window.mic.notes = () => [0, 4, 7].map((k, i) => ({ midi: 48 + k + 5 * Math.floor(performance.now() / 900 + i) % 24, v: 0.7 })); window.mic.wave = () => Float32Array.from({ length: 512 }, (_, i) => 0.2 * Math.sin(i / 14)) })
const names = await page.evaluate(() => window.fungi.length + ' ' + (new Set(window.fungi)).size + ' ' + window.fungi.filter(n => typeof window[n] !== 'function').join())
check('315 looks, none twice, all there', names === '315 315 ', names)
check('no name clashes', !warns.length, warns.join(' | '))
await page.evaluate(() => { const cm = window.__fungal.cm; cm.setValue('rose(0.5, 0.4, 1)\n  ._punchcard()\n  ._scope()\n  .out()'); cm.focus() })
await page.keyboard.press('Control+Shift+Enter'); await page.waitForTimeout(2500)
check('two pictures inside the code', await page.evaluate(() => window.__fungal.strudel.inline()) === 2 && await page.locator('.cm-strudel').count() === 2)
await page.keyboard.press('Control+Shift+Enter'); await page.waitForTimeout(800)
check('running again does not add more', await page.evaluate(() => window.__fungal.strudel.inline()) === 2)
await page.evaluate(() => window.font('gothic')); await page.waitForTimeout(600)
check('gothic font', await page.evaluate(() => getComputedStyle(document.querySelector('#editor .CodeMirror')).fontFamily.includes('code-gothic') && document.fonts.check("20px 'code-gothic'")))
await page.keyboard.press('F1'); await page.waitForTimeout(500)
const tabs = await page.locator('#cheats [data-tab]').allTextContents()
check('tabs', tabs.join() === 'keys,functions,worlds,overlays,fungi,diagrams,cyber,esoteric,patterns,gothic,medieval,particles,y2k,alien,history,maps,anatomy,insects,sea,minerals,machines,space,brutalist,baroque,botanical,metal,rave,archive,libraries,strudel,footage,effects,fonts', tabs.join())
for (const t of tabs) { await page.locator(`#cheats [data-tab="${t}"]`).click(); const n = await page.locator('#cheats .ins').count(); check('tab ' + t, n > 4, n + ' words'); const d = await page.locator('#cheats .c-dim').allTextContents(); if (!['keys', 'functions', 'libraries', 'strudel', 'footage', 'effects', 'fonts', 'overlays'].includes(t)) check('both parts ' + t, d.join() === '2d,3d', d.join()) }
await page.screenshot({ path: 'test/shots/sheet-fonts.png' })
await page.locator('#cheats [data-tab="keys"]').click(); await page.screenshot({ path: 'test/shots/sheet-keys.png' })
await page.locator('#cheats [data-tab="gothic"]').click()
await page.locator('#cheats .ins', { hasText: /^nave$/ }).hover(); await page.waitForTimeout(500)
check('pointing shows the picture and the call', (await page.locator('#cheats .c-txt').innerText()).includes('nave(') && await page.evaluate(() => { const i = document.querySelector('#cheats .c-img img'); return !!i && i.naturalWidth > 100 }))
await page.screenshot({ path: 'test/shots/sheet-gothic.png' })
await page.locator('#cheats .ins', { hasText: /^nave$/ }).click()
check('a click inserts it', await page.evaluate(() => window.__fungal.cm.getValue().includes('nave()')))
const fs0 = await page.evaluate(() => { const r = []; for (const f of window.__fungal.fonts) { window.font(f); r.push(f) } return r.length })
check('14 fonts', fs0 === 14, fs0)
await page.reload(); await page.waitForTimeout(1200)
check('the font is remembered', await page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--code-font').includes('code-syne')))
check('no page errors', !errors.length, errors.join(' | '))
await browser.close(); server.kill()
console.log(fails ? fails + ' FAILED' : 'all passed')
process.exit(fails ? 1 : 0)
