// Hydra 0pent0cl0se plates: figures cut out of old prints and manuscripts (plates/, public domain, see plates/CREDITS.md).
// name(zoom, dust, react): zoom 0 whole, 1 close (starts at 0.15); dust 0 a sharp print (the start), 1 particles.
// Each is a relief: it turns slowly and with the mouse, a light passes over it, the bass raises it. Nothing shakes.
// In the files, transparent = outside, the rest of the transparency = how high the paper stands.
;(() => {
  'use strict'
  const F = window.__fungal || {}
  const M = F.matter, K = F.diagramKit
  if (!M || !K) { console.warn('plates.js needs matter.js'); return }
  const regl = M.regl
  const PLATES = ['melencolia', 'riders', 'elders', 'trumpets', 'arms', 'demons', 'interlace', 'angels', 'kells', 'zodiacman', 'heavens', 'spheres', 'tracery', 'cathedral', 'bones', 'shells', 'medusa']
  const HEAD = `
  uniform sampler2D tex; uniform float asp;
  // x lightness, y height, z inside
  vec3 at(vec2 u) { if (u.x < 0.0 || u.y < 0.0 || u.x > 1.0 || u.y > 1.0) return vec3(0.0); vec4 c = texture2D(tex, u); float in1 = smoothstep(0.12, 0.34, c.a); return vec3(smoothstep(0.04, 0.95, c.r), clamp((c.a - 0.4) / 0.6, 0.0, 1.0) * in1, in1); }
  float fit() { return mix(1.12, 0.30, a) * max(1.0, 0.62 * asp); }
  vec2 turn() { return vec2(clamp(mouse.x, -0.5, 0.5) * 1.1 + 0.28 * sin(t * 0.23), clamp(mouse.y, -0.5, 0.5) * 0.8 + 0.10 * sin(t * 0.17)); }
  vec2 pan() { float room = 0.5 * max(0.0, 1.0 - fit()); return vec2(sin(t * 0.07), sin(t * 0.053 + 1.0)) * room * vec2(asp, 1.0); }
  `
  const S = 320, data = new Float32Array(S * S * 12)
  { let j = 0; for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) for (const [i, e] of [[0, 0], [1, 0], [1, 1], [0, 0], [1, 1], [0, 1]]) { data[j++] = (x + i) / S; data[j++] = (y + e) / S } }
  const sheet = regl.buffer(data)
  const names = {}
  for (const name of PLATES) {
    names[name] = M.make(name, L => {
      L.asp = 0.75; L.def = [0.15, 0, 0.5]
      let tex = null, loading = 0
      L.load = () => {
        const mine = ++loading, img = new Image()
        img.onload = () => {                                 // a power of two, so that it stays smooth when it is small
          if (mine !== loading || !L.fbo) return
          const c = document.createElement('canvas'); c.width = c.height = 2048
          const g = c.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(img, 0, 0, 2048, 2048)
          tex = regl.texture({ data: c, min: 'linear mipmap linear', mag: 'linear', mipmap: 'nice' }); L.asp = img.width / img.height
          c.width = c.height = 1
        }
        img.onerror = () => { if (F.report) F.report(`${name}: plates/${name}.webp is missing`) }
        img.src = `plates/${name}.webp`
      }
      L.free = () => { loading++; if (tex) tex.destroy(); tex = null }
      L.extra = { tex: () => tex, asp: () => L.asp }
      L.solid = true
      const flat = M.cmd({
        vert: M.COMMON + HEAD + `
  attribute vec2 q; varying vec2 u;
  void main() { u = q; vec2 w = turn(); float H = 0.11 + push * 0.07; vec3 P = vec3((q.x - 0.5) * asp, 0.5 - q.y, -at(q).y * H); P.xy -= pan(); P.xz = rot(-w.x) * P.xz; P.yz = rot(-w.y) * P.yz; P /= fit(); P.z += 2.0; gl_Position = vec4(P.x * 4.0 * res.y / res.x, -P.y * 4.0, (P.z - 0.1) / 6.0 * 2.0 * P.z - P.z, P.z); }`,
        frag: M.COMMON + HEAD + `
  varying vec2 u;
  void main() { vec3 s = at(u); if (s.z < 0.5) discard; float H = 0.11 + push * 0.07, e = 0.004; vec2 g = vec2(at(u + vec2(e / asp, 0.0)).y - at(u - vec2(e / asp, 0.0)).y, at(u + vec2(0.0, e)).y - at(u - vec2(0.0, e)).y) / (2.0 * e) * H; vec3 n = normalize(vec3(-g.x, g.y, 1.0));
    float sweep = t * 0.35; vec3 l = normalize(vec3(sin(sweep) * 0.9 + clamp(mouse.x, -0.5, 0.5), 0.55 - clamp(mouse.y, -0.5, 0.5), 0.8)); float df = max(0.0, dot(n, l)), sp = pow(max(0.0, dot(reflect(vec3(0.0, 0.0, -1.0), n), l)), 20.0), e0 = band(abs(u.y - 0.5) * 2.0);
    vec3 c = GREY * (s.x * (0.22 + 0.85 * df + e0 * 0.25) + 0.12 * sp); float line = smoothstep(0.10, 0.0, abs(u.y - (1.0 - hit) * 1.1 + 0.05)) * step(0.06, hit); c = mix(c, BLUE * (0.2 + s.x * 1.3), line); gl_FragColor = vec4(c * (1.0 - smoothstep(0.1, 0.75, b)), 1.0); }`,
        attributes: { q: sheet }, count: S * S * 6, cull: { enable: false }, depth: { enable: true }, framebuffer: () => L.fbo, uniforms: M.uniforms(L) })
      let dust = null
      const makeDust = () => M.pointsCmd(L, name, 230400, 2.0, 0.0, `
    vec2 g = vec2(mod(id, 640.0) / 640.0, floor(id / 640.0) / 360.0) - 0.5; vec2 u = g * 1.02 + 0.5; vec3 m = at(u); float l = m.x, e = band(abs(g.x) * 2.0), d = smoothstep(0.02, 0.9, b); vec3 w = vec3(fbm(vec3(g * 3.0, t * 0.12)), fbm(vec3(g * 3.0 + 7.0, t * 0.12)), fbm(vec3(g * 3.0 + 3.0, t * 0.12))) - 0.48; vec2 tn = turn();
    P = vec3(vec2(g.x * asp, -g.y) * 1.02 - pan(), -m.y * (0.11 + push * 0.1)) + w * d * (0.10 + e * 0.35 + push * 0.4) + (h - 0.5) * d * d * 0.10; P.xz = rot(-tn.x) * P.xz; P.yz = rot(-tn.y) * P.yz; P /= fit(); P *= 4.0 / 1.9; P.yz = rot(-clamp(mouse.y, -0.5, 0.5) * 1.2) * P.yz; P.xz = rot(-clamp(mouse.x, -0.5, 0.5) * 2.0) * P.xz;
    v = l * l * 0.5 * smoothstep(0.0, 0.25, b) * m.z; s = 0.5 + l * 0.3; blue = step(abs(u.y - (1.0 - hit) * 1.1 + 0.05), 0.06) * step(0.06, hit); if (v < 0.02) P.z = -9.0;`, HEAD)
      return () => { if (!tex) return; if (L.b < 0.74) flat(); if (L.b > 0.03) { if (!dust) dust = makeDust(); dust() } }
    })
  }
  K.add(names)
})()
