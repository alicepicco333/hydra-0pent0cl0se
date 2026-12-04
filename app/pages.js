// Hydra 0pent0cl0se pages: looks made of text and data, and effects that melt, sort and break a picture.
// Looks: name(a, b, react). Effects work after any look with a dot: marble().pixelsort().out()
;(() => {
  'use strict'
  const F = window.__fungal || {}, M = F.matter, K = F.diagramKit, W = F.worldKit
  if (!M || !K || !W) { console.warn('pages.js needs worlds.js'); return }
  const { regl, make, shaderCmd, cmd, COMMON, uniforms } = M, { p01, bass } = K, { names, pic, quad } = W

  // ---------- text ----------
  const page = (w, h, draw, sharp) => { const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'); g.fillStyle = '#000'; g.fillRect(0, 0, w, h); g.textBaseline = 'middle'; let s = 7; draw(g, () => { s = (s * 16807) % 2147483647; return (s & 0xfffff) / 0x100000 }); const t = regl.texture({ data: c, min: sharp ? 'linear' : 'linear mipmap linear', mag: 'linear', mipmap: sharp ? false : 'nice', wrap: 'repeat' }); c.width = 1; return t }
  const letters = fonts => Promise.all(fonts.map(f => document.fonts.load(f)))
  // a look that reads a drawn page: the page is made when the look starts, again when the letters have loaded
  function paper (name, def, draw, code) {
    names[name] = make(name, L => {
      L.def = def
      let tex = null, again = true
      L.load = () => { if (tex) tex.destroy(); tex = page(2048, 2048, draw); if (again) { again = false; letters(["800 40px 'Inter Tight'", "400 40px 'JetBrains Mono'", "700 40px 'JetBrains Mono'"]).then(() => { if (tex) L.load() }).catch(() => {}) } }
      L.free = () => { if (tex) tex.destroy(); tex = null }
      L.extra = { tex: () => tex }
      const c = shaderCmd(L, 'uniform sampler2D tex;', code)
      return () => { if (!tex) L.load(); c() }
    })
  }
  const WORDS = ['FOLDER', 'BOX', 'LOAN', 'ITEM', 'SHELF', 'NEGATIVE', 'COPY', 'LETTER', 'INDEX', 'UNDATED', 'MAP', 'PLATE', 'TAPE', 'SERIES', 'FRAGMENT', 'NOTE', 'RETURNED', 'MISSING']
  // index(size, speed, react): huge archive cards and numbers
  paper('index', [0.4, 0.4, 0.5], (g, R) => {
    for (let r = 0; r < 4; r++) {
      let x = 0
      while (x < 1800) {
        const wd = WORDS[Math.floor(R() * WORDS.length)], num = String(Math.floor(R() * 9000) + 100), big = R() > 0.45 ? num : wd
        g.font = "800 330px 'Inter Tight', sans-serif"; g.textAlign = 'left'
        let w = Math.max(420, g.measureText(big).width + 90); if (2048 - x - w < 300) w = 2048 - x
        const y = r * 512 + 10, on = R() > 0.6
        g.fillStyle = on ? '#f00' : '#000'; g.fillRect(x + 8, y, w - 16, 492); g.strokeStyle = '#900'; g.lineWidth = 3; g.strokeRect(x + 8, y, w - 16, 492); g.fillStyle = on ? '#000' : '#f00'
        g.save(); g.beginPath(); g.rect(x + 8, y, w - 16, 492); g.clip(); g.fillText(big, x + 34, y + 250)
        g.font = "700 34px 'JetBrains Mono', monospace"; g.fillText(`${wd} ${num}`, x + 38, y + 50)
        g.font = "400 24px 'JetBrains Mono', monospace"; g.fillText(`${String.fromCharCode(65 + R() * 26)}${Math.floor(R() * 90)}.${Math.floor(R() * 900)}`, x + 38, y + 452)
        for (let k = 0; k < 40; k++) g.fillRect(x + w - 250 + k * 5, y + 430, R() * 4, 40)
        g.restore(); g.globalCompositeOperation = 'lighter'; g.fillStyle = `rgb(0,${20 + Math.floor(R() * 235)},0)`; g.fillRect(x, r * 512, w, 512); g.globalCompositeOperation = 'source-over'; x += w
      }
    }
  }, `float S = mix(0.35, 1.5, a); vec2 q = p * S; float row = floor(q.y * 4.0 + 100.0), sp = (h1(row) * 0.8 + 0.3) * (mod(row, 2.0) * 2.0 - 1.0); vec2 u = vec2(q.x + t * b * 0.22 * sp + h1(row + 3.0), -q.y);
  vec4 k = texture2D(tex, u); float r = h1(floor(texture2D(tex, u, -8.0).g * 120.0 + 0.5) + row), en = band(r), v = k.r; c = GREY * v * (0.50 + en * 0.75); c = mix(c, BLUE * v * 1.5, step(0.86, fract(r * 3.3))); c = mix(c, BLUE * (1.25 - v), step(0.2, hit) * step(0.86, fract(r * 7.7 + floor(t * 2.0) * 0.31))); c *= 1.0 - 0.18 * dot(p, p);`)
  // redact(size, speed, react): text covered and uncovered by the sound
  paper('redact', [0.35, 0.4, 0.5], (g, R) => {
    const T = 'the record of this item was moved without a date and no copy has been kept in the file name of sender place of origin not given see box returned by hand signed and closed until further notice'.split(' ')
    g.font = "400 47px 'JetBrains Mono', monospace"; g.textAlign = 'left'; g.globalCompositeOperation = 'lighter'
    for (let r = 0; r < 28; r++) {
      const y = (r + 0.5) * 2048 / 28, gap = R() > 0.9
      for (let x = 0; x < 2020 && !(gap && x > 700);) { const wd = R() > 0.92 ? String(Math.floor(R() * 9000)) : T[Math.floor(R() * T.length)], w = wd.length * 28.2; if (x + w > 2048) break; g.fillStyle = '#f00'; g.fillText(wd, x, y); g.fillStyle = `rgb(0,${30 + Math.floor(R() * 220)},0)`; g.fillRect(x, y - 29, w, 58); x += w + 28.2 }
    }
  }, `float S = mix(0.3, 1.3, a); vec2 u = vec2(p.x, -p.y) * S * 0.8 + 0.5 + vec2(0.0, t * b * 0.03); vec4 k = texture2D(tex, u); float row = floor(u.y * 28.0), kg = texture2D(tex, vec2((floor(u.x * 2048.0 / 28.2) + 0.5) * 28.2 / 2048.0, (row + 0.5) / 28.0), -8.0).g, id = floor(kg * 40.0 + 0.5), r = h2(vec2(id, mod(row, 28.0))), en = band(r), x = 0.5 + 0.5 * sin(t * (0.25 + r * 0.5) + r * 30.0 + row * 0.2) + en * 0.9 + push * 0.2;
  float cov = smoothstep(0.62, 0.66, x) * step(0.08, kg) * step(abs(fract(u.y * 28.0) - 0.5), 0.40); c = GREY * k.r * 0.85 * (1.0 - cov); c = mix(c, GREY * (0.82 + 0.15 * en), cov); c = mix(c, BLUE * 1.4, cov * step(0.90, fract(r * 5.3))); c = mix(c, BLUE * 1.5, cov * step(0.2, hit) * step(0.75, fract(r * 9.1 + floor(t * 2.0) * 0.37))); c *= 1.0 - 0.25 * dot(p, p);`)

  // datamesh(spread, turn, react): the code in the editor as a structure in space; the same words are joined by lines
  names.datamesh = make('datamesh', L => {
    L.def = [0.4, 0.4, 0.5]; L.solid = true
    const atlas = () => page(1024, 1024, g => { g.fillStyle = '#fff'; g.textAlign = 'center'; g.font = "500 52px 'JetBrains Mono', monospace"; for (let i = 33; i < 127; i++) g.fillText(String.fromCharCode(i), (i % 16 + 0.5) * 64, (Math.floor(i / 16) - 1.5) * 64 + 2) }, true)
    let tex = null, code = null, seen = 0, nq = 0, nl = 0, first = true
    const qb = regl.buffer({ length: 4, type: 'float', usage: 'dynamic' }), lb = regl.buffer({ length: 4, type: 'float', usage: 'dynamic' })
    const build = () => {
      const text = F.cm ? F.cm.getValue() : ''
      if (text === code) return
      code = text
      const own = (text.trim() || 'Hydra 0pent0cl0se()').split('\n').filter(l => l.trim()).slice(0, 40), lines = own.slice(), q = [], l = [], at = {}
      while (lines.length < 22) lines.push(own[lines.length % own.length])
      lines.forEach((s, i) => {
        const y = (i + 0.5) / lines.length * 2 - 1, r = 0.55 + 0.75 * Math.sqrt(1 - y * y * 0.9), n = Math.floor(6.2 / (0.075 / r)), a0 = i * 2.4
        s = s.slice(0, n - 2); const full = (s + '  ').repeat(Math.max(1, Math.floor(n / (s.length + 2)))), da = Math.PI * 2 / Math.max(n, full.length)
        ;[...full].forEach((ch, j) => { const k = ch.charCodeAt(0); if (k > 32 && k < 127) for (const [cx, cy] of [[0, 0], [1, 0], [1, 1], [0, 0], [1, 1], [0, 1]]) q.push(a0 + j * da, y, r, cx - 0.5, cy - 0.5, k, i / lines.length) })
        for (const m of full.matchAll(/[A-Za-z]\w+|\d+(?:\.\d+)?/g)) (at[m[0]] = at[m[0]] || []).push([a0 + (m.index + m[0].length / 2) * da, y, r])
      })
      for (const w in at) for (let i = 1; i < at[w].length && l.length < 60000; i++) { const A = at[w][i - 1], B = at[w][i]; for (let s = 0; s < 12; s++) for (const u of [s / 12, (s + 1) / 12]) l.push(...A, ...B, u, (w.length * 0.37 + i * 0.19) % 1) }
      nq = q.length / 7; nl = l.length / 8; qb(new Float32Array(q.length ? q : 7)); lb(new Float32Array(l.length ? l : 8))
    }
    const PLACE = 'float ang(vec3 q, float k) { return q.x + t * b * 0.14 * (fract(k * 7.7) > 0.5 ? 1.0 : -1.0); } vec3 place(vec3 q, float k) { float r = q.z * (0.75 + a * 0.6) + band(fract(k * 5.3)) * 0.12 + push * 0.05, x = ang(q, k); return vec3(sin(x) * r, -q.y * (0.85 + 0.35 * a), -cos(x) * r); } vec4 see(vec3 P) { P.xz = rot(sw * 0.10 + mouse.x * 2.4) * P.xz; P.yz = rot(0.22 + mouse.y) * P.yz; P.z += 2.6; return vec4(P.x * 1.9 * res.y / res.x, -P.y * 1.9, (P.z - 0.1) / 10.0 * 2.0 * P.z - P.z, P.z); }\n'
    const U = uniforms(L), common = { framebuffer: () => L.fbo, cull: { enable: false } }
    const chars = cmd({ ...common, vert: COMMON + PLACE + 'attribute vec3 q; attribute vec4 m; varying vec2 u; varying float w, k0; void main() { k0 = m.w; float x = ang(q, m.w), s = 0.088 * (1.0 + band(fract(m.w * 5.3)) * 0.4); vec3 P = place(q, m.w) + vec3(cos(x), 0.0, sin(x)) * m.x * s * 0.95 + vec3(0.0, -m.y * s, 0.0); u = (vec2(mod(m.z, 16.0), floor(m.z / 16.0) - 2.0) + m.xy * 0.94 + 0.5) / 16.0; gl_Position = see(P); w = gl_Position.w; }', frag: COMMON + 'uniform sampler2D tex; varying vec2 u; varying float w, k0; void main() { float v = texture2D(tex, u).r; if (v < 0.12) discard; float fg = exp(-max(0.0, w - 1.6) * 0.75) * 1.25 + 0.06; vec3 c = mix(GREY, BLUE * 1.6, clamp(step(0.86, fract(k0 * 13.7)) + step(0.2, hit) * step(0.7, fract(k0 * 9.1 + floor(t * 2.0) * 0.37)), 0.0, 1.0)); gl_FragColor = vec4(c * v * fg * (0.75 + band(fract(k0 * 5.3)) * 0.6), 1.0); }', attributes: { q: { buffer: qb, stride: 28, offset: 0 }, m: { buffer: qb, stride: 28, offset: 12 } }, count: () => nq, depth: { enable: true }, uniforms: Object.assign({ tex: () => tex }, U) })
    const wires = cmd({ ...common, vert: COMMON + PLACE + 'attribute vec3 A, B; attribute vec2 m; varying vec2 v; varying float w; void main() { vec3 P = mix(place(A, 0.1), place(B, 0.1), m.x) * (1.0 - 0.45 * sin(m.x * PI)); v = m; gl_Position = see(P); w = gl_Position.w; }', frag: COMMON + 'varying vec2 v; varying float w; void main() { float x = fract(v.x - t * 0.25 - v.y) * 10.0 - 5.0, run = exp(-x * x); gl_FragColor = vec4((GREY * 0.10 + mix(GREY * 0.5, BLUE, step(0.5, v.y)) * run * (0.5 + push)) * exp(-max(0.0, w - 1.8) * 0.5), 1.0); }', attributes: { A: { buffer: lb, stride: 32, offset: 0 }, B: { buffer: lb, stride: 32, offset: 12 }, m: { buffer: lb, stride: 32, offset: 24 } }, primitive: 'lines', count: () => nl, depth: { enable: false }, blend: { enable: true, func: { src: 'one', dst: 'one' } }, uniforms: U })
    L.load = () => { if (tex) tex.destroy(); tex = atlas(); if (first) { first = false; letters(["500 40px 'JetBrains Mono'"]).then(() => { if (tex) L.load() }).catch(() => {}) } }
    L.free = () => { if (tex) tex.destroy(); tex = null }
    return () => { if (!tex) L.load(); const now = performance.now(); if (now - seen > 500) { seen = now; build() } if (nl) wires(); if (nq) chars() }
  })
  K.add(names)

  // ---------- effects ----------
  const proto = Object.getPrototypeOf(window.osc()), Hidden = F.libs && F.libs.Hidden
  const fx = (name, type, inputs, glsl) => window.setFunction({ name, type, inputs: inputs.map(n => (n[0] === '@' ? { type: 'sampler2D', name: n.slice(1), default: NaN } : { type: 'float', name: n, default: 0 })), glsl })
  const method = (name, fn) => { if (name in proto) console.warn('Hydra 0pent0cl0se: .' + name + ' already existed'); else proto[name] = fn }
  const push = r => () => Math.min(1.2, bass() * p01(r)), hit = r => () => (window.mic ? window.mic.kick : 0) * Math.min(1, p01(r) * 2)
  fx('fxLens', 'coord', ['n', 'amt', 'kick'], `
   vec2 as = vec2(resolution.x / resolution.y, 1.0), p = (_st - 0.5) * as, o = vec2(0.0);
   for (int i = 0; i < 9; i++) { float k = float(i); if (k < n) { float r = (0.12 + 0.15 * fract(sin(k * 12.9) * 4375.5)) * (1.0 + kick * 0.35); vec2 c = vec2(sin(time * (0.11 + 0.03 * k) + k * 2.4) * 0.72, cos(time * (0.13 + 0.02 * k) + k * 1.7) * 0.40), d = p - c; float q = length(d) / r; if (q < 1.0) o = -d * amt * 1.7 * (1.0 - q * q * q * q * 1.6); } }
   return (p + o) / as + 0.5;`)
  fx('fxShatter', 'coord', ['n', 'amt', 'kick'], `
   vec2 as = vec2(resolution.x / resolution.y, 1.0), p = (_st - 0.5) * as, x = p * n, b0 = floor(x), id = vec2(0.0); float m = 9.0;
   for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) { vec2 o = b0 + vec2(float(i), float(j)), r = fract(sin(vec2(dot(o, vec2(127.1, 311.7)), dot(o, vec2(269.5, 183.3)))) * 43758.5453); float d = length(o + r - x); if (d < m) { m = d; id = o + r; } }
   vec2 c = id / n, d = p - c; float k = amt * 0.35 + kick, an = (fract(sin(dot(id, vec2(12.9, 78.2))) * 4375.5) - 0.5) * k * 1.6, cs = cos(an), sn = sin(an); d = vec2(d.x * cs - d.y * sn, d.x * sn + d.y * cs) * (1.0 + k * 0.5); return (c * (1.0 - k * 0.45) + d + (fract(sin(vec2(dot(id, vec2(37.1, 11.7)), dot(id, vec2(91.5, 43.3)))) * 4375.5) - 0.5) * k * 0.7) / as + 0.5;`)
  fx('fxBlocks', 'coord', ['n', 'amt'], `
   vec2 g = floor(_st * vec2(n * resolution.x / resolution.y, n)); float q = floor(time * 1.5), r = fract(sin(dot(g + q, vec2(12.9, 78.2))) * 4375.5), r2 = fract(sin(dot(g, vec2(39.3, 11.1)) + q * 3.0) * 4375.5); return _st + vec2(sin(g.y * 0.35 + time * 0.4) + r - 0.5, cos(g.x * 0.3 - time * 0.3) + r2 - 0.5) * amt * 0.006;`)
  fx('fxMosh', 'combine', ['n', 'keep'], `
   vec2 g = floor(gl_FragCoord.xy / resolution.xy * vec2(n * resolution.x / resolution.y, n)); float r = fract(sin(dot(g, vec2(41.3, 289.1))) * 4375.5), ph = fract(r * 7.1 + time * (0.06 + 0.12 * r)), l = abs(dot(_c0.rgb - _c1.rgb, vec3(0.3, 0.6, 0.1))); return vec4(mix(_c0.rgb, _c1.rgb * 0.998, step(ph, keep) * step(l, 0.75 + 0.25 * keep)), 1.0);`)
  fx('fxSort', 'src', ['@tex', 'len', 'amt', 'up'], `
   vec2 dir = up > 0.5 ? vec2(0.0, 1.0) : vec2(1.0, 0.0); float line = floor((up > 0.5 ? gl_FragCoord.x : gl_FragCoord.y) / 2.0), r = fract(sin(line * 12.98) * 4375.5), x = dot(_st, dir), W = len * (0.35 + 1.3 * r), o = r * 7.0, seg = floor(x / W + o), f0 = fract(x / W + o), want = floor(f0 * 20.0); vec4 best = texture2D(tex, _st); vec2 base = _st - dir * f0 * W; float L[20];
   if (fract(sin(line * 3.1 + seg * 17.7) * 91.7) > 1.0 - amt) {
    for (int i = 0; i < 20; i++) L[i] = dot(texture2D(tex, base + dir * W * (float(i) + 0.5) / 20.0).rgb, vec3(0.3, 0.6, 0.1)) + float(i) * 0.00001;
    for (int i = 0; i < 20; i++) { float k = 0.0; for (int j = 0; j < 20; j++) k += step(L[j], L[i]); if (abs(k - 1.0 - want) < 0.5) best = texture2D(tex, base + dir * W * (float(i) + 0.5) / 20.0); } }
   return vec4(best.rgb, 1.0);`)
  fx('fxDepth', 'src', ['@tex', 'h', 'ang', 'kick'], `
   vec3 w = vec3(0.3, 0.6, 0.1); vec2 v = vec2(sin(time * 0.35), 0.7 * cos(time * 0.28)) * (0.4 + ang) * h * 0.16, q = _st; float top = 0.0;
   for (int i = 0; i < 40; i++) { float z = 1.0 - float(i) / 40.0; q = _st + v * (z - 0.5); top = sqrt(dot(texture2D(tex, q).rgb, w)); if (top >= z) break; }
   vec2 e = 2.0 / resolution.xy, g = vec2(dot(texture2D(tex, q + vec2(e.x, 0.0)).rgb - texture2D(tex, q - vec2(e.x, 0.0)).rgb, w), dot(texture2D(tex, q + vec2(0.0, e.y)).rgb - texture2D(tex, q - vec2(0.0, e.y)).rgb, w)); vec3 n = normalize(vec3(-g * (1.0 + 4.0 * h), 0.6)), ld = normalize(vec3(sin(time * 0.5), 0.8, 0.7));
   return vec4(texture2D(tex, q).rgb * (0.35 + 0.95 * max(0.0, dot(n, ld))) + (pow(max(0.0, reflect(-ld, n).z), 14.0) * 0.35 + kick * 0.2) * top * vec3(0.835, 0.839, 0.859), 1.0);`)
  fx('fxLag', 'combine', ['k'], 'return vec4(max(_c0.rgb, _c1.rgb * k), 1.0);')
  // past pictures of a chain, for .echo(): a ring of 32, one taken every 60 ms
  const copy = regl({ frag: 'precision mediump float; uniform sampler2D A; varying vec2 u; void main() { gl_FragColor = vec4(texture2D(A, u).rgb, 1.0); }', vert: 'precision highp float; attribute vec2 q; varying vec2 u; void main() { u = q * 0.5 + 0.5; gl_Position = vec4(q, 0.0, 1.0); }', attributes: { q: quad }, count: 3, depth: { enable: false }, framebuffer: regl.prop('to'), uniforms: { A: regl.prop('A') } })
  const rings = []
  class Past {
    constructor (hidden) { this.hidden = hidden; this.ring = null; this.i = 64; this.last = 0 }
    wake () { this.seen = performance.now(); if (this.ring) return; this.ring = Array.from({ length: 32 }, () => { const x = pic(960, 540, true); regl.clear({ color: [0, 0, 0, 1], framebuffer: x }); return x }); rings.push(this) }
    at (k) { return { getTexture: () => { this.wake(); return this.ring[(this.i - Math.min(31, Math.max(1, Math.round(k())))) & 31] } } }
    tick (now) { if (now - this.seen > 3000) { this.ring.forEach(x => x.destroy()); this.ring = null; rings.splice(rings.indexOf(this), 1) } else if (now - this.last > 60) { this.last = now; copy({ A: this.hidden.getTexture(), to: this.ring[this.i & 31] }); this.i++ } }
  }
  ;(function loop () { requestAnimationFrame(loop); const now = performance.now(); for (const r of [...rings]) r.tick(now) })()

  method('lens', function (count = 0.5, amount = 0.5, react = 0.5) { return this.fxLens(() => 1 + 8 * p01(count), () => p01(amount), hit(react)) })
  method('shatter', function (pieces = 0.4, amount = 0.45, react = 0.5) { let k = 0; const h = hit(react); return this.fxShatter(() => 2 + 14 * p01(pieces), () => p01(amount), () => { const x = h() * 0.6; k += (x - k) * (x > k ? 0.3 : 0.06); return k }) })
  method('datamosh', function (amount = 0.6, blocks = 0.5, react = 0.5) { const n = () => Math.round(8 + 56 * p01(blocks)); return this.fxMosh(window.src(window.o0).fxBlocks(n, () => p01(amount) * 2 + push(react)() * 2), n, () => 0.95 * p01(amount)) })
  if (Hidden) {
    method('pixelsort', function (length = 0.5, amount = 0.6, react = 0.5, up = 0) { return window.fxSort(new Hidden(this), () => 0.03 + 0.5 * p01(length), () => Math.min(1, p01(amount) + push(react)() * 0.4), () => p01(up)) })
    method('depth', function (height = 0.5, angle = 0.5, react = 0.5) { return window.fxDepth(new Hidden(this), () => p01(height) + push(react)() * 0.3, () => p01(angle), hit(react)) })
    method('echo', function (time = 0.5, zoom = 0.3, react = 0.5) {
      const h = new Hidden(this), past = new Past(h); let out = window.src(h)
      for (let i = 1; i <= 4; i++) out = out.fxLag(window.src(past.at(() => i * (2 + 5.6 * p01(time)))).scale(() => 1 + i * 0.14 * p01(zoom)), () => (0.72 + 0.3 * push(react)()) / (1 + (i - 1) * 0.55))
      return out
    })
  }
  if (F.effects) F.effects.push('lens', 'shatter', 'datamosh', 'pixelsort', 'depth', 'echo')
})()
