// Hydra 0pent0cl0se vibes, part 3: single fungi, each one alone on black like a specimen. name(spread, skin, react), see app/build.js.
;(() => {
  'use strict'
  const F = window.__fungal || {}
  if (!F.build) return
  const { model, kit } = F.build
  const { TAU, sub, addv, cross, unit, mix, clamp, step, chance, hash, noise, fbm, sheet, lathe, tube, ball, nets, smin, ell, cap, spline } = kit
  const { cos, sin, PI, abs, hypot, sqrt, pow, floor, max, min } = Math
  const V = {}, range = (n, f) => Array.from({ length: n }, (_, i) => f(i))
  const N = (name, o, f) => { V[name] = model(name, { tilt: -0.10, spin: 0.15, ...o }, f) }
  const sway = (i = 0, k = 0.02) => ({ axis: [1, 0, 0], move: ['sway', 0.8, k, i] })
  // the parts of a mushroom, round the y axis. top: [[radius, height] ...] from the rim to the middle
  const stem = (pts, f) => lathe(pts, 72, 90, { f })
  const dome = (pts, f) => lathe(pts, 120, 60, { f })
  // gills: thin blades under the cap, from the stem (r0, y0) to the rim (r1, y1), hanging `deep`
  const gills = (g, n, r0, y0, r1, y1, deep, o = {}) => range(n, i => {
    const a = i / n * TAU, short = i % 4 === 0 ? 0 : i % 2 === 0 ? 0.25 : 0.5, s0 = short, w = 0.004
    const at = (u, v) => { const k = mix(s0, 1, u), r = mix(r0, r1, k), y = mix(y0, y1, k * k) - deep * sin(PI * min(1, 0.12 + u * 0.95)) * v; return [r, y] }
    const blade = sheet(14, 6, (u, v) => { const x = v * 2 - 1, [r, y] = at(u, 1 - abs(x)), q = w * x; return [cos(a) * r - sin(a) * q, y, sin(a) * r + cos(a) * q] })
    g.add(blade, { al: 0.55, band: i / n, blue: o.blue && i % o.blue === 0 ? 1 : 0 })
  })

  // a ring of skirt, warts on the cap, a cup at the foot
  N('amanita', { skin: 0.02 }, g => {
    g.add(stem([[0, -1.18], [0.22, -1.12], [0.25, -0.95], [0.17, -0.78], [0.13, -0.3], [0.11, 0.3], [0.10, 0.42]]), { al: 0.8, ...sway(), pivot: [0, -1.1, 0] })
    g.add(sheet(90, 24, (u, v) => { const a = u * TAU, r = 0.22 + 0.10 * v + 0.03 * sin(a * 9) * v; return [cos(a) * r, -0.98 + 0.26 * v + 0.05 * sin(a * 5 + 1) * v, sin(a) * r] }), { al: 0.65 })
    g.add(sheet(140, 20, (u, v) => { const a = u * TAU, r = 0.11 + 0.20 * v * v + 0.012 * sin(a * 26) * v; return [cos(a) * r, 0.18 - 0.24 * v + 0.02 * sin(a * 7) * v, sin(a) * r] }), { al: 0.9, ...sway(1) })
    gills(g, 96, 0.11, 0.40, 0.86, 0.22, 0.10)
    const top = [[0.86, 0.22], [0.90, 0.28], [0.80, 0.48], [0.52, 0.68], [0.24, 0.77], [0, 0.79]]
    g.add(dome(top), { al: 0.38, ...sway(0, 0.01), pivot: [0, -1.1, 0] })
    const c = chance(5); range(110, i => { const u = sqrt((i + 0.5) / 110), v = 1 - u * 0.94, q = spline(top, v), a = i * 2.39996, s = 0.030 + 0.035 * c(), P = [cos(a) * q[0], q[1] + 0.006, sin(a) * q[0]]; g.add(ball(s, 12, 8, d => 0.75 + 0.5 * noise(d[0] * 3 + i, d[1] * 3, d[2] * 3)), { p: P, s: [1, 0.6, 1], al: 1, band: i / 110, blue: i % 13 === 4 ? 1 : 0 }) })
  })
  N('morel', { skin: 0.02, tilt: 0.04 }, g => {
    g.add(stem([[0, -1.1], [0.30, -1.06], [0.34, -0.9], [0.25, -0.6], [0.24, -0.2], [0.28, -0.1]], (a, v) => 1 + 0.06 * noise(cos(a) * 3, v * 5, sin(a) * 3)), { al: 0.85 })
    const P = []; range(90, i => { const y = 1 - 2 * (i + 0.5) / 90, r = sqrt(1 - y * y), a = i * 2.39996; P.push([cos(a) * r, y, sin(a) * r]) })
    g.add(ball(1, 300, 220, d => { let m1 = 9, m2 = 9; for (const p of P) { const q = hypot(d[0] - p[0], (d[1] - p[1]) * 0.8, d[2] - p[2]); if (q < m1) { m2 = m1; m1 = q } else if (q < m2) m2 = q } return 1 - 0.20 * step(0.015, 0.10, m2 - m1) + 0.03 * noise(d[0] * 9, d[1] * 9, d[2] * 9) }), { p: [0, 0.42, 0], s: [0.48, 0.78, 0.48], al: 0.55, move: ['pulse', 0.8, 0.03] })
  })
  N('chanterelle', { skin: 0.02, tilt: -0.04 }, g => {
    const lip = a => 1 + 0.16 * sin(a * 3 + 1) + 0.08 * sin(a * 7), hi = a => 0.10 * sin(a * 4) + 0.05 * sin(a * 9 + 2)
    g.add(sheet(220, 80, (u, v) => { const a = u * TAU, k = pow(v, 2.2), r = mix(0.15, 0.95 * lip(a), k) * (v < 0.04 ? v / 0.04 : 1), ridge = 0.016 * pow(abs(sin(a * 34 + 2 * sin(v * 5))), 0.6) * step(0.2, 0.45, v); return [cos(a) * (r + ridge), -1.05 + 1.75 * v + hi(a) * k, sin(a) * (r + ridge)] }), { al: 1.0, ...sway(), pivot: [0, -1, 0] })
    g.add(sheet(220, 40, (u, v) => { const a = u * TAU, r = 0.95 * lip(a) * (1 - v), y = 0.70 + hi(a) * (1 - v) + 0.03 * (1 - v) - 0.42 * pow(v, 1.6); return [cos(a) * r, y, sin(a) * r] }), { al: 0.8, ...sway(), pivot: [0, -1, 0] })
  })
  // the cap melts into drops
  N('inkcap', { skin: 0.02, tilt: -0.02 }, g => {
    g.add(stem([[0, -1.2], [0.12, -1.18], [0.09, -0.7], [0.075, 0.2], [0.06, 0.75]]), { al: 0.9, ...sway(), pivot: [0, -1.2, 0] })
    g.add(sheet(200, 110, (u, v) => { const a = u * TAU, y = 0.92 - 1.35 * v, r = 0.42 * pow(sin(min(1, v * 1.25) * PI * 0.5), 0.6) * (1 - 0.14 * step(0.6, 1, v)) + 0.025 * v * abs(sin(a * 30)) + 0.09 * step(0.82, 1, v), sc = 0.035 * max(0, noise(cos(a) * 7, v * 16, sin(a) * 7) - 0.45); return [cos(a) * (r + sc), y + 0.07 * v * sin(a * 6) + 0.03 * v * sin(a * 17), sin(a) * (r + sc)] }), { al: 0.65, ...sway(0, 0.012), pivot: [0, -1.2, 0] })
    range(26, i => { const a = i / 26 * TAU, l = 0.08 + 0.22 * hash(i, 1, 1), r = 0.47, y = -0.43 + 0.07 * sin(a * 6); g.add(tube([[cos(a) * r, y + 0.05, sin(a) * r], [cos(a) * r, y - l * 0.6, sin(a) * r], [cos(a) * r, y - l, sin(a) * r]], u => 0.010 + 0.016 * u * u, 10, 14), { al: 0.08, blue: i % 6 === 0 ? 1 : 0, band: i / 26 }); if (i % 3 === 0) g.add(ball(0.022, 12, 10), { p: [cos(a) * r, y - l, sin(a) * r], axis: [0, -1, 0], move: ['rise', 0.25, 0.6, hash(i, 2, 1)], al: 0.08, blue: i % 2 }) })
  })
  // a net skirt hanging from a pitted head
  N('stinkhorn', { skin: 0.02, tilt: 0.02 }, g => {
    g.add(ball(0.30, 48, 30, d => 1 + 0.08 * noise(d[0] * 3, d[1] * 3, d[2] * 3)), { p: [0, -1.1, 0], s: [1, 0.8, 1], al: 0.6 })
    g.add(stem([[0, -1.1], [0.15, -1.05], [0.15, 0], [0.11, 0.65], [0.08, 0.7]], (a, v) => 1 - 0.16 * step(0.55, 0.75, noise(cos(a) * 6, v * 22, sin(a) * 6))), { al: 0.9 })
    g.add(sheet(160, 90, (u, v) => { const a = u * TAU, r = 0.24 * sin(PI * (0.12 + 0.76 * v)) * (1 - 0.25 * step(0.4, 0.8, noise(cos(a) * 5, v * 8, sin(a) * 5))); return [cos(a) * r, 0.52 + 0.48 * v, sin(a) * r] }), { al: 0.25, blue: 0 })
    const at = (u, v) => { const a = u * TAU, r = 0.15 + 0.66 * pow(v, 0.75) + 0.04 * sin(a * 5) * v; return [cos(a) * r, 0.52 - 1.35 * v + 0.05 * sin(a * 7) * v, sin(a) * r] }, n = 22, m = 11
    range(m, j => range(n, i => { const off = (j % 2) / 2, A = at((i + off) / n, j / m), B = at((i + off + 0.5) / n, (j + 1) / m), C = at((i + off - 0.5) / n, (j + 1) / m), o = { al: 0.95, pivot: [0, 0.52, 0], axis: [1, 0, 0], move: ['sway', 0.9, 0.035, i / n * TAU], band: j / m, blue: (i * 7 + j * 3) % 41 === 0 ? 1 : 0 }; g.add(g.join([tube([A, B], 0.016, 7, 4), tube([A, C], 0.016, 7, 4), ball(0.021, 8, 6, null)].slice(0, 2)), o) }))
  })
  N('birdsnest', { skin: 0.02, tilt: 0.62 }, g => [[0, 0, 1], [1.05, 0.25, 0.75], [-0.95, 0.45, 0.65], [0.35, 0.95, 0.6], [-0.35, -0.9, 0.55]].forEach(([x, z, s], k) => {
    const y = -0.5 + (s - 1) * 0.55
    g.add(sheet(150, 90, (u, v) => { const a = u * TAU, out = v < 0.55, q = out ? v / 0.55 : (1 - v) / 0.45, r = (0.16 + 0.36 * pow(q, 0.7)) * (out ? 1 : 0.91) * (q < 0.05 && !out ? q / 0.05 : 1) * (out && v < 0.02 ? v / 0.02 : 1), f = (out ? 0.05 : 0.012) * abs(sin(a * 14)) * q + 0.012 * noise(cos(a) * 14, v * 20, sin(a) * 14); return [cos(a) * (r + f), (out ? 0 : 0.10) + (out ? 0.75 : 0.65) * q + 0.02 * sin(a * 5) * q, sin(a) * (r + f)] }), { p: [x, y, z], s, al: 0.6, band: k / 5 })
    range(7, i => { const a = i * 2.4, r = 0.06 + 0.07 * sqrt(i); g.add(ball(0.095, 24, 16), { p: addv([x, y + 0.48 * s, z], [cos(a) * r * s * 1.6, 0.02 * i * s, sin(a) * r * s * 1.3]), s: [s, s * 0.6, s], al: 0.95, axis: [0, 1, 0], move: ['slide', 1.1, 0.02, i], band: i / 7, blue: i === 3 ? 1 : 0 }) })
  }))
  N('earthstar', { skin: 0.02, tilt: 0.45, cam: 3.9 }, g => {
    range(8, i => { const a = i / 8 * TAU, L = 1.1 + 0.15 * hash(i, 1, 1); g.add(sheet(24, 40, (u, v) => { const x = (u - 0.5) * 2, w = 0.42 * pow(1 - v, 0.65) + 0.004, r = 0.25 + L * 0.72 * sin(v * 1.9), y = -0.20 + 0.16 * sin(v * PI) - 0.10 * v + 0.10 * abs(x) * (1 - v) + 0.02 * noise(x * 5, v * 9, i), s = x * w; return [cos(a) * r - sin(a) * s, y, sin(a) * r + cos(a) * s] }), { al: 0.35 + 0.15 * hash(i, 2, 1), pivot: [cos(a) * 0.3, -0.15, sin(a) * 0.3], axis: [-sin(a), 0, cos(a)], move: ['flap', 0.6, 0.03, i * 0.4], band: i / 8 }) })
    g.add(sheet(130, 90, (u, v) => { const a = u * TAU, b = (v - 0.5) * PI, r = 0.44 * cos(b) * (1 + 0.03 * noise(cos(a) * 6, b * 4, sin(a) * 6)), k = step(0.90, 0.99, v); return [cos(a) * r * (1 + k * 0.1 * sin(a * 10)), 0.18 + 0.40 * sin(b) + 0.16 * k, sin(a) * r * (1 + k * 0.1 * sin(a * 10))] }), { al: 0.9, move: ['pulse', 0.9, 0.05] })
    range(46, i => g.add(ball(0.014, 8, 6), { p: [0, 0.75, 0], pivot: [0, 0.75, 0], axis: unit([hash(i, 1, 1) - 0.5, 1.2, hash(i, 2, 1) - 0.5]), move: ['rise', 0.14 + 0.1 * hash(i, 4, 1), 0.9, hash(i, 3, 1)], al: 1, blue: i % 4 === 0 ? 1 : 0, band: i / 46 }))
  })
  N('enoki', { skin: 0.02, tilt: 0.04 }, g => range(64, i => {
    const a = i * 2.39996, q = sqrt(i / 64), h = 1.5 + 0.5 * hash(i, 1, 1) - 0.4 * q, R = 0.24 * q, o = { pivot: [0, -1.1, 0], axis: [cos(a), 0, sin(a)], move: ['sway', 0.9, 0.02, i], band: i / 64 }
    const P = [[cos(a) * R, -1.1, sin(a) * R], [cos(a) * R * 1.4, -1.1 + h * 0.4, sin(a) * R * 1.4], [cos(a) * R * 2.6 + 0.08 * (hash(i, 3, 1) - 0.5), -1.1 + h * 0.8, sin(a) * R * 2.6], [cos(a) * R * 3.6, -1.1 + h, sin(a) * R * 3.6]]
    g.add(tube(P, 0.022, 9, 30), { al: 0.85, ...o }); g.add(lathe([[0, -0.01], [0.05, -0.01], [0.085, 0.0], [0.075, 0.05], [0.04, 0.085], [0, 0.092]], 24, 18), { p: P[3], s: 0.8 + 0.5 * hash(i, 5, 1), al: 1, blue: i % 11 === 3 ? 1 : 0, ...o })
  }))
  // shelves one above the other, fan shaped, gills below
  N('oyster', { skin: 0.02, tilt: -0.22, spin: -0.5 }, g => range(8, k => {
    const s = 0.60 + 0.35 * hash(k, 1, 1), turn = (hash(k, 2, 1) - 0.5) * 1.7, p = [0.42 * sin(k * 2.2), -0.75 + k * 0.21, 0.15 * cos(k * 2.2)], at = (u, v) => { const b = (u - 0.5) * 2.5, r = v * (1 + 0.07 * sin(b * 5 + k) * v), x = sin(b) * r, z = -cos(b) * r * 0.95; return [x, 0.16 * v * v - 0.14 * v * v * v * v + 0.03 * sin(b * 6 + k) * v * v, z] }
    const o = { p, r: [0.12, turn, 0], s, pivot: p, axis: [1, 0, 0], move: ['flap', 0.7, 0.03, k], band: k / 8 }
    g.add(sheet(90, 40, at), { al: 1, ...o })
    g.add(sheet(240, 30, (u, v) => { const q = at(u, v * 0.985), d = 0.045 * abs(sin(u * 95)) * sin(PI * min(1, v * 0.96 + 0.03)); return [q[0], q[1] - 0.03 - d - 0.12 * (1 - v) * (1 - v), q[2]] }), { al: 0.95, blue: k === 5 ? 1 : 0, ...o })
  }))
  N('lionsmane', { skin: 0.02, tilt: 0.04 }, g => {
    g.add(ball(0.55, 60, 40, d => 1 + 0.12 * noise(d[0] * 3, d[1] * 3, d[2] * 3)), { p: [0, 0.35, 0], al: 0.7 })
    range(460, i => { const y = 1 - 1.55 * (i + 0.5) / 460, r = sqrt(max(0, 1 - y * y)), a = i * 2.39996, d = [cos(a) * r, y, sin(a) * r], A = [d[0] * 0.5, 0.35 + d[1] * 0.5, d[2] * 0.5], l = 0.55 + 0.4 * hash(i, 1, 1) + 0.2 * (1 - y), out = 0.18 + 0.14 * max(0, y); g.add(tube([A, [A[0] + d[0] * out, A[1] + d[1] * out * 0.6 - 0.02, A[2] + d[2] * out], [A[0] + d[0] * (out + 0.05), A[1] - l * 0.45, A[2] + d[2] * (out + 0.05)], [A[0] + d[0] * out, A[1] - l, A[2] + d[2] * out]], u => 0.026 * (1 - u * 0.85), 6, 14), { al: 0.9, pivot: A, axis: [cos(a * 3), 0, sin(a * 3)], move: ['sway', 1, 0.05, i * 0.1], band: hash(i, 2, 1), blue: i % 37 === 5 ? 1 : 0 }) })
  })
  // a clubbed stalk growing out of a caterpillar
  N('cordyceps', { skin: 0.02, tilt: 0.06, spin: -0.8 }, g => {
    const body = u => [(u - 0.5) * 2.1, -0.78 + 0.10 * sin(u * PI), 0.10 * sin(u * 5)]
    range(13, i => { const u = (i + 0.5) / 13, r = 0.19 * pow(sin(PI * (0.10 + 0.82 * u)), 0.5); g.add(ball(1, 36, 24, d => 1 + 0.03 * sin(d[0] * 14)), { p: body(u), s: [0.11, r, r], al: 0.4, axis: [0, 1, 0], move: ['slide', 1.3, 0.012, i * 0.6], band: u }); if (i > 1 && i < 11) for (const s of [-1, 1]) g.add(tube([addv(body(u), [0, -0.10, s * 0.10]), addv(body(u), [0.01, -0.24, s * 0.17])], x => 0.03 * (1 - x * 0.8), 8, 6), { al: 0.3 }) })
    for (const s of [-1, 1]) g.add(ball(0.035, 14, 10), { p: addv(body(0.98), [0.03, 0.06, s * 0.09]), al: 0.05 })
    ;[[0.93, 1.75, 0.35], [0.86, 1.15, -0.25], [0.6, 0.75, 0.2], [0.4, 0.6, -0.15], [0.75, 0.9, 0.1]].forEach(([u, h, lean], k) => { const A = body(u), P = [A, addv(A, [lean * 0.2, h * 0.35, 0.06 * k]), addv(A, [lean * 0.5, h * 0.7, -0.05 * k]), addv(A, [lean, h, 0.04])]; g.add(tube(P, x => 0.04 + 0.045 * step(0.55, 0.75, x) - 0.07 * step(0.9, 1, x), 24, 90), { al: 0.8, pivot: A, axis: [0, 0, 1], move: ['sway', 0.8, 0.03, k] }); range(120, i => { const x = 0.62 + 0.34 * (i / 120), q = spline(P, x), a = i * 2.39996, r = 0.083 * (1 - 0.6 * step(0.9, 1, x)); g.add(ball(0.013, 7, 5), { p: addv(q, [cos(a) * r, 0, sin(a) * r]), pivot: A, axis: [0, 0, 1], move: ['sway', 0.8, 0.03, k], al: 1, blue: i % 7 === 0 ? 1 : 0, band: i / 120 }) }) })
  })
  // a thick foot, a round cap, pores below
  N('boletus', { skin: 0.02 }, g => {
    g.add(stem([[0, -1.05], [0.36, -1.0], [0.46, -0.72], [0.38, -0.25], [0.27, 0.12], [0.26, 0.2]], (a, v) => 1 + 0.02 * pow(abs(sin(a * 17 + 4 * sin(v * 14))), 8)), { al: 0.85 })
    g.add(dome([[0.95, 0.30], [0.98, 0.38], [0.86, 0.62], [0.55, 0.82], [0.22, 0.89], [0, 0.90]], (a, v) => 1 + 0.025 * noise(cos(a) * 3, v * 3, sin(a) * 3)), { al: 0.35, move: ['pulse', 0.7, 0.015], pivot: [0, 0.3, 0] })
    g.add(lathe([[0.95, 0.31], [0.82, 0.20], [0.5, 0.17], [0.26, 0.20]], 100, 30), { al: 0.5 })
    range(620, i => { const q = sqrt(0.09 + 0.91 * (i + 0.5) / 620), a = i * 2.39996, r = q * 0.90, y = 0.165 + 0.10 * pow(q, 5); g.add(lathe([[0.013, 0.03], [0.018, 0], [0.012, -0.004], [0.009, 0.03]], 8, 5), { p: [cos(a) * r, y, sin(a) * r], al: 0.8, band: q, blue: i % 53 === 7 ? 1 : 0 }) })
  })
  N('parasol', { skin: 0.02 }, g => {
    g.add(stem([[0, -1.35], [0.13, -1.32], [0.14, -1.22], [0.065, -1.05], [0.055, 0], [0.06, 0.48]], (a, v) => 1 + 0.10 * step(0.5, 0.7, noise(cos(a) * 3, v * 34, sin(a) * 3))), { al: 0.6, ...sway(), pivot: [0, -1.3, 0] })
    g.add(sheet(80, 16, (u, v) => { const a = u * TAU, b = v * TAU, r = 0.11 + 0.05 * cos(b); return [cos(a) * r, 0.05 + 0.03 * sin(b), sin(a) * r] }), { al: 0.9, axis: [0, 1, 0], move: ['slide', 0.6, 0.03, 0] })
    gills(g, 120, 0.07, 0.48, 1.06, 0.30, 0.09, { blue: 24 })
    const top = [[1.08, 0.28], [1.09, 0.32], [0.82, 0.46], [0.45, 0.56], [0.18, 0.60], [0.10, 0.68], [0, 0.70]]
    g.add(dome(top), { al: 0.6, ...sway(0, 0.01), pivot: [0, -1.3, 0] })
    range(190, i => { const u = sqrt((i + 4) / 194), q = spline(top, 1 - u * 0.86), a = i * 2.39996, s = 0.035 + 0.03 * hash(i, 1, 1); g.add(sheet(8, 6, (x, y) => { const X = (x - 0.5) * 2, Y = y; return [X * s * (1 - Y * 0.6), 0.015 + 0.05 * Y * Y, (Y - 0.3) * s * 1.6] }), { p: [cos(a) * q[0], q[1], sin(a) * q[0]], r: [0, PI / 2 - a, 0], al: 0.3, band: u }) })
  })
  // red arms opening like fingers
  N('clathrus', { skin: 0.02, tilt: 0.16 }, g => {
    g.add(ball(0.36, 60, 40, d => 1 + 0.10 * noise(d[0] * 4, d[1] * 4, d[2] * 4)), { p: [0, -0.95, 0], s: [1, 0.75, 1], al: 0.6 })
    range(7, i => { const a = i / 7 * TAU, P = [[cos(a) * 0.12, -0.9, sin(a) * 0.12], [cos(a) * 0.22, -0.35, sin(a) * 0.22], [cos(a) * 0.62, 0.35, sin(a) * 0.62], [cos(a) * 1.05, 0.55, sin(a) * 1.05], [cos(a) * 1.30, 0.20, sin(a) * 1.30]], o = { pivot: [0, -0.8, 0], axis: [-sin(a), 0, cos(a)], move: ['flap', 0.7, 0.06, i * 0.5], band: i / 7 }; g.add(tube(P, u => (0.12 * (1 - u * 0.75)) * (1 + 0.10 * noise(u * 24, i, 2)), 24, 110), { al: 0.75, ...o }); range(26, k => { const u = 0.28 + k * 0.026, q = spline(P, u), w = 0.12 * (1 - u * 0.75); g.add(ball(1, 12, 8), { p: addv(q, [cos(a * 3 + k) * 0.03, w * 0.85, sin(a * 3 + k) * 0.03]), s: w * (0.25 + 0.3 * hash(k, i, 1)), al: 0.08, blue: k % 9 === 4 ? 1 : 0, ...o }) }) })
  })
  // soft folded ears
  N('jellyear', { skin: 0.02, tilt: 0.04, spin: -0.5 }, g => range(5, k => {
    const p = [[0, 0.1, 0], [0.85, -0.45, 0.25], [-0.85, -0.35, 0.2], [0.55, 0.75, 0.35], [-0.6, 0.75, 0.3]][k], s = [1, 0.7, 0.72, 0.55, 0.5][k]
    const f = (u, v, d) => { const a = u * TAU, r = v * (0.78 + 0.10 * sin(a + 0.6) + 0.06 * sin(a * 3 + k)), z = -0.42 * (1 - pow(v, 1.5)) * -1 - 0.15 * sin(a * 2 + 1) * v * v + 0.07 * sin(a * 5 + v * 3 + k) * v + 0.05 * sin(a * 2 + v * 11) * v * (1 - v); return [cos(a) * r, sin(a) * r * 1.15, z + d] }
    const o = { p, s, r: [0, (k - 2) * 0.2, k * 0.5], pivot: p, axis: [0, 0, 1], move: ['pulse', 0.8, 0.04, k], band: k / 5 }
    g.add(sheet(160, 60, (u, v) => f(u, v, 0)), { al: 0.5, ...o }); g.add(sheet(160, 60, (u, v) => f(u, v, 0.05 * (1 - v * v * v))), { al: 0.8, ...o })
    g.add(tube(range(40, i => f(i / 39, 1, 0)), 0.022, 8, 150), { al: 0.9, blue: k === 3 ? 1 : 0, ...o })
  }))
  // a truffle cut in half: warts outside, veins inside
  N('truffle', { skin: 0.02, tilt: 0.04, spin: -0.5 }, g => {
    const R = d => 0.86 + 0.14 * fbm(d[0] * 1.3 + 4, d[1] * 1.3, d[2] * 1.3)
    const wart = d => R(d) + 0.07 * pow(abs(noise(d[0] * 9, d[1] * 9, d[2] * 9) - 0.5) * 2, 0.7)
    const half = (s, x, turn) => {
      const o = { p: [x, 0, 0], r: [0, turn, 0], pivot: [x, 0, 0], axis: [0, 1, 0], move: ['flap', 0.6, 0.05, s] }
      g.add(sheet(200, 110, (u, v) => { const a = u * TAU, b = v * PI / 2, d = [cos(a) * sin(b), sin(a) * sin(b), cos(b)], q = wart(d); return d.map(t => t * q) }), { al: 0.5, ...o })
      g.add(sheet(260, 130, (u, v) => { const a = u * TAU, d = [cos(a), sin(a), 0], q = wart(d) * v, X = d[0] * q, Y = d[1] * q, w = X * 3 + 1.4 * noise(X * 3, Y * 3, s), n = abs(noise(w * 1.7, Y * 5 + 2 * noise(X * 4, Y * 4, 9), s + 3) - 0.5); return [X, Y, -0.035 * step(0.05, 0.0, n) * (v < 0.97 ? 1 : 0)] }), { al: 0.45, ...o })
      range(26, i => { let x = (hash(i, 1, s) - 0.5) * 1.3, y = (hash(i, 2, s) - 0.5) * 1.3, t = hash(i, 3, s) * TAU; const P = []; for (let k = 0; k < 14; k++) { if (hypot(x, y) > 0.78) break; P.push([x, y, -0.02]); t += (noise(x * 4, y * 4, i) - 0.5) * 1.3; x += cos(t) * 0.07; y += sin(t) * 0.07 } if (P.length > 3) g.add(tube(P, u => 0.014 * sin(PI * (0.1 + 0.85 * u)), 7, P.length * 5), { al: 1, blue: i % 8 === 2 ? 1 : 0, band: i / 26, ...o }) })
    }
    half(0, -0.92, 0.25); half(1, 0.92, -0.25)
  })
  F.diagramKit.add(V)
})()
