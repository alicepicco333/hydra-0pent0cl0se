// Hydra 0pent0cl0se local server. Zero dependencies, Node 22+. It only ever talks to this computer.
//   node server.mjs                     serve this folder on http://127.0.0.1:5290 (or the next free port up to 5299)
//   node server.mjs --open              same, then open the page (Chrome or Edge, else Firefox, else the default browser)
//   node server.mjs --open --firefox    open it in Firefox
//   node server.mjs --open --portable   the browser keeps its settings next to this folder (for a USB stick)
//
// Security (SECURITY.md):
//   - listens on 127.0.0.1 only, and every request must be addressed to it by name (stops DNS rebinding);
//   - pages get a Content Security Policy: nothing is loaded from, or sent to, another site;
//   - anything that writes (add, rename, remove, approve, lock) needs this page's own origin and a token made at
//     launch, which other sites cannot read;
//   - your files (sketches, footage, images, models, sounds) are served as data, never as pages;
//   - the libraries in vendor/ must match their fingerprints in vendor/CHECKSUMS.txt, or they are not served.
import http from 'node:http'
import fs from 'node:fs'
import fsp from 'node:fs/promises'
import path from 'node:path'
import crypto from 'node:crypto'
import { spawn } from 'node:child_process'
import { fileURLToPath } from 'node:url'

const ROOT = path.dirname(fileURLToPath(import.meta.url))
const HOST = '127.0.0.1'
const PORTS = [5290, 5291, 5292, 5293, 5294, 5295, 5296, 5297, 5298, 5299]
const ID = 'Hydra 0pent0cl0se ' + crypto.createHash('sha256').update(ROOT).digest('hex').slice(0, 16)   // never the path
const TOKEN = crypto.randomBytes(24).toString('hex')
const MAX_UPLOAD = Number(process.env.OPENTOCLOSE_MAX_MB || 2048) * 1024 * 1024
let PORT = 0

const TYPES = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.json': 'application/json; charset=utf-8', '.md': 'text/plain; charset=utf-8',
  '.txt': 'text/plain; charset=utf-8', '.woff2': 'font/woff2', '.png': 'image/png', '.webp': 'image/webp',
  '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.gif': 'image/gif', '.pdf': 'application/pdf', '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon', '.mp3': 'audio/mpeg', '.wav': 'audio/wav', '.ogg': 'audio/ogg', '.oga': 'audio/ogg',
  '.opus': 'audio/ogg', '.flac': 'audio/flac', '.m4a': 'audio/mp4', '.webm': 'video/webm', '.ogv': 'video/ogg',
  '.mp4': 'video/mp4', '.m4v': 'video/mp4', '.mov': 'video/quicktime', '.obj': 'text/plain; charset=utf-8', '.gltf': 'text/plain; charset=utf-8', '.glb': 'application/octet-stream',
  '.stl': 'application/octet-stream', '.wasm': 'application/wasm', '.task': 'application/octet-stream'   // .task: the MediaPipe hand model
}

// ---------- your files ----------
// kind: [folder, extensions]. A file's kind comes from its extension.
const KINDS = {
  sketch: ['sketches', ['.js', '.txt']],
  video: ['footage', ['.mp4', '.webm', '.m4v', '.mov', '.ogv']],
  image: ['images', ['.png', '.jpg', '.jpeg', '.webp', '.gif', '.svg']],
  sound: ['sounds', ['.wav', '.mp3', '.ogg', '.oga', '.opus', '.flac', '.m4a']],
  model: ['models', ['.obj', '.stl', '.glb', '.gltf']]          // each becomes models/<word>.js (tools/model2js.mjs)
}
const MAX_OBJ = 400 * 1024 * 1024                              // a model file is read whole: above this it is too long
const isSource = n => KINDS.model[1].includes(path.extname(n).toLowerCase())
const USER_DIRS = new Set(Object.values(KINDS).map(k => k[0]).concat('trash'))
const kindOf = ext => Object.keys(KINDS).find(k => KINDS[k][1].includes(ext))
const STATE = path.join(ROOT, '.state')                       // dot folder: never served
const UNTRUSTED = path.join(STATE, 'untrusted.json')           // sketches added through the page and not approved yet
for (const [dir] of Object.values(KINDS)) fs.mkdirSync(path.join(ROOT, dir), { recursive: true })
fs.mkdirSync(STATE, { recursive: true })
const readJson = (f, d) => { try { return JSON.parse(fs.readFileSync(f, 'utf8')) } catch { return d } }
const untrusted = new Set(readJson(UNTRUSTED, []))
const saveUntrusted = () => fs.writeFileSync(UNTRUSTED, JSON.stringify([...untrusted], null, 1))
// first start: the example sketches (examples/sketches, part of the repository) go into sketches/, once
{
  const flag = path.join(STATE, 'examples-copied'), from = path.join(ROOT, 'examples', 'sketches'), to = path.join(ROOT, 'sketches')
  if (!fs.existsSync(flag) && fs.existsSync(from)) {
    for (const n of fs.readdirSync(from)) if (/^[a-z][a-z0-9_]*\.js$/.test(n) && !fs.existsSync(path.join(to, n))) fs.copyFileSync(path.join(from, n), path.join(to, n))
    fs.writeFileSync(flag, new Date().toISOString())
  }
}

