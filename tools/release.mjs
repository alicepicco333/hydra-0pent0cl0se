// A release: a .zip of what is committed (never your media, the server's state or a browser profile), and its fingerprint.
//   node tools/release.mjs           writes dist/hydra-0pent0cl0se-<date>-<commit>.zip and dist/SHA256SUMS.txt
// Do it from a fresh clone: git clone <repo> && cd hydra-0pent0cl0se && node tools/release.mjs
// It stops if the libraries do not match their fingerprints, or if there are uncommitted changes.
import fs from 'node:fs'
import path from 'node:path'
import crypto from 'node:crypto'
import { execFileSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..')
const git = (...a) => execFileSync('git', a, { cwd: ROOT, encoding: 'utf8' }).trim()
try { execFileSync(process.execPath, [path.join(ROOT, 'tools', 'fingerprints.mjs'), '--check'], { stdio: 'inherit' }) } catch (e) { console.log('release stopped: fix the fingerprints first'); process.exit(1) }
if (git('status', '--porcelain')) { console.log('release stopped: there are uncommitted changes (a release is made from a fresh clone)'); process.exit(1) }
const commit = git('rev-parse', '--short=10', 'HEAD'), day = new Date().toISOString().slice(0, 10)
const name = `hydra-0pent0cl0se-${day}-${commit}`
fs.mkdirSync(path.join(ROOT, 'dist'), { recursive: true })
const zip = path.join(ROOT, 'dist', name + '.zip')
git('archive', '--format=zip', '--prefix=' + name + '/', '-o', zip, 'HEAD')
const sum = crypto.createHash('sha256').update(fs.readFileSync(zip)).digest('hex')
const sums = path.join(ROOT, 'dist', 'SHA256SUMS.txt')
fs.appendFileSync(sums, `${sum}  ${name}.zip\n`)
console.log(`\n  ${zip}\n  SHA-256 ${sum}\n  (added to dist/SHA256SUMS.txt: publish both, and the commit ${commit})\n`)
