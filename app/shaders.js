// Hydra 0pent0cl0se: patterns drawn on the graphics card (GLSL, no canvas, sharp at any size).
// Parameters 0..1, the last one is react. In the GLSL: a, b = the first two parameters,
// push = bass x react, hit = 1 on a kick x react, p = centred coordinates (height = 1), lw = one pixel at 720.
;(() => {
  'use strict'
  const K = (window.__fungal || {}).diagramKit
  if (!K) { console.warn('shaders.js needs diagrams.js'); return }
  const { add } = K
  const names = {}
  const M = window.__fungal.matter
  function pattern (name, code) {
    const fn = M.make(name, L => M.shaderCmd(L, `
  #define time t
  #define resolution res
  float val(vec2 _st, out float on) { vec2 p = (_st - 0.5) * vec2(res.x / res.y, 1.0); float lw = 1.0 / 720.0, v = 0.0; on = 0.0; vec3 grey = GREY;
  ${code}
  return clamp(v, 0.0, 1.0); }`, `
  vec2 u = gl_FragCoord.xy / res, as = vec2(res.y / res.x, 1.0); u += mouse * 0.03; float on, x, v0 = val(u, on); vec2 gr = vec2(0.0); float av = 0.0, shw = 0.0;
  for (int i = 0; i < 8; i++) { float an = float(i) * PI / 4.0; vec2 d = vec2(cos(an), sin(an)); float h = val(u + d * as * 0.0045, x), h2b = val(u + d * as * 0.011, x); gr -= d * (h + 0.6 * h2b); av += h + h2b; }
  for (int i = 1; i < 4; i++) shw += val(u + vec2(-0.6, -0.8) * as * 0.007 * float(i), x); av /= 16.0; shw /= 3.0;
  vec3 n = normalize(vec3(gr * 0.5, 1.0)), l = normalize(vec3(-0.55 + mouse.x, -0.75 + mouse.y, 0.75)); float df = max(0.0, dot(n, l)), sp = pow(max(0.0, dot(reflect(vec3(0.0, 0.0, -1.0), n), l)), 18.0);
  c = GREY * (v0 * (0.10 + 0.75 * df + sp * 0.8) + (1.0 - v0) * (0.035 + 0.05 * max(0.0, 0.5 - shw) + 0.05 * av)); c = mix(c, BLUE * (0.5 + 0.8 * df + sp), step(0.5, on) * v0); c *= 1.0 - 0.35 * dot(p, p);`))
    names[name] = (a = 0.5, b = 0.5, react = 0.5) => fn(a, b, react)
  }

  // chladni(n, m, react): sand figures on a ringing plate
  pattern('chladni', `
   float n = 1.0 + floor(a * 7.0), m = n + 1.0 + floor(b * 6.0) + floor(push * 2.5);
   vec2 q = p * 3.14159;
   float f = cos(n * q.x) * cos(m * q.y) - cos(m * q.x) * cos(n * q.y);
   float g = fract(sin(dot(floor(_st * resolution.xy / 2.0), vec2(12.9898, 78.233)) + floor(time * 12.0)) * 43758.5453);
   v = step(abs(f) * (2.6 - push), 0.15 + g * 0.5);
   on = step(abs(f), 0.05) * step(0.2, hit);`)
  // moire(lines, shift, react): two fans of rings sliding over each other
  pattern('moire', `
   float k = 60.0 + a * 260.0; vec2 o = vec2(cos(time * 0.2), sin(time * 0.27)) * (0.02 + b * 0.35 + push * 0.12);
   float x = step(0.0, sin(length(p - o) * k)), y = step(0.0, sin(length(p + o) * k));
   v = abs(x - y); on = x * y * step(0.2, hit); v = max(v, on);`)
  // truchet(tiles, width, react): quarter circles on tiles that flip with the sound
  pattern('truchet', `
   vec2 g = p * (3.0 + floor(a * 15.0)), id = floor(g), f = fract(g) - 0.5;
   float h = fract(sin(dot(id, vec2(41.3, 289.1))) * 4375.85);
   float t = fract(h + floor(time * (0.3 + h) + push * 2.0) * 0.37);
   if (t > 0.5) f.x = -f.x;
   float w = 0.04 + b * 0.16, s = 0.02;
   float e = min(abs(length(f - 0.5) - 0.5), abs(length(f + 0.5) - 0.5));
   v = 1.0 - smoothstep(w, w + s, e); on = step(0.86, h) * step(0.15, hit);`)
  // tunnel(rings, twist, react): flat rings and spokes going inward
  pattern('tunnel', `
   float r = length(p) + 0.001, an = atan(p.y, p.x) / 6.28318, n = 4.0 + floor(a * 14.0);
   float z = 0.35 / r + time * 0.35 + push * 0.4, u = an * n * 2.0 + floor(b * 5.0) * floor(z * 2.0) * 0.5;
   float c = mod(floor(u + 0.0) + floor(z * 4.0), 2.0);
   v = c * smoothstep(0.02, 0.14, r); on = step(mod(floor(z * 4.0), 6.0), 0.5) * step(0.15, hit);`)
  // flower(size, width, react): the flower of life, overlapping circles on a triangle grid
  pattern('flower', `
   float s = 0.06 + a * 0.16, w = 0.002 + b * 0.008 + push * 0.006, e = 9.0;
   vec2 k = vec2(p.x - p.y * 0.57735, p.y * 1.154701) / s, i = floor(k);
   for (int y = -2; y <= 3; y++) for (int x = -2; x <= 3; x++) {
     vec2 j = i + vec2(float(x), float(y)), c = vec2(j.x + j.y * 0.5, j.y * 0.8660254) * s;
     if (length(c) < 0.46 - s * 0.8 || length(c) < s * 1.1) e = min(e, abs(length(p - c) - s));
   }
   float o = abs(length(p) - 0.47);
   v = 1.0 - smoothstep(w, w + lw, min(e, o)); on = step(0.15, hit) * step(abs(length(p) - (1.0 - hit) * 0.5), 0.07);`)
  // mandala(petals, layers, react): rings of petals turning against each other
  pattern('mandala', `
   float r = length(p), n = 4.0 + floor(a * 14.0), L = 2.0 + floor(b * 6.0), x = r / 0.48 * L, i = floor(x), f = fract(x);
   float dir = mod(i, 2.0) * 2.0 - 1.0, an = atan(p.y, p.x) + dir * (time * 0.08 + push * 0.25) + i * 0.4;
   float k = n * (1.0 + mod(i, 3.0) * 0.5 - 0.0); k = floor(k);
   float c = abs(sin(an * k * 0.5)), edge = 0.12 + 0.75 * c;
   float w = 0.035 * L * 0.3 + 0.02;
   v = (step(abs(f - edge), w) + step(f, 0.03 * L * 0.4) + step(abs(f - 0.45 * edge), w * 0.7)) * step(i, L - 1.0);
   on = step(0.15, hit) * step(abs(i - floor((1.0 - hit) * L)), 0.5);`)
  // ripple(sources, waves, react): waves from several points crossing each other
  pattern('ripple', `
   float n = 2.0 + floor(a * 5.0), k = 40.0 + b * 120.0, s = 0.0;
   for (int i = 0; i < 7; i++) { float j = float(i); if (j < n) { float t = 6.28318 * j / n + time * 0.1; s += sin(length(p - vec2(cos(t), sin(t)) * 0.36) * k - time * 4.0 - push * 5.0); } }
   s /= n; v = smoothstep(0.1, 0.22, s); on = step(0.45, s) * step(0.15, hit);`)
  // weave(threads, gap, react): threads over and under each other; the bass pulls them
  pattern('weave', `
   vec2 g = p * (6.0 + a * 34.0); g += vec2(sin(g.y * 0.35 + time), sin(g.x * 0.35 + time * 0.8)) * (0.12 + push * 0.9);
   vec2 id = floor(g), f = abs(fract(g) - 0.5); float w = 0.47 - b * 0.3, up = mod(id.x + id.y, 2.0);
   float hx = step(f.y, w), hy = step(f.x, w), edge = 0.07;
   float top = mix(hx * step(f.y, w - edge), hy * step(f.x, w - edge) * 0.55, up);
   float under = mix(hy * (1.0 - hx) * 0.55, hx * (1.0 - hy), up);
   v = max(top, under); on = step(mod(id.y, 7.0), 0.5) * (1.0 - up) * step(0.15, hit);`)
  // gasket(depth, spin, react): the Sierpinski triangle folding in on itself
  pattern('gasket', `
   float an = time * (b - 0.5) * 0.5 ; vec2 q = mat2(cos(an), -sin(an), sin(an), cos(an)) * (p * vec2(1.0, -1.0)) * (2.1 - push * 0.5); q.y += 0.18;
   float s = 1.0, n = 2.0 + floor(a * 6.0);
   for (int i = 0; i < 8; i++) if (float(i) < n) {
     q.x = abs(q.x);
     vec2 c0 = vec2(0.0, 1.0), c1 = vec2(0.8660254, -0.5);
     q = length(q - c0) < length(q - c1) ? q * 2.0 - c0 : q * 2.0 - c1; s *= 2.0;
   }
   float e = max(abs(q.x) * 0.8660254 + q.y * 0.5, -q.y) - 0.5;
   v = 1.0 - smoothstep(0.0, lw * s * 2.0, e); on = step(p.y, (1.0 - hit) * 1.2 - 0.6) * step(0.15, hit);`)
  add(names)
})()
