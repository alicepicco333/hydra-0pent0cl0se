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
})()
