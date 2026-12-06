// Hydra 0pent0cl0se: a Wavefront .obj model into models/<word>.js, which the kit turns into a 3D look like its own.
//   node tools/obj2js.mjs skull.obj                 writes skull.js next to it
//   node tools/obj2js.mjs skull.obj models/skull.js
// The server runs this by itself for every .obj dropped on the page or put in models/.
// What it does: reads the points (v) and faces (f) of the file, splits polygons into triangles, keeps each object or
// group (o, g lines) as a part (parts drift apart with spread), turns the model to the kit's up and front, centres
// it and scales it to fit the screen. Above 300 000 triangles it is simplified. Colours, textures and normals of
// the file are not used: the kit lights it in its own grey and blue.
// The .js it writes is plain data (numbers in a model3d({...}) call): the kit reads it as data and never runs it.
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

export const MAX_TRIANGLES = 300000
const MAX_PARTS = 48
const SIZE = 1.4                                  // the longest side, in the kit's units (the kit's models are 1 to 2)

export function parseObj (text) {
  const pts = []                                  // x, y, z flat
  const parts = []                                // { name, tri: [] }
  let part = null
  const partFor = name => { part = parts.find(p => p.name === name) || null; if (!part) { part = { name, tri: [] }; parts.push(part) } }
  let lineNo = 0, start = 0
  const n = text.length
  while (start < n) {
    let end = text.indexOf('\n', start); if (end < 0) end = n
    lineNo++
    const line = text.slice(start, end).trim()
    start = end + 1
    if (!line || line[0] === '#') continue
    const c0 = line[0], c1 = line[1]
    if (c0 === 'v' && (c1 === ' ' || c1 === '\t')) {
      const s = line.split(/\s+/)
      const x = +s[1], y = +s[2], z = +s[3]
      if (!isFinite(x) || !isFinite(y) || !isFinite(z)) throw new Error(`line ${lineNo}: a point with numbers that cannot be read`)
      pts.push(x, y, z)
    } else if (c0 === 'f' && (c1 === ' ' || c1 === '\t')) {
      if (!part) partFor('model')
      const s = line.split(/\s+/), ids = []
      const count = pts.length / 3
      for (let i = 1; i < s.length; i++) {
        if (!s[i]) continue
        let k = parseInt(s[i], 10)                // 'v/vt/vn': the first number is the point
        if (!isFinite(k) || k === 0) throw new Error(`line ${lineNo}: a face with a point that cannot be read`)
        k = k < 0 ? count + k : k - 1             // negative: counted back from the last point
        if (k < 0 || k >= count) throw new Error(`line ${lineNo}: a face uses point ${s[i]}, but there are ${count} points so far`)
        ids.push(k)
      }
      for (let i = 1; i + 1 < ids.length; i++) part.tri.push(ids[0], ids[i], ids[i + 1])     // a fan: polygons into triangles
    } else if ((c0 === 'o' || c0 === 'g') && (c1 === ' ' || c1 === '\t')) {
      partFor(line.slice(2).trim() || 'part')
    }
  }
  const used = parts.filter(p => p.tri.length)
  if (!pts.length) throw new Error('no points (v lines): is this a Wavefront .obj file?')
  if (!used.length) throw new Error('no faces (f lines): the file has points only')
  return { pts, parts: used }
}

// too many parts: the smallest are joined into one, so spread still has pieces to move
function fewerParts (parts) {
  if (parts.length <= MAX_PARTS) return parts
  const big = [...parts].sort((a, b) => b.tri.length - a.tri.length)
  const keep = big.slice(0, MAX_PARTS - 1), rest = { name: 'the rest', tri: [] }
  for (const p of big.slice(MAX_PARTS - 1)) for (const k of p.tri) rest.tri.push(k)
  return keep.concat(rest)
}

