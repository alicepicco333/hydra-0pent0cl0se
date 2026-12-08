// Hydra 0pent0cl0se .cut(size, x, y, turn): the model alone, without its black background, to lay over anything with .layer():
//   archive().layer(amanita().cut()).out()
//   archive().layer(amanita().cut(0.5, -0.5, 0)).layer(heart().cut(0.4, 0.6, 0.2)).out()
// size 1 = as it is; x and y -1..1 = where its middle goes, from the centre to the edges; turn 1 = a full turn. Outside there is nothing: no copies.
// 3D models are cut along their outline, so their dark parts stay solid; any other picture loses its black parts.
;(() => {
  'use strict'
  const F = window.__fungal || {}, Hidden = F.libs && F.libs.Hidden, proto = Object.getPrototypeOf(window.osc())
  if (!Hidden || 'cut' in proto) return
  window.setFunction({ name: 'fxCut', type: 'src', inputs: [{ type: 'sampler2D', name: 'tex', default: NaN }, ...['size', 'x', 'y', 'turn', 'real'].map(name => ({ type: 'float', name, default: 0 }))], glsl: `
   vec2 as = vec2(resolution.x / resolution.y, 1.0), q = (_st - 0.5 - vec2(x, -y) * 0.5) * as; float g = turn * 6.28318; q = mat2(cos(g), -sin(g), sin(g), cos(g)) * q; vec2 u = q / as / max(abs(size), 0.001) + 0.5; vec2 e = abs(u - 0.5); vec4 c = texture2D(tex, u);
   float w = max(c.r, max(c.g, c.b)), al = real > 0.5 ? c.a : smoothstep(0.02, 0.12, w);
   if (real > 0.5) c.rgb = min(c.rgb / max(al, 0.02), vec3(1.0));
   al *= step(max(e.x, e.y), 0.5);
   return vec4(c.rgb * step(0.002, al), al);` })
  const num = (v, d) => typeof v === 'function' ? v : () => (v === undefined ? d : +v)
  proto.cut = function (size = 1, x = 0, y = 0, turn = 0) {
    const first = this.transforms && this.transforms[0], tex = first && first.userArgs && first.userArgs[0], L = tex && tex.look, s = num(size, 1)
    const val = f => { const v = f(F.hydra.synth); return typeof v === 'number' ? v : 1 }
    const mark = () => { if (L) L.cutSeen = performance.now() }
    mark()
    return window.fxCut(new Hidden(this), () => { mark(); return val(s) }, x, y, turn, L && L.solid ? 1 : 0)
  }
  if (F.effects) F.effects.push('cut')

  // .material('metal'): a 3D look in another material, instead of its own: stone bone wet metal glass lines.
  //   amanita().material('glass')   .material('default') or .material() = its own again
  // Models get it in 3D (light on the real surface); other 3D looks get it on their picture (fxLook in matter.js).
  const MATERIALS = ['stone', 'bone', 'wet', 'metal', 'glass', 'lines']
  proto.material = function (m) {
    const first = this.transforms && this.transforms[0], tex = first && first.userArgs && first.userArgs[0], L = tex && tex.look
    if (!L || !L.view) throw new Error(".material() works on 3D looks, right after them: amanita().material('metal')")
    if (m === undefined || m === null || m === '' || /^(default|own)$/i.test(String(m))) { L.mat = L.smat = undefined; return this }
    const k = typeof m === 'number' ? Math.round(m) : MATERIALS.indexOf(String(m).toLowerCase())
    if (!(k >= 0 && k < MATERIALS.length)) throw new Error(`.material: "${m}" is not a material; use ${MATERIALS.join(', ')} or default`)
    if (L.model) L.mat = k; else L.smat = k
    return this
  }
  if (F.effects) F.effects.push('material')

  // def: "the default" in any number slot, when you do not remember it: gills(def, 0.8)  osc(def, 0.1)
  if (!('def' in window)) Object.defineProperty(window, 'def', { value: undefined, writable: false, enumerable: false })
  // Hydra itself stops on an empty slot (osc(undefined, 0.1)): before a chain is compiled, each empty slot gets its default
  const fill = (chain, seen = new Set()) => {
    if (!chain || !chain.transforms || seen.has(chain)) return
    seen.add(chain)
    for (const t of chain.transforms) {
      const inputs = (t.transform && t.transform.inputs) || []
      if (!Array.isArray(t.userArgs)) continue
      t.userArgs = t.userArgs.map((v, i) => (v === undefined || v === null) && inputs[i] && inputs[i].default !== undefined && !Number.isNaN(inputs[i].default) ? inputs[i].default : v)
      for (const v of t.userArgs) if (v && v.transforms) fill(v, seen)
    }
  }
  const glsl = proto.glsl
  if (typeof glsl === 'function') proto.glsl = function (...x) { fill(this); return glsl.apply(this, x) }
})()
