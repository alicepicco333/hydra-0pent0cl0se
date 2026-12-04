// Hydra 0pent0cl0se effects in the manner of TouchDesigner, for any chain: chrome().ascii().out()
// Two parameters 0..1 and react, as everywhere. halftone, dither and ascii belong last, just before .melt() or .out().
;(() => {
  'use strict'
  const F = window.__fungal || {}
  const K = F.diagramKit
  if (!K) { console.warn('effects.js needs diagrams.js'); return }
  const { p01, bass } = K
  const proto = Object.getPrototypeOf(window.osc())
  const f = (name, type, inputs, glsl) => window.setFunction({ name, type, inputs: inputs.map(n => ({ type: 'float', name: n, default: 0 })), glsl })
  const push = r => () => Math.min(1.2, bass() * p01(r)), hit = r => () => (window.mic ? mic.kick : 0) * Math.min(1, p01(r) * 2)
  const method = (name, fn) => { if (name in proto) console.warn('Hydra 0pent0cl0se: .' + name + ' already existed'); proto[name] = fn }
  const rows = v => () => Math.round(150 - 125 * p01(v))
  const cols = v => () => Math.round(rows(v)() * window.width / window.height)

  f('fxHalftone', 'color', ['n', 'soft', 'hit'], `
   float s = resolution.y / n; vec2 g = fract(gl_FragCoord.xy / s) - 0.5; float l = dot(_c0.rgb, vec3(0.3, 0.6, 0.1));
   float d = smoothstep(0.06 + soft * 0.3, -0.06, length(g) - sqrt(l) * 0.62); vec3 k = mix(vec3(0.835, 0.839, 0.859), fsBlueHi, step(0.2, hit) * step(0.55, l));
   return vec4(k * d, 1.0);`)
  f('fxDither', 'color', ['n', 'lv', 'hit'], `
   vec2 q = floor(gl_FragCoord.xy / max(1.0, floor(resolution.y / n))); float th = 0.0, w = 0.25; vec2 m = q;
   for (int i = 0; i < 3; i++) { vec2 r = mod(m, 2.0); th += (mod(r.x + r.y, 2.0) * 2.0 + r.y) * w * 0.25 * 4.0 * 0.25; m = floor(m / 2.0); w *= 0.25; th = th; }
   float l = dot(_c0.rgb, vec3(0.3, 0.6, 0.1)); float k = 1.0 + floor(lv * 3.0); float z = floor(l * k + th * 3.0) / k; vec3 c = mix(vec3(0.835, 0.839, 0.859), fsBlueHi, step(0.2, hit) * step(0.6, l));
   return vec4(c * min(1.0, z), 1.0);`)
  f('fxAscii', 'color', ['n', 'hit'], `
   float s = resolution.y / n; vec2 g = floor(fract(gl_FragCoord.xy / s) * vec2(7.0)) - 1.0; float l = dot(_c0.rgb, vec3(0.3, 0.6, 0.1));
   float b = 0.0; if (l > 0.08) b = 4096.0; if (l > 0.18) b = 65600.0; if (l > 0.28) b = 332772.0; if (l > 0.38) b = 15255086.0; if (l > 0.5) b = 23385164.0; if (l > 0.62) b = 15252014.0; if (l > 0.74) b = 13199452.0; if (l > 0.86) b = 11512810.0;
   float i = g.x + g.y * 5.0, on = (g.x < 0.0 || g.y < 0.0 || g.x > 4.0 || g.y > 4.0) ? 0.0 : mod(floor(b / pow(2.0, i)), 2.0); vec3 c = mix(vec3(0.835, 0.839, 0.859), fsBlueHi, step(0.2, hit) * step(0.5, l));
   return vec4(c * on * (0.35 + l), 1.0);`)
  f('fxSlice', 'coord', ['n', 'amt'], `
   float k = floor(_st.y * n), q = floor(time * 5.0); float r = fract(sin(k * 91.7 + q * 3.1) * 4375.5); return vec2(fract(_st.x + (r - 0.5) * amt * step(0.55, fract(r * 7.3))), _st.y);`)
  f('fxStreak', 'coord', ['amt', 'len'], `
   float k = floor(_st.y * 240.0), r = fract(sin(k * 12.98) * 4375.5), seg = 3.0 + floor((1.0 - len) * 22.0 * (0.5 + r)); float x = (floor(_st.x * seg + r * 5.0 + time * 0.1) - r * 5.0 - time * 0.1) / seg;
   return vec2(mix(_st.x, x, step(1.0 - amt, fract(r * 13.7 + 0.1 * sin(time + k * 0.02)))), _st.y);`)
  f('fxMax', 'combine', [], 'return vec4(max(_c0.rgb, _c1.rgb), 1.0);')

  method('halftone', function (size = 0.5, soft = 0.3, react = 0.5) { return this.pixelate(cols(size), rows(size)).fxHalftone(rows(size), () => p01(soft), hit(react)) })
  method('dither', function (size = 0.4, levels = 0.3, react = 0.5) { return this.fxDither(() => Math.round(540 - 460 * p01(size)), () => p01(levels), hit(react)) })
  method('ascii', function (size = 0.5, contrast = 0.5, react = 0.5) { return this.contrast(() => 0.7 + 1.2 * p01(contrast)).pixelate(cols(size), rows(size)).fxAscii(rows(size), hit(react)) })
  method('slice', function (count = 0.5, amount = 0.4, react = 0.5) { return this.fxSlice(() => 4 + 60 * p01(count), () => 0.5 * p01(amount) * (0.3 + 0.7 * p01(react) * bass() * 2)) })
  method('streak', function (amount = 0.5, length = 0.5, react = 0.5) { return this.fxStreak(() => Math.min(1, 0.8 * p01(amount) + push(react)() * 0.4), () => p01(length)) })
  method('trails', function (length = 0.6, zoom = 0.6, react = 0.5) {
    return this.fxMax(src(o0).scale(() => 1 + (p01(zoom) - 0.5) * 0.04 + push(react)() * 0.015).brightness(() => -0.06 + 0.055 * p01(length)))
  })
  F.effects = ['halftone', 'dither', 'ascii', 'slice', 'streak', 'trails']
})()
