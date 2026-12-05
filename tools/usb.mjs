// Puts Hydra 0pent0cl0se on a USB stick (or any folder), ready to run on a Windows computer without installing anything:
//   node tools/usb.mjs E:\                      the kit, with Node, into E:\Hydra-0pent0cl0se
//   node tools/usb.mjs E:\ --media              also your sketches, footage, images and sounds
//   node tools/usb.mjs E:\ --no-node            without Node (the computer must have Node 22 or newer)
// On the stick:   Hydra-0pent0cl0se\start.bat       double-click
//                 Hydra-0pent0cl0se\app\            the kit
//                 Hydra-0pent0cl0se\node\node.exe   a copy of the Node you ran this with (MIT licence), nothing downloaded
//                 Hydra-0pent0cl0se\browser-profile the browser's settings for the kit (camera and MIDI permissions, saved code)
// The browser is the computer's own Chrome, Edge or Firefox. Running it again updates the stick and keeps its profile and media.
import fs from 'node:fs'
import path from 'node:path'
import crypto from 'node:crypto'
import { fileURLToPath } from 'node:url'

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..')
const args = process.argv.slice(2)
const target = args.find(a => !a.startsWith('--'))
if (!target) { console.log('usage: node tools/usb.mjs <drive or folder> [--media] [--no-node]'); process.exit(1) }
const withMedia = args.includes('--media'), withNode = !args.includes('--no-node')
const OUT = path.resolve(target, 'Hydra-0pent0cl0se'), APP = path.join(OUT, 'app')

// what the kit needs to run; never .git, tests, the server's state, the trash or a browser profile
const KEEP = ['app', 'data', 'docs', 'examples', 'fonts', 'plates', 'vendor', 'index.html', 'projector.html', 'sandbox.html', 'server.mjs', 'lock.ps1',
  'setlist.json', 'start.bat', 'start-firefox.bat', 'start.sh', 'README.md', 'SECURITY.md', 'LICENSE']
const MEDIA = ['sketches', 'footage', 'images', 'sounds']
const SKIP = /(^|[\\/])(\.git|\.state|\.claude|node_modules|trash|test|browser-profile|dist)([\\/]|$)/

let copied = 0, same = 0
function copy (from, to) {
  const st = fs.statSync(from)
  if (st.isDirectory()) {
    fs.mkdirSync(to, { recursive: true })
    for (const n of fs.readdirSync(from)) { const f = path.join(from, n); if (!SKIP.test(path.relative(ROOT, f))) copy(f, path.join(to, n)) }
    return
  }
  try { const t = fs.statSync(to); if (t.size === st.size && t.mtimeMs >= st.mtimeMs) { same++; return } } catch (e) { /* new */ }
  fs.copyFileSync(from, to); copied++
}
const free = (() => { try { const s = fs.statfsSync(path.resolve(target)); return s.bavail * s.bsize } catch (e) { return Infinity } })()
if (free < 400 * 1048576) { console.log(`only ${Math.round(free / 1048576)} MB free on ${target}: at least 400 MB are needed`); process.exit(1) }

fs.mkdirSync(APP, { recursive: true })
for (const n of KEEP) if (fs.existsSync(path.join(ROOT, n))) copy(path.join(ROOT, n), path.join(APP, n))
for (const n of MEDIA) {
  fs.mkdirSync(path.join(APP, n), { recursive: true })
  const readme = path.join(ROOT, n, 'README.md'); if (fs.existsSync(readme)) copy(readme, path.join(APP, n, 'README.md'))
  if (withMedia) copy(path.join(ROOT, n), path.join(APP, n))
}
if (withNode) {
  if (process.platform !== 'win32') console.log('  (Node is copied only from Windows; on macOS and Linux the computer\'s own Node is used)')
  else {
    fs.mkdirSync(path.join(OUT, 'node'), { recursive: true })
    copy(process.execPath, path.join(OUT, 'node', 'node.exe'))
    fs.writeFileSync(path.join(OUT, 'node', 'ABOUT.txt'), `Node.js ${process.version} (${process.arch}), copied from ${path.basename(process.execPath)} by tools/usb.mjs.\r\nLicence: MIT, https://github.com/nodejs/node/blob/main/LICENSE\r\n`)
  }
}
fs.mkdirSync(path.join(OUT, 'browser-profile'), { recursive: true })
fs.writeFileSync(path.join(OUT, 'start.bat'), '@echo off\r\nrem Hydra 0pent0cl0se on this stick: double-click.\r\ncall "%~dp0app\\start.bat" %*\r\n')
fs.writeFileSync(path.join(OUT, 'start-firefox.bat'), '@echo off\r\ncall "%~dp0app\\start.bat" --firefox %*\r\n')
fs.writeFileSync(path.join(OUT, 'start.sh'), '#!/bin/sh\nexec "$(dirname "$0")/app/start.sh" "$@"\n', { mode: 0o755 })
fs.writeFileSync(path.join(OUT, 'README.txt'), [
  'Hydra 0pent0cl0se', '',
  'Windows: double-click start.bat (start-firefox.bat for Firefox).',
  'macOS, Linux: run start.sh (needs Node 22 or newer on the computer).', '',
  'The page opens at http://127.0.0.1:5290 in the computer\'s Chrome, Edge or Firefox.',
  'The browser keeps its settings for the kit in browser-profile, on this stick.',
  'Your files: app\\sketches, app\\footage, app\\images, app\\sounds.', '',
  'Before a show on a new computer: check the sound input, the projector and the frame rate (top right).', ''
].join('\r\n'))
// the libraries must still match their fingerprints on the stick
const list = fs.readFileSync(path.join(APP, 'vendor', 'CHECKSUMS.txt'), 'utf8').split(/\r?\n/).filter(Boolean)
const bad = list.filter(l => { const [h, f] = l.split(/\s+\*?/); return crypto.createHash('sha256').update(fs.readFileSync(path.join(APP, f))).digest('hex') !== h })
console.log(`\n  ${OUT}\n  ${copied} files copied, ${same} already there${withMedia ? ', with your media' : ''}${withNode && process.platform === 'win32' ? ', with Node ' + process.version : ''}`)
console.log(bad.length ? '  WARNING: these libraries do not match their fingerprints: ' + bad.join(', ') : '  libraries checked: all match their fingerprints')
console.log('  On the stick: double-click Hydra-0pent0cl0se\\start.bat\n')
