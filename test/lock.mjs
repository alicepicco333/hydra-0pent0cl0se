// Tests F9: the rule list, the helper's start and stop (dry: it blocks no real key) and the page.
// Run from the project root: PW_DIR=<folder with node_modules/playwright> node test/lock.mjs
import { createRequire } from 'node:module'
import path from 'node:path'
import { spawn, spawnSync } from 'node:child_process'
const { firefox } = createRequire(path.join(process.env.PW_DIR || path.resolve('.'), 'noop.js'))('playwright')
let fails = 0
const check = (n, ok, info = '') => { if (!ok) fails++; console.log((ok ? 'PASS ' : 'FAIL ') + n + '  ' + info) }
const rules = spawnSync('powershell.exe', ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', 'lock.ps1', '-Test'], { encoding: 'utf8' })
check('rules', rules.status === 0 && /passed/.test(rules.stdout), rules.stdout.trim() + rules.stderr.slice(0, 300))

const server = spawn(process.execPath, ['server.mjs'], { env: { ...process.env, FUNGAL_LOCK_DRY: '1' } })
const url = await new Promise(resolve => server.stdout.on('data', d => { const m = String(d).match(/http:\/\/127\.0\.0\.1:\d+/); if (m) resolve(m[0]) }))
const other = await fetch(url + '/__lock', { method: 'POST', headers: { origin: 'http://example.com' } })
check('another site cannot lock', other.status === 403)
const running = () => Number(spawnSync('powershell.exe', ['-NoProfile', '-Command', `@(Get-CimInstance Win32_Process -Filter "ParentProcessId=${server.pid} and Name='powershell.exe'").Count`], { encoding: 'utf8' }).stdout)

const browser = await firefox.launch({ firefoxUserPrefs: { 'media.volume_scale': '0.0' } })
const page = await (await browser.newContext()).newPage()
const calls = []
page.on('response', r => { if (/__(un)?lock/.test(r.url())) calls.push(r.url().split('__')[1] + r.status()) })
await page.goto(url); await page.waitForTimeout(800)
await page.locator('#s-silent').click(); await page.waitForTimeout(7000)   // the helper loads meanwhile
await page.keyboard.press('F9'); await page.waitForTimeout(400)
const st = () => page.evaluate(() => [!!document.fullscreenElement, window.__fungal.lock.isLocked()])
check('F9: fullscreen and locked', String(await st()) === 'true,true', String(await st()))
check('locked within 0.4 s', calls.includes('lock200') && running() === 1, calls.join())
await page.keyboard.press('F9'); await page.evaluate(() => window.full())
check('F9 again and full() do not get out', String(await st()) === 'true,true')
await page.keyboard.press('a')
check('typing still works', await page.evaluate(() => window.__fungal.cm.getValue().includes('a')))
await page.evaluate(() => document.exitFullscreen()); await page.waitForTimeout(1500)   // what Esc does in a real window
check('leaving fullscreen unlocks', String(await st()) === 'false,false' && calls.at(-1) === 'unlock200', calls.join())
await page.keyboard.press('F9'); await page.waitForTimeout(600)
check('it locks a second time', calls.at(-1) === 'lock200' && running() === 1, calls.join())
const sent = page.waitForRequest(r => r.url().endsWith('/__unlock'), { timeout: 5000 }).then(() => true, () => false)
await page.reload()
check('closing or reloading the page unlocks', await sent)
const helperPid = spawnSync('powershell.exe', ['-NoProfile', '-Command', `(Get-CimInstance Win32_Process -Filter "ParentProcessId=${server.pid} and Name='powershell.exe'").ProcessId`], { encoding: 'utf8' }).stdout.trim()
await browser.close(); server.kill(); await new Promise(resolve => setTimeout(resolve, 1500))
let alive = true; try { process.kill(Number(helperPid), 0) } catch { alive = false }
check('the helper ends with the server', !!helperPid && !alive)
console.log(fails ? fails + ' FAILED' : 'all passed')
process.exit(fails ? 1 : 0)
