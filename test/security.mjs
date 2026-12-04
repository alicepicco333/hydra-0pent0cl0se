// Checks the server's security rules (SECURITY.md) without a browser, then loads the page once and counts
// Content Security Policy violations. Silent: the page is muted and nothing is played.
//   node test/security.mjs            (PW_DIR = a folder with playwright installed, for the page part; skipped without it)
import { spawn } from 'node:child_process'
import http from 'node:http'
import fs from 'node:fs'
import path from 'node:path'
import { createRequire } from 'node:module'
import { fileURLToPath } from 'node:url'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const server = spawn(process.execPath, ['server.mjs'], { cwd: ROOT })
const base = await new Promise(r => server.stdout.on('data', d => { const m = String(d).match(/http:\/\/127\.0\.0\.1:\d+/); if (m) r(m[0]) }))
const port = Number(base.split(':')[2]), host = '127.0.0.1:' + port, origin = 'http://' + host
let fails = 0
const ok = (cond, what) => { console.log((cond ? 'PASS ' : 'FAIL ') + what); if (!cond) fails++ }
function req (method, p, headers = {}, body) {
  return new Promise(resolve => {
    const r = http.request({ host: '127.0.0.1', port, path: p, method, headers: { host, ...headers } }, res => {
      let b = ''; res.on('data', d => { b += d }); res.on('end', () => resolve({ code: res.statusCode, h: res.headers, body: b }))
    })
    r.on('error', e => resolve({ code: 0, body: e.message }))
    if (body !== undefined) r.end(body); else r.end()
  })
}
const made = []
let restore = () => {}
try {
  ok((await req('GET', '/', { host: 'evil.example:' + port })).code === 403, 'another host name is refused (DNS rebinding)')
  ok((await req('GET', '/', { host: 'localhost:' + port })).code === 200, 'localhost is accepted')
  const page = await req('GET', '/')
  ok(/default-src 'self'/.test(page.h['content-security-policy'] || ''), 'the page has a Content Security Policy')
  ok((await req('GET', '/__token', { 'sec-fetch-site': 'cross-site' })).code === 403, 'another site cannot read the token')
  const token = (await req('GET', '/__token', { 'sec-fetch-site': 'same-origin' })).body
  ok(/^[0-9a-f]{48}$/.test(token), 'the page can read the token')
  const sk = 'osc(10).out()'
  ok((await req('POST', '/__upload?name=a.js', { origin, 'content-length': sk.length }, sk)).code === 403, 'upload without the token is refused')
  ok((await req('POST', '/__upload?name=a.js', { origin: 'http://evil.example', 'x-token': token, 'content-length': sk.length }, sk)).code === 403, 'upload from another origin is refused')
  ok((await req('POST', '/__upload?name=a.js', { origin, 'x-token': token, 'content-length': sk.length, 'sec-fetch-site': 'cross-site' }, sk)).code === 403, 'upload from another site is refused')
  ok((await req('POST', '/__upload?name=a.html', { origin, 'x-token': token, 'content-length': 4 }, 'abcd')).code === 415, 'an .html file cannot be added')
  const up = await req('POST', '/__upload?name=' + encodeURIComponent('Test Sketch!.js'), { origin, 'x-token': token, 'content-length': sk.length }, sk)
  const j = JSON.parse(up.body || '{}'); made.push(j.file)
  ok(up.code === 200 && /^sketches\/test_sketch\d*\.js$/.test(j.file) && j.trusted === false, 'an uploaded sketch gets a clean word and waits for approval: ' + j.file)
  const media = JSON.parse((await req('GET', '/__media')).body)
  ok(media.sketch.some(s => s.file === j.file && !s.trusted), 'the list of files shows it as not approved')
  const served = await req('GET', '/' + j.file)
  ok(/^text\/plain/.test(served.h['content-type']) && /sandbox/.test(served.h['content-security-policy'] || ''), 'a sketch is served as text, in a sandbox, never as a script')
  ok((await req('POST', '/__trust', { origin, 'x-token': token, 'content-type': 'application/json' }, JSON.stringify({ file: '../server.mjs' }))).code === 404, 'a path outside your folders is refused')
  ok((await req('POST', '/__trust', { origin, 'x-token': token, 'content-type': 'application/json' }, JSON.stringify({ file: j.file }))).code === 200, 'approving works')
  const rm = await req('POST', '/__remove', { origin, 'x-token': token, 'content-type': 'application/json' }, JSON.stringify({ file: j.file }))
  if (rm.code === 200) made.push(JSON.parse(rm.body).trash)
  ok(rm.code === 200 && !fs.existsSync(path.join(ROOT, j.file)), 'removing moves it to trash/')
  ok((await req('GET', '/.state/untrusted.json')).code === 404, 'the server state is never served')
  ok((await req('GET', '/.git/config')).code === 404, 'dot folders are never served')
  ok((await req('GET', '/%2e%2e/%2e%2e/package.json')).code !== 200, 'no way out of the folder')
  ok((await req('GET', '/sketches/')).code === 404, 'folders are never listed')
  ok((await req('DELETE', '/index.html')).code === 405, 'other methods are refused')
  ok((await req('GET', '/sandbox.html')).h['content-security-policy']?.includes('sandbox allow-scripts'), 'the preview box runs in a sandbox')
  // a changed library is not served
  const lib = path.join(ROOT, 'vendor', 'hydra-libs', 'hydra-swizzle.js'), keep = fs.readFileSync(lib)
  await new Promise(r => { server.once('exit', r); server.kill() })
  fs.appendFileSync(lib, '\n// changed')
  const s2 = spawn(process.execPath, ['server.mjs'], { cwd: ROOT })
  const b2 = await new Promise(r => s2.stdout.on('data', d => { const m = String(d).match(/http:\/\/127\.0\.0\.1:\d+/); if (m) r(m[0]) }))
  const r2 = await new Promise(r => http.get(b2 + '/vendor/hydra-libs/hydra-swizzle.js', res => { res.resume(); r(res.statusCode) }).on('error', e => r(e.message)))
  s2.kill(); fs.writeFileSync(lib, keep)
  ok(r2 === 500, 'a library that does not match its fingerprint is refused')
} finally {
  server.kill()
  restore()
  for (const f of made) if (f) fs.rmSync(path.join(ROOT, f), { force: true })
}

