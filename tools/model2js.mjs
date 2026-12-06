// Hydra 0pent0cl0se: a 3D model file into models/<word>.js, which the kit turns into a 3D look like its own.
//   node tools/model2js.mjs skull.obj                 writes skull.js next to it
//   node tools/model2js.mjs skull.glb models/skull.js
// Reads Wavefront .obj (Blender, Rhino, Cinema 4D, scanners), .stl (3D printing, scans; text or binary) and glTF:
// .glb, or .gltf with its data inside (Sketchfab, Blender). The server runs this by itself for every model dropped
// on the page or put in models/.
// What it does: reads the points and triangles (polygons are split), keeps each object, group or mesh as a part
// (parts drift apart with spread), turns the model to the kit's up and front (STL: z up), centres it and scales it
// to fit the screen. Above 300 000 triangles it is simplified. Colours, textures and normals of the file are not
// used: the kit lights it in its own grey and blue.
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

// ---------- STL: text (facet / vertex lines) or binary (80 bytes, a count, 50 bytes a triangle); z is up ----------
export function parseStl (buf) {
  const pts = [], tri = []
  const n = buf.length >= 84 ? buf.readUInt32LE(80) : -1
  const binary = n >= 0 && buf.length === 84 + n * 50
  if (binary) {
    for (let i = 0; i < n; i++) for (let k = 0; k < 3; k++) { const o = 84 + i * 50 + 12 + k * 12; tri.push(pts.length / 3); pts.push(buf.readFloatLE(o), buf.readFloatLE(o + 4), buf.readFloatLE(o + 8)) }
  } else {
    const text = buf.toString('utf8')
    if (!/^\s*solid/.test(text)) throw new Error('not an STL file: neither text (solid ...) nor binary of the right length')
    const re = /vertex\s+(\S+)\s+(\S+)\s+(\S+)/g
    let m
    while ((m = re.exec(text))) { const x = +m[1], y = +m[2], z = +m[3]; if (!isFinite(x + y + z)) throw new Error('a vertex with numbers that cannot be read: ' + m[0]); tri.push(pts.length / 3); pts.push(x, y, z) }
    if (tri.length % 3) throw new Error('a facet without three vertices')
  }
  if (!tri.length) throw new Error('the STL file has no triangles')
  for (let i = 0; i < pts.length; i += 3) { const y = pts[i + 1]; pts[i + 1] = pts[i + 2]; pts[i + 2] = -y }   // z up to y up
  return weld(pts, [{ name: 'model', tri }])
}

// ---------- glTF 2.0: .glb, or .gltf with its buffers inside (data: links); y up like .obj ----------
export function parseGltf (buf) {
  let json, bin = null
  if (buf.length >= 12 && buf.readUInt32LE(0) === 0x46546C67) {               // 'glTF'
    let o = 12
    while (o + 8 <= buf.length) {
      const len = buf.readUInt32LE(o), type = buf.readUInt32LE(o + 4), data = buf.subarray(o + 8, o + 8 + len)
      if (type === 0x4E4F534A) json = JSON.parse(data.toString('utf8')); else if (type === 0x004E4942) bin = data
      o += 8 + len
    }
  } else json = JSON.parse(buf.toString('utf8'))
  if (!json || !json.asset) throw new Error('not a glTF file')
  if (!/^2\./.test(String(json.asset.version))) throw new Error('only glTF 2.0 can be read')
  const used = [].concat(json.extensionsRequired || [])
  if (used.length) throw new Error(`the file needs ${used.join(', ')} (compressed): export it again without compression`)
  const buffers = (json.buffers || []).map((b, i) => {
    if (b.uri === undefined) { if (!bin) throw new Error('the .glb has no binary data'); return bin }
    const m = /^data:[^,]*;base64,(.*)$/.exec(b.uri)
    if (!m) throw new Error('this .gltf keeps its data in another file (' + b.uri + '): export it as .glb, one file')
    return Buffer.from(m[1], 'base64')
  })
  const read = (ai, size) => {
    const a = json.accessors[ai]
    if (!a || a.bufferView === undefined || a.sparse) throw new Error('an accessor the kit cannot read (sparse or empty)')
    const v = json.bufferViews[a.bufferView], b = buffers[v.buffer], base = (v.byteOffset || 0) + (a.byteOffset || 0)
    const per = { 5126: 4, 5125: 4, 5123: 2, 5121: 1 }[a.componentType]
    if (!per) throw new Error('numbers of a kind the kit cannot read (' + a.componentType + ')')
    const stride = v.byteStride || per * size, out = new Array(a.count * size)
    const get = { 5126: o => b.readFloatLE(o), 5125: o => b.readUInt32LE(o), 5123: o => b.readUInt16LE(o), 5121: o => b.readUInt8(o) }[a.componentType]
    for (let i = 0; i < a.count; i++) for (let k = 0; k < size; k++) out[i * size + k] = get(base + i * stride + k * per)
    return out
  }
  const mul = (A, B) => { const C = new Array(16).fill(0); for (let r = 0; r < 4; r++) for (let c = 0; c < 4; c++) for (let k = 0; k < 4; k++) C[c * 4 + r] += A[k * 4 + r] * B[c * 4 + k]; return C }
  const local = nd => {
    if (nd.matrix) return nd.matrix
    const [x, y, z, w] = nd.rotation || [0, 0, 0, 1], [sx, sy, sz] = nd.scale || [1, 1, 1], [tx, ty, tz] = nd.translation || [0, 0, 0]
    return [(1 - 2 * (y * y + z * z)) * sx, 2 * (x * y + z * w) * sx, 2 * (x * z - y * w) * sx, 0,
      2 * (x * y - z * w) * sy, (1 - 2 * (x * x + z * z)) * sy, 2 * (y * z + x * w) * sy, 0,
      2 * (x * z + y * w) * sz, 2 * (y * z - x * w) * sz, (1 - 2 * (x * x + y * y)) * sz, 0, tx, ty, tz, 1]
  }
  const pts = [], parts = []
  const visit = (ni, M, depth) => {
    if (depth > 64) throw new Error('the scene is nested too deep')
    const nd = json.nodes[ni]; if (!nd) return
    const W = mul(M, local(nd))
    if (nd.mesh !== undefined) {
      const mesh = json.meshes[nd.mesh], tri = []
      for (const pr of mesh.primitives || []) {
        if (pr.mode !== undefined && pr.mode !== 4) continue                      // only triangles
        if (pr.attributes.POSITION === undefined) continue
        const P = read(pr.attributes.POSITION, 3), start = pts.length / 3
        for (let i = 0; i < P.length; i += 3) pts.push(W[0] * P[i] + W[4] * P[i + 1] + W[8] * P[i + 2] + W[12], W[1] * P[i] + W[5] * P[i + 1] + W[9] * P[i + 2] + W[13], W[2] * P[i] + W[6] * P[i + 1] + W[10] * P[i + 2] + W[14])
        const I = pr.indices !== undefined ? read(pr.indices, 1) : Array.from({ length: P.length / 3 }, (_, i) => i)
        for (let i = 0; i + 2 < I.length; i += 3) tri.push(start + I[i], start + I[i + 1], start + I[i + 2])
      }
      if (tri.length) parts.push({ name: mesh.name || nd.name || 'part', tri })
    }
    for (const c of nd.children || []) visit(c, W, depth + 1)
  }
  const I4 = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]
  const scene = json.scenes && json.scenes[json.scene || 0]
  const roots = scene ? scene.nodes || [] : (json.nodes || []).map((_, i) => i)
  for (const r of roots) visit(r, I4, 0)
  if (!parts.length) throw new Error('the glTF file has no triangle meshes')
  return weld(pts, parts)
}

