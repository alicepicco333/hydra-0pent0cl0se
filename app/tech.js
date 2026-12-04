// Hydra 0pent0cl0se: tech diagrams and charts drawn with p5.js (s44..s61). Made like app/diagrams.js:
// parameters 0..1, the last one is react; name.reset() starts one again. Every value shown is sound or chance.
;(() => {
  'use strict'
  const K = (window.__fungal || {}).diagramKit
  if (!K) { console.warn('tech.js needs diagrams.js'); return }
  const { diagram, W, H, TAU, GREY, MID, HAIR, BLUE2, col, fil, rnd, band, add } = K
  const PI = Math.PI

  // neural(layers, size, react): a neural network; the sound feeds the first layer, kicks run through in blue
  const neural = diagram('neural', 's44', 3, null, (p, d) => {
    const S = d.state, L = 3 + Math.round(d.arg(0) * 5), m = 4 + Math.round(d.arg(1) * 10)
    const key = L + ':' + m
    if (S.key !== key) {
      S.key = key; S.run = S.run || []
      S.sizes = Array.from({ length: L }, (_, i) => Math.max(2, Math.round(m * (0.55 + 0.45 * Math.sin(PI * (i + 0.7) / L)))))
      S.act = S.sizes.map(n => new Array(n).fill(0))
    }
    if (d.kick) S.run.push(0)
    S.run = S.run.map(x => x + 0.09).filter(x => x < L)
    const X = i => 130 + (W - 260) * i / (L - 1), Y = (i, j) => H / 2 + (j - (S.sizes[i] - 1) / 2) * (H - 110) / m
    const w = (i, j, k) => rnd(i * 71 + j * 13 + k * 3.7) * 2 - 1
    p.background(0)
    for (let i = 0; i < L; i++) {
      for (let j = 0; j < S.sizes[i]; j++) {
        let v = 0
        if (!i) v = band(j, S.sizes[0]) * (0.3 + d.arg(2) * 1.4)
        else { for (let k = 0; k < S.sizes[i - 1]; k++) v += S.act[i - 1][k] * w(i, j, k); v = Math.abs(Math.tanh(v)) }
        S.act[i][j] += (Math.min(1, v) - S.act[i][j]) * 0.18
        if (i) for (let k = 0; k < S.sizes[i - 1]; k++) {
          const on = S.run.some(r => r >= i - 1 && r < i) && Math.abs(w(i, j, k)) > 0.6
          const s = S.act[i - 1][k] * Math.abs(w(i, j, k))
          col(p, on ? BLUE2 : MID, on ? 255 : 45 + 200 * s); p.strokeWeight(on ? 2 : 1 + 2 * s)
          p.line(X(i - 1), Y(i - 1, k), X(i), Y(i, j))
        }
      }
    }
    const r = Math.min(20, (H - 110) / m * 0.36)
    for (let i = 0; i < L; i++) for (let j = 0; j < S.sizes[i]; j++) {
      const v = S.act[i][j]
      fil(p, [0, 0, 0]); col(p, GREY); p.strokeWeight(1.5); p.circle(X(i), Y(i, j), r * 2)
      p.noStroke(); fil(p, S.run.some(q => Math.floor(q) === i) ? BLUE2 : GREY); p.circle(X(i), Y(i, j), r * 2 * v * 0.85)
    }
  })

  // cables(count, sag, react): patch cables hanging between two rows of sockets; the bass swings them
  const cables = diagram('cables', 's45', 3, null, (p, d) => {
    const S = d.state, n = 4 + Math.round(d.arg(0) * 26), cols = 16
    if (!S.c || S.c.length !== n) S.c = Array.from({ length: n }, (_, i) => ({ a: Math.floor(rnd(i + 1) * cols), ra: i % 2, b: Math.floor(rnd(i + 50) * cols), v: 0, o: 0, lit: 0 }))
    if (d.kick) { const c = S.c[Math.floor(Math.random() * n)]; c.b = Math.floor(Math.random() * cols); c.lit = 1; c.v += 18 }
    const X = k => 70 + (W - 140) * k / (cols - 1), Y = r => 70 + r * 80
    p.background(0)
    for (let r = 0; r < 2; r++) for (let k = 0; k < cols; k++) { p.noFill(); col(p, MID); p.strokeWeight(2); p.circle(X(k), Y(r), 24); p.circle(X(k), Y(r), 10) }
    p.noFill()
    S.c.forEach((c, i) => {
      c.v += -c.o * 0.06 + (band(i % 12, 12) - 0.2) * d.arg(2) * 5; c.v *= 0.9; c.o += c.v; c.lit *= 0.96
      const x0 = X(c.a), y0 = Y(c.ra), x1 = X(c.b), drop = 120 + (0.2 + d.arg(1)) * 800 * (0.4 + 0.6 * rnd(i + 9)) + c.o
      col(p, c.lit > 0.1 ? BLUE2 : rnd(i + 3) > 0.5 ? GREY : MID); p.strokeWeight(c.lit > 0.1 ? 6 : 4)
      p.bezier(x0, y0, x0 + c.o, y0 + drop, x1 + c.o, 150 + drop, x1, Y(1 - c.ra))
      p.strokeWeight(12); p.point(x0, y0); p.point(x1, Y(1 - c.ra))
    })
  })

  // circuit(traces, speed, react): a circuit board; signals run along the traces, kicks send blue ones
  const circuit = diagram('circuit', 's46', 3, null, (p, d) => {
    const S = d.state, n = 12 + Math.round(d.arg(0) * 60), g = 20
    if (S.n !== n) {
      S.n = n; const used = new Set(); S.t = []
      const DIR = [[1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0], [-1, -1], [0, -1], [1, -1]]
      for (let i = 0, tries = 0; i < n && tries < 3000; tries++) {
        let x = 1 + Math.floor(Math.random() * (W / g - 2)), y = 1 + Math.floor(Math.random() * (H / g - 2)), dir = Math.floor(Math.random() * 4) * 2
        if (used.has(x + ',' + y)) continue
        const pts = [[x, y]]; used.add(x + ',' + y)
        for (let k = 0; k < 30; k++) {
          const nd = Math.random() < 0.2 ? (dir + (Math.random() < 0.5 ? 1 : 7)) % 8 : dir
          const nx = x + DIR[nd][0], ny = y + DIR[nd][1]
          if (nx < 1 || ny < 1 || nx > W / g - 1 || ny > H / g - 1 || used.has(nx + ',' + ny)) break
          dir = nd; x = nx; y = ny; used.add(x + ',' + y); pts.push([x, y])
        }
        if (pts.length > 5) { S.t.push({ pts, at: Math.random(), blue: 0 }); i++ }
      }
    }
    if (d.kick) for (let k = 0; k < 4; k++) { const t = S.t[Math.floor(Math.random() * S.t.length)]; if (t) { t.blue = 1; t.at = 0 } }
    p.background(0)
    for (const t of S.t) {
      t.at += (0.002 + 0.012 * d.arg(1) + d.react * 0.03) * 12 / t.pts.length
      if (t.at > 1.3) { t.at = 0; t.blue = 0 }
      const c = t.blue ? BLUE2 : GREY, e = t.pts[t.pts.length - 1], s = t.pts[0]
      p.noFill(); col(p, t.blue ? BLUE2 : HAIR); p.strokeWeight(3)
      p.beginShape(); for (const q of t.pts) p.vertex(q[0] * g, q[1] * g); p.endShape()
      fil(p, [0, 0, 0]); col(p, t.blue ? BLUE2 : MID); p.circle(s[0] * g, s[1] * g, 11); p.circle(e[0] * g, e[1] * g, 11)
      col(p, c); p.strokeWeight(4)
      const h = t.at * t.pts.length
      for (let k = 1; k < t.pts.length; k++) if (k < h && k > h - 5) p.line(t.pts[k - 1][0] * g, t.pts[k - 1][1] * g, t.pts[k][0] * g, t.pts[k][1] * g)
    }
  })

  // logic(lanes, speed, react): a timing diagram; each lane is one band of the sound, on or off
  const logic = diagram('logic', 's47', 3, null, (p, d) => {
    const S = d.state, n = 3 + Math.round(d.arg(0) * 13), st = 2 + d.arg(1) * 8, len = Math.floor((W - 140) / st)
    if (!S.l || S.l.length !== n) { S.l = Array.from({ length: n }, () => []); S.k = []; S.m = new Array(n).fill(0.1) }
    S.clock = (S.clock || 0) + 1; S.k.push(d.kick)
    if (S.k.length > len) S.k.splice(0, S.k.length - len)
    const row = (H - 80) / n
    p.background(0); p.textSize(12)
    for (let i = 0; i < n; i++) {
      const v = band(i, n); S.m[i] += (v - S.m[i]) * 0.02
      const on = d.arg(2) > 0.02 && v > 0.05 ? v > S.m[i] * (1.5 - 0.6 * d.arg(2)) : Math.floor(S.clock / (8 + 7 * i)) % 2 === 0
      S.l[i].push(on); if (S.l[i].length > len) S.l[i].splice(0, S.l[i].length - len)
      const y = 40 + row * i, hi = y + row * 0.2, lo = y + row * 0.8, o = len - S.l[i].length
      p.noStroke(); fil(p, MID); p.text('D' + i, 40, lo)
      p.noFill(); col(p, GREY); p.strokeWeight(2); p.beginShape()
      S.l[i].forEach((b, k) => { const x = 100 + (k + o) * st; if (k && b !== S.l[i][k - 1]) p.vertex(x, b ? lo : hi); p.vertex(x, b ? hi : lo) })
      p.endShape()
    }
    col(p, BLUE2); p.strokeWeight(2)
    S.k.forEach((b, k) => { if (b) { const x = 100 + (k + len - S.k.length) * st; p.line(x, 30, x, H - 30) } })
  })

  // ridge(lines, height, react): the spectrum as a stack of mountain lines, the newest in front
  const ridge = diagram('ridge', 's48', 3, null, (p, d) => {
    const S = d.state, n = 10 + Math.round(d.arg(0) * 40); S.r = S.r || []; S.f = (S.f || 0) + 1
    if (S.f % 3 === 0 || !S.r.length) { S.r.push({ v: Array.from({ length: 64 }, (_, i) => band(Math.abs(i - 31.5) / 32 * 11, 12)), k: !!S.k, s: S.f }); S.k = false }
    if (d.kick) S.k = true
    while (S.r.length > n) S.r.shift()
    p.background(0)
    S.r.forEach((r, j) => {
      const y = H - 60 - (S.r.length - 1 - j) * (H - 220) / n
      fil(p, [0, 0, 0]); col(p, r.k ? BLUE2 : GREY); p.strokeWeight(r.k ? 2.5 : 1.5); p.beginShape()
      for (let i = 0; i < 64; i++) {
        const e = Math.exp(-(((i - 31.5) / 13) ** 2)), ns = rnd(i * 3.1 + r.s * 0.7) * 0.25 + 0.5 * p.noise(i * 0.2, r.s * 0.02)
        p.vertex(140 + (W - 280) * i / 63, y - e * (0.15 + d.arg(1)) * 170 * (ns * 0.7 + r.v[i] * d.arg(2) * 2))
      }
      p.endShape()
    })
  })

  // lissa(x, y, react): a Lissajous figure on a scope; x and y set the two frequencies, the sound bends it
  const lissa = diagram('lissa', 's49', 3, null, (p, d) => {
    const S = d.state, a = 1 + Math.round(d.arg(0) * 8), b = 2 + Math.round(d.arg(1) * 8); S.t = (S.t || 0) + 0.008 + d.react * 0.03
    S.k = d.kick ? 1 : (S.k || 0) * 0.94
    p.background(0); col(p, HAIR); p.strokeWeight(1)
    for (let k = 0; k <= 10; k++) { const q = 60 + k * 60; p.line(340, q, 940, q); p.line(340 + k * 60, 60, 340 + k * 60, 660) }
    p.noFill()
    for (let j = 0; j < 3; j++) {
      col(p, j === 0 ? (S.k > 0.15 ? BLUE2 : GREY) : MID, j ? 130 : 255); p.strokeWeight(j ? 1.5 : 3); p.beginShape()
      for (let i = 0; i <= 600; i++) {
        const u = TAU * i / 600, m = 1 + 0.12 * d.react * Math.sin(u * 13 + S.t * 9) * band(6, 12) * 4
        p.vertex(W / 2 + 270 * m * Math.sin(a * u + S.t + j * 0.14), H / 2 + 270 * m * Math.sin(b * u))
      }
      p.endShape()
    }
  })

  // wire(form, spin, react): a solid in wireframe: tetrahedron, cube, octahedron, dodecahedron, icosahedron, torus
  const G = (1 + Math.sqrt(5)) / 2
  const signs = v => { const o = []; for (const a of [-1, 1]) for (const b of [-1, 1]) for (const c of [-1, 1]) o.push([v[0] * a, v[1] * b, v[2] * c]); return o.filter((q, i) => o.findIndex(z => z.every((x, k) => Math.abs(x - q[k]) < 1e-9)) === i) }
  const cyc = v => [v, [v[1], v[2], v[0]], [v[2], v[0], v[1]]].flatMap(signs)
  const SOLIDS = [[[1, 1, 1], [1, -1, -1], [-1, 1, -1], [-1, -1, 1]], signs([1, 1, 1]), cyc([1, 0, 0]), signs([1, 1, 1]).concat(cyc([0, 1 / G, G])), cyc([0, 1, G])].map(v => {
    const D = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]); let m = 9
    v.forEach((a, i) => v.forEach((b, j) => { if (j > i) m = Math.min(m, D(a, b)) }))
    const e = []; v.forEach((a, i) => v.forEach((b, j) => { if (j > i && D(a, b) < m * 1.01) e.push([i, j]) }))
    const r = Math.hypot(...v[0]); return { v: v.map(q => q.map(x => x / r)), e }
  })
  { const v = [], e = [], A = 20, B = 10
    for (let i = 0; i < A; i++) for (let j = 0; j < B; j++) { const u = TAU * i / A, w = TAU * j / B, r = 0.7 + 0.3 * Math.cos(w); v.push([r * Math.cos(u), 0.3 * Math.sin(w), r * Math.sin(u)]); e.push([i * B + j, ((i + 1) % A) * B + j], [i * B + j, i * B + (j + 1) % B]) }
    SOLIDS.push({ v, e }) }
  const wire = diagram('wire', 's50', 3, null, (p, d) => {
    const S = d.state, s = SOLIDS[Math.min(5, Math.floor(d.arg(0) * 6))]
    S.t = (S.t || 0) + 0.002 + d.arg(1) * 0.02 + d.react * 0.03; S.k = d.kick ? 1 : (S.k || 0) * 0.93
    const ca = Math.cos(S.t), sa = Math.sin(S.t), cb = Math.cos(S.t * 0.6), sb = Math.sin(S.t * 0.6)
    p.background(0)
    for (let j = 0; j < 3; j++) {
      const R = 290 * (1 - j * 0.3) * (1 + d.react * 0.12)
      const q = s.v.map(([x, y, z]) => { const x1 = x * ca - z * sa, z1 = x * sa + z * ca, y1 = y * cb - z1 * sb, z2 = y * sb + z1 * cb, f = 3 / (3.4 + z2); return [W / 2 + R * x1 * f, H / 2 + R * y1 * f] })
      col(p, j === 0 ? (S.k > 0.15 ? BLUE2 : GREY) : MID, j ? 170 - j * 50 : 255); p.strokeWeight(j ? 1.5 : 2.5)
      for (const [a, b] of s.e) p.line(...q[a], ...q[b])
      if (!j) { p.noStroke(); fil(p, GREY); q.forEach(c => p.circle(c[0], c[1], s.v.length > 40 ? 4 : 10)) }
    }
  })

  // smith(lines, drift, react): a Smith chart, the radio engineer's map; the sound draws a blue curve on it
  const smith = diagram('smith', 's51', 3, null, (p, d) => {
    const S = d.state, R = 310, cx = W / 2, cy = H / 2, n = 3 + Math.round(d.arg(0) * 9); S.t = (S.t || 0) + 0.004 + d.arg(1) * 0.02
    p.background(0); p.noFill()
    const g = p.drawingContext; g.save(); g.beginPath(); g.arc(cx, cy, R, 0, TAU); g.clip()
    col(p, HAIR.map(x => x + 30)); p.strokeWeight(1.3)
    for (let k = 1; k <= n; k++) {
      const r = 0.12 * Math.pow(60, k / n), x = 0.12 * Math.pow(60, k / n)
      p.circle(cx + R * r / (1 + r), cy, 2 * R / (1 + r)); p.circle(cx + R, cy - R / x, 2 * R / x); p.circle(cx + R, cy + R / x, 2 * R / x)
    }
    p.line(cx - R, cy, cx + R, cy)
    col(p, BLUE2); p.strokeWeight(3); p.beginShape()
    for (let i = 0; i <= 240; i++) { const u = i / 240, a = u * 9 + S.t * 3, r = R * (0.92 - 0.75 * u) * (1 - 0.3 * Math.sin(S.t + u * 6)) * (1 + d.arg(2) * 0.9 * (band(u * 11, 12) - 0.15)); p.vertex(cx + r * Math.cos(a), cy + r * Math.sin(a)) }
    p.endShape(); g.restore()
    col(p, GREY); p.strokeWeight(2); p.circle(cx, cy, 2 * R)
    for (let k = 0; k < 72; k++) { const a = TAU * k / 72, l = k % 6 ? 6 : 14; p.line(cx + R * Math.cos(a), cy + R * Math.sin(a), cx + (R + l) * Math.cos(a), cy + (R + l) * Math.sin(a)) }
  })

  // dials(count, spread, react): a panel of knobs, each turned by a band of the sound
  const dials = diagram('dials', 's52', 3, null, (p, d) => {
    const S = d.state, c = 3 + Math.round(d.arg(0) * 9), rows = Math.max(2, Math.round(c * 9 / 16)), n = c * rows
    if (!S.v || S.v.length !== n) S.v = new Array(n).fill(0)
    S.hit = d.kick ? Math.floor(Math.random() * n) : S.hit; S.k = d.kick ? 1 : (S.k || 0) * 0.95
    const w = W / c, h = H / rows, r = Math.min(w, h) * 0.3
    p.background(0); p.noFill()
    for (let i = 0; i < n; i++) {
      S.v[i] += (Math.min(1, rnd(i) * d.arg(1) * 0.7 + band(i % 12, 12) * d.arg(2) * 1.8) - S.v[i]) * 0.15
      const x = w * (i % c + 0.5), y = h * (Math.floor(i / c) + 0.5), a0 = PI * 0.75, a = a0 + PI * 1.5 * S.v[i], on = S.k > 0.1 && i === S.hit
      col(p, HAIR); p.strokeWeight(3); p.arc(x, y, r * 2.4, r * 2.4, a0, a0 + PI * 1.5)
      col(p, on ? BLUE2 : GREY); p.strokeWeight(5); if (a - a0 > 0.02) p.arc(x, y, r * 2.4, r * 2.4, a0, a)
      p.strokeWeight(2); p.circle(x, y, r * 1.8); p.strokeWeight(4); p.line(x + r * 0.35 * Math.cos(a), y + r * 0.35 * Math.sin(a), x + r * 0.8 * Math.cos(a), y + r * 0.8 * Math.sin(a))
    }
  })

  // magnet(poles, lines, react): magnetic field lines between moving poles; the bass pushes the poles
  const magnet = diagram('magnet', 's53', 3, null, (p, d) => {
    const S = d.state, n = 2 + Math.round(d.arg(0) * 4), m = 6 + Math.round(d.arg(1) * 14); S.t = (S.t || 0) + 0.004 + d.react * 0.02; S.k = d.kick ? 1 : (S.k || 0) * 0.95
    const P = Array.from({ length: n }, (_, i) => ({ q: i % 2 ? -1 : 1, x: W / 2 + (230 + 120 * d.react) * Math.cos(TAU * i / n + S.t * 0.5) * 1.5, y: H / 2 + (190 + 60 * d.react) * Math.sin(TAU * i / n + S.t * 0.5 + 0.3 * Math.sin(S.t)) }))
    p.background(0); p.noFill()
    for (const s of P) for (let k = 0; k < m; k++) {
      if (s.q < 0) continue
      let x = s.x + 18 * Math.cos(TAU * k / m), y = s.y + 18 * Math.sin(TAU * k / m)
      col(p, S.k > 0.15 && k % 4 === 0 ? BLUE2 : MID); p.strokeWeight(S.k > 0.15 && k % 4 === 0 ? 3 : 1.6); p.beginShape(); p.vertex(x, y)
      for (let i = 0; i < 150; i++) {
        let ex = 0, ey = 0, end = false
        for (const o of P) { const dx = x - o.x, dy = y - o.y, r2 = dx * dx + dy * dy + 1; if (o.q < 0 && r2 < 200) end = true; ex += o.q * dx / (r2 * Math.sqrt(r2)); ey += o.q * dy / (r2 * Math.sqrt(r2)) }
        if (end || x < -300 || x > W + 300 || y < -300 || y > H + 300) break
        const l = Math.hypot(ex, ey) || 1; x += 9 * ex / l; y += 9 * ey / l; p.vertex(x, y)
      }
      p.endShape()
    }
    for (const s of P) { fil(p, s.q > 0 ? GREY : [0, 0, 0]); col(p, GREY); p.strokeWeight(2.5); p.circle(s.x, s.y, 36); p.line(s.x - 7, s.y, s.x + 7, s.y); col(p, s.q > 0 ? [0, 0, 0] : GREY); p.line(s.x - 7, s.y, s.x + 7, s.y); if (s.q > 0) p.line(s.x, s.y - 7, s.x, s.y + 7) }
  })


  // steps(rows, columns, react): a step sequencer; the playhead runs, the sound writes the steps
  const steps = diagram('steps', 's55', 3, null, (p, d) => {
    const S = d.state, r = 3 + Math.round(d.arg(0) * 9), c = [8, 16, 24, 32][Math.min(3, Math.floor(d.arg(1) * 4))], key = r + ':' + c
    if (S.key !== key) { S.key = key; S.g = Array.from({ length: r * c }, (_, i) => rnd(i * 2.3) < 0.22 ? 0.7 : 0); S.t = 0; S.b = new Array(r * c).fill(0) }
    const old = Math.floor(S.t); S.t = (S.t + 0.1 + d.react * 0.12) % c; const at = Math.floor(S.t)
    if (at !== old) for (let j = 0; j < r; j++) { const v = band(j, r) * d.arg(2) * 2; if (v > 0.12) S.g[j * c + at] = Math.min(1, v); else S.g[j * c + at] *= d.arg(2) > 0 && band(0, 12) > 0.05 ? 0.6 : 1 }
    if (d.kick) for (let j = 0; j < r; j++) S.b[j * c + at] = 1
    const w = (W - 80) / c, h = (H - 80) / r
    p.background(0)
    for (let i = 0; i < r * c; i++) {
      S.b[i] *= 0.985
      const x = 40 + w * (i % c), y = 40 + h * Math.floor(i / c), on = i % c === at
      p.noFill(); col(p, on ? GREY : HAIR); p.strokeWeight(on ? 2.5 : 1.5); p.rect(x + 3, y + 3, w - 6, h - 6)
      p.noStroke(); if (S.g[i] > 0.05) { fil(p, S.b[i] > 0.3 ? BLUE2 : on ? GREY : MID); const s = S.g[i]; p.rect(x + w / 2 - (w - 14) * s / 2, y + h / 2 - (h - 14) * s / 2, (w - 14) * s, (h - 14) * s) }
    }
  })


  // ---------- charts ----------
  // sunburst(rings, parts, react): rings split into smaller and smaller parts, each swelling with a band
  const sunburst = diagram('sunburst', 's57', 3, null, (p, d) => {
    const S = d.state, rings = 2 + Math.round(d.arg(0) * 4), parts = 2 + Math.round(d.arg(1) * 4); S.t = (S.t || 0) + 0.002 + d.react * 0.01; S.k = d.kick ? 1 : (S.k || 0) * 0.94
    if (d.kick) S.pick = Math.random()
    p.background(0)
    const w = 300 / (rings + 0.6), g = p.drawingContext
    const go = (a0, a1, r, id) => {
      const v = band(id % 12, 12) * d.arg(2), r0 = w * (r + 0.6), r1 = r0 + w * (0.78 + 0.6 * v * (r === rings - 1 ? 2 : 0.35))
      const blue = S.k > 0.1 && S.pick >= a0 && S.pick < a1, c = blue ? BLUE2 : [60, 100, 157, 213, 120][id % 5]
      g.beginPath(); g.arc(W / 2, H / 2, r1, TAU * a0 + S.t + 0.006, TAU * a1 + S.t - 0.006); g.arc(W / 2, H / 2, r0, TAU * a1 + S.t - 0.006, TAU * a0 + S.t + 0.006, true); g.closePath()
      g.fillStyle = blue ? `rgb(${BLUE2})` : `rgb(${c},${c},${c + 4})`; g.fill()
      if (r < rings - 1) { let x = a0; const k = 2 + Math.floor(rnd(id * 7.1) * parts), ws = Array.from({ length: k }, (_, i) => 0.3 + rnd(id * 3.3 + i)), sum = ws.reduce((a, b) => a + b); ws.forEach((q, i) => { const e = x + (a1 - a0) * q / sum; if (e - x > 0.004) go(x, e, r + 1, id * 5 + i + 1); x = e }) }
    }
    const k = parts + 1; for (let i = 0; i < k; i++) go(i / k, (i + 1) / k, 0, i + 1)
  })

  // treemap(parts, border, react): a rectangle cut into rectangles that trade area with the sound
  const treemap = diagram('treemap', 's58', 3, null, (p, d) => {
    const S = d.state, n = 6 + Math.round(d.arg(0) * 54), b = 1 + d.arg(1) * 10
    if (!S.v || S.v.length !== n) { S.v = Array.from({ length: n }, (_, i) => 0.2 + rnd(i * 1.9) ** 2); S.b = new Array(n).fill(0) }
    if (d.kick) S.b[Math.floor(Math.random() * n)] = 1
    const v = S.v.map((x, i) => { S.s = S.s || []; const t = x + band(i % 12, 12) * d.arg(2) * 1.5; S.s[i] = (S.s[i] === undefined ? t : S.s[i]) + (t - (S.s[i] === undefined ? t : S.s[i])) * 0.1; return S.s[i] })
    p.background(0); p.noStroke()
    const cut = (lo, hi, x, y, w, h) => {
      if (hi - lo === 1) { const g = 45 + 168 * rnd(lo * 3.7); S.b[lo] *= 0.97; if (S.b[lo] > 0.1) fil(p, BLUE2); else p.fill(g, g, g + 4); p.rect(x + b / 2, y + b / 2, Math.max(1, w - b), Math.max(1, h - b)); return }
      const m = (lo + hi) >> 1, sum = (a, z) => { let s = 0; for (let i = a; i < z; i++) s += v[i]; return s }, f = sum(lo, m) / sum(lo, hi)
      if (w > h) { cut(lo, m, x, y, w * f, h); cut(m, hi, x + w * f, y, w * (1 - f), h) } else { cut(lo, m, x, y, w, h * f); cut(m, hi, x, y + h * f, w, h * (1 - f)) }
    }
    cut(0, n, 0, 0, W, H)
  })

  // parallel(axes, lines, react): parallel coordinates; threads cross a row of axes, the sound lifts each axis
  const parallel = diagram('parallel', 's59', 3, null, (p, d) => {
    const S = d.state, n = 3 + Math.round(d.arg(0) * 9), m = 15 + Math.round(d.arg(1) * 85); S.t = (S.t || 0) + 0.003; S.k = d.kick ? 1 : (S.k || 0) * 0.95
    if (d.kick) S.g = Math.floor(Math.random() * 5)
    const X = i => 80 + (W - 160) * i / (n - 1)
    p.background(0); p.noFill()
    for (let j = 0; j < m; j++) {
      const on = S.k > 0.1 && j % 5 === S.g; col(p, on ? BLUE2 : MID, on ? 255 : 120); p.strokeWeight(on ? 2 : 1.2); p.beginShape()
      for (let i = 0; i < n; i++) { const v = p.constrain(0.5 + (rnd(j % 5 * 9 + i * 4.1) - 0.5) * 0.8 + (rnd(j * 3 + i) - 0.5) * 0.25 + 0.04 * Math.sin(S.t * 6 + j) + (band(i, n) - 0.1) * d.arg(2) * 0.5, 0, 1); p.vertex(X(i), H - 60 - v * (H - 120)) }
      p.endShape()
    }
    col(p, GREY); p.strokeWeight(2.5); for (let i = 0; i < n; i++) p.line(X(i), 50, X(i), H - 50)
  })

  // stream(layers, waves, react): a stream graph; each layer is a band of the sound flowing by
  const stream = diagram('stream', 's60', 3, null, (p, d) => {
    const S = d.state, n = 3 + Math.round(d.arg(0) * 8), N = 160; if (!S.h || S.n !== n) { S.n = n; S.f = 0; S.h = []; S.s = new Array(n).fill(0.1) }
    const one = () => { S.f++; return { k: 0, v: Array.from({ length: n }, (_, i) => { S.s[i] += (band(i, n) * d.arg(2) * 1.6 - S.s[i]) * 0.15; return 0.06 + 0.35 * p.noise(S.f * (0.006 + d.arg(1) * 0.03), i * 9) ** 2 + S.s[i] * 0.4 }) } }
    while (S.h.length < N) S.h.push(one())
    S.h.push(one()); S.h.shift(); if (d.kick) S.lit = Math.floor(Math.random() * n); S.k = d.kick ? 1 : (S.k || 0) * 0.96
    const un = H * 0.5, base = S.h.map(h => -h.v.reduce((a, b) => a + b, 0) / 2), sc = Math.min(1, H * 0.94 / (un * 2 * Math.max(...base.map(x => -x)))) * un
    p.background(0); p.noStroke()
    for (let i = 0; i < n; i++) {
      const top = base.slice(); S.h.forEach((h, k) => { base[k] += h.v[i] })
      const g = 50 + 163 * ((i * 3) % n) / n; if (S.k > 0.1 && i === S.lit) fil(p, BLUE2); else p.fill(g, g, g + 4)
      p.beginShape(); for (let k = 0; k < N; k++) p.vertex(W * k / (N - 1), H / 2 + top[k] * sc); for (let k = N - 1; k >= 0; k--) p.vertex(W * k / (N - 1), H / 2 + base[k] * sc - 2); p.endShape(p.CLOSE)
    }
  })

  // candle(count, swing, react): a candlestick chart of the loudness
  const candle = diagram('candle', 's61', 3, null, (p, d) => {
    const S = d.state, n = 15 + Math.round(d.arg(0) * 55); S.c = S.c || []; S.f = (S.f || 0) + 1; S.v = S.v === undefined ? 0.5 : S.v
    const step = () => { S.v += (Math.random() - 0.5) * (0.02 + 0.05 * d.arg(1)) + (0.5 - S.v) * 0.01 + (Math.random() - 0.5) * d.react * 0.15; S.v = p.constrain(S.v, 0.03, 0.97); const c = S.c[S.c.length - 1]; c.c = S.v; c.hi = Math.max(c.hi, S.v); c.lo = Math.min(c.lo, S.v) }
    const open = () => S.c.push({ o: S.v, c: S.v, hi: S.v, lo: S.v, k: false })
    if (!S.c.length) for (let i = 0; i < 80; i++) { open(); for (let j = 0; j < 14; j++) step() }
    if (S.f % 14 === 0) { open(); if (S.c.length > 80) S.c.shift() }
    step(); if (d.kick) S.c[S.c.length - 1].k = true
    const v = S.c.slice(-n), w = (W - 80) / n, Y = q => H - 50 - q * (H - 100)
    p.background(0); col(p, HAIR); p.strokeWeight(1); for (let k = 0; k <= 8; k++) p.line(40, Y(k / 8), W - 40, Y(k / 8))
    v.forEach((c, i) => { const x = 40 + w * (i + 0.5), up = c.c > c.o, q = c.k ? BLUE2 : GREY; col(p, q); p.strokeWeight(2); p.line(x, Y(c.lo), x, Y(c.hi)); fil(p, up ? q : [0, 0, 0]); p.rect(x - w * 0.32, Math.min(Y(c.o), Y(c.c)), w * 0.64, Math.max(3, Math.abs(Y(c.o) - Y(c.c)))) })
  })

  add({ neural, cables, circuit, logic, ridge, lissa, wire, smith, dials, magnet, steps, sunburst, treemap, parallel, stream, candle })
})()
