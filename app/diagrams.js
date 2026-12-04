// Hydra 0pent0cl0se diagrams drawn with p5.js, each on its own canvas and Hydra source (s29..s43).
// Like every look: parameters 0..1 (default 0.5), the last one, react, is how much the music moves it.
//   flow(count, curl, react)       particles following a flow field, like a wind map; kicks drop blue ones
//   spiral(count, angle, react)    spores packed in a sunflower spiral (golden angle); kicks send a wave out
//   contour(lines, scale, react)   a topographic map that drifts; the bass lifts the ground, the peak is blue
//   chord(groups, links, react)    a chord diagram of fungal orders; kicks light a ribbon
//   arc(nodes, links, react)       an arc diagram: nodes on a line, arcs between them
//   sankey(stages, mix, react)     flows from spores to fruit bodies between columns
//   orbit(bodies, speed, react)    an orbital chart, dashed orbits, a body lit on each kick
//   isotype(rows, per, react)      a pictogram chart: rows of little mushrooms counting specimens
//   matrix(size, density, react)   a heat map of a network; the sound feeds its rows, the strongest cell is blue
//   plot(points, spread, react)    a scatter plot with a fitted line and its band; kicks add measurements
//   polar(rings, hold, react)      the spectrum (a.fft) as a polar chart, older traces fading, the peak in blue
// Each keeps its state and rests when nothing shows it for 1.5 s. tree.reset() and friends start it again.
;(() => {
  'use strict'

  const F = window.__fungal = window.__fungal || {}
  const L = F.looks
  const P5Lib = window.p5
  if (!L || !P5Lib) { console.warn('diagrams.js needs fungi.js and p5'); return }
  const { p01 } = L
  const W = 1280, H = 720, TAU = Math.PI * 2
  const GREY = [213, 214, 219], MID = [157, 158, 165], HAIR = [74, 75, 82], BLUE = F.accent.base255, BLUE2 = F.accent.hi255
  const FONT = 'JetBrains Mono'
  const bass = () => (window.a && a.fft ? Math.max(0, a.fft[0] || 0) : 0)
  const fft = () => (window.a && a.fft ? a.fft : [])

  // give a canvas to a Hydra source once; the texture is kept, so hush() does not leave one behind each time
  const textures = new WeakMap()
  function attach (name, canvas) {
    const s = window[name]
    if (!s) throw new Error(`${name} is missing: Hydra needs numSources: 80 (app/kit.js)`)
    if (s.src === canvas) return
    const kept = textures.get(canvas)
    if (kept && kept.regl === s.regl) { s.src = canvas; s.tex = kept.tex; s.dynamic = true } else {
      s.init({ src: canvas, dynamic: true }, { min: 'linear', mag: 'linear' })
      textures.set(canvas, { tex: s.tex, regl: s.regl })
    }
  }
  const holder = document.createElement('div')
  holder.style.display = 'none'
  document.body.appendChild(holder)

  // the sketches think in 1280 x 720 but are drawn at the picture's own resolution, up to 2560 x 1440
  const sharp = () => Math.max(1, Math.min(F.matter && F.matter.quality() < 1.25 ? 1 : 1.5, Math.round(((F.hydra && F.hydra.height) || H) / H * 8) / 8))

  // one diagram: a p5 sketch on its own canvas. draw(p, d) runs every frame while an output shows it;
  // d.arg(i) is parameter i as 0..1, d.react the music's push (bass x react), d.kick true on a kick.
  function diagram (name, slot, n, setup, draw) {
    const d = { args: [], seen: 0, hits: null, kick: false, p: null, state: {} }
    d.arg = i => p01(d.args[i] === undefined ? 0.5 : d.args[i])
    function start () {
      if (d.p) return
      d.state = {}
      d.p = new P5Lib(p => {
        p.setup = () => { p.frameRate(30); p.pixelDensity(sharp()); p.createCanvas(W, H); p.textFont(FONT); p.background(0); if (setup) setup(p, d) }
        p.draw = () => {
          const s = window[slot]
          const resting = performance.now() - d.seen > 1500
          if (s && !s.once) { const tick = s.tick; s.once = true; s.tick = x => { tick.call(s, x); if (s.src && /^defaultCanvas/.test(s.src.id)) s.dynamic = false } }
          if (s && s.src === p.canvas) s.dynamic = !resting            // copied to the graphics card once for each new drawing
          if (resting) return
          if (p.pixelDensity() !== sharp()) { p.pixelDensity(sharp()); p.background(0) }   // the window or res() changed
          const h = window.mic ? mic.hits : 0
          d.kick = d.hits !== null && h > d.hits
          d.hits = h
          d.react = bass() * d.arg(n - 1)
          try { draw(p, d) } catch (e) { if (F.report) F.report(`${name}: ${e.message || e}`); p.noLoop() }
        }
      }, holder)
    }
    const fn = (...args) => {
      d.args = args
      start()
      attach(slot, d.p.canvas)
      d.seen = performance.now()
      if (F.lift && !d.lift) d.lift = F.lift(name, slot, d, n)
      if (d.lift) return d.lift(...args)
      return src(window[slot]).color(() => { d.seen = performance.now(); return 1 }, 1, 1)
    }
    fn.reset = () => { if (d.p) d.p.remove(); d.p = null; return fn(...d.args) }
    return fn
  }
  const col = (p, c, a = 255) => p.stroke(c[0], c[1], c[2], a)
  const fil = (p, c, a = 255) => p.fill(c[0], c[1], c[2], a)

  // ---------- tree: a cladogram ----------
  const GENERA = ['Agaricus', 'Amanita', 'Boletus', 'Russula', 'Lactarius', 'Cantharellus', 'Ganoderma', 'Trametes',
    'Pleurotus', 'Morchella', 'Peziza', 'Tuber', 'Xylaria', 'Cordyceps', 'Penicillium', 'Aspergillus', 'Saccharomyces',
    'Candida', 'Fusarium', 'Neurospora', 'Rhizopus', 'Mucor', 'Glomus', 'Armillaria', 'Coprinus', 'Mycena', 'Hygrocybe',
    'Laccaria', 'Suillus', 'Clavaria', 'Geastrum', 'Lycoperdon', 'Phallus', 'Auricularia', 'Tremella', 'Ustilago',
    'Puccinia', 'Batrachochytrium', 'Allomyces', 'Hericium']

  // ---------- flow: particles on a flow field ----------
  const flow = diagram('flow', 's30', 3, null, (p, d) => {
    const S = d.state
    const n = Math.round(200 + d.arg(0) * 2800), curl = d.arg(1)
    if (!S.pts) S.pts = []
    while (S.pts.length < n) S.pts.push({ x: Math.random() * W, y: Math.random() * H, blue: 0 })
    if (S.pts.length > n) S.pts.length = n
    if (d.kick) for (let i = 0; i < 60; i++) S.pts[(Math.random() * S.pts.length) | 0].blue = 1
    p.noStroke(); p.fill(0, 22); p.rect(0, 0, W, H)          // trails fade
    const sc = 0.0012 + curl * 0.004, turn = 1 + curl * 3, t = p.millis() * 0.00005
    const speed = 1.2 + d.react * 6
    p.strokeWeight(1.6)
    for (const q of S.pts) {
      const ang = p.noise(q.x * sc, q.y * sc, t) * TAU * turn
      const nx = q.x + Math.cos(ang) * speed, ny = q.y + Math.sin(ang) * speed
      if (q.blue > 0.05) col(p, BLUE2, 255 * q.blue); else col(p, GREY, 150)
      p.line(q.x, q.y, nx, ny)
      q.x = nx; q.y = ny; q.blue *= 0.985
      if (q.x < 0 || q.x > W || q.y < 0 || q.y > H || Math.random() < 0.002) { q.x = Math.random() * W; q.y = Math.random() * H }
    }
  })

  // ---------- spiral: phyllotaxis ----------
  const spiral = diagram('spiral', 's31', 3, null, (p, d) => {
    const S = d.state
    const n = Math.round(60 + d.arg(0) * 1400)
    const deg = 137.508 + (d.arg(1) - 0.5) * 6                // 0.5 = the golden angle; off it, spokes appear
    if (S.wave === undefined) S.wave = -1
    if (d.kick) S.wave = 0
    if (S.wave >= 0) S.wave += 0.012
    if (S.wave > 1.2) S.wave = -1
    S.rot = (S.rot || 0) + 0.0008 + d.react * 0.01
    p.background(0)
    const R = H * 0.44, c = R / Math.sqrt(n), cx = W / 2, cy = H / 2
    col(p, HAIR); p.strokeWeight(1); p.noFill()
    p.line(cx - R - 20, cy, cx + R + 20, cy); p.line(cx, cy - R - 20, cx, cy + R + 20); p.circle(cx, cy, R * 2)
    p.noStroke()
    for (let i = 1; i <= n; i++) {
      const a = i * deg * Math.PI / 180 + S.rot, r = c * Math.sqrt(i)
      const x = cx + r * Math.cos(a), y = cy + r * Math.sin(a)
      const front = S.wave >= 0 ? Math.exp(-(((r / R) - S.wave) ** 2) / 0.002) : 0
      const size = (2 + 3 * (1 - i / n)) * (1 + d.react * 0.6)
      if (front > 0.3 || i % 89 === 0) fil(p, BLUE2); else fil(p, i % 21 === 0 ? GREY : MID)
      p.circle(x, y, size)
    }
    fil(p, MID); p.textSize(11)
    p.text(`n ${n}   ${deg.toFixed(3)} deg`, 40, H - 30)
  })

  // ---------- contour: a topographic map ----------
  // marching squares on a grid of noise: which edges a level crosses, for each of the 16 corner cases
  const EDGES = [[], [[3, 2]], [[2, 1]], [[3, 1]], [[0, 1]], [[3, 0], [2, 1]], [[0, 2]], [[3, 0]], [[3, 0]], [[0, 2]],
    [[0, 1], [3, 2]], [[0, 1]], [[3, 1]], [[2, 1]], [[3, 2]], []]
  const contour = diagram('contour', 's32', 3, null, (p, d) => {
    const S = d.state
    const levels = Math.round(6 + d.arg(0) * 24), sc = 0.02 + d.arg(1) * 0.08
    const gx = 96, gy = 54, cw = W / gx, ch = H / gy
    S.t = (S.t || 0) + 0.0015 + d.react * 0.006
    S.lift = (S.lift || 0) * 0.92 + d.react * 0.08
    const v = new Float32Array((gx + 1) * (gy + 1))
    for (let j = 0; j <= gy; j++) for (let i = 0; i <= gx; i++) v[j * (gx + 1) + i] = Math.min(0.999, p.noise(i * sc, j * sc, S.t) + S.lift * 0.3)
    p.background(0); p.noFill()
    for (let l = 1; l < levels; l++) {
      const lv = l / levels, index = l % 5 === 0, top = l === levels - 1
      col(p, top ? BLUE2 : index ? GREY : MID, index || top ? 255 : 160); p.strokeWeight(index || top ? 2 : 1.1)
      p.beginShape(p.LINES)
      for (let j = 0; j < gy; j++) {
        for (let i = 0; i < gx; i++) {
          const a = v[j * (gx + 1) + i], b = v[j * (gx + 1) + i + 1], c2 = v[(j + 1) * (gx + 1) + i + 1], e = v[(j + 1) * (gx + 1) + i]
          const k = (a > lv ? 8 : 0) | (b > lv ? 4 : 0) | (c2 > lv ? 2 : 0) | (e > lv ? 1 : 0)
          if (k === 0 || k === 15) continue
          const pt = edge => {
            const x = i * cw, y = j * ch
            if (edge === 0) return [x + cw * (lv - a) / (b - a), y]
            if (edge === 1) return [x + cw, y + ch * (lv - b) / (c2 - b)]
            if (edge === 2) return [x + cw * (lv - e) / (c2 - e), y + ch]
            return [x, y + ch * (lv - a) / (e - a)]
          }
          for (const [e1, e2] of EDGES[k]) { const q1 = pt(e1), q2 = pt(e2); p.vertex(q1[0], q1[1]); p.vertex(q2[0], q2[1]) }
        }
      }
      p.endShape()
    }
    p.noStroke(); fil(p, MID); p.textSize(11)
    p.text(`contour interval ${Math.round(1000 / levels)} m`, 40, H - 30)
  })

  // ---------- chord: a chord diagram ----------
  const TAXA = ['Agaricales', 'Boletales', 'Russulales', 'Polyporales', 'Pezizales', 'Hypocreales', 'Eurotiales',
    'Mucorales', 'Glomerales', 'Xylariales', 'Helotiales', 'Cantharellales', 'Hymenochaetales', 'Auriculariales']
  const chord = diagram('chord', 's33', 3, null, (p, d) => {
    const S = d.state
    const n = Math.round(5 + d.arg(0) * 9), k = Math.round(n * (1 + d.arg(1) * 3))
    if (S.key !== n + ':' + k) {
      S.key = n + ':' + k
      S.links = Array.from({ length: k }, () => { const a = (Math.random() * n) | 0; let b = (Math.random() * n) | 0; if (b === a) b = (a + 1) % n; return { a, b, w: 0.3 + Math.random(), lit: 0 } })
    }
    if (d.kick) S.links[(Math.random() * S.links.length) | 0].lit = 1
    S.t = (S.t || 0) + 0.0015 + d.react * 0.01
    p.background(0)
    const cx = W / 2, cy = H / 2, R = H * 0.38, gap = 0.05, seg = TAU / n
    const at = (i, f) => -Math.PI / 2 + i * seg + gap / 2 + (seg - gap) * f + S.t
    p.noFill()
    for (let i = 0; i < n; i++) {                        // the arcs, one per group, and their names
      col(p, GREY); p.strokeWeight(6); p.arc(cx, cy, 2 * R, 2 * R, at(i, 0), at(i, 1))
      const m = at(i, 0.5)
      p.noStroke(); fil(p, MID); p.textSize(12); p.textAlign(Math.cos(m) > 0 ? p.LEFT : p.RIGHT, p.CENTER)
      p.text(TAXA[i], cx + (R + 22) * Math.cos(m), cy + (R + 22) * Math.sin(m)); p.noFill()
    }
    p.textAlign(p.LEFT, p.BASELINE)
    S.links.forEach((l, j) => {                          // ribbons through the middle
      const fa = ((j * 0.37) % 1), fb = ((j * 0.61) % 1)
      const a1 = at(l.a, fa), a2 = at(l.b, fb)
      const on = l.lit > 0.05
      col(p, on ? BLUE2 : MID, on ? 255 : 110); p.strokeWeight(on ? 2.5 : 1 + l.w)
      p.bezier(cx + R * Math.cos(a1), cy + R * Math.sin(a1), cx, cy, cx, cy, cx + R * Math.cos(a2), cy + R * Math.sin(a2))
      l.lit *= 0.97
    })
  })

  // ---------- arc: an arc diagram ----------
  const arc = diagram('arc', 's37', 3, null, (p, d) => {
    const S = d.state
    const n = Math.round(12 + d.arg(0) * 48), k = Math.round(n * (0.5 + d.arg(1) * 2.5))
    if (S.key !== n + ':' + k) {
      S.key = n + ':' + k
      S.links = Array.from({ length: k }, () => { const a = (Math.random() * n) | 0, b = Math.min(n - 1, a + 1 + ((Math.random() ** 2 * n) | 0)); return { a, b, lit: 0 } })
      S.grow = 0
    }
    if (d.kick) S.links[(Math.random() * S.links.length) | 0].lit = 1
    S.grow = Math.min(1, S.grow + 0.01 + d.react * 0.03)
    p.background(0)
    const x0 = 80, x1 = W - 80, y = H * 0.62, X = i => x0 + (x1 - x0) * i / (n - 1)
    col(p, HAIR); p.strokeWeight(1); p.line(x0 - 20, y, x1 + 20, y)
    p.noFill()
    for (const l of S.links) {
      const on = l.lit > 0.05, xm = (X(l.a) + X(l.b)) / 2, w = X(l.b) - X(l.a)
      col(p, on ? BLUE2 : GREY, on ? 255 : 150); p.strokeWeight(on ? 2.5 : 1.2)
      p.arc(xm, y, w, w * (1 + d.react * 0.4), Math.PI, Math.PI + Math.PI * S.grow)
      l.lit *= 0.96
    }
    p.noStroke()
    for (let i = 0; i < n; i++) {
      fil(p, GREY); p.circle(X(i), y, 6)
      if (n <= 30 || i % 2 === 0) { fil(p, MID); p.textSize(10); p.push(); p.translate(X(i) + 3, y + 14); p.rotate(Math.PI / 2); p.text(String(i + 1).padStart(2, '0'), 0, 0); p.pop() }
    }
  })

  // ---------- venn: overlapping sets ----------
  const SETS = ['saprotroph', 'mycorrhizal', 'parasite', 'endophyte', 'lichenised']

  // ---------- loop: a feedback diagram, boxes and arrows ----------
  const LOOP = ['spore', 'hypha', 'mycelium', 'fruit body', 'spore print', 'soil', 'root', 'sugar', 'water', 'decay']

  // ---------- sankey: flows between columns ----------
  const sankey = diagram('sankey', 's40', 3, null, (p, d) => {
    const S = d.state
    const cols = Math.round(2 + d.arg(0) * 4), mix = d.arg(1)
    if (S.key !== cols + ':' + mix.toFixed(1)) {
      S.key = cols + ':' + mix.toFixed(1); S.layers = []
      for (let c = 0; c < cols; c++) S.layers.push(Array.from({ length: 3 + ((Math.random() * 3) | 0) }, () => 0.3 + Math.random()))
      S.flows = []
      for (let c = 0; c < cols - 1; c++) S.layers[c].forEach((_, i) => S.layers[c + 1].forEach((__, j) => { if (Math.random() < 0.35 + mix * 0.5 || i === j) S.flows.push({ c, i, j, w: Math.random() ** 2 + 0.1, lit: 0 }) }))
    }
    if (d.kick && S.flows.length) S.flows[(Math.random() * S.flows.length) | 0].lit = 1
    p.background(0)
    const x0 = 120, x1 = W - 120, top = 70, hgt = H - 140, bar = 14
    const X = c => x0 + (x1 - x0) * c / (cols - 1)
    const boxes = S.layers.map(L => { const sum = L.reduce((s, v) => s + v, 0), g = 14, sc = (hgt - g * (L.length - 1)) / sum; let y = top; return L.map(v => { const b = { y, h: v * sc, outY: y, inY: y }; y += v * sc + g; return b }) })
    for (const f of S.flows) {
      const A = boxes[f.c][f.i], B = boxes[f.c + 1][f.j]
      const w = Math.min(A.h, B.h) * f.w * 0.5 * (1 + d.react * 0.3)
      const ya = A.outY, yb = B.inY; A.outY += w; B.inY += w
      const xa = X(f.c) + bar, xb = X(f.c + 1), xm = (xa + xb) / 2
      p.noStroke(); const on = f.lit > 0.05; fil(p, on ? BLUE2 : MID, on ? 150 : 70)
      p.beginShape(); p.vertex(xa, ya); p.bezierVertex(xm, ya, xm, yb, xb, yb); p.vertex(xb, yb + w); p.bezierVertex(xm, yb + w, xm, ya + w, xa, ya + w); p.endShape(p.CLOSE)
      f.lit *= 0.97
    }
    p.noStroke(); fil(p, GREY)
    boxes.forEach((L, c) => L.forEach(b => p.rect(X(c), b.y, bar, b.h)))
    fil(p, MID); p.textSize(11)
    const stage = ['spores', 'germinated', 'hyphae', 'mycelium', 'primordia', 'fruit bodies']
    for (let c = 0; c < cols; c++) p.text(stage[Math.round(c * (stage.length - 1) / Math.max(1, cols - 1))], X(c), top - 20)
  })

  // ---------- orbit: an orbital chart ----------
  const orbit = diagram('orbit', 's41', 3, null, (p, d) => {
    const S = d.state
    const n = Math.round(3 + d.arg(0) * 9), sp = d.arg(1)
    if (!S.b || S.b.length !== n) S.b = Array.from({ length: n }, (_, i) => ({ a: Math.random() * TAU, e: 0.2 + Math.random() * 0.5, tilt: Math.random() * Math.PI, lit: 0, trail: [] }))
    if (d.kick) S.b[(Math.random() * n) | 0].lit = 1
    p.background(0)
    const cx = W / 2, cy = H / 2, Rm = H * 0.44
    p.noFill(); col(p, HAIR); p.strokeWeight(1)
    p.line(cx - Rm - 40, cy, cx + Rm + 40, cy); p.line(cx, cy - Rm - 20, cx, cy + Rm + 20)
    p.noStroke(); fil(p, GREY); p.circle(cx, cy, 14)
    S.b.forEach((b, i) => {
      const r = Rm * (i + 1) / n, ry = r * (1 - b.e * 0.6)
      b.a += (0.002 + sp * 0.02) * Math.pow((n / (i + 1)), 1.5) * 0.3 * (1 + d.react * 2)
      p.push(); p.translate(cx, cy); p.rotate(b.tilt)
      p.noFill(); col(p, MID, 230); p.strokeWeight(1.4)
      p.drawingContext.setLineDash([4, 5]); p.ellipse(0, 0, 2 * r, 2 * ry); p.drawingContext.setLineDash([])
      const x = r * Math.cos(b.a), y = ry * Math.sin(b.a)
      const on = b.lit > 0.05; b.lit *= 0.97
      if (on) { col(p, BLUE2); p.strokeWeight(1.5); p.line(0, 0, x, y) }
      p.noStroke(); fil(p, on ? BLUE2 : GREY); p.circle(x, y, 9 + (i % 3) * 4)
      p.pop()
    })
    fil(p, MID); p.textSize(11); p.text(`${n} bodies`, 40, H - 30)
  })

  // ---------- isotype: a pictogram chart ----------
  const ISO = ['Agaricus', 'Boletus', 'Amanita', 'Russula', 'Morchella', 'Pleurotus', 'Mycena', 'Trametes']
  const isotype = diagram('isotype', 's42', 3, null, (p, d) => {
    const S = d.state
    const rows = Math.round(3 + d.arg(0) * 5), per = Math.round(8 + d.arg(1) * 24)
    if (S.key !== rows + ':' + per) { S.key = rows + ':' + per; S.target = Array.from({ length: rows }, () => (0.2 + Math.random() * 0.8) * per); S.val = S.target.map(() => 0); S.lit = -1 }
    if (d.kick) { const r = (Math.random() * rows) | 0; S.target[r] = Math.min(per, (0.2 + Math.random() * 0.8) * per); S.lit = r; S.litT = 1 }
    S.litT = (S.litT || 0) * 0.97
    p.background(0)
    const x0 = 210, rowH = (H - 140) / rows, s = Math.min(rowH * 0.7, (W - x0 - 80) / per * 0.9)
    const cap = (x, y, k, on) => {                       // one mushroom: a cap and a stem, k = 0..1 drawn
      if (k <= 0) return
      fil(p, on ? BLUE2 : GREY, 255 * Math.min(1, k * 2)); p.noStroke()
      p.arc(x, y - s * 0.2, s * 0.9, s * 0.8, Math.PI, TAU); p.rect(x - s * 0.1, y - s * 0.2, s * 0.2, s * 0.5)
    }
    for (let r = 0; r < rows; r++) {
      S.val[r] += (S.target[r] * (1 + d.react * 0.15) - S.val[r]) * 0.05
      const y = 90 + rowH * (r + 0.6)
      p.noStroke(); fil(p, MID); p.textSize(13); p.text(ISO[r], 60, y + 4)
      for (let i = 0; i < per; i++) cap(x0 + i * (W - x0 - 80) / per + s / 2, y, S.val[r] - i, r === S.lit && S.litT > 0.05)
    }
    fil(p, MID); p.textSize(11); p.text(`one sign = ${per > 20 ? 10 : 100} specimens`, 60, H - 30)
  })

  // ---------- timeline: a time axis with events ----------
  const EVENTS = ['spore lands', 'germ tube', 'first hypha', 'branching', 'anastomosis', 'mycelium mat', 'knot', 'primordium',
    'pin', 'cap opens', 'gills form', 'spore drop', 'decay', 'collapse']

  // ---------- matrix: a heat map ----------
  const matrix = diagram('matrix', 's34', 3, null, (p, d) => {
    const n = Math.round(8 + d.arg(0) * 24), density = d.arg(1)
    const t = p.millis() * 0.0002, f = fft()
    const side = H - 120, c = side / n, x0 = (W - side) / 2 + 30, y0 = 70
    p.background(0); p.noStroke(); p.textSize(Math.max(8, Math.min(12, c * 0.45)))
    let best = -1, bi = 0, bj = 0
    for (let j = 0; j < n; j++) {
      for (let i = 0; i < n; i++) {
        const sym = p.noise(Math.min(i, j) * 0.3, Math.max(i, j) * 0.3, t)
        const s = f.length ? (f[j % f.length] + f[i % f.length]) * 0.5 : 0
        const val = i === j ? 1 : Math.max(0, sym - (1 - density) * 0.6) * 1.6 + s * d.arg(2) * 0.6
        if (i !== j && val > best) { best = val; bi = i; bj = j }
        if (val < 0.04) continue
        const g = Math.min(1, val)
        p.fill(GREY[0] * g, GREY[1] * g, GREY[2] * g)
        p.rect(x0 + i * c + 1, y0 + j * c + 1, c - 2, c - 2)
      }
    }
    p.noFill(); col(p, BLUE2); p.strokeWeight(2.5)
    p.rect(x0 + bi * c, y0 + bj * c, c, c); p.rect(x0 + bj * c, y0 + bi * c, c, c)
    p.noStroke(); fil(p, MID)
    for (let i = 0; i < n; i += Math.ceil(n / 16)) {
      p.text(String(i + 1).padStart(2, '0'), x0 + i * c + 2, y0 - 8)
      p.text(String(i + 1).padStart(2, '0'), x0 - 26, y0 + i * c + c * 0.65)
    }
    p.text(`${n} x ${n}   strongest ${String(bi + 1).padStart(2, '0')}-${String(bj + 1).padStart(2, '0')}`, x0, H - 26)
  })

  // ---------- plot: a scatter plot with a fit ----------
  const plot = diagram('plot', 's35', 3, null, (p, d) => {
    const S = d.state
    const n = Math.round(20 + d.arg(0) * 380), spread = 0.03 + d.arg(1) * 0.3
    if (!S.pts) S.pts = []
    const add = blue => { const x = Math.random(); S.pts.push({ x, y: 0.15 + 0.7 * x + (Math.random() + Math.random() - 1) * spread, blue }) }
    while (S.pts.length < n) add(0)
    if (d.kick) for (let i = 0; i < 6; i++) add(1)
    while (S.pts.length > n) S.pts.shift()
    if (Math.random() < 0.05) { S.pts.shift(); add(0) }
    const x0 = 140, x1 = W - 80, y0 = H - 100, y1 = 60
    const X = x => x0 + (x1 - x0) * x, Y = y => y0 + (y1 - y0) * Math.max(-0.1, Math.min(1.1, y))
    // least squares
    let sx = 0, sy = 0, sxx = 0, sxy = 0
    for (const q of S.pts) { sx += q.x; sy += q.y; sxx += q.x * q.x; sxy += q.x * q.y }
    const m = S.pts.length, b = (m * sxy - sx * sy) / (m * sxx - sx * sx || 1), a0 = (sy - b * sx) / m
    let ss = 0
    for (const q of S.pts) ss += (q.y - (a0 + b * q.x)) ** 2
    const se = Math.sqrt(ss / Math.max(1, m - 2))
    p.background(0)
    p.noStroke(); fil(p, BLUE, 26)
    p.quad(X(0), Y(a0 + se), X(1), Y(a0 + b + se), X(1), Y(a0 + b - se), X(0), Y(a0 - se))
    col(p, GREY); p.strokeWeight(1.5)
    p.line(x0, y0, x1, y0); p.line(x0, y0, x0, y1)
    p.textSize(11)
    for (let k = 0; k <= 10; k++) {
      col(p, GREY); p.line(X(k / 10), y0, X(k / 10), y0 + 6); p.line(x0, Y(k / 10), x0 - 6, Y(k / 10))
      p.noStroke(); fil(p, MID)
      if (k % 2 === 0) { p.text((k * 2).toString(), X(k / 10) - 6, y0 + 22); p.text((k * 1.5).toFixed(0), x0 - 34, Y(k / 10) + 4) }
    }
    p.text('spore length (um)', x1 - 130, y0 + 44); p.push(); p.translate(x0 - 70, y1 + 120); p.rotate(-Math.PI / 2); p.text('spore width (um)', 0, 0); p.pop()
    col(p, BLUE2); p.strokeWeight(2); p.line(X(0), Y(a0), X(1), Y(a0 + b))
    p.noStroke()
    const jit = d.react * 6
    for (const q of S.pts) {
      if (q.blue > 0.05) { fil(p, BLUE2); q.blue *= 0.99 } else fil(p, GREY)
      p.circle(X(q.x) + (Math.random() - 0.5) * jit, Y(q.y) + (Math.random() - 0.5) * jit, 5)
    }
    fil(p, MID); p.text(`n ${m}   slope ${b.toFixed(2)}`, x0 + 10, y1 - 20)
  })

  // ---------- polar: the spectrum as a polar chart ----------
  const polar = diagram('polar', 's36', 3, null, (p, d) => {
    const S = d.state
    const rings = Math.round(3 + d.arg(0) * 7), hold = d.arg(1)
    const f = fft(), n = Math.max(3, f.length)
    const cx = W / 2, cy = H / 2, R = H * 0.42, gain = 0.4 + d.arg(2) * 1.2
    if (!S.trails) S.trails = []
    if (!S.peak || S.peak.length !== n) S.peak = new Array(n).fill(0)
    const now = Array.from({ length: n }, (_, i) => Math.min(1.1, (f[i] || 0) * gain))
    for (let i = 0; i < n; i++) S.peak[i] = Math.max(now[i], S.peak[i] - 0.004 * (1.2 - hold))
    S.trails.unshift(now); S.trails.length = Math.min(S.trails.length, 8)
    p.background(0); p.noFill()
    col(p, HAIR); p.strokeWeight(1)
    for (let k = 1; k <= rings; k++) p.circle(cx, cy, 2 * R * k / rings)
    for (let i = 0; i < n; i++) { const a = -Math.PI / 2 + TAU * i / n; p.line(cx, cy, cx + R * Math.cos(a), cy + R * Math.sin(a)) }
    const shape = (vals, c, alpha, w) => {
      col(p, c, alpha); p.strokeWeight(w); p.beginShape()
      for (let i = 0; i <= n; i++) { const k = i % n, a = -Math.PI / 2 + TAU * k / n, r = R * Math.max(0.01, vals[k]); p.vertex(cx + r * Math.cos(a), cy + r * Math.sin(a)) }
      p.endShape()
    }
    S.trails.forEach((t, j) => { if (j) shape(t, MID, 120 * (1 - j / 8), 1) })
    shape(now, GREY, 255, 2)
    shape(S.peak, BLUE2, 255, 1.5)
    p.noStroke(); fil(p, MID); p.textSize(11)
    for (let i = 0; i < n; i++) { const a = -Math.PI / 2 + TAU * i / n; p.text(String(i), cx + (R + 16) * Math.cos(a) - 4, cy + (R + 16) * Math.sin(a) + 4) }
    p.text('a.fft', 40, H - 30)
  })

  const names = { flow, spiral, contour, matrix, plot, polar, chord, arc, sankey, orbit, isotype }
  Object.assign(window, names)
  const list = Array.isArray(window.fungi) ? window.fungi : []
  window.fungi = list.concat(Object.keys(names).filter(n => !list.includes(n)))
  F.diagrams = names

  // what app/tech.js, app/esoteric.js and app/shaders.js use
  const rnd = x => { const v = Math.sin(x * 127.1 + 11.7) * 43758.5453; return v - Math.floor(v) }  // same chance every time
  const band = (i, n) => {                                  // band i of n, read from a.fft whatever its length
    const f = fft(); return f.length ? Math.max(0, f[Math.min(f.length - 1, Math.floor(i * f.length / n))] || 0) : 0
  }
  const add = more => {
    for (const n of Object.keys(more)) if (n in window && n !== 'chrome') console.warn(`Hydra 0pent0cl0se: ${n} already existed`)
    Object.assign(window, more); Object.assign(names, more)
    window.fungi = window.fungi.concat(Object.keys(more))
  }
  F.diagramKit = { diagram, W, H, TAU, GREY, MID, HAIR, BLUE2, col, fil, rnd, band, bass, p01, add }
})()