// points that are the same become one (STL and glTF repeat them at every seam)
function weld (pts, parts) {
  const map = new Map(), out = [], id = new Int32Array(pts.length / 3)
  for (let i = 0; i < id.length; i++) {
    const k = pts[i * 3].toFixed(5) + ',' + pts[i * 3 + 1].toFixed(5) + ',' + pts[i * 3 + 2].toFixed(5)
    let j = map.get(k)
    if (j === undefined) { j = out.length / 3; map.set(k, j); out.push(pts[i * 3], pts[i * 3 + 1], pts[i * 3 + 2]) }
    id[i] = j
  }
  return { pts: out, parts: parts.map(p => ({ name: p.name, tri: p.tri.map(k => id[k]) })) }
}

export const FORMATS = ['.obj', '.stl', '.glb', '.gltf']
function parse (input, ext) {
  const buf = Buffer.isBuffer(input) ? input : Buffer.from(String(input), 'utf8')
  if (ext === '.stl') return parseStl(buf)
  if (ext === '.glb' || ext === '.gltf') return parseGltf(buf)
  return parseObj(buf.toString('utf8'))
}

export function convert (input, { word = 'model', from = 'model.obj', max = MAX_TRIANGLES } = {}) {
  let { pts, parts } = parse(input, path.extname(from).toLowerCase())
  const before = parts.reduce((s, p) => s + p.tri.length / 3, 0)
  parts = fewerParts(parts)
  const sm = simplify(pts, parts, max)
  const c = compact(sm.pts, sm.parts)
  const points = fit(c.pts)
  const triangles = c.parts.reduce((s, p) => s + p.tri.length / 3, 0)
  const info = { word, points: points.length / 3, triangles, parts: c.parts.length, simplified: sm.simplified, before }
  const head = [
    `// ${word}: a 3D look made from ${from} by Hydra 0pent0cl0se (tools/model2js.mjs)`,
    `// ${info.points} points, ${triangles} triangles in ${info.parts} part${info.parts === 1 ? '' : 's'}` + (sm.simplified ? `; simplified from ${before} triangles` : ''),
    `// Use it like the kit's own models: ${word}({ spread, skin, react, spin, tilt, distance }).out()`,
    '// This file is data: the kit reads the numbers below and never runs it. Delete it to make it again from ' + from + '.'
  ]
  const body = JSON.stringify({ name: word, from, parts: c.parts.map(p => ({ name: p.name, triangles: p.tri })), points })
  return { js: head.join('\n') + '\nmodel3d(' + body + ')\n', info }
}

// by hand, or from the server: node tools/model2js.mjs in.obj [out.js]; prints what it made as one line of JSON
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const [inFile, outArg] = process.argv.slice(2)
  if (!inFile) { console.error('node tools/model2js.mjs model.obj|.stl|.glb|.gltf [out.js]'); process.exit(2) }
  try {
    const outFile = outArg || inFile.replace(/\.(obj|stl|glb|gltf)$/i, '') + '.js'
    const word = path.basename(outFile, '.js')
    const { js, info } = convert(fs.readFileSync(inFile), { word, from: path.basename(inFile) })
    fs.writeFileSync(outFile + '.part', js)
    fs.renameSync(outFile + '.part', outFile)
    console.log(JSON.stringify(info))
  } catch (e) { console.error(e.message || String(e)); process.exit(1) }
}
