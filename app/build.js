// Hydra 0pent0cl0se build: a small modelling kit. Models are made of triangles in JavaScript the first time they are called,
// and all are drawn by the same three programs, so a new model does not freeze the page.
// name(spread, skin, react): spread 0 whole, 1 in pieces; skin 0 stone, 0.35 chrome, 0.7 x-ray, 1 particles.
;(() => {
  'use strict'
  const F = window.__fungal || {}
  const M = F.matter
  if (!M) { console.warn('build.js needs matter.js'); return }
  const regl = M.regl, TAU = Math.PI * 2

  // ---------- vectors, chance, noise ----------
  const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], addv = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k]
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]
  const len = a => Math.hypot(a[0], a[1], a[2]), unit = a => { const l = len(a) || 1; return [a[0] / l, a[1] / l, a[2] / l] }
  const mix = (a, b, k) => a + (b - a) * k, clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), step = (a, b, x) => { const k = clamp((x - a) / (b - a)); return k * k * (3 - 2 * k) }
  const chance = seed => { let s = seed * 7919 + 1; return () => { s = (s * 16807) % 2147483647; return (s & 0xfffff) / 0x100000 } }
  const hash = (x, y, z) => { const s = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453; return s - Math.floor(s) }
  function noise (x, y, z) {
    const X = Math.floor(x), Y = Math.floor(y), Z = Math.floor(z); let u = x - X, v = y - Y, w = z - Z
    u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v); w = w * w * (3 - 2 * w)
    const l = (a, b, k) => a + (b - a) * k
    return l(l(l(hash(X, Y, Z), hash(X + 1, Y, Z), u), l(hash(X, Y + 1, Z), hash(X + 1, Y + 1, Z), u), v), l(l(hash(X, Y, Z + 1), hash(X + 1, Y, Z + 1), u), l(hash(X, Y + 1, Z + 1), hash(X + 1, Y + 1, Z + 1), u), v), w)
  }
  const fbm = (x, y, z, o = 4) => { let s = 0, w = 0.5; for (let i = 0; i < o; i++) { s += w * noise(x, y, z); x = x * 2.03 + 7; y = y * 2.03 + 3; z = z * 2.03 + 5; w /= 2 } return s }

  // ---------- meshes: { P, N } flat lists, three corners a triangle ----------
  function smooth (V, I, flat) {                             // V points, I corner numbers; seams are joined
    const P = new Float32Array(I.length * 3), N = new Float32Array(I.length * 3), id = new Int32Array(V.length), A = []
    let cap2 = 1024; while (cap2 < V.length * 2) cap2 *= 2
    const table = new Int32Array(cap2).fill(-1), K = new Int32Array(V.length * 3)
    for (let i = 0; i < V.length; i++) {
      const v = V[i], x = Math.round(v[0] * 2e4), y = Math.round(v[1] * 2e4), z = Math.round(v[2] * 2e4)
      let q = (Math.imul(x, 73856093) ^ Math.imul(y, 19349663) ^ Math.imul(z, 83492791)); q = (q ^ (q >>> 15)) & (cap2 - 1)
      let j = table[q]
      while (j >= 0 && (K[j * 3] !== x || K[j * 3 + 1] !== y || K[j * 3 + 2] !== z)) { q = (q + 1) & (cap2 - 1); j = table[q] }
      if (j < 0) { j = A.length; table[q] = j; K[j * 3] = x; K[j * 3 + 1] = y; K[j * 3 + 2] = z; A.push([0, 0, 0]) }
      id[i] = j
    }
    for (let i = 0; i < I.length; i += 3) {
      const a = V[I[i]], b = V[I[i + 1]], c = V[I[i + 2]], n = cross(sub(b, a), sub(c, a))
      for (let j = 0; j < 3; j++) { const q = A[id[I[i + j]]]; q[0] += n[0]; q[1] += n[1]; q[2] += n[2] }
      if (flat) { const u = unit(n); for (let j = 0; j < 3; j++) N.set(u, (i + j) * 3) }
    }
    for (let i = 0; i < I.length; i++) { P.set(V[I[i]], i * 3); if (!flat) N.set(unit(A[id[I[i]]]), i * 3) }
    return { P, N }
  }
  function sheet (nu, nv, f, flat) {
    const V = [], I = []
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) V.push(f(i / nu, j / nv))
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = j * (nu + 1) + i, c = a + nu + 1; I.push(a, a + 1, c + 1, a, c + 1, c) }
    return smooth(V, I, flat)
  }
  const spline = (pts, u) => {                               // through the points
    const n = pts.length - 1, x = clamp(u) * n, i = Math.min(n - 1, Math.floor(x)), t = x - i, p0 = pts[Math.max(0, i - 1)], p1 = pts[i], p2 = pts[i + 1], p3 = pts[Math.min(n, i + 2)]
    return p1.map((_, k) => 0.5 * (2 * p1[k] + (p2[k] - p0[k]) * t + (2 * p0[k] - 5 * p1[k] + 4 * p2[k] - p3[k]) * t * t + (3 * p1[k] - p0[k] - 3 * p2[k] + p3[k]) * t * t * t))
  }
  // turned on a lathe: pts [[radius, height]...]; o.sharp keeps the corners, o.f(angle, u) multiplies the radius
  function lathe (pts, nu = 48, nv = 40, o = {}) {
    const n = pts.length - 1
    return sheet(nu, o.sharp ? n * (o.cut || 1) : nv, (u, v) => { const x = v * n, i = Math.min(n - 1, Math.floor(x + 1e-9)), q = o.sharp ? [mix(pts[i][0], pts[i + 1][0], x - i), mix(pts[i][1], pts[i + 1][1], x - i)] : spline(pts, v); const a = u * TAU, r = Math.max(0, q[0]) * (o.f ? o.f(a, v) : 1); return [Math.cos(a) * r, q[1], Math.sin(a) * r] }, o.flat)
  }
  // a tube along points; r a number or r(u)
  function tube (pts, r = 0.03, nu = 8, nv = 0, o = {}) {
    nv = nv || Math.max(1, (pts.length - 1) * (pts.length > 2 ? 6 : 1))
    const C = [], rad = typeof r === 'function' ? r : () => r
    for (let j = 0; j <= nv; j++) C.push(pts.length > 2 ? spline(pts, j / nv) : pts[0].map((_, k) => mix(pts[0][k], pts[1][k], j / nv)))
    let T = unit(sub(C[1], C[0])), X = unit(cross(T, Math.abs(T[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0]))
    const R = C.map((c, j) => { T = unit(sub(C[Math.min(nv, j + 1)], C[Math.max(0, j - 1)])); X = unit(sub(X, T.map(t => t * (X[0] * T[0] + X[1] * T[1] + X[2] * T[2])))); return [X, cross(T, X)] })
    return sheet(nu, nv + 2, (u, v) => { const jj = Math.round(v * (nv + 2)), j = clamp(jj - 1, 0, nv), w = jj === 0 || jj === nv + 2 ? 0 : rad(j / nv), a = u * TAU, c = C[j], [A, B] = R[j], s = o.flatten || 1; return [0, 1, 2].map(k => c[k] + (A[k] * Math.cos(a) * s + B[k] * Math.sin(a)) * w) })
  }
  const ball = (r = 1, nu = 32, nv = 20, f) => sheet(nu, nv, (u, v) => { const a = u * TAU, b = (v - 0.5) * Math.PI, d = [Math.cos(a) * Math.cos(b), Math.sin(b), Math.sin(a) * Math.cos(b)], q = f ? f(d) : 1; return d.map(x => x * r * q) })
  const ring = (R, r, nu = 64, nv = 8, arc = 1) => sheet(nu, nv, (u, v) => { const a = u * TAU * arc, b = v * TAU; return [Math.cos(a) * (R + Math.cos(b) * r), Math.sin(b) * r, Math.sin(a) * (R + Math.cos(b) * r)] })
  // a prism from an outline [[x, y]...], with a bevel
  function prism (out, depth = 0.1, bevel = 0.02) {
    const V = [], I = [], n = out.length, cx = out.reduce((s, p) => s + p[0], 0) / n, cy = out.reduce((s, p) => s + p[1], 0) / n
    const loop = (z, k) => { const b = V.length; out.forEach(p => { const d = Math.hypot(p[0] - cx, p[1] - cy) || 1, q = 1 - k / d; V.push([cx + (p[0] - cx) * q, cy + (p[1] - cy) * q, z]) }); return b }
    const h = depth / 2, L = [loop(-h, bevel), loop(-h + bevel, 0), loop(h - bevel, 0), loop(h, bevel)]
    for (let l = 0; l < 3; l++) for (let i = 0; i < n; i++) { const j = (i + 1) % n; I.push(L[l] + i, L[l] + j, L[l + 1] + j, L[l] + i, L[l + 1] + j, L[l + 1] + i) }
    const c0 = V.length; V.push([cx, cy, -h], [cx, cy, h]); for (let i = 0; i < n; i++) { const j = (i + 1) % n; I.push(c0, L[0] + j, L[0] + i, c0 + 1, L[3] + i, L[3] + j) }
    return smooth(V, I, true)
  }
  function box (w, h, d, b = 0.012) {                        // a box with a small bevel
    b = Math.min(b, w / 3, h / 3, d / 3); const x = w / 2, y = h / 2, z = d / 2, V = [], I = []
    const quad = (...p) => { const k = V.length; V.push(...p); I.push(k, k + 1, k + 2, k, k + 2, k + 3) }
    for (const s of [-1, 1]) { quad([s * x, -y + b, -z + b], [s * x, y - b, -z + b], [s * x, y - b, z - b], [s * x, -y + b, z - b]); quad([-x + b, s * y, -z + b], [x - b, s * y, -z + b], [x - b, s * y, z - b], [-x + b, s * y, z - b]); quad([-x + b, -y + b, s * z], [x - b, -y + b, s * z], [x - b, y - b, s * z], [-x + b, y - b, s * z]) }
    for (const s of [-1, 1]) for (const t of [-1, 1]) { quad([s * x, t * (y - b), -z + b], [s * (x - b), t * y, -z + b], [s * (x - b), t * y, z - b], [s * x, t * (y - b), z - b]); quad([s * x, -y + b, t * (z - b)], [s * x, y - b, t * (z - b)], [s * (x - b), y - b, t * z], [s * (x - b), -y + b, t * z]); quad([-x + b, s * y, t * (z - b)], [x - b, s * y, t * (z - b)], [x - b, s * (y - b), t * z], [-x + b, s * (y - b), t * z]) }
    return smooth(V, I, true)
  }
  const cone = (r, h, nu = 10) => lathe([[0, 0], [r, 0], [r * 0.55, h * 0.45], [0, h]], nu, 0, { sharp: true })
  const gem = (r, h, n = 6, tip = 0.35, seed = 1) => { const c = chance(seed), k = Array.from({ length: n }, () => 0.8 + 0.4 * c()); return lathe([[0, 0], [r, 0], [r * 0.95, h * (1 - tip)], [0, h]], n, 0, { sharp: true, flat: true, f: a => k[Math.round(a / TAU * n) % n] }) }
  // a surface where f(x, y, z) = 0 (inside negative), from a grid with n cells along its longest side
  function nets (f, lo, hi, n = 56, col) {                 // col(x, y): a value worked out once for each column
    const s = Math.max(hi[0] - lo[0], hi[1] - lo[1], hi[2] - lo[2]) / n, D = [0, 1, 2].map(k => Math.ceil((hi[k] - lo[k]) / s) + 1), [A, B, C] = D
    const g = new Float32Array(A * B * C), ix = (i, j, k) => i + A * (j + B * k), V = [], I = [], vid = new Int32Array(A * B * C).fill(-1)
    if (col) for (let j = 0; j < B; j++) for (let i = 0; i < A; i++) { const x = lo[0] + i * s, y = lo[1] + j * s, q = col(x, y); for (let k = 0; k < C; k++) g[ix(i, j, k)] = f(q, lo[2] + k * s) }
    else for (let k = 0; k < C; k++) for (let j = 0; j < B; j++) for (let i = 0; i < A; i++) g[ix(i, j, k)] = f(lo[0] + i * s, lo[1] + j * s, lo[2] + k * s)
    const v = new Float64Array(8)
    const E = [[0, 1], [0, 2], [0, 4], [1, 3], [1, 5], [2, 3], [2, 6], [3, 7], [4, 5], [4, 6], [5, 7], [6, 7]]
    for (let k = 0; k < C - 1; k++) for (let j = 0; j < B - 1; j++) for (let i = 0; i < A - 1; i++) {
      let m = 0; for (let q = 0; q < 8; q++) { v[q] = g[ix(i + (q & 1), j + (q >> 1 & 1), k + (q >> 2))]; if (v[q] < 0) m++ }
      if (m === 0 || m === 8) continue
      let x = 0, y = 0, z = 0, c = 0
      for (const [a, b] of E) if ((v[a] < 0) !== (v[b] < 0)) { const t = v[a] / (v[a] - v[b]); x += mix(a & 1, b & 1, t); y += mix(a >> 1 & 1, b >> 1 & 1, t); z += mix(a >> 2, b >> 2, t); c++ }
      vid[ix(i, j, k)] = V.length; V.push([lo[0] + (i + x / c) * s, lo[1] + (j + y / c) * s, lo[2] + (k + z / c) * s])
    }
    const o = [[1, 0, 0], [0, 1, 0], [0, 0, 1]]
    for (let k = 1; k < C - 1; k++) for (let j = 1; j < B - 1; j++) for (let i = 1; i < A - 1; i++) for (let a = 0; a < 3; a++) {
      const p = g[ix(i, j, k)] < 0, q = g[ix(i + o[a][0], j + o[a][1], k + o[a][2])] < 0
      if (p === q) continue
      const u = o[(a + 1) % 3], w = o[(a + 2) % 3], v0 = vid[ix(i, j, k)], v1 = vid[ix(i - u[0], j - u[1], k - u[2])], v2 = vid[ix(i - u[0] - w[0], j - u[1] - w[1], k - u[2] - w[2])], v3 = vid[ix(i - w[0], j - w[1], k - w[2])]
      if (p) I.push(v0, v1, v2, v0, v2, v3); else I.push(v0, v2, v1, v0, v3, v2)
    }
    return smooth(V, I)
  }
  const smin = (a, b, k) => { const h = clamp(0.5 + 0.5 * (b - a) / k); return mix(b, a, h) - k * h * (1 - h) }
  const ell = (x, y, z, a, b, c) => { const q = Math.hypot(x / a, y / b, z / c); return (q - 1) * Math.min(a, b, c) }
  const cap = (p, a, b, r, r2 = r) => { const pa = sub(p, a), ba = sub(b, a), h = clamp((pa[0] * ba[0] + pa[1] * ba[1] + pa[2] * ba[2]) / (ba[0] ** 2 + ba[1] ** 2 + ba[2] ** 2 || 1)); return len(addv(pa, ba, -h)) - mix(r, r2, h) }
  // a drawing cut out of a plate: draw(g, w, h) paints white on a canvas of w x h; the result is `size` wide
  function cut (draw, w = 260, h = 130, size = 2, depth = 0.12, bevel = 0.05) {
    const c = document.createElement('canvas'); c.width = w; c.height = h
    const x = c.getContext('2d', { willReadFrequently: true }); x.fillStyle = x.strokeStyle = '#fff'; x.lineCap = x.lineJoin = 'round'; draw(x, w, h)
    const d = x.getImageData(0, 0, w, h).data, far = 1e4, I = new Float32Array(w * h), O = new Float32Array(w * h)
    for (let i = 0; i < w * h; i++) { const v = d[i * 4 + 3] / 255; I[i] = v > 0.5 ? far : 0; O[i] = v > 0.5 ? 0 : far; if (v > 0.02 && v < 0.98) { I[i] = Math.max(0, v - 0.5); O[i] = Math.max(0, 0.5 - v) } }
    for (const a of [I, O]) { const q = (i, j, dx, dy, k) => { const X = i + dx, Y = j + dy; if (X >= 0 && Y >= 0 && X < w && Y < h) a[j * w + i] = Math.min(a[j * w + i], a[Y * w + X] + k) }; for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { q(i, j, -1, 0, 1); q(i, j, 0, -1, 1); q(i, j, -1, -1, 1.414); q(i, j, 1, -1, 1.414) } for (let j = h - 1; j >= 0; j--) for (let i = w - 1; i >= 0; i--) { q(i, j, 1, 0, 1); q(i, j, 0, 1, 1); q(i, j, 1, 1, 1.414); q(i, j, -1, 1, 1.414) } }
    const k = size / w, S = (i, j) => { i = clamp(i, 0, w - 1); j = clamp(j, 0, h - 1); const i0 = Math.floor(i), j0 = Math.floor(j), i1 = Math.min(w - 1, i0 + 1), j1 = Math.min(h - 1, j0 + 1), G = (a, b) => (I[b * w + a] - O[b * w + a]) * k; return mix(mix(G(i0, j0), G(i1, j0), i - i0), mix(G(i0, j1), G(i1, j1), i - i0), j - j0) }
    return nets((s, Z) => Math.max(-s, Math.abs(Z) - depth / 2 + Math.max(0, bevel - s) * 0.7), [-size / 2, -h * k / 2, -depth * 0.7], [size / 2, h * k / 2, depth * 0.7], Math.min(190, w), (X, Y) => S(X / k + w / 2, h / 2 - Y / k))
  }
  const letters = new Map()                                    // a letter is worked out once
  function text (str, font = "'code-gothic'", size = 2, depth = 0.2, px = 90) {
    px = Math.max(24, Math.min(px, Math.round(150 * size)))     // small letters need fewer points
    const r = Math.round(depth / size * 50) / 50 || 0.02, key = `${str}|${font}|${px}|${r}|${document.fonts.check(`20px ${font}`)}`
    let m = letters.get(key)
    if (!m) { m = textMesh(str, font, 1, r, px); letters.set(key, m) }
    const P = m.P.map(x => x * size)
    return { P, N: m.N }
  }
  function textMesh (str, font = "'code-gothic'", size = 2, depth = 0.2, px = 90) {
    const c = document.createElement('canvas').getContext('2d'); c.font = `${px}px ${font}`
    const w = Math.ceil(c.measureText(str).width + px * 0.4), h = Math.ceil(px * 1.5)
    return cut(g => { g.font = `${px}px ${font}`; g.textBaseline = 'middle'; g.textAlign = 'center'; g.fillText(str, w / 2, h / 2) }, w, h, size, depth, depth * 0.35)
  }
  const gearShape = (n, R, t = 0.1) => Array.from({ length: n * 8 }, (_, i) => { const u = (i / 8) % 1, r = R * (u < 0.06 || u > 0.56 ? 1 - t : u < 0.14 ? 1 - t * 0.2 : u < 0.48 ? 1 : 1 - t * 0.2), a = i / (n * 8) * TAU; return [Math.cos(a) * r, Math.sin(a) * r] })

  // ---------- a model under construction ----------
  const MOVE = { still: 0, turn: 1, sway: 2, pulse: 3, rise: 4, flap: 5, scroll: 6, slide: 7 }
  function Geo () {
    const parts = []
    const g = {
      parts,
      // add(mesh, { p place, r turn (radians x y z), s size, al lightness, move [kind, speed, amount, phase], pivot, axis, blue, band })
      add (m, o = {}) {
        const s = o.s === undefined ? [1, 1, 1] : Array.isArray(o.s) ? o.s : [o.s, o.s, o.s], p = o.p || [0, 0, 0], [rx, ry, rz] = o.r || [0, 0, 0]
        const cx = Math.cos(rx), sx = Math.sin(rx), cy = Math.cos(ry), sy = Math.sin(ry), cz = Math.cos(rz), sz = Math.sin(rz)
        const m00 = cz * cy, m01 = cz * sy * sx - sz * cx, m02 = cz * sy * cx + sz * sx, m10 = sz * cy, m11 = sz * sy * sx + cz * cx, m12 = sz * sy * cx - cz * sx, m20 = -sy, m21 = cy * sx, m22 = cy * cx
        const n = m.P.length, P = new Float32Array(n), N = new Float32Array(n)
        let c = [0, 0, 0]
        for (let i = 0; i < n; i += 3) {
          let x = m.P[i] * s[0], y = m.P[i + 1] * s[1], z = m.P[i + 2] * s[2]
          P[i] = m00 * x + m01 * y + m02 * z + p[0]; P[i + 1] = m10 * x + m11 * y + m12 * z + p[1]; P[i + 2] = m20 * x + m21 * y + m22 * z + p[2]
          c[0] += P[i]; c[1] += P[i + 1]; c[2] += P[i + 2]
          x = m.N[i] / s[0]; y = m.N[i + 1] / s[1]; z = m.N[i + 2] / s[2]
          const a = m00 * x + m01 * y + m02 * z, b = m10 * x + m11 * y + m12 * z, e = m20 * x + m21 * y + m22 * z, l = Math.sqrt(a * a + b * b + e * e) || 1
          N[i] = a / l; N[i + 1] = b / l; N[i + 2] = e / l
        }
        c = c.map(x => x / (n / 3 || 1))
        const mv = o.move || ['still', 0, 0, 0]
        parts.push({ P, N, c, al: o.al === undefined ? 0.8 : o.al, move: [MOVE[mv[0]], mv[1] || 0, mv[2] || 0, mv[3] || 0], pivot: o.pivot || (o.move ? (o.p || c) : c), axis: unit(o.axis || [0, 1, 0]), blue: o.blue || 0, band: o.band })
        return g
      },
      join (list) { let n = 0; for (const m of list) n += m.P.length; const P = new Float32Array(n), N = new Float32Array(n); let k = 0; for (const m of list) { P.set(m.P, k); N.set(m.N, k); k += m.P.length } return { P, N } }
    }
    return g
  }
  // ---------- fewer polygons: amanita({ polygons: 2000 }) or polygons: 0.2 (of all) ----------
  // points closer than a grid cell become one; triangles that lose a corner go; each facet gets its own flat normal,
  // so few polygons look cut, like a low-poly model. The grid is made coarser until the count fits.
  function fewer (g, want) {
    let total = 0
    for (const p of g.parts) total += p.P.length / 9
    const target = want <= 1 ? Math.max(4, Math.round(total * want)) : Math.round(want)
    if (target >= total) return total
    let lo = [9e9, 9e9, 9e9], hi = [-9e9, -9e9, -9e9]
    for (const p of g.parts) for (let i = 0; i < p.P.length; i++) { const k = i % 3; lo[k] = Math.min(lo[k], p.P[i]); hi[k] = Math.max(hi[k], p.P[i]) }
    const side = Math.max(hi[0] - lo[0], hi[1] - lo[1], hi[2] - lo[2]) || 1
    const at = (cells) => {
      const sum = new Map(), key = (P, i) => Math.floor((P[i] - lo[0]) / side * cells) * 1048576 + Math.floor((P[i + 1] - lo[1]) / side * cells) * 1024 + Math.floor((P[i + 2] - lo[2]) / side * cells)
      for (const p of g.parts) for (let i = 0; i < p.P.length; i += 3) { const k = key(p.P, i), s = sum.get(k) || [0, 0, 0, 0]; s[0] += p.P[i]; s[1] += p.P[i + 1]; s[2] += p.P[i + 2]; s[3]++; sum.set(k, s) }
      let n = 0
      const parts = g.parts.map(p => {
        const P = [], N = []
        for (let i = 0; i < p.P.length; i += 9) {
          const a = key(p.P, i), b = key(p.P, i + 3), c = key(p.P, i + 6)
          if (a === b || b === c || a === c) continue
          const v = [a, b, c].map(k => { const s = sum.get(k); return [s[0] / s[3], s[1] / s[3], s[2] / s[3]] })
          const nn = unit(cross(sub(v[1], v[0]), sub(v[2], v[0])))
          for (const q of v) { P.push(q[0], q[1], q[2]); N.push(nn[0], nn[1], nn[2]) }
        }
        n += P.length / 9
        return { ...p, P: new Float32Array(P), N: new Float32Array(N) }
      })
      return { parts, n }
    }
    let a = 2, b = 1024, best = at(2)                     // the finest grid whose count still fits
    while (b - a > 1) { const m = (a + b) >> 1, r = at(m); if (r.n <= target) { a = m; best = r } else b = m }
    const kept = best.parts.filter(p => p.P.length)
    if (kept.length) g.parts.splice(0, g.parts.length, ...kept)
    return best.n
  }

  const STRIDE = 21
  function pack (g, o) {
    let n = 0, lo = [9e9, 9e9, 9e9], hi = [-9e9, -9e9, -9e9]
    for (const p of g.parts) { n += p.P.length / 3; for (let i = 0; i < p.P.length; i++) { const k = i % 3; lo[k] = Math.min(lo[k], p.P[i]); hi[k] = Math.max(hi[k], p.P[i]) } }
    const C = o.scene ? [0, 0, 0] : lo.map((x, k) => (x + hi[k]) / 2), S = o.scene ? 1 : (o.fit || 1.12) / Math.max((hi[1] - lo[1]) / 2, (hi[0] - lo[0]) / 2 / 1.45, (hi[2] - lo[2]) / 2 / 1.3)
    const d = new Float32Array(n * STRIDE), few = g.parts.length < 4
    let j = 0, idx = 0
    for (const p of g.parts) {
      const bnd = p.band === undefined ? hash(idx, 3, 1) : p.band, away0 = unit(sub(p.c, C)), far = len(sub(p.c, C)) * S
      const wPart = away0.map(x => x * (0.35 + far))
      for (let i = 0; i < p.P.length; i += 3) {
        let w = wPart
        if (few) { const t = i - i % 9, q = [0, 1, 2].map(k => Math.round((p.P[t + k] + p.P[t + 3 + k] + p.P[t + 6 + k]) / 3 * S * 5)), u = unit(q), z = 0.3 + hash(q[0], q[1], q[2]); w = [0, 1, 2].map(k => u[k] * z + (hash(q[0] + k * 9, q[1], q[2]) - 0.5) * 0.5) }
        const e = few ? hash(Math.round(w[0] * 9), Math.round(w[1] * 9), 2) : bnd
        d[j] = (p.P[i] - C[0]) * S; d[j + 1] = (p.P[i + 1] - C[1]) * S; d[j + 2] = (p.P[i + 2] - C[2]) * S; d[j + 3] = p.N[i]; d[j + 4] = p.N[i + 1]; d[j + 5] = p.N[i + 2]
        for (let k = 0; k < 3; k++) { d[j + 6 + k] = (p.pivot[k] - C[k]) * S; d[j + 9 + k] = p.axis[k]; d[j + 12 + k] = w[k] }
        d[j + 15] = p.move[0]; d[j + 16] = p.move[1]; d[j + 17] = p.move[2] * (p.move[0] > 3.5 && p.move[0] !== 5 ? S : 1); d[j + 18] = p.move[3]
        d[j + 19] = p.al + (p.blue ? 10 : 0); d[j + 20] = e
        j += STRIDE
      }
      idx++
    }
    return d
  }

  // ---------- the programs ----------
  const VERT = M.COMMON + `
  attribute vec3 P0, N0, pivot, axis, away; attribute vec4 mv; attribute vec2 mat;
  uniform float whole, spin, tilt, turn, cam, far, pt; varying vec3 vn, vp, vw; varying vec2 vm; varying float vb;
  vec3 about(vec3 v, vec3 k, float x) { float c = cos(x), s = sin(x); return v * c + cross(k, v) * s + k * dot(k, v) * (1.0 - c); }
  void main() {
    float e = band(mat.y); vec3 P = P0, n = N0; float ty = floor(mv.x + 0.5); float hide = 0.0;
    if (ty == 1.0) { float x = t * mv.y + mv.w; P = pivot + about(P - pivot, axis, x); n = about(n, axis, x); }
    if (ty == 2.0) { float l = length(P - pivot); P += (axis * sin(t * mv.y + mv.w - l * 3.0) + cross(axis, vec3(0.0, 1.0, 0.0)) * 0.6 * cos(t * mv.y * 0.8 + mv.w - l * 2.4)) * mv.z * l * (1.0 + e * 1.5 + push); }
    if (ty == 3.0) P = pivot + (P - pivot) * (1.0 + mv.z * (0.35 * sin(t * mv.y + mv.w) + e * 1.2 + push * 0.8));
    if (ty == 4.0) { float x = fract(t * mv.y + mv.w); P += axis * x * mv.z; P = mix(pivot + axis * x * mv.z, P, sin(x * PI)); }
    if (ty == 5.0) { float x = sin(t * mv.y + mv.w) * mv.z * (1.0 + e + push * 0.6); P = pivot + about(P - pivot, axis, x); n = about(n, axis, x); }
    if (ty == 6.0) { float z = mod(pivot.z - t * mv.y, mv.z); P.z += z - pivot.z; }
    if (ty == 7.0) P += axis * mv.z * sin(t * mv.y + mv.w) * (1.0 + e);
    P += away * (a * a * 1.6 + a * 0.15) * (1.0 + 0.15 * sin(t + mat.y * 30.0)) + away * e * 0.10 * (ty == 6.0 ? 0.0 : whole);
    if (a > 0.01) { vec3 k = normalize(away + vec3(0.01, 0.02, 0.0)); float x = a * 2.0 * sin(t * 0.3 + mat.y * 20.0); vec3 c = pivot + away * (a * a * 1.6 + a * 0.15); P = mix(P, c + about(P - c, k, x), step(0.5, 0.0 * x + 1.0) * min(1.0, a * 2.0)); n = normalize(mix(n, about(n, k, x), min(1.0, a * 2.0))); }
    vw = P0; vm = vec2(mod(mat.x, 10.0), step(9.0, mat.x)); vb = max(vm.y * (0.35 + 0.4 * e + 0.6 * hit), step(0.18, hit) * step(0.74, fract(mat.y * 7.31)));
    float sp = (spin < 0.0 ? -spin * sin(sw * 0.35) : sw * spin) + mouse.x * turn, tl = tilt + mouse.y * 0.9; P.xz = rot(sp) * P.xz; n.xz = rot(sp) * n.xz; P.yz = rot(tl) * P.yz; n.yz = rot(tl) * n.yz; P.z += cam;
    if (pt > 0.5) { float q = h3(P0 * 91.0) - 0.5; P += n * max(0.0, b - 0.75) * (0.10 + e * 0.6 + push * 0.4) * (h3(P0 * 53.0 + 2.0)) + vec3(0.0, 0.02 * sin(t + q * 9.0), 0.0); }
    vn = n; vp = P; gl_Position = P.z < 0.06 ? vec4(9.0, 9.0, 9.0, 1.0) : vec4(P.x * 1.9 * res.y / res.x, -P.y * 1.9, (P.z - 0.06) / far * 2.0 * P.z - P.z, P.z);
    gl_PointSize = clamp(res.y / 1080.0 * 4.2 / max(P.z, 0.2), 1.0, 9.0);
  }`
  const FRAG = M.COMMON + `
  uniform float cam, fog, pt, xr, grain, kind, hole; varying vec3 vn, vp, vw; varying vec2 vm; varying float vb;
  float n2(vec3 p) { return 0.65 * n3(p) + 0.35 * n3(p * 2.7 + 3.0); }
  void main() {
    vec3 v = normalize(-vp), n = normalize(vn); if (dot(n, v) < 0.0) n = -n; float fg = exp(-max(0.0, vp.z - cam + 0.3) * fog); float nv = max(0.0, dot(n, v));
    vec3 c;
    if (pt > 0.5) { float r = length(gl_PointCoord - 0.5); c = mix(GREY, BLUE * 1.6, clamp(vb, 0.0, 1.0)) * smoothstep(0.5, 0.1, r) * (0.10 + 0.6 * pow(1.0 - nv, 1.5)) * fg * smoothstep(0.75, 0.95, b); }
    else if (xr > 0.5) { float ed = pow(1.0 - nv, 2.2); c = mix(GREY, BLUE * 1.5, clamp(vb, 0.0, 1.0)) * (0.035 + ed * 0.85) * fg * smoothstep(0.48, 0.68, b) * (1.0 - smoothstep(0.82, 0.98, b)); }
    else {
      vec3 bn = vec3(n2(vw * grain), n2(vw * grain + 9.0), n2(vw * grain + 17.0)) - 0.5; float ch = smoothstep(0.10, 0.36, b); vec3 m = normalize(n + bn * mix(0.30, 0.05, ch));
      bool bone = kind > 0.5 && kind < 1.5, wet = kind > 1.5 && kind < 2.5, metal = kind > 2.5 && kind < 3.5, glass = kind > 3.5 && kind < 4.5, lines = kind > 4.5;
      if (kind > 0.5) m = normalize(n + bn * mix(wet ? 0.16 : bone ? 0.14 : 0.04, 0.03, ch));
      vec3 l = normalize(vec3(0.55, 0.75, -0.45)); float df = max(0.0, dot(m, l)), wr = max(0.0, dot(m, l) * 0.6 + 0.4), bk = max(0.0, dot(m, normalize(vec3(-0.8, 0.2, 0.5)))), rim = pow(1.0 - nv, 3.0), sp = pow(max(0.0, dot(reflect(-l, m), v)), 26.0);
      float ao = 0.55 + 0.45 * smoothstep(-1.2, 0.6, m.y + vw.y * 0.4), st = vm.x * (0.90 + 0.18 * n2(vw * grain * 0.8)) * (1.10 * df + 0.24 * wr + 0.30 * bk) * ao + sp * 0.25 + rim * 0.30;
      float top = 0.5 + 0.5 * m.y, al = vm.x;
      if (bone) { float pore = smoothstep(0.62, 0.80, n2(vw * grain * 2.6)); st = al * (0.95 * wr + 0.45 * df + 0.16 * top) * (1.0 - 0.15 * pore) * ao + rim * 0.22 + sp * 0.10; }
      if (wet) { float ve = smoothstep(0.05, 0.0, abs(n2(vw * grain * 0.35) - 0.5)); float s2 = pow(max(0.0, dot(reflect(-l, m), v)), 60.0) + 0.5 * pow(max(0.0, dot(reflect(-normalize(vec3(-0.7, 0.4, -0.5)), m), v)), 30.0); st = al * (0.55 * wr + 0.35 * df + 0.12 * top) * (1.0 - 0.3 * ve) * ao + s2 * 0.9 + rim * 0.5; }
      if (metal) { float br = n2(vec3(vw.x * 3.0, vw.y * grain * 9.0, vw.z * 3.0)); vec3 q = reflect(-v, normalize(m + vec3(0.0, br - 0.5, 0.0) * 0.12)); float ev = smoothstep(0.15, 0.25, abs(q.y - 0.35)) * 0.18 + smoothstep(0.30, 0.0, abs(q.y - 0.35)) + 0.5 * smoothstep(0.25, 0.0, abs(q.y + 0.5)); st = al * (0.25 + 0.6 * ev + 0.35 * df) * (0.85 + 0.25 * br) * ao + sp * 0.4 + rim * 0.35; }
      if (glass) { float ed = pow(1.0 - nv, 1.6); vec3 q = refract(-v, m, 0.75); float ev = smoothstep(0.35, 0.65, n2(q * 2.6 + 4.0)); st = al * (0.07 + 0.30 * ev) + ed * 0.75 + pow(max(0.0, dot(reflect(-l, m), v)), 70.0) * 1.2; }
      if (lines) { float y = vw.y * 22.0, w = 0.10, ln = smoothstep(w + 0.07, w, abs(fract(y) - 0.5)), pass = exp(-pow(fract(t * 0.12 - vw.y * 0.25) * 8.0 - 4.0, 2.0)); st = al * (0.05 + 0.16 * wr) + ln * (0.35 + 0.5 * wr + pass) + rim * 0.5; }
      vec3 r = reflect(-v, normalize(n + bn * 0.10)); float w = n2(r * 1.7 + vec3(0.0, t * 0.12, 0.0)); float bd = smoothstep(0.28, 0.72, 0.5 + 0.5 * sin(r.y * 6.5 + w * 8.0)); float cr = (bd * (0.22 + 0.6 * w) + smoothstep(0.35, 0.95, r.y) * 0.55 + rim * 0.7) * (0.35 + 0.65 * vm.x) + sp * 0.5;
      c = GREY * mix(st, cr, ch); c = mix(c, BLUE * (0.25 + 1.1 * mix(st, cr, ch) + rim), clamp(vb, 0.0, 0.92)); c *= fg * (1.0 - smoothstep(0.56, 0.72, b)); }
    float lit = min(1.0, max(c.r, max(c.g, c.b))); gl_FragColor = vec4(c, mix(1.0, pt + xr > 0.5 ? lit : 1.0 - smoothstep(0.56, 0.72, b), hole));
  }`
  const off = { P0: 0, N0: 3, pivot: 6, axis: 9, away: 12, mv: 15, mat: 19 }
  const attributes = {}; for (const k in off) attributes[k] = { buffer: regl.prop('buf'), offset: off[k] * 4, stride: STRIDE * 4 }
  const U = { noiseTex: M.uniforms({}).noiseTex, BLUE: () => F.accent.mid, res: regl.prop('res'), mouse: regl.prop('mouse') }
  for (const k of ['t', 'sw', 'a', 'b', 'push', 'hit', 'spin', 'tilt', 'turn', 'cam', 'far', 'fog', 'grain', 'pt', 'xr', 'whole']) U[k] = regl.prop(k)
  for (let i = 0; i < 12; i++) U[`f[${i}]`] = (c, p) => p.f[i]
  for (const k of ['kind', 'hole']) U[k] = regl.prop(k)
  const base = { vert: VERT, frag: FRAG, attributes, uniforms: U, count: regl.prop('count'), framebuffer: regl.prop('fbo'), cull: { enable: false } }
  const add1 = { enable: true, func: { src: 'one', dst: 'one' } }
  let solidCmd = null, glowCmd = null, dotCmd = null
  const ready = () => { if (!solidCmd) { solidCmd = M.cmd({ ...base, depth: { enable: true } }); glowCmd = M.cmd({ ...base, depth: { enable: false }, blend: add1 }); dotCmd = M.cmd({ ...base, primitive: 'points', depth: { enable: false }, blend: add1 }) } }

  // what each model is made of, when it is not stone
  const KIND = {}
  const made = (k, names) => { for (const n of names.split(' ')) KIND[n] = k }
  made(1, 'chanterelle oyster truffle amanita morel inkcap stinkhorn earthstar boletus parasol enoki ribs spine xray moth whale shells bust angel frame')
  made(2, 'lionsmane cordyceps clathrus jellyear brain heart eyeball xeno tentacles angler jelly nautilus nerves beetle flies butterfly orchid flytrap fern pods hive')
  made(3, 'engine turbine gears clock server satellite rocket ufo speakers coins helmet target disc strobe chains')
  made(4, 'crystal chandelier planchette oracle gel disco lattice')
  made(5, 'world terrain city face sonar meteor lunar crop')
  // model(name, options, build(g, kit)): options cam tilt spin turn fog far grain scene skin (start) fit
  // the meshes are built by app/build-worker.js; the last ones stay on the graphics card, so they come back at once
  let worker = null
  const waiting = new Map(), kept = []
  const KEEP = 5e6                                              // corners in total, about 400 MB
  function ask (name, word, poly, done) {
    if (!worker) {
      worker = new Worker('app/build-worker.js')
      worker.onmessage = e => { const { name, word, poly, d, few, error } = e.data, key = name + '|' + (word || '') + '|' + (poly || 0), f = waiting.get(key); waiting.delete(key); if (error && F.report) F.report(`${name}: ${error}`); if (f && d) f(d, few) }
      worker.onerror = e => { if (F.report) F.report('build-worker: ' + (e.message || 'failed')) }
    }
    const key = name + '|' + (word || '') + '|' + (poly || 0)
    if (!waiting.has(key)) worker.postMessage({ name, word, poly })
    waiting.set(key, done)
  }
  const keep = it => { const i = kept.indexOf(it); if (i >= 0) kept.splice(i, 1); kept.push(it); let n = kept.reduce((s, k) => s + k.count(), 0); for (let j = 0; j < kept.length - 1 && n > KEEP; j++) if (!kept[j].on()) { n -= kept[j].count(); kept[j].drop(); kept.splice(j--, 1) } }
  function model (name, o, build) {
    if (F.worker) { F.worker[name] = (word, poly) => { const g = Geo(); build(g, kit, word); const few = g.parts.length < 4; if (poly) fewer(g, poly); return { d: pack(g, o), few } }; const f = () => {}; f.look = {}; return f }
    const fn = M.make(name, L => {
      L.solid = true; L.def = [o.spread || 0, o.skin || 0, 0.5]
      let buf = null, count = 0, few = false
      let made, on = false
      const it = { count: () => count, on: () => on, drop: () => { if (buf) buf.destroy(); buf = null; count = 0; L.ahead = false } }
      L.prep = () => {
        ready()
        const word = L.word, poly = L.poly || 0, key = (word || '') + '#' + poly
        if (buf && made === key) { keep(it); return }
        ask(name, word, poly, (d, f) => {
          if (L.word !== word || (L.poly || 0) !== poly) return
          if (buf) buf.destroy(); few = f; made = key; count = d.length / STRIDE; buf = regl.buffer(d); L.tris = count / 3; if (!poly) L.full = L.tris; keep(it)
          if (poly && F.live && F.live.flag) F.live.flag('polygons', `${name.replace(/^models\//, '')}: ${L.tris} polygons`)
        })
      }
      L.load = () => { on = true; L.prep() }
      L.free = () => { on = false }
      L.count = () => count
      const un = M.uniforms(L)
      return () => {
        if (!buf) return
        ready()
        const p = { buf, count, fbo: L.fbo, f: L.f, spin: M.viewOf(L, 'spin'), tilt: M.viewOf(L, 'tilt'), turn: o.turn === undefined ? 2.4 : o.turn, cam: M.viewOf(L, 'distance') || 3.0, far: o.far || 14, fog: (o.fog === undefined ? 0.3 : o.fog) + Math.max(0, M.optOf(L, 'fog', 0)) * 3, grain: o.grain || 14, pt: 0, xr: 0, kind: L.mat !== undefined ? L.mat : (KIND[name] || 0), whole: few ? 0 : 1, hole: L.cutting || 0 }
        for (const k of ['res', 'mouse', 't', 'sw', 'a', 'b', 'push', 'hit']) p[k] = un[k]()
        if (L.b < 0.72) solidCmd(p)
        if (L.b > 0.48 && L.b < 0.98) glowCmd({ ...p, xr: 1 })
        if (L.b > 0.75) dotCmd({ ...p, pt: 1 })
      }
    })
    fn.look.prep0 = true
    fn.look.model = true
    fn.look.view = { spin: o.spin === undefined ? 0.15 : o.spin, tilt: o.tilt === undefined ? 0.18 : o.tilt, distance: o.cam || 3.0 }
    return fn
  }
  // ---------- your own models: models/<word>.js, made from a model file by tools/model2js.mjs ----------
  // the file is read as data (JSON inside model3d(...)), never run; each part of the .obj is a part here
  function readModel (text) {
    const a = text.indexOf('model3d('), b = text.lastIndexOf(')')
    if (a < 0 || b < a) throw new Error('not a model file: make it from .obj .stl .glb or .gltf (tools/model2js.mjs)')
    const d = JSON.parse(text.slice(a + 8, b))
    if (!d || !Array.isArray(d.points) || !Array.isArray(d.parts)) throw new Error('the model file has no points or parts')
    return d
  }
  function placeModel (g, d) {
    const n = Math.floor(d.points.length / 3), V = new Array(n)
    for (let i = 0; i < n; i++) V[i] = [+d.points[i * 3] || 0, +d.points[i * 3 + 1] || 0, +d.points[i * 3 + 2] || 0]
    for (const p of d.parts) {
      const t = Array.isArray(p.triangles) ? p.triangles : [], I = []
      for (let i = 0; i + 2 < t.length; i += 3) if (t[i] >= 0 && t[i] < n && t[i + 1] >= 0 && t[i + 1] < n && t[i + 2] >= 0 && t[i + 2] < n) I.push(t[i] | 0, t[i + 1] | 0, t[i + 2] | 0)
      if (I.length) g.add(smooth(V, I), { al: 0.8 })
    }
    if (!g.parts.length) throw new Error('the model has no triangles')
  }
  const kit = { TAU, sub, addv, cross, len, unit, mix, clamp, step, chance, hash, noise, fbm, smooth, sheet, spline, lathe, tube, ball, ring, prism, box, cone, gem, nets, smin, ell, cap, cut, text, gearShape }
  F.build = { model, kit, KIND, readModel, placeModel }
})()
