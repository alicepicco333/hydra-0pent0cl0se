// Fingerprints of the libraries in vendor/ (SHA-256), and the integrity attributes on the page's <script> and <link> tags.
//   node tools/fingerprints.mjs          write vendor/CHECKSUMS.txt and update index.html and projector.html
//   node tools/fingerprints.mjs --check  only check; exits with 1 if anything differs
// Run it only after replacing a library on purpose with a version you checked (vendor/LICENSES.md says where each comes from).
// The server refuses to serve a library that does not match vendor/CHECKSUMS.txt; the browser refuses a script
// whose integrity attribute does not match.
import fs from 'node:fs'
import path from 'node:path'
import crypto from 'node:crypto'
import { fileURLToPath } from 'node:url'

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..')
const check = process.argv.includes('--check')
const walk = d => fs.readdirSync(path.join(ROOT, d), { withFileTypes: true }).flatMap(e => e.isDirectory() ? walk(d + '/' + e.name) : [d + '/' + e.name])
const files = walk('vendor').filter(f => !/CHECKSUMS\.txt$|LICENSES\.md$|LICENSE$/.test(f)).sort()
const hash = (f, alg, enc) => crypto.createHash(alg).update(fs.readFileSync(path.join(ROOT, f))).digest(enc)
const sums = files.map(f => `${hash(f, 'sha256', 'hex')}  ${f}`).join('\n') + '\n'
let bad = 0
const sumFile = path.join(ROOT, 'vendor', 'CHECKSUMS.txt')
if (check) {
  const old = fs.existsSync(sumFile) ? fs.readFileSync(sumFile, 'utf8').replace(/\r/g, '') : ''
  if (old !== sums) { console.log('vendor/CHECKSUMS.txt does not match the files in vendor/'); bad++ }
} else fs.writeFileSync(sumFile, sums)

// sandbox.html is not listed: it has an origin of its own, and the browser only checks integrity across origins
// when the server allows it. The server's own check (vendor/CHECKSUMS.txt) still covers what it loads.
for (const page of ['index.html', 'projector.html']) {
  const full = path.join(ROOT, page)
  if (!fs.existsSync(full)) continue
  const t = fs.readFileSync(full, 'utf8')
  const out = t.replace(/<(script|link)\b([^>]*?)(\s+integrity="[^"]*")?(\s*\/?)>/g, (all, tag, attrs, old, end) => {
    const m = /(?:src|href)="(vendor\/[^"]+)"/.exec(attrs)
    if (!m) return all
    return `<${tag}${attrs} integrity="sha384-${hash(m[1], 'sha384', 'base64')}"${end}>`
  })
  if (check) { if (out !== t) { console.log(page + ': integrity attributes do not match'); bad++ } } else fs.writeFileSync(full, out)
}
console.log(check ? (bad ? `${bad} problem(s)` : 'fingerprints match') : `fingerprints written for ${files.length} files`)
process.exit(bad ? 1 : 0)
