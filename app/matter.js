// Hydra 0pent0cl0se matter: particles and full shaders drawn on the graphics card at screen resolution.
// Each look draws into its own picture, which Hydra reads directly (no canvas, no source slot).
// name(a, b, react): all 0..1. Built in: the 12 bands move parts of it, the bass pushes, kicks turn parts blue,
// and the arrow keys turn the 3D ones. A look rests when nothing shows it.
;(() => {
  'use strict'
  const F = window.__fungal || {}
  const K = F.diagramKit
  const hydra = F.hydra
  if (!K || !hydra) { console.warn('matter.js needs kit.js and diagrams.js'); return }
  const { p01, bass, band, add } = K
  const regl = hydra.regl
  const N = 240000
  const ids = regl.buffer(Float32Array.from({ length: N }, (_, i) => i))
  const chance = regl.buffer({ data: Float32Array.from({ length: N * 4 }, (_, i) => (i % 4 === 3 ? ((i >> 2) * 2.399963229728653) % (Math.PI * 2) : Math.random())), usage: 'static' })
  const quad = regl.buffer([-1, -1, 3, -1, -1, 3])
  // models turn with the arrow keys: Alt+arrows at any time, plain arrows while the code is hidden; Alt+Home = centre.
  // Each model has its own angle. F6 or turn('heart') = the keys turn only that one; turn() = all of them.
  const held = new Set(), ARROWS = ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown']
  let turning = 0, only = null, noteTimer
  const shown = () => looks.filter(L => L.turns && performance.now() - L.seen < 700)
  const chosen = () => { const s = shown(), one = only && s.filter(L => L.name === only); return one && one.length ? one : s }
  const by = (x, y) => { for (const L of chosen()) { L.tx += x; L.ty += y } }
  const turn = now => {
    const dt = Math.min(0.05, (now - turning) / 1000), on = k => (held.has(k) ? 1 : 0)
    turning = now
    by((on('ArrowRight') - on('ArrowLeft')) * dt, (on('ArrowDown') - on('ArrowUp')) * dt * 1.3)
    if (held.size) requestAnimationFrame(turn); else turning = 0
  }
  const note = document.createElement('div')
  note.id = 'turn-note'; note.hidden = true; note.setAttribute('role', 'status'); document.body.append(note)
  function choose (name) {
    only = name || null
    note.textContent = 'keys turn: ' + (only || 'all'); note.hidden = document.documentElement.classList.contains('code-hidden')
    clearTimeout(noteTimer); noteTimer = setTimeout(() => { note.hidden = true }, 1800)
    return note.textContent
  }
  window.turn = name => {
    if (name && typeof name !== 'string') name = null
    if (name && !looks.some(L => L.name === name)) { if (F.report) F.report(`turn('${name}'): no model with this name`); return }
    return choose(name)
  }
  window.addEventListener('keydown', e => {
    if (/^(INPUT|SELECT)$/.test(e.target.tagName || '')) return
    if (e.key === 'F6' && !e.ctrlKey && !e.altKey && !e.shiftKey) {
      e.preventDefault(); e.stopImmediatePropagation()
      if (e.repeat) return
      const names = [...new Set(shown().map(L => L.name))]
      choose(names[names.indexOf(only) + 1])
      return
    }
    if ((e.ctrlKey && !(e.getModifierState && e.getModifierState('AltGraph'))) || e.shiftKey || e.metaKey) return
    const free = e.altKey || document.documentElement.classList.contains('code-hidden')
    if (!free) return
    if (e.key === 'Home') { for (const L of chosen()) L.sw = L.tx = L.ty = 0; e.preventDefault(); e.stopImmediatePropagation(); return }
    if (!ARROWS.includes(e.key)) return
    e.preventDefault(); e.stopImmediatePropagation()
    if (!held.has(e.key)) by(e.key === 'ArrowRight' ? 0.1 : e.key === 'ArrowLeft' ? -0.1 : 0, e.key === 'ArrowDown' ? 0.15 : e.key === 'ArrowUp' ? -0.15 : 0)   // a tap is a visible step; holding turns on
    held.add(e.key)
    if (!turning) { turning = performance.now(); requestAnimationFrame(turn) }
  }, true)
  window.addEventListener('keyup', e => { if (e.key === 'Alt' && !document.documentElement.classList.contains('code-hidden')) held.clear(); else held.delete(e.key) }, true)
  window.addEventListener('blur', () => held.clear())
  const soft = [0, 0]                                           // flat pictures stay still: only 3D turns

  // chance as a picture, so the noise is quick: r here, g one to the right, b and a the same one layer further
  const noiseTex = (() => {
    const n = 256, v = new Uint8Array(n * n), d = new Uint8Array(n * n * 4)
    let s = 1234567; for (let i = 0; i < n * n; i++) { s = (Math.imul(s, 1664525) + 1013904223) | 0; v[i] = (s >>> 16) & 255 }
    const at = (x, y) => v[(y & 255) * n + (x & 255)]
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) d.set([at(x, y), at(x + 1, y), at(x + 37, y + 17), at(x + 38, y + 17)], (y * n + x) * 4)
    return regl.texture({ data: d, width: n, height: n, format: 'rgba', wrap: 'repeat', min: 'nearest', mag: 'nearest' })
  })()
  const COMMON = `
  precision highp float;
  uniform vec2 res, mouse; uniform float t, sw, a, b, push, hit, f[12], vSpin, vTilt, vCam, vFog, vKeep;
  #define PI 3.14159265
  float h1(float x) { return fract(sin(x * 127.1 + 3.7) * 43758.5453); }
  float h2(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
  float h3(vec3 p) { p = fract(p * 0.1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); }
  mat2 rot(float x) { float c = cos(x), s = sin(x); return mat2(c, -s, s, c); }
  uniform sampler2D noiseTex;
  float n3(vec3 p) { vec3 i = floor(p), u = fract(p); u = u * u * (3.0 - 2.0 * u); vec2 o = (i.xy + i.z * vec2(37.0, 17.0) + 0.5) / 256.0;
    vec4 q = texture2D(noiseTex, o), w = texture2D(noiseTex, o + vec2(0.0, 1.0 / 256.0)); vec2 x0 = mix(q.xz, q.yw, u.x), x1 = mix(w.xz, w.yw, u.x), y = mix(x0, x1, u.y); return mix(y.x, y.y, u.z); }
  float fbm(vec3 p) { float v = 0.0, w = 0.5; for (int i = 0; i < 5; i++) { v += w * n3(p); p = p * 2.03 + 7.1; w *= 0.5; } return v; }
  float band(float u) { float x = clamp(u, 0.0, 0.999) * 12.0, v = 0.0; for (int i = 0; i < 12; i++) v += f[i] * max(0.0, 1.0 - abs(x - 0.5 - float(i))); return v; }
  uniform vec3 BLUE;
  const vec3 GREY = vec3(0.835, 0.839, 0.859);
  `
  // graphics code is prepared on other threads: cmd(spec) is like regl(spec), but draws nothing until it is ready
  const gl = regl._gl, par = gl.getExtension('KHR_parallel_shader_compile'), known = new Map()
  function warm (vert, frag) {
    const key = vert + '\n//\n' + frag
    let p = known.get(key)
    if (p) return p
    p = gl.createProgram()
    for (const [type, code] of [[gl.FRAGMENT_SHADER, frag], [gl.VERTEX_SHADER, vert]]) { const s = gl.createShader(type); gl.shaderSource(s, code); gl.compileShader(s); gl.attachShader(p, s) }
    gl.linkProgram(p)
    known.set(key, p)
    return p
  }
  function cmd (spec) {
    if (!par) return regl(spec)
    const prog = warm(spec.vert, spec.frag)
    let real = null
    const f = props => {
      if (!real) {
        if (!gl.getProgramParameter(prog, par.COMPLETION_STATUS_KHR)) return false
        const own = {}, names = { createProgram: () => prog, attachShader () {}, linkProgram () {}, compileShader () {} }
        for (const k in names) { own[k] = Object.prototype.hasOwnProperty.call(gl, k) ? gl[k] : null; gl[k] = names[k] }
        try { real = regl(spec) } finally { for (const k in names) if (own[k]) gl[k] = own[k]; else delete gl[k] }
      }
      real(props)
      return true
    }
    return f
  }
  const looks = []
  const black = regl.framebuffer({ width: 1, height: 1, depthStencil: false })   // shown while a look wakes up
  regl.clear({ color: [0, 0, 0, 1], framebuffer: black })

  // spin, tilt and distance of a 3D look: its own (L.view), or what a call set by name: gills({ spin: 0.3 })
  function viewOf (L, k) {
    let x = L.opt && L.opt[k]
    if (typeof x === 'function') { try { x = x() } catch (e) { x = undefined } }
    return x !== undefined && x !== null && isFinite(x) ? +x : ((L.view && L.view[k]) || 0)
  }
  // the other settings by name, the same for every 3D look: a number or a function, else d
  function optOf (L, k, d) {
    let x = L.opt && L.opt[k]
    if (typeof x === 'function') { try { x = x() } catch (e) { x = undefined } }
    return x !== undefined && x !== null && x !== '' && isFinite(x) ? +x : d
  }
  // polygons on particles: how many of them are drawn (L.poly: 0 all, 0..1 part, above 1 a count)
  const keepOf = L => { const k = L.poly || 0; return !k ? 1 : k <= 1 ? k : Math.min(1, k / (L.points || k)) }
  function uniforms (L) {
    const u = { vFog: () => Math.max(0, optOf(L, 'fog', 0)), vKeep: () => keepOf(L), vSpin: () => viewOf(L, 'spin'), vTilt: () => viewOf(L, 'tilt'), vCam: () => viewOf(L, 'distance') || 3, noiseTex, BLUE: () => F.accent.mid, res: () => [L.fbo.width, L.fbo.height], mouse: () => { L.turns = true; return [L.x, L.y] }, t: () => L.t, sw: () => L.sw, a: () => L.a, b: () => L.b, push: () => L.push, hit: () => L.hit }
    for (let i = 0; i < 12; i++) u[`f[${i}]`] = () => L.f[i]
    return Object.assign(u, L.extra || {})
  }
  // a full-screen shader: code must set vec3 c (the colour) from vec2 p (centred, height 1, y up)
  function shader (name, head, code) {
    return make(name, L => shaderCmd(L, head, code))
  }
  function shaderCmd (L, head, code) {
    return cmd({
      frag: COMMON + head + '\nvoid main() { vec2 p = (gl_FragCoord.xy - 0.5 * res) / res.y; p.y = -p.y; vec3 c = vec3(0.0);\n' + code + '\ngl_FragColor = vec4(clamp(c, 0.0, 1.0), 1.0); }',
      vert: 'precision highp float; attribute vec2 q; void main() { gl_Position = vec4(q, 0.0, 1.0); }',
      attributes: { q: quad }, count: 3, depth: { enable: false }, framebuffer: () => L.fbo, uniforms: Object.assign(uniforms(L), { mouse: soft }) })
  }
  // particles: code must set vec3 P (position) from float i (0..1, the particle) and vec3 h (three chances);
  // it may change s (size), v (brightness) and blue (1 = blue). cam = distance, tilt = look down
  function points (name, count, cam, tilt, code, head = '') {
    const fn = make(name, L => pointsCmd(L, name, count, cam, tilt, code, head))
    fn.look.view = { spin: 0, tilt, distance: cam }
    fn.look.points = fn.look.full = fn.look.tris = count
    return fn
  }
  function pointsCmd (L, name, count, cam, tilt, code, head = '') {
    return cmd({
      vert: COMMON + head + `
  attribute float id; attribute vec4 chance; varying vec3 col;
  float hh(float k) { return fract(sin(dot(chance.xyz, vec3(12.9898, 78.233, 37.719)) + k * 1.6180339) * 4375.8545); }
  void main() {
    float i = (id + 0.5) / ${count}.0; vec3 h = chance.xyz, P = vec3(0.0);
    float s = 1.0, v = 1.0, blue = 0.0;
    ${code}
    P.xz = rot(mouse.x * 2.0 + sw * vSpin) * P.xz; P.yz = rot(vTilt + mouse.y * 1.2) * P.yz;
    float z = P.z + vCam;
    gl_Position = z < 0.05 ? vec4(9.0, 9.0, 9.0, 1.0) : vec4(P.x * 1.9 * res.y / res.x, -P.y * 1.9, 0.0, z);
    float px = s * res.y / 1080.0 * 5.2 / max(z, 0.05);
    gl_PointSize = clamp(px, 1.3, 26.0);
    float fog = clamp(1.7 - z / (vCam * 1.9), 0.12, 1.0) * exp(-max(0.0, z - vCam + 0.4) * vFog * 3.0);
    if (fract(sin(id * 0.6180339 + 0.31) * 43758.5453) > vKeep) gl_Position = vec4(9.0, 9.0, 9.0, 1.0);   // polygons: fewer points
    col = mix(GREY, BLUE * 1.5, step(0.5, blue)) * v * fog * min(1.0, px / 1.3);
  }`,
      frag: 'precision highp float; varying vec3 col; void main() { float r = length(gl_PointCoord - 0.5); vec3 c = col * smoothstep(0.5, 0.15, r) * 1.5; gl_FragColor = vec4(c, min(1.0, max(c.r, max(c.g, c.b)))); }',
      attributes: { id: ids, chance: { buffer: chance, size: 4 } }, count, primitive: 'points', depth: { enable: false },
      blend: { enable: true, func: { src: 'one', dst: 'one' } }, framebuffer: () => L.fbo, uniforms: uniforms(L) })
  }
  // models are drawn twice as large and shown reduced, so that their edges are smooth
  // how sharp the looks are drawn: 3D up to 1.5 times the screen, less when the computer is too slow
  let fine = 1.5, slow = 0, quick = 0, top = 1.5, frames = 16, fixed = false
  const size = L => { const k = L.solid && hydra.width <= 1920 ? fine : Math.min(1, fine); return [Math.round(hydra.width * k), Math.round(hydra.height * k)] }
  // solid models: each part is `count` copies of a sheet of n[0] x n[1] squares, bent by  vec3 surf(vec2 u, float k)
  // (u 0..1 over the sheet, k the number of the copy). surf may set al (lightness), gl (blue light 0..1), ao (0..1),
  // st (vec2: stripes, how many radians, how strong). A copy that returns x > 90 is not drawn.
  // polygons (L.poly): a count, or 0..1 of all; the surface grid is made coarser to fit, and drawn again
  const meshTris = list => list.reduce((s, q) => s + q.n[0] * q.n[1] * (q.count || 1) * 2, 0)
  function mesh (name, o, parts) {
    const fn = make(name, L => {
      L.solid = true
      let at = null, cmds = []
      return () => {
        const k = L.poly || 0
        if (k !== at) {
          for (const c of cmds) if (c.buf) c.buf.destroy()
          at = k
          const all = meshTris(parts), f = !k ? 1 : k <= 1 ? k : Math.min(1, k / all), s = Math.sqrt(f)
          const list = s >= 1 ? parts : parts.map(q => ({ ...q, n: [Math.max(3, Math.round(q.n[0] * s)), Math.max(2, Math.round(q.n[1] * s))] }))
          cmds = list.map(q => meshCmd(L, o, q))
          L.tris = meshTris(list); L.full = all
          if (k && F.live && F.live.flag) F.live.flag('polygons', `${name}: ${L.tris} polygons`)
        }
        for (const c of cmds) c()
      }
    })
    fn.look.mesh = true
    fn.look.view = { spin: o.spin || 0, tilt: o.tilt || 0, distance: o.cam }
    return fn
  }
  function meshCmd (L, o, { n: [nu, nv], count = 1, surf }) {
    const data = new Float32Array(nu * nv * count * 18)
    let j = 0
    for (let k = 0; k < count; k++) for (let y = 0; y < nv; y++) for (let x = 0; x < nu; x++) for (const [i, e] of [[0, 0], [1, 0], [1, 1], [0, 0], [1, 1], [0, 1]]) { data[j++] = (x + i) / nu; data[j++] = (y + e) / nv; data[j++] = k }
    const g = (v, d = 2) => (+v).toFixed(d), buf = regl.buffer(data)
    const c = cmd({
      vert: COMMON + `
  attribute vec3 q; varying vec3 vn, vp, vw; varying vec4 vm; varying vec2 vs; float al, gl, ao; vec2 st;
  ${surf}
  void main() {
    vec3 A = vec3(0.0), B = A, C = A; float e = ${g(o.eps || 0.004, 4)};
    for (int i = 0; i < 3; i++) { vec2 u = q.xy; if (i == 0) u.x += e; if (i == 1) u.y += e; al = 0.8; gl = 0.0; ao = 1.0; st = vec2(0.0); vec3 s = surf(u, q.z); if (i == 0) A = s; if (i == 1) B = s; if (i == 2) C = s; }
    vec3 n = cross(A - C, B - C), P = C; vw = C; vm = vec4(al, gl, ao, P.x > 90.0 ? 1.0 : 0.0); vs = st;
    float sp = sw * vSpin + mouse.x * ${g(o.turn || 2.4)}, tl = vTilt + mouse.y * ${g(o.nod || 0.9)};
    P.y -= ${g(o.look || 0)}; P.xz = rot(sp) * P.xz; n.xz = rot(sp) * n.xz; P.yz = rot(tl) * P.yz; n.yz = rot(tl) * n.yz; P.z += vCam;
    vn = n; vp = P; gl_Position = vm.w > 0.5 ? vec4(9.0, 9.0, 9.0, 1.0) : vec4(P.x * 1.9 * res.y / res.x, -P.y * 1.9, (P.z - 0.1) / ${g(o.far || 14)} * 2.0 * P.z - P.z, P.z);
  }`,
      frag: COMMON + `
  varying vec3 vn, vp, vw; varying vec4 vm; varying vec2 vs;
  void main() {
    if (vm.w > 0.01) discard; vec3 v = normalize(-vp), n = normalize(vn); if (dot(n, v) < 0.0) n = -n;
    float fr0 = ${g(o.grain || 24)}; float g0 = n3(vw * fr0), g1 = n3(vw * fr0 * 3.1 + 5.0); n = normalize(n + (vec3(g0, g1, n3(vw * fr0 + 9.0)) - 0.5) * ${g(o.rough === undefined ? 0.20 : o.rough)});
    vec3 l = normalize(vec3(0.55, 0.75, -0.45)); float df = max(0.0, dot(n, l)), wrap = max(0.0, dot(n, l) * 0.6 + 0.4), rim = pow(1.0 - max(0.0, dot(n, v)), 3.0), back = max(0.0, dot(n, normalize(vec3(-0.8, 0.2, 0.5)))), sp = pow(max(0.0, dot(reflect(-l, n), v)), ${g(o.gloss || 24)});
    float al = vm.x * (0.82 + 0.3 * g0) * (1.0 + vs.y * cos(vs.x)), ao = clamp(vm.z, 0.0, 1.0), fog = exp(-max(0.0, vp.z - ${g(o.near || o.cam)}) * (${g(o.fog || 0.35)} + vFog * 3.0));
    vec3 c = GREY * ((al * (1.15 * df + 0.24 * wrap + 0.30 * back) + sp * ${g(o.shine || 0.25)}) * ao + rim * 0.45 * ao * (0.3 + al)) * fog;
    c = mix(c, BLUE * (0.35 + df + rim) * fog, clamp(vm.y, 0.0, 1.0)); gl_FragColor = vec4(c, 1.0);
  }`,
      attributes: { q: buf }, count: nu * nv * count * 6, cull: { enable: false }, depth: { enable: true }, framebuffer: () => L.fbo, uniforms: uniforms(L) })
    c.buf = buf
    return c
  }
  function make (name, build) {
    const L = { name, def: [0.5, 0.5, 0.5], args: [], seen: -1e9, t: 10, sw: 0, x: 0, y: 0, tx: 0, ty: 0, turns: false, a: 0.5, b: 0.5, push: 0, hit: 0, f: new Float32Array(12), fbo: null, draw: null, under: null }
    looks.push(L)
    L.build = build
    const texture = { look: L, getTexture: () => { L.seen = performance.now(); return L.fbo || black } }
    L.start = () => { if (!L.built) L.built = build(L); if (!L.fbo) { const [w, h] = size(L); L.fbo = regl.framebuffer({ color: regl.texture({ width: w, height: h, min: 'linear', mag: 'linear' }), ...(L.solid ? { depth: true, stencil: false } : { depthStencil: false }) }); if (!L.draw) L.draw = L.built; if (L.load) L.load() } }
    const fn = (...args) => { L.args = args; L.mat = L.smat = undefined; L.start(); L.seen = performance.now(); return L.view && window.setFunction ? lookSrc(texture, L) : src(texture) }
    fn.look = L
    return fn
  }

  // listen: what in the sound moves a 3D look: 'bass' (as before), 'mid', 'high', 'all', or one band 0 to 11
  function hear (L) {
    let w = L.opt && L.opt.listen
    if (typeof w === 'function') { try { w = w() } catch (e) { w = 'bass' } }
    const avg = (a, b) => { let s = 0; for (let i = a; i <= b; i++) s += band(i, 12); return s / (b - a + 1) }
    if (typeof w === 'number' && isFinite(w)) { L.ear = 'band'; return band(Math.max(0, Math.min(11, Math.round(w))), 12) }
    w = String(w || 'bass').toLowerCase()
    L.ear = w === 'mid' || w === 'high' || w === 'all' ? w : 'bass'
    return L.ear === 'mid' ? avg(4, 7) * 1.4 : L.ear === 'high' ? avg(8, 11) * 2 : L.ear === 'all' ? avg(0, 11) : bass()
  }

  // every 3D look reaches Hydra through one small shader, so x, y, scale, color, light, fog and material
  // work the same on all of them, with no extra drawing: it only reads the look's picture another way
  let lookFn = null
  function lookSrc (texture, L) {
    if (!lookFn) {
      window.setFunction({ name: 'fxLook', type: 'src', inputs: [{ type: 'sampler2D', name: 'tex', default: NaN }, ...['lkX', 'lkY', 'lkScale', 'lkR', 'lkG', 'lkB', 'lkTint', 'lkLight', 'lkHaze', 'lkMat', 'lkClear'].map(name => ({ type: 'float', name, default: 0 }))], glsl: `
   vec2 u = (_st - 0.5 - vec2(lkX, -lkY) * 0.5) / max(lkScale, 0.001) + 0.5, e = abs(u - 0.5);
   vec4 c = texture2D(tex, u);
   if (max(e.x, e.y) > 0.5) c = vec4(0.0, 0.0, 0.0, 1.0 - lkClear);
   float l = dot(c.rgb, vec3(0.299, 0.587, 0.114));
   if (lkMat > -0.5) {
     vec2 px = 1.0 / resolution;
     float gx = dot(texture2D(tex, u + vec2(px.x, 0.0)).rgb - texture2D(tex, u - vec2(px.x, 0.0)).rgb, vec3(0.333));
     float gy = dot(texture2D(tex, u + vec2(0.0, px.y)).rgb - texture2D(tex, u - vec2(0.0, px.y)).rgb, vec3(0.333));
     float ed = clamp(length(vec2(gx, gy)) * 4.0, 0.0, 1.0), gr = fract(sin(dot(floor(u * resolution), vec2(12.9898, 78.233))) * 43758.5453);
     vec3 m;
     if (lkMat < 0.5) m = vec3(l) * vec3(0.86, 0.85, 0.83) * (0.8 + 0.4 * gr);
     else if (lkMat < 1.5) m = mix(vec3(0.16, 0.13, 0.1), vec3(0.96, 0.92, 0.84), smoothstep(0.0, 0.9, l));
     else if (lkMat < 2.5) m = pow(c.rgb, vec3(1.7)) * 1.5 + smoothstep(0.65, 1.0, l) * 0.7;
     else if (lkMat < 3.5) m = (0.55 + 0.45 * cos(l * 9.0 + vec3(0.0, 0.25, 0.5))) * (0.25 + l * 1.1);
     else if (lkMat < 4.5) m = c.rgb * 0.15 + vec3(ed) * 1.2;
     else m = vec3(smoothstep(0.3, 0.6, ed));
     c.rgb = m * smoothstep(0.0, 0.04, max(l, ed));
     l = dot(c.rgb, vec3(0.299, 0.587, 0.114));
   }
   if (lkTint > 0.5) { vec3 k = vec3(lkR, lkG, lkB); c.rgb = k * l / max(dot(k, vec3(0.299, 0.587, 0.114)), 0.08); }
   c.rgb *= exp2((lkLight - 0.5) * 3.0);
   c.rgb = mix(c.rgb, vec3(l * 0.45 + 0.03), lkHaze * 0.6) * (1.0 - lkHaze * 0.45);
   return vec4(clamp(c.rgb, 0.0, 1.0), c.a);` })
      lookFn = window.fxLook
    }
    const o = k => () => optOf(L, k, k === 'scale' ? 1 : k === 'light' ? 0.5 : 0)
    const col = i => () => (L.col ? (typeof L.col === 'function' ? L.col() : L.col)[i] : 0)
    return lookFn(texture, o('x'), o('y'), o('scale'), col(0), col(1), col(2), () => (L.col ? 1 : 0), o('light'),
      () => Math.max(0, optOf(L, 'fog', 0)) * (L.model || L.mesh || L.points ? 0.5 : 1),     // those also have real fog in 3D: half the haze on top
      () => (L.model || L.smat === undefined ? -1 : L.smat), () => L.cutting || 0)
  }

  let last = performance.now()
  ;(function loop () {
    requestAnimationFrame(loop)
    const now = performance.now(), dt = Math.min(0.1, (now - last) / 1000)
    last = now
    frames += (dt * 1000 - frames) * 0.05
    if (fixed) slow = quick = 0
    else if (frames > 21) { quick = 0; if ((slow += dt) > 0.8 && fine > 0.75) { top = Math.max(0.75, fine - 0.25); fine = top; slow = 0 } } else { slow = 0; if (frames < 17.5 && fine < top && (quick += dt) > 6) { fine += 0.25; quick = 0 } }
    for (const L of looks) {
      const idle = now - L.seen
      if (L.fbo && idle > 6000) { F.dropFbo(L.fbo); L.fbo = null; if (L.free) L.free() }   // not shown: give the memory back
      if (idle > 700) { L.sw = L.x = L.y = L.tx = L.ty = 0; continue }        // every look starts from the front
      try { L.start() } catch (e) { L.seen = -1e9; if (F.report) F.report(`${L.name}: ${e.message || e}`); continue }
      if (!L.fbo) continue
      const react = p01(L.args[2] === undefined ? L.def[2] : L.args[2])
      L.a = p01(L.args[0] === undefined ? L.def[0] : L.args[0]); L.b = p01(L.args[1] === undefined ? L.def[1] : L.args[1])
      const soft = L.soft || 1, heard = hear(L), target = soft * Math.min(1.2, heard * react * 1.6)
      L.push += (target - L.push) * (target > L.push ? 0.22 : 0.06)            // quick up, slow down
      if (L.ear === 'bass') L.hit = (window.mic ? mic.kick : 0) * Math.min(1, react * 2)
      else { L.slow = (L.slow || 0) + (heard - (L.slow || 0)) * 0.05; L.hit = Math.min(1, Math.max(0, heard - L.slow - 0.08) * 6) * Math.min(1, react * 2) }   // a jump in what it listens to
      for (let i = 0; i < 12; i++) { const v = soft * Math.min(1.2, band(i, 12) * react * 2); L.f[i] += (v - L.f[i]) * (v > L.f[i] ? 0.25 : 0.08) }
      L.t += dt * (1 + L.push * 1.5)
      L.x += (L.tx - L.x) * 0.2; L.y += (L.ty - L.y) * 0.2
      if (!L.tx && !L.ty) L.sw += dt                     // its own turning: from the front, and held once the arrows have turned it
      { const [w, h] = size(L); if (L.fbo.width !== w || L.fbo.height !== h) L.fbo.resize(w, h) }
      try {
        L.cutting = L.cutSeen && now - L.cutSeen < 500 ? 1 : 0           // .cut(): the background stays see-through
        regl.clear(L.solid ? { color: [0, 0, 0, 1 - L.cutting], depth: 1, framebuffer: L.fbo } : { color: [0, 0, 0, 1], framebuffer: L.fbo })
        if (L.under) L.under()
        L.draw()
      } catch (e) { L.seen = -1e9; if (F.report) F.report(`${L.name}: ${e.message || e}`) }
    }
  })()

  // ---------- particles ----------
  const swarm = points('swarm', 160000, 3.1, 0.2, `
    float y = 1.0 - 2.0 * i, r = sqrt(1.0 - y * y), g = chance.w + t * 0.1; vec3 d = vec3(cos(g) * r, y, sin(g) * r);
    float n = fbm(d * (1.0 + a * 4.0) + vec3(0.0, t * 0.15, 0.0)), e = band(abs(y));
    P = d * (0.72 + (n - 0.5) * (0.4 + b * 2.0) + e * 0.35 + push * 0.12) * 1.15;
    v = 0.12 + n * n * 1.7; blue = step(0.62, n) * step(0.2, hit); P += (h - 0.5) * 0.02 * (1.0 + push * 6.0);`)
  const helix = points('helix', 180000, 3.2, 0.5, `
    float k = 2.0 + floor(a * 5.0), q = k + 1.0 + floor(b * 5.0), u = (i + h.x * 0.004) * 2.0 * PI, w = h.y * 2.0 * PI;
    float r0 = 0.75 + 0.32 * cos(q * u); vec3 c = vec3(r0 * cos(k * u), 0.45 * sin(q * u), r0 * sin(k * u));
    float tube = (0.05 + band(fract(i * 6.0)) * 0.3 + push * 0.03) * sqrt(h.z);
    P = c + tube * vec3(cos(w) * cos(k * u), sin(w), cos(w) * sin(k * u)); P.xz = rot(t * 0.15) * P.xz; P *= 1.1;
    v = 0.35; blue = step(abs(fract(i - t * 0.2) - 0.1), 0.06) * step(0.15, hit); `)
  const galaxy = points('galaxy', 200000, 2.7, 0.9, `
    float r = pow(h.x, 0.6) * 1.6, arm = floor(h.y * (2.0 + floor(a * 4.0))) / (2.0 + floor(a * 4.0)) * 2.0 * PI;
    float off = (h.z - 0.5) * (hh(5.0)) * (0.5 + 1.0 / (0.6 + r)), an = arm + r * (1.0 + b * 5.0) + off - t * 0.25 / (0.3 + r);
    float e = band(r / 1.6); P = vec3(cos(an) * r, (hh(9.0) - 0.5) * 0.35 * exp(-r * 1.6) + (hh(2.0) - 0.5) * e * 0.5, sin(an) * r);
    v = 0.16 + 0.9 * exp(-r * 2.5) + e * 0.5; s = 0.7 + hh(4.0) * hh(6.0) * 2.0; blue = step(abs(r - (1.0 - hit) * 1.7), 0.09) * step(0.1, hit);`)
  const dunes = points('dunes', 230400, 2.2, 0.42, `
    float x = mod(id, 640.0) / 640.0 - 0.5, zz = floor(id / 640.0) / 360.0 - 0.5; vec2 g = vec2(x * 4.6, zz * 4.4);
    vec3 q = vec3(g.x * (0.7 + a * 1.6), g.y * (0.7 + a * 1.6) + floor(t * 10.0) * 0.0 + t * 0.25, t * 0.05);
    float m = 1.0 - abs(2.0 * fbm(q) - 1.0), e = band(abs(x) * 2.0); float y = m * m * (0.3 + b * 1.1) * (0.5 + e * 1.4 + push * 0.4);
    P = vec3(g.x, y - 0.75, g.y); v = 0.1 + y * 0.9; blue = step(0.9 - hit * 0.25, m) * step(0.15, hit);`)
  const cloth = points('cloth', 230400, 2.5, 0.1, `
    float x = mod(id, 640.0) / 640.0 - 0.5, y = floor(id / 640.0) / 360.0 - 0.5; float fall = 0.35 + (0.5 - y);
    float w = fbm(vec3(x * (2.0 + a * 8.0), y * 1.2 - t * 0.2, t * 0.2)), w2 = sin(x * (10.0 + a * 40.0) + w * 5.0 + t * 0.5);
    float e = band(abs(x) * 2.0); P = vec3(x * 3.4 + (w - 0.5) * 0.3 * fall, y * 2.1, (w2 * 0.09 + (w - 0.5) * 1.2) * fall * (0.3 + b * 1.4) + e * 0.45 * fall);
    v = 0.18 + 0.5 * smoothstep(-0.2, 1.0, w2) + e * 0.4; blue = step(abs(fract(y - t * 0.1) - 0.5), 0.04) * step(0.15, hit);`)

  // ---------- gothic and medieval, in particles ----------
  const nave = points('nave', 220000, 0.3, 0.0, `
    float bays = 14.0, bay = floor(h.x * bays), part = hh(1.0), u = hh(2.0), side = hh(3.0) < 0.5 ? -1.0 : 1.0;
    float L = 1.1, w = 0.55 + a * 0.5, top = 0.35 + b * 0.7, zz = mod(bay * L - t * 0.22, bays * L), R = w * 1.35;
    vec3 q; float jit = 0.012;
    float ang = u * acos((R - w) / R); vec2 arch = vec2(-(R - w) + R * cos(ang), R * sin(ang));
    if (part < 0.36) { float o = floor(hh(4.0) * 6.0) / 6.0 * 2.0 * PI; float yy = u * (top + 0.7); q = vec3(side * w + cos(o) * 0.05, -0.7 + yy, sin(o) * 0.05); if (u > 0.96) q.x += cos(o) * 0.03; if (u < 0.05) q.x += cos(o) * 0.05; }
    else if (part < 0.56) { q = vec3(side * arch.x, top + arch.y, 0.0); }
    else if (part < 0.78) { float k = hh(5.0) < 0.5 ? 1.0 : -1.0; q = vec3(side * arch.x, top + arch.y, (k > 0.0 ? 0.0 : L) + k * (1.0 - abs(arch.x) / w) * L * 0.5); }
    else if (part < 0.92) { float r2 = L * 0.36, a2 = u * 2.1; float kk = hh(6.0) < 0.5 ? -1.0 : 1.0; q = vec3(side * w, top * 0.35 - 0.2 + sin(min(a2, 1.2)) * r2 * 1.1, L * 0.5 + kk * cos(min(a2, 1.2)) * r2 * (1.0 - 0.0)); if (a2 > 1.2) q.y = -0.7 + (a2 - 1.2) / 0.9 * (top * 0.35 + 0.5), q.z = L * 0.5 + kk * r2; }
    else { q = vec3((hh(7.0) - 0.5) * 2.0 * w, -0.7, u * L); v = 0.25; }
    P = q + (h - 0.5) * jit * (1.0 + push * 5.0); P.z += zz; float e = band(mod(bay, 12.0) / 12.0);
    v *= (2.6 + e * 7.0); s = 1.0 + e * 0.6; P.xy += (h.yz - 0.5) * e * 0.1; P.y -= 0.08;
    blue = step(abs(zz - (1.0 - hit) * 8.0), 0.6) * step(0.1, hit); v *= clamp(1.0 - zz / (bays * L), 0.0, 1.0); v *= smoothstep(0.0, 0.5, P.z + 0.3);`)
  const tower = points('tower', 180000, 3.1, -0.12, `
    float y = pow(h.x, 1.3), lev = 5.0 + floor(a * 8.0), l = floor(y * lev), fy = fract(y * lev), sides = 8.0, k = floor(h.y * sides), u = h.z;
    float r = mix(0.62, 0.015, pow(y, 0.75 - b * 0.35)), part = hh(1.0); float e = band(y);
    float a0 = k / sides * 2.0 * PI, a1 = (k + 1.0) / sides * 2.0 * PI; vec2 A = vec2(cos(a0), sin(a0)), B = vec2(cos(a1), sin(a1)), q;
    if (part < 0.3) q = A * r * (1.0 + 0.10 * step(0.75, fy) * hh(2.0));
    else if (part < 0.5) { y = (l + (u < 0.5 ? 0.0 : 0.03)) / lev; r = mix(0.62, 0.015, pow(max(y, 0.0001), 0.75 - b * 0.35)); q = mix(A, B, hh(3.0)) * r; }
    else if (part < 0.85) { float m = abs(u - 0.5) * 2.0; y = (l + (1.0 - m * m) * 0.85) / lev; r = mix(0.62, 0.015, pow(y, 0.75 - b * 0.35)); q = mix(A, B, u) * r; }
    else { float c = floor(hh(4.0) * 4.0) / 4.0; y = (l + c) / lev; r = mix(0.62, 0.015, pow(max(y, 0.0001), 0.75 - b * 0.35)); q = A * (r + 0.06 * (1.0 - y) * hh(5.0)); y += 0.02 * hh(5.0); v = 1.4; }
    P = vec3(q.x, y * 2.9 - 1.5, q.y); P.xz *= 1.0 + e * 0.4; P.xz = rot(t * 0.12) * P.xz; P += (h - 0.5) * 0.01 * (1.0 + push * 6.0);
    v *= 0.3 + e * 0.9; s = 0.8; blue = step(abs(y - (1.0 - hit)), 0.04) * step(0.05, hit);`)
  const chalice = points('chalice', 200000, 2.6, 0.25, `
    float y = i, g = chance.w; float r = 0.0;
    r = y < 0.12 ? mix(0.55, 0.42, smoothstep(0.0, 0.12, y)) : y < 0.3 ? mix(0.42, 0.09, pow((y - 0.12) / 0.18, 0.4)) : y < 0.58 ? 0.085 + 0.13 * exp(-pow((y - 0.44) / 0.035, 2.0)) + 0.03 * exp(-pow((y - 0.35) / 0.01, 2.0)) : 0.09 + (0.35 + a * 0.35) * pow(sin(min(1.0, (y - 0.58) / 0.42) * 1.5), 0.6);
    float lob = 4.0 + floor(b * 8.0), an = g + t * 0.2; float orn = sin(g * lob) * sin(y * 70.0); float e = band(fract(y * 1.0));
    r *= 1.0 + 0.04 * cos(g * lob) + e * 0.35; P = vec3(cos(an) * r, y * 2.0 - 1.02, sin(an) * r);
    v = 0.14 + 0.4 * step(0.3, orn) + e * 0.6 + 0.8 * smoothstep(0.985, 1.0, y); blue = step(0.6, orn) * step(0.15, hit) + step(0.5, hit) * step(0.95, y);
    if (h.x > 0.9) { float q = fract(h.y + t * 0.12); P = vec3((h.z - 0.5) * (0.5 + q * 0.8), 0.9 + q * (0.5 + push), (hh(2.0) - 0.5) * (0.5 + q * 0.8)); v = (1.0 - q) * (0.1 + push * 0.8); }`)
  const crown = points('crown', 200000, 2.6, 0.55, `
    float strands = 5.0 + floor(a * 7.0), k = floor(h.x * strands), u = i * 2.0 * PI, ph = k / strands * 2.0 * PI; float part = h.y;
    float tw = 5.0 + floor(b * 7.0), r = 0.95 + 0.13 * cos(tw * u + ph * 2.0) + 0.05 * sin(u * 3.0 + k); float y = 0.13 * sin(tw * u + ph * 2.0); float e = band(fract(i * 2.0));
    vec3 c = vec3(cos(u) * r, y, sin(u) * r), q = normalize(vec3(h.z - 0.5, hh(1.0) - 0.5, hh(2.0) - 0.5)) * 0.022;
    if (part > 0.62) { float n = 90.0, cell = floor(hh(3.0) * n); u = cell / n * 2.0 * PI; float kk = floor(h1(cell) * strands), ph2 = kk / strands * 2.0 * PI; r = 0.95 + 0.13 * cos(tw * u + ph2 * 2.0) + 0.05 * sin(u * 3.0 + kk); y = 0.13 * sin(tw * u + ph2 * 2.0); e = band(mod(cell, 12.0) / 12.0);
      vec3 d = normalize(vec3(cos(u) * (h1(cell + 1.0) - 0.35), h1(cell + 2.0) - 0.5, sin(u) * (h1(cell + 1.0) - 0.35)) + vec3(-sin(u), 0.0, cos(u)) * (h1(cell + 4.0) - 0.5)); float l = hh(4.0); c = vec3(cos(u) * r, y, sin(u) * r) + d * l * (0.16 + e * 0.5 + push * 0.1); q *= (1.0 - l); v = 1.3; blue = step(0.6, h1(cell + 8.0)) * step(0.15, hit); }
    P = c + q; P.xz = rot(t * 0.15) * P.xz; v *= 0.28 + e * 0.5;`)
  const seraph = points('seraph', 220000, 3.0, 0.0, `
    float wing = floor(h.x * 6.0), side = mod(wing, 2.0) * 2.0 - 1.0, row = floor(wing / 2.0); float nf = 14.0 + floor(a * 14.0), fe = floor(h.y * nf), fu = fe / (nf - 1.0); float along = h.z, e = band(fu);
    float flap = sin(t * 0.9 + row * 0.7) * 0.14 + push * 0.35; float base = (row == 0.0 ? 0.95 : row == 1.0 ? 0.05 : -0.95) + flap * (row == 1.0 ? 1.0 : 0.5);
    float arm = 0.75; vec2 root = vec2(0.06 + fu * arm * cos(base), (row - 1.0) * -0.22 + fu * arm * sin(base));
    float dir = base - 1.35 + fu * 1.45, len = (0.45 + 0.55 * sin(fu * 2.4 + 0.4)) * (0.6 + b * 0.7) * (1.0 + e * 0.5);
    vec2 d = vec2(cos(dir), sin(dir)), nn = vec2(-d.y, d.x); float bar = (hh(1.0) - 0.5) * 2.0, wd = 0.07 * sin(pow(along, 0.7) * PI) + 0.004; float barb = floor(hh(2.0) * 60.0) / 60.0;
    along = hh(3.0) < 0.2 ? along : barb; wd = 0.075 * sin(pow(max(along, 0.001), 0.7) * 3.1); vec2 q = root + d * (along + abs(bar) * 0.06) * len + nn * bar * wd; if (hh(3.0) < 0.2) q = root + d * along * len;
    P = vec3(q.x * side, q.y + 0.05, -0.12 * row + sin(fu * 3.0 + t) * 0.06 + fu * 0.15); v = 0.15 + 0.25 * (1.0 - abs(bar)) + e * 0.6; blue = step(abs(along - (1.0 - hit)), 0.08) * step(0.08, hit);
    if (hh(7.0) < 0.05) { float o = hh(8.0) * 2.0 * PI, ry = hh(9.0); float rr = ry < 0.5 ? 0.16 : 0.07 * (1.0 + push); P = vec3(cos(o) * rr * 1.4, sin(o) * rr * (ry < 0.5 ? 0.62 : 1.0) + 0.02, -0.4); v = 0.8; blue = step(0.2, hit) * step(0.5, ry); }
    P.xy *= 0.98;`)

  // ---------- shaders: matter ----------
  const chrome = shader('chrome', `
  float map(vec3 p) { float d = 9.0; for (int i = 0; i < 5; i++) { float k = float(i); vec3 c = vec3(sin(t * 0.4 + k * 1.9), cos(t * 0.33 + k * 2.3), sin(t * 0.27 + k * 1.1)) * (0.28 + a * 0.6); c.x *= 1.5; float s = length(p - c) - 0.36 - 0.14 * f[0] - 0.05 * k * push; float h = clamp(0.5 + 0.5 * (d - s) / 0.45, 0.0, 1.0); d = mix(d, s, h) - 0.45 * h * (1.0 - h); }
    return d + (n3(p * (2.0 + b * 4.0) + t * 0.3) - 0.5) * (0.12 + b * 0.35 + push * 0.2); }`, `
  vec3 o = vec3(0.0, 0.0, -3.2), d = normalize(vec3(p, 1.35)); d.xz = rot(mouse.x) * d.xz; o.xz = rot(mouse.x) * o.xz; float z = 1.0, s = 1.0;
  for (int i = 0; i < 70; i++) { s = map(o + d * z); if (s < 0.002 || z > 7.0) break; z += s * 0.7; }
  if (z < 7.0) { vec3 q = o + d * z; vec3 n = vec3(0.0); for (int i = 0; i < 4; i++) { vec3 e = i == 0 ? vec3(1.0, -1.0, -1.0) : i == 1 ? vec3(-1.0, -1.0, 1.0) : i == 2 ? vec3(-1.0, 1.0, -1.0) : vec3(1.0); n += e * map(q + e * 0.003); } n = normalize(n);
    vec3 r = reflect(d, n); float w = fbm(r * 1.6 + vec3(0.0, t * 0.1, 0.0)); float st = smoothstep(0.35, 0.65, 0.5 + 0.5 * sin(r.y * 7.0 + w * 9.0)); float top = smoothstep(0.2, 0.9, r.y), fr = pow(1.0 - max(0.0, dot(n, -d)), 3.0);
    c = GREY * (st * (0.25 + 0.55 * w) + top * 0.5 + fr * 0.7); c = mix(c, BLUE * 1.2, step(0.15, hit) * step(0.55, st) * step(w, 0.5)); }`)
  const silk = shader('silk', '', `
  float g = 0.0, bl = 0.0, n = 14.0 + a * 46.0; p.x += mouse.x * 0.3;
  for (int i = 0; i < 60; i++) { float k = float(i); if (k >= n) break; float u = k / n, e = band(u);
    float y = (n3(vec3(p.x * 1.3 + u * 0.8, u * 3.0, t * 0.18)) - 0.5) * (0.5 + b * 1.1) + (n3(vec3(p.x * 5.0 - t * 0.3, u * 9.0, t * 0.3)) - 0.5) * (0.05 + e * 0.5) + (u - 0.5) * 0.5 * (0.3 + a);
    float dd = abs(p.y - y), q = 0.0011 / (dd + 0.0011) * (0.35 + e * 1.3); q *= smoothstep(0.95, 0.4, abs(p.x)); g += q; if (h1(k) > 0.8) bl += q; }
  c = GREY * g * 0.8; if (hit > 0.15) c = mix(c, BLUE * 1.3 * bl, step(0.35, bl / (g + 0.001)) * step(0.1, bl));`)
  const marble = shader('marble', 'float f3(vec3 p) { return 0.52 * n3(p) + 0.28 * n3(p * 2.03 + 7.1) + 0.17 * n3(p * 4.3 + 3.3); }', `
  vec3 q = vec3(p * (0.35 + a * 1.3) + mouse * 0.4, t * 0.08); vec3 w = vec3(f3(q), f3(q + 5.2), f3(q + 9.7)); vec3 w2 = vec3(f3(q + 3.0 * w + 1.7), f3(q + 3.0 * w + 8.3), 0.0);
  float n = fbm(q + (1.3 + push * 0.8) * w2); float lines = abs(fract(n * (6.0 + b * 34.0) + t * 0.1) - 0.5) * 2.0; float ln = pow(1.0 - lines, 3.0);
  float e = band(clamp(n * 1.6 - 0.2, 0.0, 1.0)); c = GREY * (ln * (0.25 + 1.3 * w2.x * w2.x + e) + smoothstep(0.45, 0.8, n) * 0.35); c = mix(c, BLUE * (0.4 + ln), step(0.15, hit) * step(0.58, n));`)
  const aura = shader('aura', '', `
  p -= mouse * 0.15; float r = length(p), an = atan(p.y, p.x); vec2 d = p / (r + 0.0001); float e = band(abs(an) / PI);
  float R = 0.16 + a * 0.16 + push * 0.05; float n = fbm(vec3(d * (2.0 + b * 5.0), t * 0.3 - r * 2.0)); float fl = fbm(vec3(d * 14.0, t * 0.5 - r * 5.0));
  float out1 = max(0.0, r - R); float g = exp(-out1 * (9.0 - 5.0 * e - 4.0 * n)) * step(R, r); float hair = pow(fl, 2.2) * exp(-out1 * (5.0 - 3.0 * e)) * 2.2 * step(R, r);
  float rim = 0.004 / (abs(r - R) + 0.004); float ins = step(r, R) * pow(r / R, 6.0) * 0.35 * (0.4 + n);
  c = GREY * (g * (0.15 + 0.7 * n) + hair * (0.4 + e) + rim * 0.9 + ins); c = mix(c, BLUE * (g + hair + rim), step(0.15, hit) * step(0.55, fl) * step(R, r));`)

  // ---------- shaders: gothic ----------
  const rose = shader('rose', `
  float vor(vec2 x, out float id) { vec2 n = floor(x), g = fract(x); float m = 9.0, m2 = 9.0; id = 0.0; for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) { vec2 o = vec2(float(i), float(j)); vec2 r = o + vec2(h2(n + o), h2(n + o + 17.0)) - g; float d = dot(r, r); if (d < m) { m2 = m; m = d; id = h2(n + o + 3.0); } else if (d < m2) m2 = d; } return sqrt(m2) - sqrt(m); }
  float lens(vec2 q, float x0, float x1, float w) { float h = (x1 - x0) * 0.5; vec2 c = vec2(abs(q.x - x0 - h), abs(q.y)); float R = (h * h + w * w) / (2.0 * w); return length(vec2(c.x, c.y + R - w)) - R; }`, `
  p = rot(t * 0.03 + mouse.x) * p * 1.03; float r = length(p), an = atan(p.y, p.x), n = 8.0 + 2.0 * floor(a * 5.0), st = 2.0 * PI / n; float sec = floor(an / st + 0.5), aa = an - sec * st; vec2 q = r * vec2(cos(aa), sin(aa)); float ab = mod(an, st) - st * 0.5; vec2 qb = r * vec2(cos(ab), sin(ab)); float k = 12.0 / n;
  float o1 = r - 0.075, o2 = lens(q, 0.095, 0.265, 0.033 * k), o3 = length(q - vec2(0.318, 0.0)) - 0.042 * min(k, 1.15), o4 = lens(qb, 0.215, 0.40, 0.03 * k), o5 = length(qb - vec2(0.437, 0.0)) - 0.026, o6 = length(vec2(q.x - 0.405, abs(q.y) - 0.036 * k)) - 0.022 * k, o7 = length(q - vec2(0.452, 0.0)) - 0.014;
  float foil = 9.0; for (int i = 0; i < 4; i++) { float x = float(i) * PI * 0.5; foil = min(foil, length(q - vec2(0.318, 0.0) - 0.02 * vec2(cos(x), sin(x))) - 0.022); } o3 = max(o3, foil);
  float op = min(min(min(o1, o2), min(o3, o4)), min(min(o5, o6), o7)); op = max(op, r - 0.478); float ring = op == o1 ? 0.0 : op == o2 ? 1.0 : op == o3 ? 2.0 : op == o4 ? 3.0 : 4.0;
  float id, vv = vor(p * (14.0 + b * 40.0), id); float lead = smoothstep(0.05, 0.09, vv); float e = band((ring + 0.5 + 2.0 * h1(sec + ring * 7.0)) / 7.0);
  float light = (0.15 + 0.55 * id + 0.35 * fbm(vec3(p * 9.0, t * 0.2)) ) * (0.45 + e * 1.6 + push * 0.3); float px = 1.0 / res.y; float inside = smoothstep(px, -px, op);
  float cut = smoothstep(0.0045, 0.0045 - px * 1.5, abs(op)); float cut2 = smoothstep(0.0016, 0.0016 - px, abs(op - 0.0085)) * 0.35; float fr = smoothstep(0.004, 0.002, abs(r - 0.49)) + smoothstep(0.003, 0.001, abs(r - 0.478));
  c = GREY * inside * lead * light; float bl = step(0.15, hit) * step(abs(ring - floor((1.0 - hit) * 5.0)), 0.5); c = mix(c, BLUE * lead * (0.4 + light) * inside, bl * inside); c = max(c, GREY * (cut * 0.75 + cut2 + fr * 0.8) * step(r, 0.496)); c += GREY * exp(-max(0.0, r - 0.49) * 9.0) * step(0.49, r) * (0.05 + push * 0.12) * fbm(vec3(p * 4.0, t * 0.2));`)
  const lancet = shader('lancet', `
  float arch(vec2 q, float w, float h) { q.x = abs(q.x); float R = w * 2.0; float top = length(q - vec2(-(R - w), h)) - R; return q.y < h ? max(q.x - w, -q.y) : top; }`, `
  float n = 3.0 + floor(a * 8.0); vec2 q = vec2(p.x * n + mouse.x, p.y * n); float k = floor(q.x); q.x = fract(q.x) - 0.5; float h = n * 0.78; q.y += n * 0.5 - 0.12; float e = band(mod(abs(k), 12.0) / 12.0), H = h * (0.75 + b * 0.5);
  float o = arch(q, 0.42, H - 0.35), l = arch(vec2(abs(q.x) - 0.2, q.y), 0.165, H - 0.75), oc = length(q - vec2(0.0, H - 0.18)) - 0.17, cusp = 9.0; for (int i = 0; i < 5; i++) { float x = float(i) * 2.0 * PI / 5.0 + PI / 2.0; cusp = min(cusp, length(q - vec2(0.0, H - 0.18) - 0.085 * vec2(cos(x), sin(x))) - 0.075); } oc = max(oc, cusp);
  float op = max(min(l, oc), o); float px = n / res.y; float ins = smoothstep(px, -px, op); vec2 dg = vec2(q.x + q.y, q.x - q.y) * 9.0; float lead = smoothstep(0.06, 0.12, min(abs(fract(dg.x) - 0.5), abs(fract(dg.y) - 0.5))); float pane = h2(floor(dg + 0.5) + k * 13.0);
  float light = (0.2 + 0.6 * pane) * (0.6 + 2.4 * e) * (0.5 + 0.6 * smoothstep(0.0, H, q.y)); float fall = exp(-max(op, 0.0) * 5.0) * 0.16 * (0.3 + e * 1.5);
  c = GREY * (ins * lead * light + fall * (1.0 - ins)); c = max(c, GREY * smoothstep(0.02, 0.02 - px * 1.5, abs(op)) * 0.7); c = max(c, GREY * smoothstep(0.012, 0.012 - px * 1.5, abs(o - 0.03)) * 0.5); c = mix(c, BLUE * (0.3 + pane), ins * lead * step(0.15, hit) * step(0.7, h2(floor(dg + 0.5) + k)));`)
  const vault = shader('vault', '', `
  p = rot(mouse.x * 0.8) * p; vec2 g = p * (0.7 + a * 1.8) + vec2(0.0, t * 0.06), id = floor(g), q = fract(g) - 0.5; vec2 s = 0.5 - abs(q); float r = length(s) , an = atan(s.y, s.x), e = band(fract(h2(floor(g + 0.5)) * 3.0)); float cone = r / 0.5;
  float nr = 6.0 + floor(b * 10.0), u = an / (PI * 0.5) * nr, px = 1.6 * (0.7 + a * 1.8) / res.y; float rib = abs(fract(u) - 0.5) / nr * PI * 0.5 * r; float lines = smoothstep(0.004 + px, 0.004, rib);
  float lg = pow(clamp(cone, 0.0, 1.0), 0.55) * 4.0; float rg = abs(fract(lg) - 0.5); float ring = smoothstep(0.035 + px * 4.0, 0.035, rg) ; vec2 pc = vec2(fract(u) - 0.5, fract(lg + 0.5) - 0.5); float ar = abs(length(vec2(pc.x, max(pc.y, 0.0) * 0.9)) - 0.34); float panel = smoothstep(0.05 + px * 6.0, 0.05, ar);
  float inC = step(r, 0.5); float shade = 0.03 + 0.16 * pow(1.0 - clamp(cone, 0.0, 1.0), 2.0) * inC + 0.12 * fbm(vec3(g * 8.0, 0.0)); float edge = smoothstep(0.006 + px, 0.006, abs(r - 0.5)); vec2 bq = q; float boss = smoothstep(px, -px, length(bq) - 0.035 - 0.05 * e); float bossR = smoothstep(0.005 + px, 0.005, abs(length(bq) - 0.07 - 0.08 * e)); float x4 = smoothstep(0.004 + px, 0.004, min(abs(bq.x), abs(bq.y))) * (1.0 - inC); float star = smoothstep(0.004 + px, 0.004, abs(length(bq) - 0.15)) * (1.0 - inC);
  c = GREY * (shade * (0.5 + e) + inC * smoothstep(0.0, 0.25, cone) * (lines * 0.6 + ring * 0.4 + panel * 0.3) * (0.35 + e * 1.0 + push * 0.4) + edge * 0.9 + boss + bossR + x4 * 0.5 + star * 0.5); c = mix(c, BLUE * 1.2, inC * max(lines, ring) * step(0.15, hit) * step(abs(cone - (1.0 - hit)), 0.16));`)
  const reliquary = shader('reliquary', `
  float tr; float map(vec3 p) { float s = 1.0, sh = 1.06 + b * 0.28 + push * 0.03; tr = 9.0; for (int i = 0; i < 7; i++) { p = -1.0 + 2.0 * fract(0.5 * p + 0.5); float r2 = dot(p, p); tr = min(tr, r2); float k = sh / r2; p *= k; s *= k; } return 0.25 * abs(p.y) / s; }`, `
  vec3 o = vec3(0.9 + 0.25 * sin(t * 0.06), 0.82 + 0.1 * a, t * 0.09), d = normalize(vec3(p, 0.8)); d.xy = rot(0.3 * sin(t * 0.04)) * d.xy; d.xz = rot(mouse.x * 2.0 + 0.5 * sin(t * 0.05)) * d.xz; d.yz = rot(mouse.y * 1.4) * d.yz;
  float z = 0.01, s = 1.0, n0 = 0.0, g = 0.0; for (int i = 0; i < 110; i++) { s = map(o + d * z); if (s < 0.0007 * z || z > 9.0) break; z += s * 0.95; n0 += 1.0; g += exp(-s * 40.0) * 0.006; }
  if (z < 9.0) { vec3 q = o + d * z; float t0; vec2 e = vec2(0.0008 * z + 0.0003, 0.0); vec3 n = normalize(vec3(map(q + e.xyy) - map(q - e.xyy), map(q + e.yxy) - map(q - e.yxy), map(q + e.yyx) - map(q - e.yyx))); map(q); t0 = tr; float ao = pow(clamp(1.0 - n0 / 110.0, 0.0, 1.0), 1.4); float li = 0.18 + 0.75 * max(0.0, dot(n, normalize(vec3(0.5, 0.8, -0.4)))) + 0.35 * pow(1.0 - abs(dot(n, d)), 3.0); float bn = band(clamp(t0, 0.0, 1.0)); c = GREY * li * ao * exp(-z * 0.3) * (1.6 + bn * 1.8) * 1.2; c = c / (0.6 + c); c = mix(c, BLUE * (0.3 + li) * ao, step(0.15, hit) * step(abs(z - (1.0 - hit) * 3.0), 0.25)); }
  c += GREY * g * (0.1 + push * 0.5);`)

  // ---------- shaders: medieval ----------
  const knot = shader('knot', '', `
  p *= 1.04; float r = length(p), an = atan(p.y, p.x) + t * 0.03 + mouse.x; float px = 1.3 / res.y; float n = 5.0 + floor(a * 9.0); float best = 0.0; vec3 col = vec3(0.0);
  for (int ring = 0; ring < 3; ring++) { float R = 0.42 - float(ring) * 0.145, A = 0.044 + 0.02 * b, k = floor(n * (1.0 - float(ring) * 0.22)); k = k * 2.0 + 1.0; float w = 0.0105 + 0.006 * b; float e = band((float(ring) * 4.0 + 2.0) / 12.0); A *= 1.0 + e * 0.35;
    for (int j = 0; j < 4; j++) { float x = (an + (mod(float(ring), 2.0) * 2.0 - 1.0) * t * 0.02) * k * 0.5 + float(j) * PI * 0.5 ; float y = R + A * sin(x), sl = A * k * 0.5 * cos(x) / r; float d = abs(r - y) / sqrt(1.0 + sl * sl); float over = 0.5 + 0.5 * sin(2.0 * x + float(j) * PI); float inb = smoothstep(w + px, w, d); if (d < w + 0.006) { float z = over + 0.01; if (z > best) { best = z; float edge = smoothstep(w - 0.0032, w - 0.0032 - px, d); float mid = smoothstep(0.0012 + px, 0.0012, d); float shade = 0.55 + 0.45 * over; vec3 cc = GREY * shade * max(edge * 0.0, 0.0); cc = GREY * (inb - edge) * 0.95 + GREY * edge * (0.10 + 0.4 * e) + GREY * mid * 0.5; cc = mix(cc, BLUE * 1.1 * edge, edge * step(0.15, hit) * step(0.5, fract(x / (2.0 * PI) * 0.5 + t * 0.1))); col = cc * (d < w + px ? 1.0 : 0.0); } } } }
  c = col; float cr = length(p); float rr = abs(cr - 0.0); float sp = an * 3.0; float star = abs(cr - 0.042 - 0.022 * cos(sp * 2.0) * (1.0 + push)); c = max(c, GREY * smoothstep(0.002 + px, 0.002, star)); c = max(c, GREY * 0.6 * smoothstep(0.0012 + px, 0.0012, min(abs(r - 0.493), abs(r - 0.4995))));`)
  const filigree = shader('filigree', '', `
  vec2 z = (rot(t * 0.02 + mouse.x) * p) * (1.1 + a * 1.4) + vec2(t * 0.015, 0.0); float s = 1.0, tr = 9.0, tr2 = 9.0, k; float sh = 1.02 + b * 0.22 + push * 0.03; float lev = 0.0;
  for (int i = 0; i < 8; i++) { z = -1.0 + 2.0 * fract(0.5 * z + 0.5); float r2 = dot(z, z); k = sh / r2; z *= k; s *= k; float d = abs(length(z) - 1.0) / s; if (d < tr) { tr = d; lev = float(i); } tr2 = min(tr2, min(abs(z.x), abs(z.y)) / s); }
  float px = (1.1 + a * 1.4) / res.y; float e = band((lev + 0.5) / 8.0); float l1 = smoothstep(px * 1.6, 0.0, tr), l2 = smoothstep(px * 1.2, 0.0, tr2); float gl = exp(-tr * 60.0) * 0.05; float dn = 1.0 / (1.0 + s * 0.004); c = GREY * dn * (l1 * (0.45 + e) + l2 * 0.3 + gl * (0.5 + 2.0 * e)); c = mix(c, BLUE * 1.2 * (l1 + gl), step(0.15, hit) * step(abs(lev - floor(hit * 6.0)), 0.5));`)

  F.matter = { cmd, optOf, quality: x => { if (x !== undefined) { fixed = !!x; top = fine = x ? Math.max(0.5, Math.min(2, x)) : 1.5 } return fine }, prepare: (name, code) => { const L = looks.find(q => q.name === name); if (!L || L.ahead) return; L.ahead = true; try { if (!L.built && (code || L.prep0)) L.built = L.build(L); if (L.prep) L.prep() } catch (e) { L.ahead = false } }, view: () => shown().map(L => [L.name, +L.tx.toFixed(2), +L.ty.toFixed(2)]), COMMON, uniforms, viewOf, shader, points, mesh, make, shaderCmd, pointsCmd, regl, looks }
  add({ swarm, helix, galaxy, dunes, cloth, chrome, silk, marble, aura, nave, tower, rose, lancet, vault, reliquary, chalice, crown, seraph, knot, filigree })
})()