// the page: no CSP violations, nothing asked from another site
if (process.env.PW_DIR) {
  const { chromium } = createRequire(path.join(process.env.PW_DIR, 'noop.js'))('playwright')
  const s3 = spawn(process.execPath, ['server.mjs'], { cwd: ROOT })
  const url = await new Promise(r => s3.stdout.on('data', d => { const m = String(d).match(/http:\/\/127\.0\.0\.1:\d+/); if (m) r(m[0]) }))
  const b = await chromium.launch({ executablePath: process.env.CHROME, args: ['--mute-audio', '--autoplay-policy=no-user-gesture-required'] })
  const p = await b.newPage({ viewport: { width: 1600, height: 900 } })
  const outside = [], bad = []
  p.on('request', r => { if (!r.url().startsWith(url) && !/^(data|blob):/.test(r.url())) outside.push(r.url()) })
  p.on('console', m => { if (/Content Security Policy|Refused to/.test(m.text())) bad.push(m.text().slice(0, 200)) })
  p.on('response', r => { if (r.status() >= 400) bad.push(r.status() + ' ' + r.url()) })
  await p.addInitScript(() => document.addEventListener('securitypolicyviolation', e => console.error('Content Security Policy: ' + e.violatedDirective + ' ' + e.blockedURI)))
  await p.goto(url); await p.waitForTimeout(1500); await p.locator('#s-silent').click(); await p.waitForTimeout(3000)
  await p.evaluate(() => window.__fungal.run('amanita().out()')); await p.waitForTimeout(3000)
  ok(!outside.length, 'nothing is asked from another site' + (outside.length ? ': ' + outside.slice(0, 3).join(' ') : ''))
  ok(!bad.length, 'no blocked loads or policy violations' + (bad.length ? ': ' + bad.slice(0, 4).join(' | ') : ''))
  await b.close(); s3.kill()
}
console.log(fails ? fails + ' failed' : 'all passed')
process.exit(fails ? 1 : 0)
