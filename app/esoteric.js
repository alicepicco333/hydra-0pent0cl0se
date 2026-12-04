// Hydra 0pent0cl0se: esoteric diagrams drawn with p5.js (s62..s73). Made like app/diagrams.js:
// parameters 0..1, the last one is react; name.reset() starts one again.
;(() => {
  'use strict'
  const K = (window.__fungal || {}).diagramKit
  if (!K) { console.warn('esoteric.js needs diagrams.js'); return }
  const { diagram, W, H, TAU, GREY, MID, HAIR, BLUE2, col, fil, rnd, band, add } = K
  const PI = Math.PI, CX = W / 2, CY = H / 2
  const at = (a, r) => [CX + r * Math.cos(a), CY + r * Math.sin(a)]
  const mid = (p, s, x, y, size) => { p.textSize(size); p.textAlign(p.CENTER, p.CENTER); p.text(s, x, y); p.textAlign(p.LEFT, p.BASELINE) }

  // sigil(letters, speed, react): the first letters of your code drawn as one line over a wheel of letters
  const sigil = diagram('sigil', 's62', 3, null, (p, d) => {
    const S = d.state, cm = window.__fungal.cm, raw = ((cm && cm.getValue()) || 'SIGIL').toUpperCase().replace(/[^A-Z]/g, '')
    const n = 4 + Math.round(d.arg(0) * 16), w = [...(raw || 'SIGIL')].filter((c, i, a) => i === 0 || c !== a[i - 1]).slice(0, n)
    S.t = (S.t || 0) + 0.02 + d.arg(1) * 0.08 + d.react * 0.12 + (d.kick ? 0.4 : 0); S.r = (S.r || 0) + 0.001 + d.react * 0.004
    if (S.t > w.length + 4) S.t = 0
    const A = c => TAU * (c.charCodeAt(0) - 65) / 26 - PI / 2 + S.r, R = 300
    p.background(0); p.noFill(); col(p, MID); p.strokeWeight(1.5); p.circle(CX, CY, R * 2 + 70); p.circle(CX, CY, R * 2 - 10)
    const used = new Set(w.slice(0, Math.floor(S.t) + 1)); p.noStroke()
    for (let i = 0; i < 26; i++) { const c = String.fromCharCode(65 + i), [x, y] = at(A(c), R + 15); fil(p, used.has(c) ? GREY : HAIR.map(v => v + 40)); mid(p, c, x, y, 20) }
    p.noFill(); col(p, GREY); p.strokeWeight(4); p.beginShape()
    w.forEach((c, i) => { if (i <= S.t) p.vertex(...at(A(c), R - 12)) }); let head = null
    const k = Math.floor(S.t); if (k < w.length - 1) { const f = S.t - k, a = at(A(w[k]), R - 12), b = at(A(w[k + 1]), R - 12); head = [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f]; p.vertex(...head) }
    p.endShape(); p.circle(...at(A(w[0]), R - 12), 22)
    if (head) { p.noStroke(); fil(p, BLUE2); p.circle(...head, 18) }
  })

  // zodiac(points, aspects, react): an astrological wheel; points move on the sound, lines join them (not a real chart)
  const SIGNS = ['ARI', 'TAU', 'GEM', 'CAN', 'LEO', 'VIR', 'LIB', 'SCO', 'SAG', 'CAP', 'AQU', 'PIS']
  const zodiac = diagram('zodiac', 's63', 3, null, (p, d) => {
    const S = d.state, n = 4 + Math.round(d.arg(0) * 8); S.t = (S.t || 0) + 0.0015 + d.react * 0.008; S.k = d.kick ? 1 : (S.k || 0) * 0.95
    p.background(0); p.noFill(); col(p, GREY); p.strokeWeight(2); p.circle(CX, CY, 680); p.circle(CX, CY, 570); col(p, MID); p.circle(CX, CY, 410)
    for (let k = 0; k < 360; k += 3) { const a = TAU * k / 360 + S.t * 0.4, l = k % 30 ? (k % 15 ? 6 : 12) : 55; col(p, k % 30 ? MID : GREY); p.strokeWeight(k % 30 ? 1 : 2); p.line(...at(a, 285), ...at(a, 285 + l)) }
    for (let k = 0; k < 12; k++) { const a = TAU * (k + 0.5) / 12 + S.t * 0.4, [x, y] = at(a, 318); p.noStroke(); fil(p, GREY); mid(p, SIGNS[k], x, y, 18) }
    const P = Array.from({ length: n }, (_, i) => TAU * rnd(i * 2.7 + 1) + S.t * (0.4 + 2.4 * rnd(i + 8)) )
    for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) {
      let g = Math.abs(P[i] - P[j]) % TAU; if (g > PI) g = TAU - g
      const hit = [PI, TAU / 3, PI / 2, PI / 3].some(v => Math.abs(g - v) < 0.03 + d.arg(1) * 0.2)
      if (hit) { col(p, S.k > 0.12 ? BLUE2 : MID); p.strokeWeight(S.k > 0.12 ? 2.5 : 1.5); p.line(...at(P[i], 205), ...at(P[j], 205)) }
    }
    P.forEach((a, i) => { const r = 10 + 26 * band(i, n) * d.arg(2); col(p, GREY); p.strokeWeight(1.5); p.line(...at(a, 205), ...at(a, 285)); fil(p, [0, 0, 0]); p.strokeWeight(2.5); const [x, y] = at(a, 243); p.circle(x, y, r * 2) ; p.point(x, y) })
  })

  // sefirot(width, glow, react): the Tree of Life: ten spheres, 22 paths; kicks run down it
  const NAMES = ['Keter', 'Chokhmah', 'Binah', 'Chesed', 'Gevurah', 'Tiferet', 'Netzach', 'Hod', 'Yesod', 'Malkhut']
  const POS = [[0, 0], [1, 1], [-1, 1], [1, 3], [-1, 3], [0, 4], [1, 5], [-1, 5], [0, 6], [0, 7.6]]
  const PATHS = [[1, 2], [1, 3], [1, 6], [2, 3], [2, 6], [2, 4], [3, 6], [3, 5], [4, 5], [4, 6], [4, 7], [5, 6], [5, 8], [6, 7], [6, 9], [6, 8], [7, 8], [7, 9], [7, 10], [8, 9], [8, 10], [9, 10]]
  const sefirot = diagram('sefirot', 's64', 3, null, (p, d) => {
    const S = d.state; S.run = (S.run || []).map(x => x + 0.12).filter(x => x < 11); if (d.kick) S.run.push(0)
    const q = POS.map(([x, y]) => [CX + x * (120 + 300 * d.arg(0)), 55 + y * 80]), lit = i => S.run.some(r => Math.abs(r - i) < 0.8)
    p.background(0)
    for (const [a, b] of PATHS) { const on = lit(a - 1) && lit(b - 1); for (const [c, w] of [[on ? BLUE2 : MID, 14], [[0, 0, 0], 10]]) { col(p, on && w === 10 ? BLUE2 : c); p.strokeWeight(w); p.line(...q[a - 1], ...q[b - 1]) } }
    q.forEach(([x, y], i) => { const v = band(i, 10) * d.arg(2), r = 34; fil(p, lit(i) ? BLUE2 : [0, 0, 0]); col(p, GREY); p.strokeWeight(2.5); p.circle(x, y, r * 2); p.noFill(); p.strokeWeight(1.5); for (let k = 1; k <= Math.round(d.arg(1) * 4); k++) { col(p, MID); p.circle(x, y, r * 2 + k * (4 + 30 * v)) } p.noStroke(); fil(p, GREY); mid(p, i + 1 + '', x, y, 20); p.textSize(13); p.text(NAMES[i], x + r + 14, y - 14) })
  })

  // metatron(rings, lines, react): circles on a hexagon, every centre joined to every other
  const metatron = diagram('metatron', 's65', 3, null, (p, d) => {
    const S = d.state, R = 1 + Math.round(d.arg(0) * 2), g = 270 / (R * 2 + 1) ; S.t = (S.t || 0) + 0.001 + d.react * 0.006; S.k = d.kick ? 1 : (S.k || 0) * 0.94
    const c = [[CX, CY]]; for (let r = 1; r <= R + 1; r++) for (let k = 0; k < 6; k++) c.push(at(TAU * k / 6 + S.t, r * g * 2 * (R + 0.5) / (R + 1)))
    p.background(0); p.noFill(); const m = c.length
    for (let i = 0; i < m; i++) for (let j = i + 1; j < m; j++) { const h = rnd(i * 5.1 + j * 1.7); if (h > 0.15 + d.arg(1)) continue; const on = S.k > 0.12 && h < 0.2; col(p, on ? BLUE2 : MID, on ? 255 : 150); p.strokeWeight(on ? 2.5 : 1.3); p.line(...c[i], ...c[j]) }
    col(p, GREY); p.strokeWeight(2.5); c.forEach((q, i) => p.circle(q[0], q[1], g * 1.9 * (R + 0.5) / (R + 1) * (0.9 + band(i % 12, 12) * d.arg(2) * 0.7)))
  })

  // star(points, skip, react): star polygons inside each other: pentagram, heptagram and on to 13 points
  const star = diagram('star', 's66', 3, null, (p, d) => {
    const S = d.state, n = 5 + Math.round(d.arg(0) * 8), k = 2 + Math.round(d.arg(1) * (Math.floor((n - 1) / 2) - 2)); S.t = (S.t || 0) + 0.002 + d.react * 0.012; S.k = d.kick ? 1 : (S.k || 0) * 0.94
    p.background(0); p.noFill()
    for (let j = 0; j < 4; j++) {
      const R = 320 * Math.pow(Math.cos(PI * k / n) / Math.cos(PI * (k - 1) / n) * 0.98, j) * (1 - 0.04 * j), on = S.k > 0.15 && j === 0, a0 = -PI / 2 + S.t * (j % 2 ? -1 : 1) * 0.6; if (R < 14) break
      col(p, j ? MID : GREY); p.strokeWeight(1.5); p.circle(CX, CY, R * 2)
      col(p, on ? BLUE2 : GREY); p.strokeWeight(j ? 2 : 4)
      for (let i = 0; i < n; i++) p.line(...at(a0 + TAU * i / n, R), ...at(a0 + TAU * (i + k) / n, R))
      if (!j) { p.noStroke(); fil(p, GREY); for (let i = 0; i < n; i++) p.circle(...at(a0 + TAU * i / n, R), 10 + 40 * band(i, n) * d.arg(2)); p.noFill() }
    }
  })

  // moons(count, speed, react): the phases of the moon round a circle; the bass swells them
  const moons = diagram('moons', 's67', 3, null, (p, d) => {
    const S = d.state, n = 8 + 4 * Math.round(d.arg(0) * 5); S.t = (S.t || 0) + 0.002 + d.arg(1) * 0.02; S.k = d.kick ? 1 : (S.k || 0) * 0.94
    if (d.kick) S.i = Math.floor(Math.random() * n)
    const g = p.drawingContext, moon = (x, y, r, f, c) => { // f 0 new, 0.5 full, 1 new
      p.noStroke(); p.fill(40, 40, 44); p.circle(x, y, r * 2); const w = Math.cos(TAU * f) * r, s = f < 0.5
      g.save(); g.beginPath(); g.arc(x, y, r, -PI / 2, PI / 2, !s); g.ellipse(x, y, Math.abs(w), r, 0, PI / 2, -PI / 2, s ? w > 0 : w < 0); g.fillStyle = `rgb(${c})`; g.fill(); g.restore()
    }
    p.background(0); p.noFill(); col(p, HAIR); p.strokeWeight(1.5); p.circle(CX, CY, 560)
    for (let i = 0; i < n; i++) { const [x, y] = at(TAU * i / n - PI / 2, 280), r = 560 / n * (0.62 + band(i % 12, 12) * d.arg(2)); moon(x, y, Math.min(62, r), i / n, S.k > 0.1 && i === S.i ? BLUE2 : GREY) }
    moon(CX, CY, 120 * (1 + d.react * 0.25), (S.t * 0.1) % 1, GREY)
  })

  // iching(columns, change, react): a wall of the 64 hexagrams; bands and kicks turn lines from broken to whole
  const iching = diagram('iching', 's68', 3, null, (p, d) => {
    const S = d.state, c = 1 + Math.round(d.arg(0) * 7), rows = Math.max(1, Math.round(c * 9 / 16)), n = c * rows
    if (!S.v || S.v.length !== n) { S.v = Array.from({ length: n }, (_, i) => Math.floor(rnd(i * 3.3 + 1) * 64)); S.b = new Array(n).fill(0) }
    if (Math.random() < d.arg(1) * 0.06 + d.react * 0.25) S.v[Math.floor(Math.random() * n)] ^= 1 << Math.floor(Math.random() * 6)
    if (d.kick) { const i = Math.floor(Math.random() * n); S.v[i] = Math.floor(Math.random() * 64); S.b[i] = 1 }
    const w = W / c, h = H / rows, s = Math.min(w, h) * 0.72, t = s / 11
    p.background(0); p.noStroke()
    for (let i = 0; i < n; i++) { S.b[i] *= 0.96; const x = w * (i % c + 0.5), y = h * (Math.floor(i / c) + 0.5); fil(p, S.b[i] > 0.12 ? BLUE2 : GREY); for (let k = 0; k < 6; k++) { const yy = y + s / 2 - t - k * 2 * t, e = s * (1 + 0.25 * band(k * 2, 12) * d.arg(2)); if (S.v[i] >> k & 1) p.rect(x - e / 2, yy, e, t); else { p.rect(x - e / 2, yy, e * 0.42, t); p.rect(x + e * 0.08, yy, e * 0.42, t) } } }
  })

  // runes(size, change, react): a wall of invented signs, each a few strokes; the sound rewrites them
  const runes = diagram('runes', 's69', 3, null, (p, d) => {
    const S = d.state, c = 26 - Math.round(d.arg(0) * 20), w = W / c, rows = Math.max(1, Math.floor(H / (w * 1.4))), h = H / rows, n = c * rows
    if (!S.v || S.v.length !== n) { S.v = Array.from({ length: n }, (_, i) => Math.floor(rnd(i + 1) * 9999)); S.b = new Array(n).fill(0) }
    for (let k = 0; k < n * (d.arg(1) * 0.02 + d.react * 0.06); k++) if (Math.random() < 0.5) S.v[Math.floor(Math.random() * n)] = Math.floor(Math.random() * 9999)
    if (d.kick) { const r = Math.floor(Math.random() * rows); for (let k = 0; k < c; k++) S.b[r * c + k] = 1 }
    p.background(0); p.strokeCap(p.SQUARE)
    for (let i = 0; i < n; i++) {
      S.b[i] *= 0.96; const x = w * (i % c + 0.5), y = h * (Math.floor(i / c) + 0.5), u = w * 0.26, v = h * 0.34, q = k => [x + (k % 3 - 1) * u, y + (Math.floor(k / 3) - 1.0) * v]
      col(p, S.b[i] > 0.15 ? BLUE2 : GREY); p.strokeWeight(Math.max(2, w * 0.07)); p.line(x - u * 0.0, y - v, x, y + v)
      for (let k = 0; k < 3; k++) { const a = Math.floor(rnd(S.v[i] + k * 3.7) * 9), b = Math.floor(rnd(S.v[i] * 1.3 + k * 8.1) * 9); if (a !== b) p.line(...q(a), ...q(b)) }
    }
  })

  // seal(rings, text, react): a magic circle: turning rings of your code's letters around a polygon
  const seal = diagram('seal', 's70', 3, null, (p, d) => {
    const S = d.state, n = 2 + Math.round(d.arg(0) * 4), cm = window.__fungal.cm, txt = ((cm && cm.getValue()) || '').toUpperCase().replace(/\s+/g, '') || 'SEAL'; S.t = (S.t || 0) + 0.002 + d.react * 0.012; S.k = d.kick ? 1 : (S.k || 0) * 0.94
    p.background(0)
    for (let j = 0; j < n; j++) {
      const R = 325 - j * 46, m = Math.round((0.15 + 0.85 * d.arg(1)) * R * 0.22), a0 = S.t * (j % 2 ? -1 : 1) * (1 + j * 0.3)
      p.noFill(); col(p, GREY); p.strokeWeight(j ? 1.5 : 3); p.circle(CX, CY, R * 2); p.noStroke(); fil(p, S.k > 0.15 && j === Math.floor(S.t * 50) % n ? BLUE2 : GREY)
      for (let i = 0; i < m; i++) { const a = a0 + TAU * i / m, [x, y] = at(a, R - 23); p.push(); p.translate(x, y); p.rotate(a + PI / 2); mid(p, txt[(i + j * 7) % txt.length], 0, 0, 18); p.pop() }
    }
    const R = 325 - n * 46; p.noFill(); col(p, GREY); p.strokeWeight(2.5); p.circle(CX, CY, R * 2); for (let k = 0; k < 2; k++) for (let i = 0; i < 3; i++) { const b = -PI / 2 + k * PI - S.t * 0.5; p.line(...at(b + TAU * i / 3, R), ...at(b + TAU * (i + 1) / 3, R)) }
    p.circle(CX, CY, R * (0.4 + 0.7 * d.react))
  })

  // eye(rays, open, react): an eye in a triangle with rays; the sound drives the rays, the bass opens the pupil
  const eye = diagram('eye', 's71', 3, null, (p, d) => {
    const S = d.state, n = 24 + Math.round(d.arg(0) * 96); S.k = d.kick ? 1 : (S.k || 0) * 0.93
    const o = 20 + 110 * d.arg(1), g = p.drawingContext; p.background(0); p.strokeWeight(2)
    for (let i = 0; i < n; i++) { const a = TAU * i / n, r0 = 290, r = r0 + 25 + (i % 2) * 25 + 260 * band(Math.abs(i / n - 0.5) * 22, 12) * d.arg(2); col(p, S.k > 0.15 && i % 4 === 0 ? BLUE2 : MID); p.line(...at(a, r0), ...at(a, r)) }
    fil(p, [0, 0, 0]); col(p, GREY); p.strokeWeight(3); p.triangle(...at(-PI / 2, 285), ...at(PI / 6, 285), ...at(5 * PI / 6, 285))
    const y = CY + 30, lid = s => { g.moveTo(CX - 165, y); g.quadraticCurveTo(CX, y - 2 * s, CX + 165, y); g.quadraticCurveTo(CX, y + 2 * s, CX - 165, y) }
    g.save(); g.beginPath(); lid(o); g.clip(); p.noFill(); p.strokeWeight(2); p.circle(CX, y, 150); for (let i = 0; i < 48; i++) { const a = TAU * i / 48; p.line(CX + 40 * Math.cos(a), y + 40 * Math.sin(a), CX + 72 * Math.cos(a), y + 72 * Math.sin(a)) } p.noStroke(); fil(p, S.k > 0.15 ? BLUE2 : GREY); p.circle(CX, y, 40 + 60 * Math.min(1, d.react)); g.restore()
    g.beginPath(); lid(o); g.strokeStyle = `rgb(${GREY})`; g.lineWidth = 4; g.stroke()
  })

  // kamea(size, speed, react): a magic square (3, 5, 7 or 9 a side) with the line that visits its numbers in order
  const kamea = diagram('kamea', 's72', 3, null, (p, d) => {
    const S = d.state, n = [3, 5, 7, 9][Math.min(3, Math.floor(d.arg(0) * 4))]
    if (S.n !== n) { S.n = n; S.t = 0; S.q = []; let r = 0, c = (n - 1) / 2; const used = new Set(); for (let k = 0; k < n * n; k++) { S.q.push([r, c]); used.add(r + ',' + c); let nr = (r + n - 1) % n, nc = (c + 1) % n; if (used.has(nr + ',' + nc)) { nr = (r + 1) % n; nc = c } r = nr; c = nc } }
    S.t += (0.02 + d.arg(1) * 0.15 + d.react * 0.25 + (d.kick ? 1 : 0)) ; if (S.t > n * n + 3) S.t = 0
    const s = 640 / n, P = ([r, c]) => [CX - 320 + s * (c + 0.5), 40 + s * (r + 0.5)]
    p.background(0); col(p, HAIR); p.strokeWeight(1.5); for (let k = 0; k <= n; k++) { p.line(CX - 320 + s * k, 40, CX - 320 + s * k, 680); p.line(CX - 320, 40 + s * k, CX + 320, 40 + s * k) }
    S.q.forEach((q, k) => { p.noStroke(); fil(p, k <= S.t ? GREY : MID); const [x, y] = P(q); mid(p, k + 1 + '', x - s * 0.28, y - s * 0.3, Math.max(13, s * 0.16)) })
    p.noFill(); col(p, GREY); p.strokeWeight(3); p.beginShape(); S.q.forEach((q, k) => { if (k <= S.t) p.vertex(...P(q)) }); p.endShape()
    const h = S.q[Math.min(n * n - 1, Math.floor(S.t))]; p.noStroke(); fil(p, BLUE2); p.circle(...P(h), 22 + 30 * Math.min(1, d.react))
  })

  // geomancy(columns, change, react): the sixteen figures of geomancy, one or two dots in four rows
  const geomancy = diagram('geomancy', 's73', 3, null, (p, d) => {
    const S = d.state, c = 2 + Math.round(d.arg(0) * 10), w = W / c, rows = Math.max(1, Math.round(H / w / 1.1)), h = H / rows, n = c * rows
    if (!S.v || S.v.length !== n) { S.v = Array.from({ length: n }, (_, i) => Math.floor(rnd(i * 2.1) * 16)); S.b = new Array(n).fill(0) }
    if (Math.random() < d.arg(1) * 0.1 + d.react * 0.3) S.v[Math.floor(Math.random() * n)] ^= 1 << Math.floor(Math.random() * 4)
    if (d.kick) { const i = Math.floor(Math.random() * n); S.v[i] = Math.floor(Math.random() * 16); S.b[i] = 1 }
    const g = Math.min(w, h) * 0.2; p.background(0); p.noStroke()
    for (let i = 0; i < n; i++) { S.b[i] *= 0.96; fil(p, S.b[i] > 0.12 ? BLUE2 : GREY); const x = w * (i % c + 0.5), y = h * (Math.floor(i / c) + 0.5); for (let k = 0; k < 4; k++) { const r = g * (0.55 + 0.6 * band(k * 3, 12) * d.arg(2)), yy = y + (k - 1.5) * g * 1.05; if (S.v[i] >> k & 1) p.circle(x, yy, r); else { p.circle(x - g * 0.75, yy, r); p.circle(x + g * 0.75, yy, r) } } }
  })

  add({ sigil, zodiac, sefirot, metatron, star, moons, iching, runes, seal, eye, kamea, geomancy })
})()