// a name the page can use as a word: a-z, 0-9 and _, starting with a letter, 40 characters at most
const RESERVED_WIN = /^(con|prn|aux|nul|com[0-9]|lpt[0-9])$/
function cleanWord (s) {
  let w = String(s).normalize('NFKD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '')
  if (!/^[a-z]/.test(w)) w = 'x' + w
  w = w.slice(0, 40).replace(/_+$/, '')
  if (RESERVED_WIN.test(w)) w += '_'
  return w || 'x'
}
function freeName (dir, word, ext) {
  for (let i = 1; i < 1000; i++) {
    const name = (i === 1 ? word : word + i) + ext
    if (!fs.existsSync(path.join(dir, name))) return name
  }
  throw new Error('too many files with this name')
}
function listMedia () {
  const out = { model: listModels() }
  for (const [kind, [dir, exts]] of Object.entries(KINDS)) {
    if (kind === 'model') continue
    const full = path.join(ROOT, dir)
    out[kind] = fs.readdirSync(full, { withFileTypes: true })
      .filter(d => d.isFile() && exts.includes(path.extname(d.name).toLowerCase()) && !d.name.startsWith('.'))
      .map(d => {
        const st = fs.statSync(path.join(full, d.name)), rel = dir + '/' + d.name
        return { file: rel, word: cleanWord(path.basename(d.name, path.extname(d.name))), size: st.size, at: st.mtimeMs, trusted: kind !== 'sketch' || !untrusted.has(rel) }
      })
      .sort((a, b) => a.word.localeCompare(b.word))
  }
  return out
}
// a file named by the page: one of your folders, a clean name, an allowed extension (models/: the model file or its .js)
function userFile (rel) {
  const parts = String(rel || '').split('/')
  if (parts.length !== 2) return null
  const [dir, name] = parts, ext = path.extname(name).toLowerCase(), kind = dir === 'models' && ext === '.js' ? 'model' : kindOf(ext)
  if (!kind || KINDS[kind][0] !== dir || !/^[A-Za-z0-9_][A-Za-z0-9_ .-]{0,80}$/.test(name) || name.includes('..')) return null
  return { dir, name, ext, full: path.join(ROOT, dir, name) }
}

// ---------- fingerprints of the libraries ----------
const badVendor = new Set()
{
  const list = path.join(ROOT, 'vendor', 'CHECKSUMS.txt')
  const text = fs.existsSync(list) ? fs.readFileSync(list, 'utf8') : ''
  for (const line of text.split(/\r?\n/)) {
    const m = /^([0-9a-f]{64})\s+\*?(.+)$/.exec(line.trim())
    if (!m) continue
    const rel = m[2].replace(/\\/g, '/')
    let real = 'missing'
    try { real = crypto.createHash('sha256').update(fs.readFileSync(path.join(ROOT, rel))).digest('hex') } catch { /* missing */ }
    if (real !== m[1]) badVendor.add(rel)
  }
}

// ---------- headers ----------
const CSP_PAGE = [
  "default-src 'self'", "script-src 'self' 'unsafe-eval' 'wasm-unsafe-eval'", "style-src 'self' 'unsafe-inline'",   // wasm: MediaPipe hands
  "img-src 'self' data: blob:", "media-src 'self' blob: mediastream:", "font-src 'self' data:",
  "connect-src 'self'", "worker-src 'self' blob:", "frame-src 'self'", "child-src 'self' blob:",
  "object-src 'none'", "base-uri 'none'", "form-action 'none'", "frame-ancestors 'self'"
].join('; ')
// the preview box for sketches that are not approved yet: an origin of its own, no network, no storage
const CSP_SANDBOX = [
  'sandbox allow-scripts', "default-src 'none'", "script-src 'self' 'unsafe-eval'", "style-src 'unsafe-inline'",
  "img-src 'self' data: blob:", "connect-src 'none'", "frame-ancestors 'self'"
].join('; ')
// your own files: data only, never a page that runs
const CSP_DATA = "sandbox; default-src 'none'; img-src 'self' data:; media-src 'self'; style-src 'unsafe-inline'"

function send (res, code, text, type = 'text/plain; charset=utf-8') {
  res.writeHead(code, { 'Content-Type': type, 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' })
  res.end(text)
}
const json = (res, obj, code = 200) => send(res, code, JSON.stringify(obj), 'application/json; charset=utf-8')

// every request must be addressed to this server by name, so another site cannot point its own name at it
const hostOk = req => req.headers.host === `${HOST}:${PORT}` || req.headers.host === `localhost:${PORT}`
// private reads: only from this page (browsers say where a request comes from)
const sameSite = req => !req.headers['sec-fetch-site'] || req.headers['sec-fetch-site'] === 'same-origin'
// writes: this page's origin, and the token
const writeOk = (req, url) => req.headers.origin === 'http://' + req.headers.host && (req.headers['x-token'] === TOKEN || (url.pathname === '/__unlock' && url.searchParams.get('t') === TOKEN)) && sameSite(req)   // sendBeacon (unlock as the page closes) cannot set a header

// ---------- F9 lock (Windows only): lock.ps1 holds back the keys that leave the browser, until Esc ----------
let locker = null
let waiting = null
function warm () {
  if (process.platform !== 'win32' || locker) return
  const args = ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', path.join(ROOT, 'lock.ps1')]
  if (process.env.FUNGAL_LOCK_DRY) args.push('-Dry')
  const p = locker = spawn('powershell.exe', args, { windowsHide: true })
  const answer = (code, text) => { if (waiting && locker === p) { send(waiting, code, text); waiting = null } }
  let err = ''
  p.stdout.on('data', d => {
    for (const s of String(d).split(/\r?\n/).filter(Boolean)) if (s !== 'unlocked') answer(s === 'locked' ? 200 : 500, s)
  })
  p.stderr.on('data', d => { err += d })
  p.stdin.on('error', () => {})
  p.on('error', e => { answer(500, e.message); if (locker === p) locker = null })
  p.on('exit', () => { answer(500, err.trim().slice(0, 200) || 'the helper stopped'); if (locker === p) locker = null })
}
function unlock () {
  if (waiting) { send(waiting, 409, 'unlocked'); waiting = null }
  if (locker) locker.stdin.write('unlock\n')
}
function lock (res) {
  if (process.platform !== 'win32') return send(res, 501, 'only on Windows')
  if (waiting) send(waiting, 409, 'locked again')
  warm()
  waiting = res
  locker.stdin.write('lock\n')
}

// ---------- live updates: the page hears when a file is added, changed or removed ----------
const listeners = new Set()
let pending = null
function changed () {
  clearTimeout(pending)
  pending = setTimeout(() => { for (const r of listeners) r.write('data: changed\n\n') }, 150)
}
for (const [dir] of Object.values(KINDS)) { try { fs.watch(path.join(ROOT, dir), changed) } catch { /* no watching here */ } }
setInterval(() => { for (const r of listeners) r.write(': keep\n\n') }, 20000).unref()

// ---------- your 3D models: models/<name>.obj (.stl .glb .gltf) becomes models/<word>.js (tools/model2js.mjs) ----------
// in a process of its own, so a large model never makes the server (and the footage it streams) wait
const MODELS = path.join(ROOT, 'models')
const WORD = /^[a-z][a-z0-9_]{0,40}$/
const modelErrors = new Map()                                  // word -> [time of the model file, what went wrong]
const converting = new Map()                                   // word -> promise
const objWord = name => cleanWord(path.basename(name, path.extname(name)))
function convertModel (objName) {
  const word = objWord(objName)
  if (converting.has(word)) return converting.get(word)
  const obj = path.join(MODELS, objName), js = path.join(MODELS, word + '.js')
  const p = new Promise(resolve => {
    let st
    try { st = fs.statSync(obj) } catch { return resolve({ word, error: 'no such model' }) }
    const fail = m => { modelErrors.set(word, [st.mtimeMs, m]); changed(); resolve({ word, error: m }) }
    if (st.size > MAX_OBJ) return fail(`the file is larger than ${MAX_OBJ / 1048576} MB`)
    changed()
    const child = spawn(process.execPath, ['--max-old-space-size=4096', path.join(ROOT, 'tools', 'model2js.mjs'), obj, js], { stdio: ['ignore', 'pipe', 'pipe'], windowsHide: true })
    let out = '', err = ''
    child.stdout.on('data', d => { out += d }); child.stderr.on('data', d => { err += d })
    child.on('error', e => fail(e.message || 'could not be read'))
    child.on('close', code => {
      if (code !== 0) return fail((err.trim().split('\n').pop() || 'could not be read').slice(0, 300))
      modelErrors.delete(word); changed()
      try { resolve(JSON.parse(out)) } catch { resolve({ word }) }
    })
  }).finally(() => { converting.delete(word); changed() })
  converting.set(word, p)
  return p
}
// every model file without an up-to-date .js (dropped on the page, or put in models/ by hand)
function convertPending () {
  let list
  try { list = fs.readdirSync(MODELS, { withFileTypes: true }) } catch { return }
  for (const d of list) {
    if (!d.isFile() || d.name.startsWith('.') || !isSource(d.name)) continue
    const word = objWord(d.name)
    if (converting.has(word)) continue
    const at = fs.statSync(path.join(MODELS, d.name)).mtimeMs, er = modelErrors.get(word)
    if (er && er[0] === at) continue
    let jsAt = 0
    try { jsAt = fs.statSync(path.join(MODELS, word + '.js')).mtimeMs } catch { /* not made yet */ }
    if (jsAt < at) convertModel(d.name)
  }
}
function headLine (file) {
  try { const b = Buffer.alloc(600), fd = fs.openSync(file, 'r'), n = fs.readSync(fd, b, 0, 600, 0); fs.closeSync(fd); return (b.toString('utf8', 0, n).split('\n')[1] || '').replace(/^\/\/\s*/, '') } catch { return '' }
}
function listModels () {
  const by = new Map()
  let list = []
  try { list = fs.readdirSync(MODELS, { withFileTypes: true }) } catch { return [] }
  for (const d of list) {
    const ext = path.extname(d.name).toLowerCase()
    if (!d.isFile() || d.name.startsWith('.') || (!isSource(d.name) && ext !== '.js')) continue
    const word = ext === '.js' ? path.basename(d.name, '.js') : objWord(d.name)
    if (!WORD.test(word)) continue
    const e = by.get(word) || { word, file: null, source: null, size: 0, at: 0, info: '', error: '', busy: converting.has(word), trusted: true }
    const full = path.join(MODELS, d.name), st = fs.statSync(full)
    if (ext === '.js') { e.file = 'models/' + d.name; e.at = st.mtimeMs; e.info = headLine(full) } else { e.source = 'models/' + d.name; e.size = st.size; const er = modelErrors.get(word); if (er) e.error = er[1] }
    by.set(word, e)
  }
  return [...by.values()].sort((a, b) => a.word.localeCompare(b.word))
}
// remove or rename a model: its file and its .js together
async function modelAct (res, what, f, body) {
  const word = path.extname(f.name).toLowerCase() === '.js' ? path.basename(f.name, '.js') : objWord(f.name)
  const files = fs.readdirSync(MODELS).filter(n => { const e = path.extname(n).toLowerCase(); return (e === '.js' && path.basename(n, '.js') === word) || (isSource(n) && objWord(n) === word) })
  if (what === 'remove') {
    const trash = path.join(ROOT, 'trash'); fs.mkdirSync(trash, { recursive: true })
    for (const n of files) await fsp.rename(path.join(MODELS, n), path.join(trash, freeName(trash, cleanWord(path.basename(n, path.extname(n))), path.extname(n).toLowerCase())))
    modelErrors.delete(word); changed()
    return json(res, { file: f.dir + '/' + f.name, trash: 'trash/' })
  }
  if (what === 'rename') {
    let to = cleanWord(body.word)
    for (let i = 2; fs.existsSync(path.join(MODELS, to + '.js')) || KINDS.model[1].some(e => fs.existsSync(path.join(MODELS, to + e))); i++) to = cleanWord(body.word) + i
    for (const n of files) await fsp.rename(path.join(MODELS, n), path.join(MODELS, to + path.extname(n).toLowerCase()))
    const obj = files.find(isSource)
    if (obj) { await fsp.rm(path.join(MODELS, to + '.js'), { force: true }); await convertModel(to + path.extname(obj).toLowerCase()) }   // made again, with its new name inside
    changed()
    return json(res, { file: 'models/' + to + '.js', word: to })
  }
  return send(res, 400, 'models need no OK: they are data')
}
convertPending()
{ let wait = null; try { fs.watch(MODELS, () => { clearTimeout(wait); wait = setTimeout(convertPending, 400) }) } catch { /* no watching here */ } }

// ---------- writes ----------
async function readBody (req, limit = 1e6) {
  let n = 0; const parts = []
  for await (const c of req) { n += c.length; if (n > limit) throw new Error('too large'); parts.push(c) }
  return JSON.parse(Buffer.concat(parts).toString('utf8') || '{}')
}
async function upload (req, res, q) {
  const given = String(q.get('name') || ''), ext = path.extname(given).toLowerCase(), kind = kindOf(ext)
  if (!kind) return send(res, 415, `files ending in ${ext || '(nothing)'} cannot be added`)
  const size = Number(req.headers['content-length'])
  if (!(size > 0)) return send(res, 411, 'the size of the file is missing')
  if (size > MAX_UPLOAD) return send(res, 413, `the file is larger than ${Math.round(MAX_UPLOAD / 1048576)} MB`)
  if (kind === 'model' && size > MAX_OBJ) return send(res, 413, `a model file can be ${MAX_OBJ / 1048576} MB at most`)
  const dir = path.join(ROOT, KINDS[kind][0])
  try { const s = await fsp.statfs(dir); if (s.bavail * s.bsize < size + 512 * 1048576) return send(res, 507, 'not enough free space on the disk') } catch { /* statfs not available */ }
  const word = cleanWord(path.basename(given, path.extname(given)))
  const tmp = path.join(STATE, 'upload-' + crypto.randomBytes(8).toString('hex'))
  let n = 0
  try {
    await new Promise((resolve, reject) => {
      const out = fs.createWriteStream(tmp, { flags: 'wx' })
      req.on('data', c => { n += c.length; if (n > size) { req.destroy(); reject(new Error('the file is larger than it said')) } })
      req.on('error', reject); req.on('aborted', () => reject(new Error('the upload stopped'))); out.on('error', reject); out.on('finish', resolve)
      req.pipe(out)
    })
    if (n !== size) throw new Error('the upload stopped before the end')
    const same = path.join(dir, word + ext)
    if (fs.existsSync(same) && fs.statSync(same).size === n) {          // the same file again: keep the one there
      await fsp.rm(tmp, { force: true })
      const rel = KINDS[kind][0] + '/' + word + ext
      if (kind === 'model') return json(res, { file: rel, word, kind, trusted: true, existed: true, model: await (converting.get(word) || Promise.resolve({ word })) })
      return json(res, { file: rel, word, kind, trusted: kind !== 'sketch' || !untrusted.has(rel), existed: true })
    }
    const name = freeName(dir, word, ext)
    await fsp.rename(tmp, path.join(dir, name))
    const rel = KINDS[kind][0] + '/' + name
    if (kind === 'sketch') { untrusted.add(rel); saveUntrusted() }     // code added through the page waits for approval
    if (kind === 'model') { const r = await convertModel(name); if (r.error) return send(res, 422, `${name}: ${r.error}`); return json(res, { file: rel, word: r.word || objWord(name), kind, trusted: true, model: r }) }
    changed()
    return json(res, { file: rel, word: path.basename(name, ext), kind, trusted: kind !== 'sketch' })
  } catch (e) {
    fsp.rm(tmp, { force: true }).catch(() => {})
    return send(res, 400, e.message || 'the upload failed')
  }
}
async function act (req, res, what) {
  let body
  try { body = await readBody(req) } catch { return send(res, 400, 'bad request') }
  const f = userFile(body.file)
  if (!f || !fs.existsSync(f.full)) return send(res, 404, 'no such file')
  if (f.dir === 'models') return modelAct(res, what, f, body)
  const rel = f.dir + '/' + f.name
  if (what === 'trust') { untrusted.delete(rel); saveUntrusted(); changed(); return json(res, { file: rel, trusted: true }) }
  if (what === 'remove') {                                     // never deleted at once: moved to trash/
    const trash = path.join(ROOT, 'trash'); fs.mkdirSync(trash, { recursive: true })
    const to = freeName(trash, cleanWord(path.basename(f.name, f.ext)), f.ext)
    await fsp.rename(f.full, path.join(trash, to)); untrusted.delete(rel); saveUntrusted(); changed()
    return json(res, { file: rel, trash: 'trash/' + to })
  }
  if (what === 'rename') {
    const name = freeName(path.join(ROOT, f.dir), cleanWord(body.word), f.ext)
    await fsp.rename(f.full, path.join(ROOT, f.dir, name))
    const to = f.dir + '/' + name
    if (untrusted.delete(rel)) { untrusted.add(to); saveUntrusted() }
    changed()
    return json(res, { file: to, word: path.basename(name, f.ext) })
  }
  return send(res, 404, 'not found')
}
async function newSketch (req, res) {                          // made in the page by you (mutate, the prep editor): trusted
  let body
  try { body = await readBody(req, 200000) } catch { return send(res, 400, 'bad request') }
  const code = String(body.code || '')
  if (!code.trim()) return send(res, 400, 'empty')
  const dir = path.join(ROOT, 'sketches'), name = freeName(dir, cleanWord(body.word || 'sketch'), '.js')
  await fsp.writeFile(path.join(dir, name), code, { flag: 'wx' })
  changed()
  return json(res, { file: 'sketches/' + name, word: path.basename(name, '.js'), trusted: true })
}

// ---------- requests ----------
const server = http.createServer(async (req, res) => {
  if (!hostOk(req)) return send(res, 403, 'forbidden')
  let url
  try { url = new URL(req.url, 'http://x') } catch { return send(res, 400, 'bad request') }
  const route = url.pathname

  if (req.method === 'POST') {
    if (!writeOk(req, url)) return send(res, 403, 'forbidden')
    try {
      if (route === '/__lock') return lock(res)
      if (route === '/__unlock') { unlock(); return send(res, 200, 'unlocked') }
      if (route === '/__upload') return await upload(req, res, url.searchParams)
      if (route === '/__new') return await newSketch(req, res)
      if (route === '/__trust') return await act(req, res, 'trust')
      if (route === '/__remove') return await act(req, res, 'remove')
      if (route === '/__rename') return await act(req, res, 'rename')
    } catch (e) { return send(res, 500, e.message || 'failed') }
    return send(res, 404, 'not found')
  }
  if (req.method !== 'GET' && req.method !== 'HEAD') return send(res, 405, 'method not allowed')

  if (route === '/__0pent0cl0se') return send(res, 200, ID)
  if (route.startsWith('/__')) {
    if (!sameSite(req)) return send(res, 403, 'forbidden')
    if (route === '/__token') return send(res, 200, TOKEN)
    if (route === '/__media') return json(res, listMedia())
    if (route === '/__health') return json(res, { vendor: [...badVendor], maxUpload: MAX_UPLOAD })
    if (route === '/__events') {
      res.writeHead(200, { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' })
      res.write(': hello\n\n'); listeners.add(res); req.on('close', () => listeners.delete(res))
      return
    }
    return send(res, 404, 'not found')
  }

  let rel
  try { rel = decodeURIComponent(route) } catch { return send(res, 400, 'bad request') }
  if (rel.includes('\0')) return send(res, 400, 'bad request')
  if (rel.endsWith('/')) rel += 'index.html'
  if (rel === '/index.html') warm()
  // no dotfiles or dot folders (.git, .state, .claude)
  if (rel.split(/[\\/]/).some(part => part.startsWith('.') && part !== '')) return send(res, 404, 'not found')
  const file = path.resolve(ROOT, '.' + path.sep + rel)
  if (file !== ROOT && !file.startsWith(ROOT + path.sep)) return send(res, 403, 'forbidden')
  const relRoot = path.relative(ROOT, file).split(path.sep).join('/')
  const top = relRoot.split('/')[0], ext = path.extname(file).toLowerCase()
  const isUser = USER_DIRS.has(top)
  if (isUser && (!TYPES[ext] || ['.html', '.mjs', '.css'].includes(ext))) return send(res, 404, 'not found')
  if (badVendor.has(relRoot)) return send(res, 500, `${relRoot} does not match its fingerprint in vendor/CHECKSUMS.txt: it was changed, so it is not used`)

  fs.stat(file, (err, st) => {
    if (err || !st.isFile()) return send(res, 404, 'not found')   // folders are never listed
    const headers = {
      // sketches and models are read as text by the page, never run as scripts by the browser
      'Content-Type': isUser && ['.js', '.txt', '.obj', '.gltf'].includes(ext) ? 'text/plain; charset=utf-8' : (TYPES[ext] || 'application/octet-stream'),
      'Cache-Control': 'no-store',
      'X-Content-Type-Options': 'nosniff',
      'Referrer-Policy': 'no-referrer',
      'Accept-Ranges': 'bytes'
    }
    if (isUser) headers['Content-Security-Policy'] = CSP_DATA
    else if (ext === '.html') {
      headers['Content-Security-Policy'] = relRoot === 'sandbox.html' ? CSP_SANDBOX : CSP_PAGE
      headers['X-Frame-Options'] = 'SAMEORIGIN'
    }
    let start = 0, end = st.size - 1, code = 200
    const range = /^bytes=(\d*)-(\d*)$/.exec(req.headers.range || '')
    if (range && st.size > 0) {
      if (range[1] === '') { start = Math.max(0, st.size - Number(range[2])) } else {
        start = Number(range[1]); if (range[2] !== '') end = Math.min(end, Number(range[2]))
      }
      if (start > end || start >= st.size) {
        res.writeHead(416, { 'Content-Range': `bytes */${st.size}`, 'Cache-Control': 'no-store' })
        return res.end()
      }
      code = 206
      headers['Content-Range'] = `bytes ${start}-${end}/${st.size}`
    }
    headers['Content-Length'] = st.size === 0 ? 0 : end - start + 1
    res.writeHead(code, headers)
    if (req.method === 'HEAD' || st.size === 0) return res.end()
    fs.createReadStream(file, { start, end }).on('error', () => res.destroy()).pipe(res)
  })
})

// Is a Hydra 0pent0cl0se server for this same folder already answering on this port?
function probe (port) {
  return new Promise(resolve => {
    const r = http.get({ host: HOST, port, path: '/__0pent0cl0se', timeout: 800 }, res => {
      let body = ''
      res.on('data', d => { body += d })
      res.on('end', () => resolve(body === ID))
    })
    r.on('error', () => resolve(false))
    r.on('timeout', () => { r.destroy(); resolve(false) })
  })
}

function listen (port) {
  return new Promise((resolve, reject) => {
    const onError = e => { server.off('listening', onListening); reject(e) }
    const onListening = () => { server.off('error', onError); resolve() }
    server.once('error', onError)
    server.once('listening', onListening)
    server.listen(port, HOST)
  })
}

// ---------- the browser ----------
const exists = p => { try { fs.lstatSync(p); return true } catch { return false } }
function chromiumPath () {
  const env = process.env
  if (process.platform === 'win32') {
    const dirs = [env.ProgramFiles, env['ProgramFiles(x86)'], env.LOCALAPPDATA].filter(Boolean)
    for (const p of [['Google', 'Chrome', 'Application', 'chrome.exe'], ['Microsoft', 'Edge', 'Application', 'msedge.exe']]) {
      for (const d of dirs) { const f = path.join(d, ...p); if (exists(f)) return f }
    }
    return null
  }
  const list = process.platform === 'darwin'
    ? ['/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge', '/Applications/Chromium.app/Contents/MacOS/Chromium']
    : ['/usr/bin/google-chrome', '/usr/bin/google-chrome-stable', '/usr/bin/chromium', '/usr/bin/chromium-browser', '/snap/bin/chromium', '/usr/bin/microsoft-edge']
  return list.find(exists) || null
}
function firefoxPath () {
  const env = process.env
  const candidates = process.platform === 'win32' ? [
    env.ProgramFiles && path.join(env.ProgramFiles, 'Mozilla Firefox', 'firefox.exe'),
    env['ProgramFiles(x86)'] && path.join(env['ProgramFiles(x86)'], 'Mozilla Firefox', 'firefox.exe'),
    env.LOCALAPPDATA && path.join(env.LOCALAPPDATA, 'Mozilla Firefox', 'firefox.exe'),
    env.LOCALAPPDATA && path.join(env.LOCALAPPDATA, 'Microsoft', 'WindowsApps', 'firefox.exe')
  ] : ['/Applications/Firefox.app/Contents/MacOS/firefox', '/usr/bin/firefox', '/snap/bin/firefox']
  return candidates.filter(Boolean).find(exists)
}
function openBrowser (url) {
  const dry = process.env.FUNGAL_OPEN_DRY
  const portable = process.argv.includes('--portable')
  const chrome = !process.argv.includes('--firefox') && chromiumPath()
  if (chrome) {
    // a profile of its own (the flags below only work in a fresh browser); on a USB stick it stays on the stick
    const home = process.env.LOCALAPPDATA || process.env.HOME || ROOT
    const profile = portable ? path.join(ROOT, '..', 'browser-profile') : path.join(home, '0pent0cl0se-browser')
    const args = ['--force_high_performance_gpu', '--no-first-run', '--no-default-browser-check', `--user-data-dir=${profile}`, '--start-maximized',
      // long sets: never slow the page down when it is covered or in the background
      '--disable-backgrounding-occluded-windows', '--disable-renderer-backgrounding', '--disable-background-timer-throttling', url]
    if (dry) { console.log('  (dry run) ' + chrome + ' ' + args.join(' ')); return path.basename(chrome) }
    spawn(chrome, args, { detached: true, stdio: 'ignore' }).on('error', () => {}).unref()
    return path.basename(chrome)
  }
  const ff = firefoxPath()
  if (process.platform !== 'win32') {
    const [cmd, args] = ff ? [ff, [url]] : [process.platform === 'darwin' ? 'open' : 'xdg-open', [url]]
    if (!dry) spawn(cmd, args, { detached: true, stdio: 'ignore' }).on('error', () => {}).unref()
    return ff ? 'Firefox' : 'default browser'
  }
  const line = ff ? `start "" "${ff}" ${url}` : `start "" ${url}`
  if (dry) { console.log('  (dry run) cmd.exe /d /c ' + line); return ff ? 'Firefox' : 'default browser' }
  spawn('cmd.exe', ['/d', '/c', line], { detached: true, stdio: 'ignore', windowsVerbatimArguments: true, windowsHide: true })
    .on('error', () => {}).unref()
  return ff ? 'Firefox' : 'default browser'
}

const wantOpen = process.argv.includes('--open')
if (badVendor.size) {
  console.log('')
  console.log('  WARNING: these libraries do not match their fingerprints and will not be used:')
  for (const f of badVendor) console.log('    ' + f)
  console.log('  Put the original files back (vendor/LICENSES.md says where they come from).')
}
for (const port of PORTS) {
  try {
    await listen(port)
    PORT = port
    const url = `http://${HOST}:${port}/`
    console.log('')
    console.log('  Hydra 0pent0cl0se is running at ' + url)
    if (port !== PORTS[0]) console.log('  (port 5290 was busy: code saved in the browser on :5290 is not visible on :' + port + ')')
    if (wantOpen) console.log('  opening in ' + openBrowser(url))
    console.log('')
    console.log('  close this window to stop')
    console.log('')
    break
  } catch (e) {
    if (e.code !== 'EADDRINUSE') { console.error(e); process.exit(1) }
    if (await probe(port)) {
      const url = `http://${HOST}:${port}/`
      console.log('')
      console.log('  Hydra 0pent0cl0se is already running at ' + url + ' (in another window)')
      if (wantOpen) console.log('  opening in ' + openBrowser(url))
      console.log('')
      process.exit(0)
    }
    if (port === PORTS[PORTS.length - 1]) {
      console.error('  ports 5290-5299 are all busy; close other servers and try again')
      process.exit(1)
    }
  }
}
