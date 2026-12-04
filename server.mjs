// Hydra 0pent0cl0se static server. Zero dependencies, Node 22+.
//   node server.mjs          serve this folder on http://127.0.0.1:5190 (or the next free port up to 5199)
//   node server.mjs --open   same, then open the page in Firefox (default browser if Firefox is not found)
import http from 'node:http'
import fs from 'node:fs'
import path from 'node:path'
import { spawn } from 'node:child_process'
import { fileURLToPath } from 'node:url'

const ROOT = path.dirname(fileURLToPath(import.meta.url))
const HOST = '127.0.0.1'
const PORTS = [5190, 5191, 5192, 5193, 5194, 5195, 5196, 5197, 5198, 5199]
const ID = 'Hydra 0pent0cl0se ' + ROOT          // answered on /__fungal-set so a second launch can find the first

const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.md': 'text/plain; charset=utf-8',
  '.txt': 'text/plain; charset=utf-8',
  '.woff2': 'font/woff2',
  '.png': 'image/png',
  '.webp': 'image/webp', '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.gif': 'image/gif',
  '.pdf': 'application/pdf',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.mp3': 'audio/mpeg',
  '.wav': 'audio/wav',
  '.ogg': 'audio/ogg',
  '.m4a': 'audio/mp4',
  '.webm': 'video/webm',
  '.ogv': 'video/ogg',
  '.mp4': 'video/mp4',
  '.m4v': 'video/mp4',
  '.mov': 'video/quicktime'
}

function send (res, code, text) {
  res.writeHead(code, { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store' })
  res.end(text)
}

// F9 in the kit: lock.ps1 holds back the keys that leave the browser, until Esc (Windows only)
let locker = null
let waiting = null                                         // the answer to the page's lock request
function warm () {                                         // started with the page, so that F9 is immediate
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

const server = http.createServer((req, res) => {
  if (req.method === 'POST' && (req.url === '/__lock' || req.url === '/__unlock')) {
    if (req.headers.origin !== 'http://' + req.headers.host || !/^127\.0\.0\.1:\d+$/.test(req.headers.host)) return send(res, 403, 'forbidden')   // only this page
    if (req.url === '/__lock') return lock(res)
    unlock()
    return send(res, 200, 'unlocked')
  }
  if (req.method !== 'GET' && req.method !== 'HEAD') return send(res, 405, 'method not allowed')
  let rel
  try { rel = decodeURIComponent(new URL(req.url, 'http://x').pathname) } catch { return send(res, 400, 'bad request') }
  if (rel === '/__fungal-set') return send(res, 200, ID)
  if (rel.includes('\0')) return send(res, 400, 'bad request')
  if (rel.endsWith('/')) rel += 'index.html'
  if (rel === '/index.html') warm()
  // no dotfiles or dot folders (.git, .claude)
  if (rel.split(/[\\/]/).some(part => part.startsWith('.') && part !== '')) return send(res, 404, 'not found')
  const file = path.resolve(ROOT, '.' + path.sep + rel)
  if (file !== ROOT && !file.startsWith(ROOT + path.sep)) return send(res, 403, 'forbidden')

  fs.stat(file, (err, st) => {
    if (err || !st.isFile()) return send(res, 404, 'not found')   // directories are never listed
    const headers = {
      'Content-Type': TYPES[path.extname(file).toLowerCase()] || 'application/octet-stream',
      'Cache-Control': 'no-store',
      'X-Content-Type-Options': 'nosniff',
      'Accept-Ranges': 'bytes'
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
    const r = http.get({ host: HOST, port, path: '/__fungal-set', timeout: 800 }, res => {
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

// Firefox first: classic installs, then the Microsoft Store app alias, then the default browser.
function firefoxPath () {
  const env = process.env
  const candidates = [
    env.ProgramFiles && path.join(env.ProgramFiles, 'Mozilla Firefox', 'firefox.exe'),
    env['ProgramFiles(x86)'] && path.join(env['ProgramFiles(x86)'], 'Mozilla Firefox', 'firefox.exe'),
    env.LOCALAPPDATA && path.join(env.LOCALAPPDATA, 'Mozilla Firefox', 'firefox.exe'),
    env.LOCALAPPDATA && path.join(env.LOCALAPPDATA, 'Microsoft', 'WindowsApps', 'firefox.exe')   // Store Firefox
  ].filter(Boolean)
  return candidates.find(p => { try { fs.lstatSync(p); return true } catch { return false } })
}

// --fast: Chrome on the strong graphics card, with a profile of its own (the flag only works in a fresh browser)
function fastPath () {
  const env = process.env, dirs = [env.ProgramFiles, env['ProgramFiles(x86)'], env.LOCALAPPDATA].filter(Boolean)
  for (const d of dirs) { const p = path.join(d, 'Google', 'Chrome', 'Application', 'chrome.exe'); if (fs.existsSync(p)) return p }
  return null
}

function openBrowser (url) {
  const fast = process.argv.includes('--fast') && process.platform === 'win32' && fastPath()
  if (fast) {
    const profile = path.join(process.env.LOCALAPPDATA, 'fungal-set-browser')
    const args = ['--force_high_performance_gpu', '--no-first-run', '--no-default-browser-check', `--user-data-dir=${profile}`, '--start-maximized', url]
    if (process.env.FUNGAL_OPEN_DRY) { console.log('  (dry run) ' + fast + ' ' + args.join(' ')); return path.basename(fast) }
    spawn(fast, args, { detached: true, stdio: 'ignore' }).on('error', () => {}).unref()
    return path.basename(fast)
  }
  if (process.platform !== 'win32') {
    const cmd = process.platform === 'darwin' ? 'open' : 'xdg-open'
    spawn(cmd, [url], { detached: true, stdio: 'ignore' }).on('error', () => {}).unref()
    return 'default browser'
  }
  const ff = firefoxPath()
  // `start "" "<exe>" <url>` goes through ShellExecute, which also launches Store app aliases.
  const line = ff ? `start "" "${ff}" ${url}` : `start "" ${url}`
  if (process.env.FUNGAL_OPEN_DRY) { console.log('  (dry run) cmd.exe /d /c ' + line); return ff ? 'Firefox' : 'default browser' }
  spawn('cmd.exe', ['/d', '/c', line], { detached: true, stdio: 'ignore', windowsVerbatimArguments: true, windowsHide: true })
    .on('error', () => {}).unref()
  return ff ? 'Firefox' : 'default browser'
}

const wantOpen = process.argv.includes('--open')
for (const port of PORTS) {
  try {
    await listen(port)
    const url = `http://${HOST}:${port}/`
    console.log('')
    console.log('  Hydra 0pent0cl0se is running at ' + url)
    if (port !== PORTS[0]) console.log('  (port 5190 was busy: code saved in the browser on :5190 is not visible on :' + port + ')')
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
      console.error('  ports 5190-5199 are all busy; close other servers and try again')
      process.exit(1)
    }
  }
}
