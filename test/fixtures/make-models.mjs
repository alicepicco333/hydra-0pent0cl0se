// Makes ring.stl (binary, z up) and ring.glb (two meshes, the stem moved by its node) from ring.obj, for test/models.mjs.
//   node test/fixtures/make-models.mjs
import fs from 'node:fs'
import { parseObj } from '../../tools/model2js.mjs'
const here = new URL('.', import.meta.url)
const { pts, parts } = parseObj(fs.readFileSync(new URL('ring.obj', here), 'utf8'))
// STL: every triangle with its three corners; obj y up -> stl z up
const all = parts.flatMap(p => p.tri), stl = Buffer.alloc(84 + all.length / 3 * 50)
stl.write('ring test model', 0); stl.writeUInt32LE(all.length / 3, 80)
for (let t = 0; t < all.length / 3; t++) for (let k = 0; k < 3; k++) {
  const i = all[t * 3 + k] * 3, o = 84 + t * 50 + 12 + k * 12
  stl.writeFloatLE(pts[i], o); stl.writeFloatLE(-pts[i + 2], o + 4); stl.writeFloatLE(pts[i + 1], o + 8)
}
fs.writeFileSync(new URL('ring.stl', here), stl)
// GLB: one mesh per part; the stem's points are stored 5 lower and its node moves them back up
const bins = [], views = [], accs = [], meshes = [], nodes = []
let off = 0
const add = (arr, Type, target) => { const b = Buffer.from(new Type(arr).buffer); views.push({ buffer: 0, byteOffset: off, byteLength: b.length, target }); bins.push(b); off += b.length; while (off % 4) { bins.push(Buffer.alloc(1)); off++ } return views.length - 1 }
parts.forEach((p, n) => {
  const used = [...new Set(p.tri)], local = new Map(used.map((k, i) => [k, i])), drop = n === 1 ? 5 : 0
  const P = used.flatMap(k => [pts[k * 3], pts[k * 3 + 1] - drop, pts[k * 3 + 2]])
  const lo = [0, 1, 2].map(c => Math.min(...P.filter((_, i) => i % 3 === c))), hi = [0, 1, 2].map(c => Math.max(...P.filter((_, i) => i % 3 === c)))
  accs.push({ bufferView: add(P, Float32Array, 34962), componentType: 5126, count: used.length, type: 'VEC3', min: lo, max: hi })
  accs.push({ bufferView: add(p.tri.map(k => local.get(k)), Uint16Array, 34963), componentType: 5123, count: p.tri.length, type: 'SCALAR' })
  meshes.push({ name: p.name, primitives: [{ attributes: { POSITION: accs.length - 2 }, indices: accs.length - 1 }] })
  nodes.push({ mesh: n, ...(drop ? { translation: [0, drop, 0] } : {}) })
})
const bin = Buffer.concat(bins)
const json = Buffer.from(JSON.stringify({ asset: { version: '2.0' }, scene: 0, scenes: [{ nodes: nodes.map((_, i) => i) }], nodes, meshes, accessors: accs, bufferViews: views, buffers: [{ byteLength: bin.length }] }))
const jpad = Buffer.concat([json, Buffer.alloc((4 - json.length % 4) % 4, 0x20)])
const head = Buffer.alloc(12); head.writeUInt32LE(0x46546C67, 0); head.writeUInt32LE(2, 4); head.writeUInt32LE(12 + 8 + jpad.length + 8 + bin.length, 8)
const ch = (len, type) => { const b = Buffer.alloc(8); b.writeUInt32LE(len, 0); b.writeUInt32LE(type, 4); return b }
fs.writeFileSync(new URL('ring.glb', here), Buffer.concat([head, ch(jpad.length, 0x4E4F534A), jpad, ch(bin.length, 0x004E4942), bin]))
console.log('ring.stl', stl.length, 'bytes; ring.glb', 12 + 16 + jpad.length + bin.length, 'bytes')
