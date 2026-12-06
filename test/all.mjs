// Every test, one after the other, each with the arguments it expects; a summary at the end.
//   PW_DIR=<folder with node_modules/playwright> [CHROME=<chrome.exe>] node test/all.mjs [name name ...]
// All tests are silent (muted browsers, faked sound). Not here: test/soak.mjs (hours; run it on its own) and
// test/speed.mjs (a measurement, not a test). Run one at a time: they share the zz_ test files in your folders.
import { spawnSync } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'
import os from 'node:os'

const shots = fs.mkdtempSync(path.join(os.tmpdir(), '0pent0cl0se-shots-'))   // pictures some tests take, kept out of the folder
const TESTS = [
  ['check', ['chromium']], ['server-ports', []], ['security', []], ['sketches', []], ['media', []],
  ['models', ['.']], ['named', ['.']], ['history', ['.']], ['memory', ['.']], ['recover', []],
  ['perform', [shots]], ['projector', [shots]], ['snippets', ['.']], ['sliders', ['.']], ['live', ['.']], ['ui', ['.']],
  ['fungi', ['.']], ['living', ['.']], ['living-helpers', ['.']], ['diagrams', ['.']], ['sheet', []], ['sharp', []],
  ['lock', []], ['matter', ['swarm,gills,amanita,heart']]
]
const only = process.argv.slice(2)
const list = only.length ? TESTS.filter(([n]) => only.includes(n)) : TESTS
const results = []
for (const [name, args] of list) {
  const t0 = Date.now()
  const r = spawnSync(process.execPath, [path.join('test', name + '.mjs'), ...args], { encoding: 'utf8', timeout: 15 * 60000, env: process.env })
  const out = (r.stdout || '') + (r.stderr || '')
  const failed = out.split('\n').filter(l => l.startsWith('FAIL'))
  const ok = r.status === 0
  results.push({ name, ok, secs: Math.round((Date.now() - t0) / 1000), failed, tail: ok ? '' : out.trim().split('\n').slice(-3).join(' | ') })
  console.log(`${ok ? 'ok  ' : 'FAIL'}  ${name.padEnd(15)} ${String(results.at(-1).secs).padStart(4)} s` + (ok ? '' : '\n      ' + (failed.length ? failed.join('\n      ') : results.at(-1).tail)))
}
fs.rmSync(shots, { recursive: true, force: true })
const bad = results.filter(r => !r.ok)
console.log(`\n${results.length - bad.length} of ${results.length} test files passed` + (bad.length ? `; failing: ${bad.map(r => r.name).join(', ')}` : ''))
process.exit(bad.length ? 1 : 0)