// simpler: points closer than a grid cell become one; triangles that lose a corner go. Coarser until it fits.
function simplify (pts, parts, max) {
  const total = () => parts.reduce((s, p) => s + p.tri.length / 3, 0)
  if (total() <= max) return { pts, parts, simplified: false }
  let lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity]
  for (let i = 0; i < pts.length; i += 3) for (let k = 0; k < 3; k++) { lo[k] = Math.min(lo[k], pts[i + k]); hi[k] = Math.max(hi[k], pts[i + k]) }
  const side = Math.max(hi[0] - lo[0], hi[1] - lo[1], hi[2] - lo[2]) || 1
  for (let cells = 1024; cells >= 3; cells = Math.floor(cells * 0.85)) {
    const map = new Map(), out = [], sum = []
    const id = new Int32Array(pts.length / 3)
    for (let i = 0; i < id.length; i++) {
      const key = Math.floor((pts[i * 3] - lo[0]) / side * cells) * 1048576 * 1024 + Math.floor((pts[i * 3 + 1] - lo[1]) / side * cells) * 1024 + Math.floor((pts[i * 3 + 2] - lo[2]) / side * cells)
      let j = map.get(key)
      if (j === undefined) { j = sum.length; map.set(key, j); sum.push([0, 0, 0, 0]) }
      const s = sum[j]; s[0] += pts[i * 3]; s[1] += pts[i * 3 + 1]; s[2] += pts[i * 3 + 2]; s[3]++
      id[i] = j
    }
    for (const s of sum) out.push(s[0] / s[3], s[1] / s[3], s[2] / s[3])
    const np = parts.map(p => {
      const tri = [], seen = new Set()
      for (let i = 0; i < p.tri.length; i += 3) {
        const a = id[p.tri[i]], b = id[p.tri[i + 1]], c = id[p.tri[i + 2]]
        if (a === b || b === c || a === c) continue
        const k = [a, b, c].sort((x, y) => x - y).join(',')
        if (seen.has(k)) continue
        seen.add(k); tri.push(a, b, c)
      }
      return { name: p.name, tri }
    }).filter(p => p.tri.length)
    if (np.reduce((s, p) => s + p.tri.length / 3, 0) <= max) return { pts: out, parts: np, simplified: true }
  }
  throw new Error('the model has too many triangles even when simplified')
}

// only the points the faces use, renumbered
function compact (pts, parts) {
  const map = new Int32Array(pts.length / 3).fill(-1), out = []
  const np = parts.map(p => ({ name: p.name, tri: p.tri.map(k => { if (map[k] < 0) { map[k] = out.length / 3; out.push(pts[k * 3], pts[k * 3 + 1], pts[k * 3 + 2]) } return map[k] }) }))
  return { pts: out, parts: np }
}

// .obj: y up, the front looks to +z. The kit: y up too, and the camera looks along +z, so the front must look to -z:
// half a turn round the upright axis (no mirror image).
function fit (pts) {
  let lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity]
  for (let i = 0; i < pts.length; i += 3) for (let k = 0; k < 3; k++) { lo[k] = Math.min(lo[k], pts[i + k]); hi[k] = Math.max(hi[k], pts[i + k]) }
  const mid = [0, 1, 2].map(k => (lo[k] + hi[k]) / 2), s = SIZE / (Math.max(hi[0] - lo[0], hi[1] - lo[1], hi[2] - lo[2]) || 1)
  const out = new Array(pts.length)
  for (let i = 0; i < pts.length; i += 3) {
    out[i] = Math.round(-(pts[i] - mid[0]) * s * 1e4) / 1e4
    out[i + 1] = Math.round((pts[i + 1] - mid[1]) * s * 1e4) / 1e4
    out[i + 2] = Math.round(-(pts[i + 2] - mid[2]) * s * 1e4) / 1e4
  }
  return out
}

export function convert (text, { word = 'model', from = 'model.obj', max = MAX_TRIANGLES } = {}) {
  let { pts, parts } = parseObj(text)
  const before = parts.reduce((s, p) => s + p.tri.length / 3, 0)
  parts = fewerParts(parts)
  const sm = simplify(pts, parts, max)
  const c = compact(sm.pts, sm.parts)
  const points = fit(c.pts)
  const triangles = c.parts.reduce((s, p) => s + p.tri.length / 3, 0)
  const info = { word, points: points.length / 3, triangles, parts: c.parts.length, simplified: sm.simplified, before }
  const head = [
    `// ${word}: a 3D look made from ${from} by Hydra 0pent0cl0se (tools/obj2js.mjs)`,
    `// ${info.points} points, ${triangles} triangles in ${info.parts} part${info.parts === 1 ? '' : 's'}` + (sm.simplified ? `; simplified from ${before} triangles` : ''),
    `// Use it like the kit's own models: ${word}({ spread, skin, react, spin, tilt, distance }).out()`,
    '// This file is data: the kit reads the numbers below and never runs it. Delete it to make it again from the .obj.'
  ]
  const body = JSON.stringify({ name: word, from, parts: c.parts.map(p => ({ name: p.name, triangles: p.tri })), points })
  return { js: head.join('\n') + '\nmodel3d(' + body + ')\n', info }
}

// by hand, or from the server: node tools/obj2js.mjs in.obj [out.js]; prints what it made as one line of JSON
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const [inFile, outArg] = process.argv.slice(2)
  if (!inFile) { console.error('node tools/obj2js.mjs model.obj [out.js]'); process.exit(2) }
  try {
    const outFile = outArg || inFile.replace(/\.obj$/i, '') + '.js'
    const word = path.basename(outFile, '.js')
    const { js, info } = convert(fs.readFileSync(inFile, 'utf8'), { word, from: path.basename(inFile) })
    fs.writeFileSync(outFile + '.part', js)
    fs.renameSync(outFile + '.part', outFile)
    console.log(JSON.stringify(info))
  } catch (e) { console.error(e.message || String(e)); process.exit(1) }
}
