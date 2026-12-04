// Hydra 0pent0cl0se worlds: full-screen places, living systems and swarms. name(a, b, react), all 0..1.
;(() => {
  'use strict'
  const F = window.__fungal || {}, M = F.matter, K = F.diagramKit
  if (!M || !K) { console.warn('worlds.js needs matter.js'); return }
  const { regl, make, shaderCmd, cmd, COMMON, uniforms } = M, names = {}
  const quad = regl.buffer([-1, -1, 3, -1, -1, 3]), VQ = 'precision highp float; attribute vec2 q; void main() { gl_Position = vec4(q, 0.0, 1.0); }'
  const look = (name, def, head, code) => { names[name] = make(name, L => { L.def = def; return shaderCmd(L, head, code) }) }
  const N2 = 'float n2(vec3 p) { return 0.62 * n3(p) + 0.38 * n3(p * 2.3 + 4.0); }\n'

  // ---------- places ----------
  // cave(crystals, speed, react)
  look('cave', [0.6, 0.3, 0.5], N2 + `
  float gl0;
  vec2 way(float z) { return vec2(sin(z * 0.31) * 0.9 + sin(z * 0.13), cos(z * 0.27) * 0.5); }
  float hexa(vec2 p) { p = abs(p); return max(p.x * 0.866 + p.y * 0.5, p.y); }
  float gems(vec3 w) {
    float d = 9.0;
    for (int s = 0; s < 2; s++) {
      float S = float(s), an = atan(w.y, w.x) / 6.28318 + S * 0.07, k = 7.0, ia = floor(an * k), iz = floor(w.z / 0.8 + S * 0.5), r0 = h2(vec2(mod(ia, k) + S * 9.0, iz));
      if (r0 < a * 0.95 + 0.05) {
        float ca = ((ia + 0.5) / k - S * 0.07) * 6.28318; vec2 dr = vec2(cos(ca), sin(ca)); float len = 0.35 + 0.75 * h2(vec2(ia, iz + 4.0)) + 0.5 * band(r0);
        vec3 o = vec3(1.45 - dot(w.xy, dr), dot(w.xy, vec2(-dr.y, dr.x)), (fract(w.z / 0.8 + S * 0.5) - 0.5) * 0.8);
        o.y += (r0 - 0.5) * 0.7 * o.x; o.z += (h2(vec2(ia, iz + 8.0)) - 0.5) * 0.6 * o.x;
        float th = (0.06 + 0.10 * h2(vec2(iz, ia))) * min(1.0, (len - o.x) * 4.0), g = max(hexa(o.yz) - max(th, 0.0), o.x - len) * 0.7;
        if (g < d) { d = g; gl0 = r0; } } }
    return d; }
  float rock(vec3 q) { return (1.55 - length(q.xy) - (n2(q * 1.3) - 0.5) * 1.1 - (n3(q * 5.0) - 0.5) * 0.12) * 0.6; }
  float map(vec3 p) { vec3 q = p; q.xy -= way(p.z); return min(rock(q), gems(q)); }`, `
  float T = t * (0.15 + b * 1.6); vec3 ro = vec3(way(T), T), ta = vec3(way(T + 1.6), T + 1.6), w = normalize(ta - ro), u = normalize(cross(w, vec3(sin(T * 0.1) * 0.3, 1.0, 0.0))), vv = cross(u, w), rd = normalize(p.x * u + p.y * vv + 0.75 * w);
  float d = 0.05, h = 1.0; for (int i = 0; i < 80; i++) { h = map(ro + rd * d); if (h < 0.002 * d || d > 12.0) break; d += h; }
  vec3 P = ro + rd * d, q = P; q.xy -= way(P.z); float gm = gems(q), isG = step(gm, rock(q)), id = gl0; vec2 e = vec2(0.004, 0.0); vec3 n = normalize(vec3(map(P + e.xyy) - map(P - e.xyy), map(P + e.yxy) - map(P - e.yxy), map(P + e.yyx) - map(P - e.yyx)));
  vec3 l = normalize(ro + w * 0.8 - P + u * 0.3); float df = max(0.0, dot(n, l)), rim = pow(1.0 - max(0.0, dot(n, -rd)), 3.0), sp = pow(max(0.0, dot(reflect(-l, n), -rd)), 30.0), fg = exp(-d * 0.30);
  float st = (0.12 + 0.8 * df) * (0.35 + 0.6 * n2(q * 7.0)); vec3 rf = reflect(rd, n); float cr = 0.12 + 0.45 * df + 0.8 * smoothstep(0.45, 0.75, n2(rf * 2.5 + q)) + rim + sp * 1.5 + band(id) * 0.7;
  c = GREY * mix(st + rim * 0.15, cr, isG) * fg * 1.35; c = mix(c, BLUE * (0.4 + cr) * fg * 1.6, isG * step(0.72, fract(id * 7.3)) * (0.75 + hit * 0.25)); c += GREY * 0.05 * (1.0 - fg);`)

  // archive(open, speed, react): drawers without end
  look('archive', [0.4, 0.3, 0.5], N2 + `
  vec2 cell; float bx3(vec3 q, vec3 s) { vec3 d = abs(q) - s; return length(max(d, 0.0)) + min(max(d.x, max(d.y, d.z)), 0.0); }
  float outp(vec2 c) { float r = h2(c); return 0.015 + step(1.0 - a * 0.8, r) * (0.08 + 0.30 * (0.5 + 0.5 * sin(t * (0.3 + r) + r * 40.0))) + band(h2(c + 5.0)) * 0.22 + hit * 0.28 * step(0.88, h2(c + floor(t * 0.5))); }
  float map(vec3 p) {
    float sd = sign(p.x), d = 1.25 - abs(p.x); vec2 g = vec2(0.46, 0.30), gq = vec2(p.z, p.y) / g, c0 = floor(gq), nb = sign(fract(gq) - 0.5);
    for (int k = 0; k < 4; k++) {
      vec2 cc = c0 + nb * vec2(mod(float(k), 2.0), floor(float(k) * 0.5)), id = cc + vec2(0.0, sd * 40.0), f0 = (gq - cc - 0.5) * g; float o = outp(id), x = 1.25 - abs(p.x);
      d = min(d, bx3(vec3(x - o * 0.5, f0.y, f0.x), vec3(o * 0.5 + 0.02, 0.132, 0.212)) - 0.004);
      d = min(d, bx3(vec3(x - o - 0.05, f0.y + 0.055, f0.x), vec3(0.012, 0.012, 0.07)) - 0.006); }
    cell = c0 + vec2(0.0, sd * 40.0);
    return min(d, min(p.y + 1.05, 1.65 - p.y)); }`, `
  float T = t * (0.15 + b * 1.8); vec3 ro = vec3(0.12 * sin(T * 0.2), 0.12 + 0.05 * sin(T * 0.17), T), rd = normalize(vec3(p.x, p.y, 0.72)); rd.xz = rot(0.10 * sin(T * 0.13)) * rd.xz;
  float d = 0.05, h = 1.0; for (int i = 0; i < 90; i++) { h = map(ro + rd * d); if (h < 0.0015 || d > 16.0) break; d += h * 0.9; }
  vec3 P = ro + rd * d; map(P); vec2 id = cell; vec2 e = vec2(0.003, 0.0); vec3 n = normalize(vec3(map(P + e.xyy) - map(P - e.xyy), map(P + e.yxy) - map(P - e.yxy), map(P + e.yyx) - map(P - e.yyx)));
  float lz = abs(fract(P.z / 2.4) - 0.5) * 2.4, fg = exp(-d * 0.17); vec3 l = normalize(vec3(-P.x * 0.6, 1.55 - P.y, (floor(P.z / 2.4) + 0.5) * 2.4 - P.z)); float df = max(0.0, dot(n, l)) / (0.5 + 0.35 * lz * lz);
  vec2 f0 = (fract(vec2(P.z / 0.46, P.y / 0.30)) - 0.5) * vec2(0.46, 0.30); float wall = step(0.5, abs(n.x)) * step(P.y, 1.6) * step(-1.02, P.y), pl = wall * step(abs(f0.y - 0.04), 0.038) * step(abs(f0.x), 0.11), tx = step(0.45, h2(floor(vec2(f0.x * 160.0, 1.0)) + id)) * step(abs(abs(f0.y - 0.04) - 0.014), 0.007) * step(abs(f0.x), 0.09);
  float al = mix(0.34 + 0.22 * h2(id + 2.0), 1.0 - 0.8 * tx, pl), fl = step(0.5, n.y) * step(P.y, -1.0); al = mix(al, 0.10, fl); float lamp = step(1.6, P.y) * step(abs(P.x), 0.22) * step(lz, 0.7);
  float en = band(h2(id + 5.0)); c = GREY * (al * (0.14 + 0.95 * df + en * 0.35 * wall)) * fg; c += fl * GREY * 0.35 * smoothstep(0.45, 0.10, abs(P.x)) * smoothstep(0.7, 0.2, lz) * fg; c = mix(c, GREY * (1.1 + hit * 0.3) * fg, lamp); c = mix(c, BLUE * (0.5 + df) * fg * 1.6, pl * (1.0 - tx) * step(0.93, h2(id + 11.0)));`)

  // flood(waves, speed, react): black metal that rises with the bass
  look('flood', [0.4, 0.4, 0.5], N2 + `
  float T0;
  float sea(vec2 x) { float w = 0.0, k = 1.0; vec2 q = x * (0.5 + a * 1.2); for (int i = 0; i < 4; i++) { float n = n3(vec3(q + 3.0 * w, T0 * 0.5 + float(i) * 3.0)); w += (n - 0.5) * k; q = rot(0.7) * q * 1.9; k *= 0.42; } return w * 0.75 + push * 0.09 * sin(length(x - vec2(0.0, 5.0)) * 3.0 - T0 * 5.0); }
  float env(vec3 r) { float y = r.y, v = 0.0; for (int i = 0; i < 3; i++) { float k = float(i), x = r.x / max(0.15, abs(r.z)) - (k - 1.0) * 0.62 + 0.2 * sin(T0 * 0.15 + k * 2.0); v += (0.5 + band((k + 0.5) / 3.0)) * smoothstep(0.10, 0.0, abs(x)) * smoothstep(0.0, 0.3, y); } return v + 0.5 * smoothstep(0.05, 0.0, abs(y - 0.55)) + 0.25 * smoothstep(0.25, 0.9, y); }`, `
  T0 = t * (0.15 + b); vec3 ro = vec3(0.4 * sin(T0 * 0.1), 0.95 - push * 0.3, 0.0), rd = normalize(vec3(p.x, p.y - 0.18, 0.95)); vec3 sky = GREY * (env(rd) * 0.75 + 0.03);
  float d = 0.1, hi = 0.0; for (int i = 0; i < 90; i++) { vec3 q = ro + rd * d; hi = q.y - sea(q.xz); if (hi < 0.004 || d > 26.0) break; d += max(0.02, hi * 0.55); }
  if (d > 26.0) c = sky; else {
    vec3 P = ro + rd * d; float e = 0.006 + d * 0.0025; vec3 n = normalize(vec3(sea(P.xz - vec2(e, 0.0)) - sea(P.xz + vec2(e, 0.0)), 2.0 * e, sea(P.xz - vec2(0.0, e)) - sea(P.xz + vec2(0.0, e)))), r = reflect(rd, n);
    float fr = 0.12 + 0.88 * pow(1.0 - max(0.0, dot(n, -rd)), 3.0), ev = env(r), fg = exp(-d * 0.07); c = mix(sky, GREY * (ev * (0.60 + fr) * 1.3 + fr * 0.22 + 0.02), fg);
    c = mix(c, BLUE * (0.25 + ev * 1.3) * fg, clamp(smoothstep(0.15, 0.9, ev) * smoothstep(0.1, 0.6, hit) * step(0.5, n3(vec3(P.xz * 0.7, floor(T0)))) + 0.55 * smoothstep(0.05, 0.0, abs(n3(vec3(P.xz * 0.35, T0 * 0.1)) - 0.5)) * ev, 0.0, 1.0)); }`)

  // cells(size, speed, react): a flight inside living tissue
  look('cells', [0.4, 0.35, 0.5], N2, `
  float T = t * (0.1 + b * 0.9), S = 0.8 + a * 1.6; vec3 ro = vec3(0.5 * sin(T * 0.3), 0.4 * cos(T * 0.23), T) * S, rd = normalize(vec3(p, 0.8)); rd.xy = rot(T * 0.06) * rd.xy; rd.xz = rot(0.25 * sin(T * 0.11)) * rd.xz;
  vec3 ip = floor(ro), st = sign(rd), iv = 1.0 / (abs(rd) + 0.0001), sd = (st * (ip - ro) + 0.5 + 0.5 * st) * iv; float tr = 1.0, ac = 0.0, bl = 0.0;
  for (int i = 0; i < 30; i++) {
    float r1 = h3(ip + 3.7), e = band(r1), R = 0.40 + 0.09 * h3(ip + 9.1) + 0.02 * sin(t * 1.3 + r1 * 40.0) + e * 0.03; vec3 ce = ip + 0.5 + (0.5 - R) * 0.8 * vec3(sin(r1 * 40.0 + t * 0.3), cos(r1 * 57.0 + t * 0.25), sin(r1 * 91.0)), oc = ro - ce; float B2 = dot(oc, rd), C2 = dot(oc, oc), D2 = B2 * B2 - C2 + R * R;
    if (D2 > 0.0 && r1 > 0.12) {
      float sq = sqrt(D2), tn = -B2 - sq; if (tn > 0.05) {
        vec3 P = ro + rd * tn, n = (P - ce) / R; float wob = n2(P * 7.0 + t * 0.15), fr = pow(1.0 - max(0.0, dot(n, -rd)), 2.4), fg = exp(-tn * 0.16), sp = pow(max(0.0, dot(reflect(rd, n), normalize(vec3(0.5, 0.7, -0.5)))), 40.0);
        float rn = R * (0.34 + 0.22 * e), dn = B2 * B2 - C2 + rn * rn, nu = 0.0; if (dn > 0.0) { vec3 Q = ro + rd * (-B2 - sqrt(dn)), m = (Q - ce) / rn; nu = (0.30 + 0.70 * max(0.0, dot(m, normalize(vec3(0.5, 0.7, -0.5))))) * (0.55 + 0.6 * n3(Q * 26.0)); }
        float gr = step(0.60, n3(P * 30.0)) * 0.10 * (1.0 - fr); ac += tr * fg * (fr * 0.85 + sp * 0.8 + 0.05 * wob + gr + nu * 0.7 + e * 0.10); bl += tr * fg * nu * max(step(0.78, r1), step(0.55, r1) * hit); tr *= 1.0 - 0.28 - 0.45 * fr - 0.6 * step(0.01, nu); } }
    if (tr < 0.02) break; vec3 mk = step(sd.xyz, sd.yzx) * step(sd.xyz, sd.zxy); sd += mk * iv; ip += mk * st; }
  c = GREY * ac * (1.0 - min(1.0, bl * 1.4)) * (1.0 + push * 0.2) + BLUE * bl * 1.5;`)

  // ---------- living systems: numbers kept in pictures, 16 bits each ----------
  const PACK = `uniform sampler2D A, B; uniform vec2 px;
  vec2 e16(float x) { x = floor(clamp(x, 0.0, 1.0) * 65535.0 + 0.5); float hi = floor(x / 256.0); return vec2(hi, x - hi * 256.0) / 255.0; }
  float d16(vec2 v) { v = floor(v * 255.0 + 0.5); return (v.x * 256.0 + v.y) / 65535.0; }
  vec2 rd(sampler2D s, vec2 u) { vec4 c = texture2D(s, u); return vec2(d16(c.rg), d16(c.ba)); }
  vec4 wr(vec2 v) { return vec4(e16(v.x), e16(v.y)); }
  vec2 lin(sampler2D s, vec2 u) { vec2 q = u / px - 0.5, i = floor(q), w = q - i; i = (i + 0.5) * px; return mix(mix(rd(s, i), rd(s, i + vec2(px.x, 0.0)), w.x), mix(rd(s, i + vec2(0.0, px.y)), rd(s, i + px), w.x), w.y); }
  `
  const pic = (w, h, smooth, wrap = 'clamp') => regl.framebuffer({ color: regl.texture({ width: w, height: h, min: smooth ? 'linear' : 'nearest', mag: smooth ? 'linear' : 'nearest', wrap }), depthStencil: false })
  const pass = (L, size, head, code) => cmd({ frag: COMMON + PACK + head + '\nvoid main() { vec2 u = gl_FragCoord.xy * px, p = (u - 0.5) * vec2(px.y / px.x, 1.0);\n' + code + '\n}', vert: VQ, attributes: { q: quad }, count: 3, depth: { enable: false }, framebuffer: regl.prop('to'), uniforms: Object.assign(uniforms(L), { A: regl.prop('A'), B: regl.prop('B'), first: regl.prop('first'), px: [1 / size[0], 1 / size[1]] }) })
  // the memory is given back while the look rests
  function sim (name, def, W, H, pics, run, show) {
    names[name] = make(name, L => {
      L.def = def
      let buf = null, fresh = true
      const R = run(L, [W, H]), ask = () => { if (!buf) { buf = pics.map(([w, h, s, wrap]) => [pic(w, h, s, wrap), pic(w, h, s, wrap)]); fresh = true } }
      L.load = ask
      L.free = () => { if (buf) buf.forEach(b => b.forEach(x => x.destroy())); buf = null }
      L.extra = { A: () => buf[0][0], B: () => buf[0][0], D: () => buf[buf.length - 1][0], px: () => [1 / W, 1 / H] }
      const draw = show(L), flip = i => buf[i].reverse()
      return () => { ask(); if (R(buf, flip, fresh) === false) return; fresh = false; draw() }
    })
  }
  // coraline(pattern, speed, react): a chemical pattern that never stops growing
  sim('coraline', [0.4, 0.5, 0.5], 480, 270, [[480, 270]], (L, size) => {
    const step = pass(L, size, 'uniform float first;', `
    vec2 c0 = rd(A, u), s = -c0; vec2 X = vec2(px.x, 0.0), Y = vec2(0.0, px.y);
    s += 0.2 * (rd(A, u + X) + rd(A, u - X) + rd(A, u + Y) + rd(A, u - Y)) + 0.05 * (rd(A, u + X + Y) + rd(A, u - X + Y) + rd(A, u + X - Y) + rd(A, u - X - Y));
    float z = n3(vec3(p * 2.0, t * 0.04)), x = clamp(a + (z - 0.5) * 0.5, 0.0, 1.0), fd = mix(0.030, 0.054, x) * (1.0 + 0.08 * band(abs(p.x) * 1.1)), kl = mix(0.0575, 0.0625, x);
    float r = c0.x * c0.y * c0.y; vec2 v = vec2(c0.x + s.x - r + fd * (1.0 - c0.x), c0.y + 0.5 * s.y + r - (kl + fd) * c0.y);
    vec2 o = vec2(sin(floor(t * 2.0) * 7.3) * 0.75, cos(floor(t * 2.0) * 4.1) * 0.42); v.y = max(v.y, 0.8 * step(0.2, hit) * step(length(p - o), 0.035));
    v = mix(v, vec2(1.0, 0.0), 0.06 * step(length(p - vec2(sin(t * 0.07) * 0.8, cos(t * 0.11) * 0.4)), 0.06 + 0.06 * push));
    if (first > 0.5) { v = vec2(1.0, 0.0); if (n3(vec3(p * 14.0, 3.0)) > 0.66) v = vec2(0.5, 0.35); }
    gl_FragColor = wr(v);`)
    return (buf, flip, fresh) => { const n = fresh ? 500 : 4 + Math.round(L.b * 14); for (let i = 0; i < n; i++) { if (step({ A: buf[0][0], B: buf[0][0], to: buf[0][1], first: fresh && i === 0 ? 1 : 0 }) === false) return false; flip(0) } }
  }, L => shaderCmd(L, PACK, `vec2 u = gl_FragCoord.xy / res, e = px * 1.3; vec2 v = lin(A, u), g = vec2(lin(A, u + vec2(e.x, 0.0)).y - lin(A, u - vec2(e.x, 0.0)).y, lin(A, u + vec2(0.0, e.y)).y - lin(A, u - vec2(0.0, e.y)).y); vec3 n = normalize(vec3(-g * 7.0, 1.0)), l = normalize(vec3(0.6, 0.7, 0.5));
  float h = smoothstep(0.08, 0.34, v.y), df = max(0.0, dot(n, l)), sp = pow(max(0.0, reflect(-l, n).z), 22.0); c = GREY * (h * (0.12 + 0.75 * df) + sp * 0.7 * h + 0.02) * (0.9 + 0.6 * band(abs(p.x)));
  c = mix(c, BLUE * (0.5 + df), smoothstep(0.62, 0.80, n3(vec3(p * 1.6, t * 0.06))) * h * (0.75 + hit * 0.25));`))

  // fluid(swirl, ink, react): smoke and ink pushed by the kick
  sim('fluid', [0.5, 0.5, 0.5], 256, 144, [[256, 144], [256, 144], [640, 360, true]], (L, size) => {
    const V = 'uniform float first; vec2 ve(vec2 v) { return (v - 0.5) * 8.0; } vec2 en(vec2 v) { return v / 8.0 + 0.5; }'
    const at = 'float k = float(i), q = t * (0.35 + 0.1 * k) + k * 2.1; vec2 o = vec2(sin(q) * 0.62, sin(q * 1.3 + k) * 0.33);', as = 'vec2(px.x / px.y, 1.0)'
    const adv = pass(L, size, V, `vec2 v = ve(lin(A, u)), w = ve(lin(A, u - v * 0.011 * ${as})), X = vec2(px.x, 0.0), Y = vec2(0.0, px.y), fo = vec2(0.0);
    for (int i = 0; i < 3; i++) { ${at} float g = exp(-dot(p - o, p - o) * 160.0); fo += g * (vec2(cos(q * 1.7 + k), sin(q * 2.1)) * (1.0 + 2.5 * band((k + 0.5) / 3.0)) + normalize(p - o + 0.001) * hit * 3.0); }
    w += fo * 0.30 + vec2(n3(vec3(p * 4.0, t * 0.3)) - 0.5, n3(vec3(p * 4.0 + 9.0, t * 0.3)) - 0.5) * 0.05 * (0.4 + a); w += (vec2(n3(vec3(p * 2.2, t * 0.1)), n3(vec3(p * 2.2 + 5.0, t * 0.1))) - 0.5) * a * 0.06; w *= 0.997; vec2 ed = smoothstep(vec2(0.0), px * 3.0, u) * smoothstep(vec2(0.0), px * 3.0, 1.0 - u); w *= ed.x * ed.y; if (first > 0.5) w = vec2(0.0); gl_FragColor = wr(en(w));`)
    const pres = pass(L, size, V, 'vec2 X = vec2(px.x, 0.0), Y = vec2(0.0, px.y); float dv = 0.5 * (ve(rd(B, u + X)).x - ve(rd(B, u - X)).x + ve(rd(B, u + Y)).y - ve(rd(B, u - Y)).y), pr = (rd(A, u + X).x + rd(A, u - X).x + rd(A, u + Y).x + rd(A, u - Y).x - 2.0) * 8.0, q = (pr - dv) * 0.25; if (first > 0.5) q = 0.0; gl_FragColor = wr(vec2(q / 8.0 + 0.5, 0.0));')
    const proj = pass(L, size, V, 'vec2 X = vec2(px.x, 0.0), Y = vec2(0.0, px.y), g = 4.0 * vec2(rd(B, u + X).x - rd(B, u - X).x, rd(B, u + Y).x - rd(B, u - Y).x); gl_FragColor = wr(en(ve(rd(A, u)) - g));')
    const ink = pass(L, size, V, `u = gl_FragCoord.xy / vec2(640.0, 360.0); p = (u - 0.5) * vec2(16.0 / 9.0, 1.0); vec2 v = ve(lin(B, u)); vec3 d = texture2D(A, u - v * 0.011 * ${as}).rgb * 0.9965 - 0.0006;
    for (int i = 0; i < 3; i++) { ${at} float g = exp(-dot(p - o, p - o) * (900.0 - 600.0 * b)) * (0.10 + 0.5 * band((k + 0.5) / 3.0)); d += g * vec3(0.6 + b, i == 1 ? 1.2 : 0.0, step(0.1, hit)); }
    if (first > 0.5) d = vec3(0.6 * smoothstep(0.35, 0.65, fbm(vec3(p * 3.0, 1.0))), 0.0, 0.0); gl_FragColor = vec4(clamp(d, 0.0, 1.0), 1.0);`)
    return (buf, flip, fresh) => {
      const f = fresh ? 1 : 0, go = (c, A, B, i) => { if (c({ A, B, to: buf[i][1], first: f }) === false) return false; flip(i); return true }
      let ok = go(adv, buf[0][0], buf[0][0], 0)
      for (let i = 0; i < (fresh ? 1 : 16); i++) ok = go(pres, buf[1][0], buf[0][0], 1) && ok
      ok = go(proj, buf[0][0], buf[1][0], 0) && ok
      ok = go(ink, buf[2][0], buf[0][0], 2) && ok
      return fresh ? ok : true
    }
  }, L => shaderCmd(L, 'uniform sampler2D D;', `vec2 u = gl_FragCoord.xy / res, e = 1.5 / vec2(640.0, 360.0); vec3 d = texture2D(D, u).rgb; vec2 g = vec2(texture2D(D, u + vec2(e.x, 0.0)).r - texture2D(D, u - vec2(e.x, 0.0)).r, texture2D(D, u + vec2(0.0, e.y)).r - texture2D(D, u - vec2(0.0, e.y)).r); vec3 n = normalize(vec3(-g * 3.0, 0.6)), l = normalize(vec3(0.5, 0.7, 0.5));
  float df = max(0.0, dot(n, l)), sp = pow(max(0.0, reflect(-l, n).z), 10.0), x = 1.0 - exp(-d.r * 2.2); c = GREY * x * (0.18 + 0.85 * df + sp * 0.25); c = mix(c, BLUE * (0.35 + df) * 1.3, clamp(1.0 - exp(-(d.g * 1.4 + d.b * 2.0) * 1.5), 0.0, 0.92) * smoothstep(0.02, 0.15, d.r + d.g));`))

  // erode(height, rain, react): a landscape slowly eaten by water
  sim('erode', [0.5, 0.5, 0.5], 256, 256, [[256, 256, false, 'repeat']], (L, size) => {
    const step = pass(L, size, 'uniform float first; float base(vec2 u) { vec2 q = u * 5.0; float v = 0.0, w = 0.5; for (int i = 0; i < 5; i++) { float n = n3(vec3(q, 1.0 + floor(t / 60.0) * 3.0)); v += w * (1.0 - abs(2.0 * n - 1.0)); w *= 0.5; q = rot(0.6) * q * 2.03; } return 0.05 + 1.0 * v * v; }', `
    vec2 c0 = rd(A, u); float H = c0.x + c0.y * 0.10, gi = 0.0, low = H, av = 0.0;
    for (int i = 0; i < 8; i++) {
      float an = float(i) * PI * 0.25; vec2 un = u + floor(vec2(cos(an), sin(an)) + 0.5) * px, n = rd(A, un); float Hn = n.x + n.y * 0.10; low = min(low, Hn); av += n.x * 0.125; float dr = max(0.0, Hn - H), tot = 0.00002;
      for (int j = 0; j < 4; j++) { float bn = float(j) * PI * 0.5; vec2 m = rd(A, un + floor(vec2(cos(bn), sin(bn)) + 0.5) * px); tot += max(0.0, Hn - m.x - m.y * 0.10); }
      gi += n.y * 0.17 * min(1.0, dr / (tot + dr)); }
    float dropd = H - low, w = c0.y * (1.0 - 0.5 * min(1.0, dropd * 120.0)) + gi, jit = h2(gl_FragCoord.xy + fract(t) * 91.0);
    float h = c0.x - min(dropd * 0.12, w * dropd * (0.6 + 2.0 * b) * (1.0 + push)) + 0.00002 * jit; float tal = av - h; h += tal * (0.004 + 0.4 * smoothstep(0.010, 0.04, abs(tal))); w = w * 0.955 + 0.005 * step(0.6, jit) * (0.5 + b) + hit * 0.06 * step(length(u - vec2(h1(floor(t * 2.0)), h1(floor(t * 2.0) + 4.0))), 0.08);
    h = mix(h, base(u), 0.0022); if (first > 0.5) { h = base(u); w = 0.0; } gl_FragColor = wr(vec2(h, min(w, 1.0)));`)
    return (buf, flip, fresh) => { for (let i = 0; i < (fresh ? 160 : 2); i++) { if (step({ A: buf[0][0], B: buf[0][0], to: buf[0][1], first: fresh && i === 0 ? 1 : 0 }) === false) return false; flip(0) } }
  }, L => {
    L.solid = true
    const n = 255, d = new Float32Array(n * n * 12); let j = 0
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) for (const [i, e] of [[0, 0], [1, 0], [1, 1], [0, 0], [1, 1], [0, 1]]) { d[j++] = (x + i + 0.5) / 256; d[j++] = (y + e + 0.5) / 256 }
    return cmd({
      vert: COMMON + PACK + 'attribute vec2 q; varying vec2 u; varying vec3 vp; void main() { u = q; vec2 s = rd(A, q); vec3 P = vec3((q.x - 0.5) * 6.4, (s.x - 0.35) * (0.5 + 1.6 * a) + s.y * 0.02, (q.y - 0.5) * 6.4); P.xz = rot(sw * 0.04 + mouse.x * 2.0) * P.xz; P.yz = rot(0.42 + clamp(mouse.y, -0.3, 0.8)) * P.yz; P.y += 0.12; P.z += 2.9; vp = P; gl_Position = P.z < 0.1 ? vec4(9.0, 9.0, 9.0, 1.0) : vec4(P.x * 1.9 * res.y / res.x, -P.y * 1.9, (P.z - 0.1) / 14.0 * 2.0 * P.z - P.z, P.z); }',
      frag: COMMON + PACK + `varying vec2 u; varying vec3 vp;
  void main() { vec2 s = lin(A, u); float k = 0.5 + 1.6 * a; vec2 g = vec2(lin(A, u + vec2(px.x, 0.0)).x - lin(A, u - vec2(px.x, 0.0)).x, lin(A, u + vec2(0.0, px.y)).x - lin(A, u - vec2(0.0, px.y)).x) * k / (2.0 * px.x * 6.4); vec3 n = normalize(vec3(-g.x, 1.0, -g.y)), l = normalize(vec3(0.75, 0.55, -0.4));
    float df = max(0.0, dot(n, l)), fg = exp(-max(0.0, vp.z - 1.5) * 0.28), ln = smoothstep(0.10, 0.04, abs(fract(s.x * 34.0) - 0.5)) * 0.25 * smoothstep(0.4, 0.9, n.y); vec3 c = GREY * ((0.10 + 0.95 * df) * (0.45 + 0.4 * n3(vec3(u * 240.0, 1.0))) * (0.7 + 0.5 * s.x) + ln) * fg;
    c = mix(c, BLUE * (0.45 + 0.8 * df + band(fract(s.x * 3.0)) * 0.5 + hit * 0.5) * fg * 1.3, smoothstep(0.025, 0.11, s.y) * 0.9); vec2 ed = smoothstep(vec2(0.0), vec2(0.06), u) * smoothstep(vec2(0.0), vec2(0.06), 1.0 - u); gl_FragColor = vec4(c * ed.x * ed.y, 1.0); }`,
      attributes: { q: regl.buffer(d) }, count: n * n * 6, cull: { enable: false }, depth: { enable: true }, framebuffer: () => L.fbo, uniforms: uniforms(L) })
  })

  // ---------- points ----------
  // flock(spread, speed, react): points that swarm like birds
  names.flock = M.points('flock', 160000, 2.7, 0.1, `
    float g = floor(h.x * 5.0), T = t * (0.25 + b * 0.9), q = T - h.y * h.y * (0.6 + 1.6 * a) + g * 2.7;
    vec3 C = vec3(sin(q * 0.71 + g) * 1.25 + 0.45 * sin(q * 1.9), 0.55 * sin(q * 0.93 + g * 1.7) + 0.25 * cos(q * 2.3), 0.8 * cos(q * 0.57 + g * 0.6)), o = (vec3(hh(1.0), hh(2.0), hh(3.0)) - 0.5) * (0.35 + 0.65 * hh(4.0));
    vec3 R = C + o * vec3(1.5, 0.6, 1.2) * (0.14 + 0.60 * a + band(g / 5.0) * 0.4 + push * 0.15); R += (vec3(n3(R * 1.9 + vec3(0.0, 0.0, T)), n3(R * 1.9 + 7.0 + T), n3(R * 1.9 + 15.0 - T)) - 0.5) * (0.30 + 0.5 * a); R += normalize(R - C + 0.001) * hit * 0.16 * step(0.4, hh(5.0));
    P = R; v = 0.22 + 0.75 * exp(-dot(o, o) * 7.0) * (0.6 + 0.6 * sin(hh(6.0) * 40.0 + t * 9.0)); s = 0.70 + 0.6 * hh(7.0); blue = step(0.93, hh(8.0)) * step(g, 1.5);`)

  // lidar(place, speed, react): places scanned as points. place 0 forest, 0.5 nave, 1 street
  names.lidar = M.points('lidar', 240000, 3.0, 0.0, `
    float T = t * (0.12 + b * 1.1), D = 11.0, ph = floor(a * 2.99), w = h.x * D, an = chance.w, u = hh(5.0), ty = hh(3.0), sd = sign(hh(2.0) - 0.5), hide = 0.0; vec3 R = vec3(0.0);
    if (ph < 0.5) {
      float tr = floor(hh(9.0) * 90.0), tz = h1(tr) * D, side = h1(tr + 5.0) * 2.0 - 1.0, tx = sign(side) * (0.35 + 3.2 * abs(side)), r0 = 0.05 + 0.10 * h1(tr + 8.0), y = u * u * 3.4;
      if (ty < 0.5) { w = tz + r0 * sin(an) * (1.0 - y * 0.2); R = vec3(tx + r0 * cos(an) * (1.0 - y * 0.2) + 0.06 * sin(y * 2.0 + tr), y - 0.9, 0.0); }
      else if (ty < 0.78) { float br = floor(hh(6.0) * 14.0), ba = h1(br + tr * 3.0) * 6.28, l = u * (0.5 + 0.5 * h1(br)); w = tz + sin(ba) * l + (hh(7.0) - 0.5) * 0.12 * u; R = vec3(tx + cos(ba) * l + (hh(8.0) - 0.5) * 0.12 * u, 0.3 + 2.2 * h1(br + tr) + l * 0.35, 0.0); }
      else { float x = (u - 0.5) * 8.0; R = vec3(x, -0.95 + 0.25 * n3(vec3(x * 1.2, w * 1.1, 2.0)) + 0.05 * hh(6.0) * hh(6.0), 0.0); } }
    else if (ph < 1.5) {
      float bay = D / 8.0, bi = floor(hh(4.0) * 8.0);
      if (ty < 0.40) { float rr = 0.13 + 0.02 * cos(an * 8.0) + 0.06 * step(u, 0.06); w = (bi + 0.5) * bay + rr * sin(an); R = vec3(sd + rr * cos(an), -0.95 + u * 1.9, 0.0); }
      else if (ty < 0.62) { float th = u * PI; w = (bi + 0.5) * bay + (hh(6.0) - 0.5) * 0.10; R = vec3(cos(th), 0.95 + 0.95 * pow(sin(th), 0.8), 0.0); }
      else if (ty < 0.80) { float th = u * 2.0 - 1.0; w = (bi + 1.0 + th * 0.5) * bay; R = vec3(sd * abs(th), 0.95 + 0.95 * sqrt(max(0.0, 1.0 - th * th)), 0.0); }
      else if (ty < 0.9) R = vec3((u - 0.5) * 4.4, -0.95, 0.0);
      else { R = vec3(sd * 2.2, u * 3.0 - 0.95, 0.0); float x = fract(w / bay); if (x > 0.3 && x < 0.7 && R.y > -0.2 && R.y < 1.4) R.y = R.y > 0.6 ? 1.4 : -0.2; } }
    else {
      float lot = D / 10.0, bz = floor(w / lot), hgt = 1.2 + 2.0 * h1(bz + sd * 7.0), y = hh(4.0) * hgt, dep = 1.5 + 0.35 * h1(bz + sd * 3.0);
      if (ty < 0.62) { vec2 wn = fract(vec2(w / lot * 4.0, y * 3.2)) - 0.5; float isw = step(abs(wn.x), 0.26) * step(abs(wn.y), 0.32); R = vec3(sd * (dep + isw * 0.10), y - 0.95, 0.0); hide = isw * step(0.25, u); }
      else if (ty < 0.72) { w = (bz + step(0.5, u)) * lot; R = vec3(sd * (dep + hh(6.0) * 0.5), y - 0.95, 0.0); }
      else if (ty < 0.90) R = vec3((u - 0.5) * 3.4, -0.95 + 0.06 * step(1.0, abs(u - 0.5) * 3.4), 0.0);
      else { float q = hh(7.0); w = (floor(hh(6.0) * 10.0) + 0.5) * lot; R = q < 0.7 ? vec3(sd * 1.05, -0.95 + q * 2.0, 0.0) : vec3(sd * (1.05 - (q - 0.7) * 1.5), 0.45, 0.0); R.x += (hh(8.0) - 0.5) * 0.03; } }
    R.z = mod(w - T, D) + 0.15; R += (vec3(hh(10.0), hh(11.0), hh(12.0)) - 0.5) * (0.012 + 0.05 * push * hh(13.0)); float ring = exp(-abs(length(R) - fract(t * 0.16) * 12.0) * 5.0); P = R - vec3(0.0, 0.0, 3.0); if (hide > 0.5) P = vec3(99.0, 0.0, -9.0);
    v = (1.1 + band(fract(w * 0.37)) * 0.35) * smoothstep(D, 5.0, R.z) * (0.5 + 0.5 * hh(14.0)) * smoothstep(0.15, 0.8, R.z) + ring * 1.6; blue = step(0.35, ring); s = 1.1 + 0.5 * hh(15.0);`)

  F.worldKit = { names, pic, quad }
})()
