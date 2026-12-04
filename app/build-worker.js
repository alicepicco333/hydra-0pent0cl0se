// Builds the 3D models away from the page, so the picture never stops (see app/build.js, L.load).
'use strict'
const root = new URL('..', self.location.href)
const netFetch = self.fetch.bind(self), waits = []
self.fetch = u => { const p = netFetch(new URL(u, root)); return p }
self.window = self
self.document = { createElement: () => new OffscreenCanvas(1, 1), fonts: self.fonts }
const none = () => none
const F = self.__fungal = { worker: {}, accent: {}, report: none, diagramKit: { add: none }, matter: { COMMON: '', regl: Object.assign(none, { prop: none }), cmd: none, uniforms: none, make: none, points: none, shader: none, mesh: none, looks: [] } }
importScripts('build.js', 'vibes1.js', 'vibes2.js', 'vibes3.js')
waits.push(netFetch(new URL('data/land.json', root)).then(r => r.json()).then(j => { F.land = j }).catch(none))
// the letters used in 3D: the kit's own files; symbols come from the system
for (const css of ['app/fonts.css', 'app/kit.css']) waits.push(netFetch(new URL(css, root)).then(r => r.text()).then(t => Promise.all([...t.matchAll(/@font-face\s*\{([^}]*)\}/g)].map(m => {
  const fam = /font-family:\s*['"]?([^;'"]+)/.exec(m[1]), url = /url\(['"]?([^'")]+)/.exec(m[1]), w = /font-weight:\s*([^;]+)/.exec(m[1])
  if (!fam || !url || !/code-gothic|JetBrains/.test(fam[1])) return null
  const f = new FontFace(fam[1], `url(${new URL(url[1], new URL(css, root))})`, w ? { weight: w[1].trim() } : {})
  self.fonts.add(f)
  return f.load().catch(none)
}))).catch(none))
const ready = Promise.all(waits)
self.onmessage = async e => {
  const { name, word } = e.data
  try { await ready; const r = F.worker[name](word); self.postMessage({ name, word, d: r.d, few: r.few }, [r.d.buffer]) } catch (err) { self.postMessage({ name, word, error: String(err && err.message || err) }) }
}
