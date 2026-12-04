// Hydra 0pent0cl0se algorithmic looks: instruments and diagrams, and three more fungi. Use them like osc():
//   grid()   a blueprint grid, flat or receding to a horizon          scan()   a scanner bed: scanlines and a sweeping bar
//   radar()  a rotating beam, range rings, blips                       wave()   an oscilloscope of the sound (s17)
//   life()   Conway's Game of Life, kicks seed new patterns (s18)      graph()  a network diagram, the wood wide web (s19)
//   glyphs() the code you are typing, as a wall of characters (s20)    bars()   the spectrum as a bar chart with axes
//   coral()  coral fungus branching upward (s21)                       puff()   puffballs puffing spores on the kicks
//   bracket() shelf fungi on a trunk, in section, with growth layers
//
//   grid(_, 1).out()        life().mask(grow()).out()        coral().add(grid(0.3, 0.8)).melt().out()
//
// Same rules as app/fungi.js: every parameter goes from 0 to 1 and defaults to 0.5, the intended look; the last
// one, react, is how much the music moves it (0 = not at all). A number fixes it, a function moves it, _ keeps a
// default. Each returns a normal Hydra chain, so .melt() works on it.
// The drawn ones (wave life graph glyphs coral, one canvas each on s17 to s21) keep their state while you change
// the code, and rest while no output shows them. life.reset() graph.reset() coral.reset() start them again;
// wave.stats life.stats graph.stats glyphs.stats coral.stats: what they hold and the milliseconds a frame costs.
;(() => {
  'use strict'

  const F = window.__fungal = window.__fungal || {}
  const report = msg => (F.report ? F.report(msg) : console.warn(msg))
  const L = F.looks
  const sf = window.setFunction || (F.hydra && F.hydra.synth && F.hydra.synth.setFunction)
  if (!L || typeof sf !== 'function') { report('algo.js: app/fungi.js or Hydra setFunction is missing, the algorithmic looks are off'); return }
  const { p01, lin, music, pm } = L
  const TAU = Math.PI * 2
  const clamp = (x, lo, hi) => (x < lo ? lo : x > hi ? hi : x)
  const curve = (x, lo, hi) => lo * (hi / lo) ** p01(x)           // 0..1 on a curve, for rates and sizes
  // a number-or-function read inside a simulation; a function that throws or gives NaN falls back to d
  const num = (x, d) => {
    let r
    try { r = typeof x === 'function' ? x() : x } catch (e) { r = d }
    r = Number(r)
    return Number.isFinite(r) ? r : d
  }
  const hydraSize = () => {
    const h = F.hydra
    return [Math.max(2, (h && h.width) | 0 || window.innerWidth | 0), Math.max(2, (h && h.height) | 0 || window.innerHeight | 0)]
  }
  // a kick from the kit's detector (app/audio.js): mic.hits goes up by one on every kick
  const kickWatcher = () => {
    let seen = null
    return () => {
      const h = window.mic ? mic.hits : 0
      if (seen === null || h < seen) { seen = h; return false }
      if (h === seen) return false
      seen = h
      return true
    }
  }
  // a position that moves at a rate (per second) read every frame, so a speed can change without the position
  // jumping. Read twice in a frame (two outputs, the same look twice) it moves once. Follows Hydra's clock.
  const drift = () => {
    let last = null, pos = 0
    return rate => {
      const t = window.time
      if (last === null || t < last) last = t
      pos += clamp(t - last, 0, 0.1) * num(rate, 0)
      last = t
      return pos
    }
  }
  // once per frame (Hydra's clock): f(dt) runs on the first read in a frame, later reads in the same frame skip it
  const perFrame = f => {
    let last = null
    return () => {
      const t = window.time
      if (t === last) return
      const dt = last === null || t < last ? 0 : clamp(t - last, 0, 0.1)
      last = t
      f(dt, t)
    }
  }

  // ---------- drawn sources: a canvas each, on s17..s21 ----------
  // give a canvas to a Hydra source once; again only after hush() or someone else took the source. The texture
  // made the first time is kept and given back, so a hush() does not leave a texture behind each time.
  const textures = new WeakMap()
  function attach (name, canvas, filter) {
    const s = window[name]
    if (!s) throw new Error(`${name} is missing: Hydra needs numSources: 80 (app/kit.js)`)
    if (s.src === canvas) return
    const kept = textures.get(canvas)
    if (kept && kept.regl === s.regl) {
      s.src = canvas; s.tex = kept.tex; s.dynamic = true
    } else {
      s.init({ src: canvas, dynamic: true }, { min: filter, mag: filter })
      textures.set(canvas, { tex: s.tex, regl: s.regl })
    }
  }
  // Hydra copies a canvas to the graphics card on every frame its source is dynamic: only on frames that drew
  const upload = (name, canvas, on) => {
    const s = window[name]
    if (s && s.src === canvas && canvas) s.dynamic = !!on
  }

  const sims = []
  let looping = false
  function loop (now) {
    requestAnimationFrame(loop)                  // scheduled first: nothing below can stop the loop
    for (const s of sims) s.frame(now)
  }
  // wraps a simulation step: times it, rests it while no output shows it, turns an error into one message
  function simFrame (name, step) {
    let last = 0, broken = false
    const t = { ms: 0, frames: 0, seen: 0, resting: false }
    t.frame = now => {
      if (broken) return
      const dt = last ? clamp((now - last) / (1000 / 60), 0.25, 3) : 1    // in 60 fps frames
      last = now
      t.resting = now - t.seen > 1500            // no output has drawn it for 1.5 s: wait, keeping the state
      const t0 = performance.now()
      let worked
      try { worked = step(dt, now, t.resting) } catch (e) { broken = true; report(`${name}: ${e && e.message ? e.message : e} (stopped; ${name}.reset() starts it again)`); return }
      if (worked === false) return
      const ms = performance.now() - t0
      t.ms = t.frames ? t.ms * 0.95 + ms * 0.05 : ms
      t.frames++
    }
    t.unbreak = () => { broken = false; last = 0 }
    t.see = () => { t.seen = performance.now(); return 1 }   // called from a uniform: Hydra draws it this frame
    return t
  }
  function addSim (timer) {
    sims.push(timer)
    if (!looping) { looping = true; requestAnimationFrame(loop) }
  }

  // ---------- shaders ----------
  // grey #D5D6DB, mid grey #9D9EA5, electric blue #1A1AFF and #3D3DFF; black stays black, so looks add and mask cleanly
  const GREY = 'vec3(0.835, 0.839, 0.859)'
  const MID = 'vec3(0.616, 0.620, 0.647)'
  const BLUE = 'fsBlue'
  const BLUE2 = 'fsBlueHi'
  // a line from a distance in pixels: about 1.5 px wide at 720 lines, wider in proportion above (1080p, 4K),
  // so every look keeps the same weight on a beamer; anti-aliased
  const ln = (d, a = '0.3', b = '1.2') => `(1.0 - smoothstep(${a} * max(1.0, resolution.y / 720.0), ${b} * max(1.0, resolution.y / 720.0), ${d}))`
  // three random numbers 0..1 from a vec2 (Dave Hoskins' hash, no sin(): steady on every graphics card)
  const HASH = (o, q) => `vec3 ${o} = fract(vec3((${q}).xyx) * vec3(0.1031, 0.1030, 0.0973)); ${o} += dot(${o}, ${o}.yxz + 33.33); ${o} = fract((${o}.xxy + ${o}.yxx) * ${o}.zyx);`
  const f = (name, inputs, glsl) => sf({ name, type: 'src', inputs: inputs.map(([n, d, type = 'float']) => ({ type, name: n, default: d })), glsl })

  // grid: a plane seen by a pinhole camera, tilted back by `tilt`; lines keep their pixel width at every depth and
  // fade where they would crowd into a moire. warp bends the lines in a wave that travels toward the viewer.
  f('algoGrid', [['cells', 10], ['tilt', 0.9], ['warp', 0], ['shift', 0]], `
   vec2 s = vec2((_st.x - 0.5) * 2.0 * resolution.x / resolution.y, (0.5 - _st.y) * 2.0);
   float px = 2.0 / resolution.y;
   float tn = tan(tilt);
   float ct = cos(tilt);
   float den = 1.0 - s.y * tn;
   float vis = smoothstep(0.0, 0.08, den);
   float t = 1.0 / max(den, 0.02);
   float k = cells * 0.5;
   vec2 w = vec2(t * s.x, t * s.y / ct) * k;
   float gu = length(vec2(t, s.x * t * t * tn)) * k * px;
   float gv = t * t / ct * k * px;
   float sw = sin(w.y * 0.8 - time * 1.6);
   w.x += warp * 0.18 * sw;
   w.y += shift;
   vec2 fm = abs(fract(w + 0.5) - 0.5);
   float major = max(${ln('fm.x / gu')} * smoothstep(3.0, 8.0, 1.0 / gu), ${ln('fm.y / gv')} * smoothstep(3.0, 8.0, 1.0 / gv));
   vec2 fn = abs(fract(w * 5.0 + 0.5) - 0.5) * 0.2;
   float minor = max(${ln('fn.x / gu', '0.0', '1.0')} * smoothstep(4.0, 10.0, 0.2 / gu), ${ln('fn.y / gv', '0.0', '1.0')} * smoothstep(4.0, 10.0, 0.2 / gv));
   float hz = tn > 0.01 ? ${ln('abs(s.y - 1.0 / tn) / px')} : 0.0;
   float crest = clamp(warp, 0.0, 1.0) * smoothstep(0.6, 1.0, sw);
   vec3 col = mix(${GREY}, ${BLUE2}, step(0.6, crest)) * major * 0.9 + ${MID} * minor * (1.0 - major) * 0.45;
   return vec4(col * vis + ${MID} * 0.35 * hz, 1.0);`)

  // scan: scanlines; a lamp bar sweeps left to right with a blue leading edge and a fading afterglow; a ruler on top and bottom
  f('algoScan', [['lines', 180], ['pos', 0], ['width', 0.08]], `
   float lp = resolution.y / lines;
   float dl = abs(fract(_st.y * lines) - 0.5) * lp;
   float sc = 1.0 - smoothstep(lp * 0.25 - 0.5, lp * 0.25 + 0.5, dl);
   float dx = fract(pos - _st.x);
   float lamp = 1.0 - smoothstep(0.0, width, dx);
   float after = exp(-dx / 0.22);
   float lead = ${ln('min(dx, 1.0 - dx) * resolution.x', '0.4', '1.4')};
   float yp = _st.y * resolution.y;
   float band = min(yp, resolution.y - yp);
   float t1 = abs(fract(_st.x * 40.0 + 0.5) - 0.5) * resolution.x / 40.0;
   float t2 = abs(fract(_st.x * 8.0 + 0.5) - 0.5) * resolution.x / 8.0;
   float ticks = max(${ln('t1')} * step(band, 7.0), ${ln('t2')} * step(band, 16.0));
   float v = sc * (0.07 + 0.78 * lamp + 0.28 * after * (1.0 - lamp));
   vec3 col = ${GREY} * v + ${MID} * 0.6 * ticks;
   return vec4(mix(col, ${BLUE2}, lead), 1.0);`)

  // radar: range rings, a cross, bearing ticks every 10 and 30 degrees, a blue beam with its afterglow. Blips: at most
  // one per small cell; each pass of the beam rolls the cell again (dens = the chance), and the beam lights what it finds.
  f('algoRadar', [['turns', 0], ['dens', 0.08], ['glow', 0.9]], `
   vec2 p = (_st - 0.5) * vec2(resolution.x / resolution.y, 1.0);
   float px = 1.0 / resolution.y;
   float R = 0.44;
   float rr = length(p);
   float r = rr / R;
   float an = atan(p.x, -p.y);
   if (an < 0.0) an += 6.2831853;
   float sweep = fract(turns) * 6.2831853;
   float behind = mod(sweep - an + 6.2831853, 6.2831853);
   float inside = 1.0 - smoothstep(R - px, R, rr);
   float ring = ${ln('abs(fract(r * 4.0 + 0.5) - 0.5) * R * 0.25 / px')} * inside;
   float outer = ${ln('abs(rr - R) / px')};
   float hair = max(${ln('abs(p.x) / px', '0.2', '1.0')}, ${ln('abs(p.y) / px', '0.2', '1.0')}) * inside;
   float ta = abs(fract(an / 6.2831853 * 36.0 + 0.5) - 0.5) * 6.2831853 / 36.0 * rr / px;
   float tb = abs(fract(an / 6.2831853 * 12.0 + 0.5) - 0.5) * 6.2831853 / 12.0 * rr / px;
   float ticks = max(${ln('ta')} * step(R, rr) * step(rr, R + 7.0 * px), ${ln('tb')} * step(R, rr) * step(rr, R + 15.0 * px));
   float beam = ${ln('min(behind, 6.2831853 - behind) * rr / px', '0.3', '1.5')} * inside;
   float wedge = exp(-behind / glow) * inside;
   float cs = 0.05 * R;
   vec2 cell = floor(p / cs);
   vec2 cc = (cell + 0.5) * cs;
   float ac = atan(cc.x, -cc.y);
   if (ac < 0.0) ac += 6.2831853;
   float epoch = floor(turns - ac / 6.2831853);
   ${HASH('h', 'cell + epoch * vec2(7.13, 3.71)')}
   vec2 bp = cc + (h.yz - 0.5) * 0.55 * cs;
   float lc = length(cc);
   float there = step(h.x, dens) * step(lc, R * 0.96) * step(R * 0.06, lc);
   float since = mod(sweep - ac + 6.2831853, 6.2831853);
   float blip = there * ${ln('length(p - bp) / px', '1.0', '2.2')} * exp(-since / (glow * 3.0 + 1.5));
   vec3 col = ${MID} * (0.45 * ring + 0.55 * outer + 0.18 * hair + 0.5 * ticks) + ${BLUE} * 0.12 * wedge;
   col = max(col, ${GREY} * blip);
   return vec4(mix(col, ${BLUE2}, beam), 1.0);`)

  // wave: the trace canvas (red = the newest trace, blue = older traces fading) on a scope graticule:
  // 10 x 8 divisions, the centre axes with ticks every fifth of a division
  f('algoScope', [['tex', NaN, 'sampler2D'], ['lum', 1]], `
   vec4 c = texture2D(tex, _st);
   float xp = _st.x * resolution.x;
   float yp = _st.y * resolution.y;
   float dx = resolution.x / 10.0;
   float dy = resolution.y / 8.0;
   float gx = abs(fract(xp / dx + 0.5) - 0.5) * dx;
   float gy = abs(fract(yp / dy + 0.5) - 0.5) * dy;
   float grat = max(${ln('gx')}, ${ln('gy')});
   float ax = abs(xp - resolution.x * 0.5);
   float ay = abs(yp - resolution.y * 0.5);
   float tx = abs(fract(xp / (dx * 0.2) + 0.5) - 0.5) * dx * 0.2;
   float ty = abs(fract(yp / (dy * 0.2) + 0.5) - 0.5) * dy * 0.2;
   float ticks = max(${ln('tx')} * step(ay, 5.0), ${ln('ty')} * step(ax, 5.0));
   float ghost = clamp(c.b - c.r, 0.0, 1.0);
   vec3 col = ${MID} * (0.3 * grat + 0.5 * ticks) + ${BLUE} * ghost * 0.55;
   return vec4(max(col, ${GREY} * c.r) * lum, 1.0);`)

  // life: the board canvas, one pixel per cell (red = alive, green = just born, blue = just died). Cells are squares
  // with a one-pixel gap; newborn cells are blue; a faint dot marks every tenth cell corner, like a cutting mat.
  f('algoLife', [['tex', NaN, 'sampler2D'], ['gw', 200], ['gh', 112]], `
   vec2 g = vec2(gw, gh);
   vec2 c = _st * g;
   vec2 fc = fract(c);
   vec4 d = texture2D(tex, (floor(c) + 0.5) / g);
   float e = gh / resolution.y;
   float sq = step(e, fc.x) * step(e, fc.y);
   vec2 m = mod(floor(c), 10.0);
   float mark = step(m.x, 0.5) * step(m.y, 0.5) * (1.0 - step(e, fc.x)) * (1.0 - step(e, fc.y));
   vec3 col = mix(${GREY}, ${BLUE2}, step(0.6, d.g)) * d.r * sq + ${MID} * 0.2 * d.b * (1.0 - d.r) * sq;
   return vec4(col + ${MID} * 0.5 * mark, 1.0);`)

  // graph: the network canvas (red = ink, green = ink x path length from the hub, blue = a node). p0..p2 are pulse
  // fronts on that path length (-1 = none): a front lights the links and nodes it passes in blue.
  f('algoGraph', [['tex', NaN, 'sampler2D'], ['p0', -1], ['p1', -1], ['p2', -1], ['blue', 1]], `
   vec4 c = texture2D(tex, _st);
   float r = c.r;
   float d = clamp(c.g / max(r, 0.004), 0.0, 1.0);
   float q0 = (d - p0) / 0.035;
   float q1 = (d - p1) / 0.035;
   float q2 = (d - p2) / 0.035;
   float lit = exp(-q0 * q0) * step(0.0, p0) * (1.0 - 0.6 * p0) + exp(-q1 * q1) * step(0.0, p1) * (1.0 - 0.6 * p1) + exp(-q2 * q2) * step(0.0, p2) * (1.0 - 0.6 * p2);
   lit = clamp(lit * blue, 0.0, 1.0) * smoothstep(0.03, 0.12, r);
   vec3 base = mix(${MID} * r * 1.25, ${GREY} * r, c.b);
   vec3 hot = ${BLUE2} * min(1.0, r * 1.8 + 0.15);
   return vec4(mix(base, hot, lit), 1.0);`)

  // glyphs: the text canvas (red = ink, blue = the characters of the last edit), scrolled by whole pixels so the
  // letters stay sharp; a slow noise over the character cells lights some of them (th = threshold); fresh = the edit's blue
  f('algoGlyphs', [['tex', NaN, 'sampler2D'], ['cw', 8], ['lh', 16], ['tw', 1280], ['th', 720], ['scroll', 0], ['thr', 0.5], ['fresh', 0]], `
   float y = mod(floor(_st.y * resolution.y) + scroll, th);
   vec2 uv = vec2(_st.x, (y + 0.5) / th);
   vec4 c = texture2D(tex, uv);
   vec2 cell = vec2(floor(_st.x * tw / cw), floor(y / lh));
   float nz = _noise(vec3(cell.x * 0.07, cell.y * 0.13, time * 0.12));
   float lit = smoothstep(thr, thr + 0.15, nz);
   vec3 col = ${GREY} * c.r * (0.24 + 0.66 * lit);
   return vec4(mix(col, ${BLUE2} * c.r, c.b * fresh), 1.0);`)

  // bars: the spectrum as a bar chart: hatched bars with a hairline outline, blue peak-hold marks, a y axis with
  // ticks every 0.05 and 0.25, dashed gridlines, a baseline with a tick under each bar. n bars, b0.. levels, k0.. peaks.
  const NB = 18
  const pickBar = pre => Array.from({ length: NB }, (_, i) => `${pre}${i} * (1.0 - step(0.5, abs(fi - ${i}.0)))`).join(' + ')
  f('algoBars', [['n', 12], ...Array.from({ length: NB }, (_, i) => ['b' + i, 0]), ...Array.from({ length: NB }, (_, i) => ['k' + i, 0])], `
   vec2 P = _st * resolution;
   float x0 = resolution.x * 0.1;
   float x1 = resolution.x * 0.92;
   float yb = resolution.y * 0.86;
   float yt = resolution.y * 0.12;
   float hgt = yb - yt;
   float slot = (x1 - x0) / n;
   float fi = floor((P.x - x0) / slot);
   float inPlot = step(x0, P.x) * step(P.x, x1);
   float lv = clamp(${pickBar('b')}, 0.0, 1.04);
   float pk = clamp(${pickBar('k')}, 0.0, 1.04);
   float cx = x0 + (fi + 0.5) * slot;
   float hw = floor(slot * 0.3);
   float dx = abs(P.x - cx);
   float top = yb - lv * hgt;
   float inBar = inPlot * step(dx, hw) * step(top, P.y) * step(P.y, yb);
   float edge = inBar * (1.0 - step(1.0, min(hw - dx, P.y - top)));
   float hd = abs(fract((P.x + P.y) / 7.0 + 0.5) - 0.5) * 7.0 * 0.7071;
   float hatch = inBar * ${ln('hd', '0.2', '0.9')};
   float py = yb - pk * hgt;
   float peak = inPlot * step(dx, hw + 2.0) * step(0.004, pk) * ${ln('abs(P.y - py)', '0.6', '1.5')};
   float xa = x0 - 14.0;
   float axis = max(${ln('abs(P.y - yb)')} * step(xa, P.x) * step(P.x, x1), ${ln('abs(P.x - xa)')} * step(yt - 8.0, P.y) * step(P.y, yb));
   float qd = abs(fract((yb - P.y) / (hgt * 0.25) + 0.5) - 0.5) * hgt * 0.25;
   float md = abs(fract((yb - P.y) / (hgt * 0.05) + 0.5) - 0.5) * hgt * 0.05;
   float inY = step(yt - 1.0, P.y) * step(P.y, yb + 1.0);
   float ticks = inY * max(${ln('qd')} * step(xa - 10.0, P.x) * step(P.x, xa), ${ln('md')} * step(xa - 5.0, P.x) * step(P.x, xa));
   ticks = max(ticks, inPlot * ${ln('dx')} * step(yb, P.y) * step(P.y, yb + 6.0));
   float gridl = inPlot * ${ln('qd')} * step(0.5, fract(P.x / 8.0)) * step(P.y, yb - 2.0) * (1.0 - inBar);
   vec3 col = ${MID} * (0.5 * hatch + 0.5 * ticks + 0.2 * gridl) + ${GREY} * 0.8 * max(edge, axis);
   return vec4(mix(col, ${BLUE2}, peak), 1.0);`)

  // coral: the branch canvas (red = ink, green = ink x when it grew, 0..1 of a minute); what grew in the last
  // second or so is blue, so the growing tips show; now = the same clock
  f('algoCoral', [['tex', NaN, 'sampler2D'], ['now', 0]], `
   vec4 c = texture2D(tex, _st);
   float r = c.r;
   float b = clamp(c.g / max(r, 0.004), 0.0, 1.0);
   float age = max(now - b, 0.0) * 60.0;
   float fresh = exp(-age / 1.4) * smoothstep(0.05, 0.25, r) * step(0.002, c.g);
   return vec4(mix(${GREY} * r * 0.92, ${BLUE2} * min(1.0, r * 1.4), step(0.3, fresh)), 1.0);`)

  // puff: three puffballs on a ground line with a hatched soil section; warts as a stipple, a blue pore on top.
  // Three bursts: a0.. age in seconds, m0.. amount, x0 y0.. the pore it came from, s0.. a seed. A burst is a cloud
  // of specks, one per cell of the cloud's own grid, so the specks spread apart as the cloud grows and drifts.
  const burstIn = j => [['a' + j, 99], ['m' + j, 0], ['x' + j, 0], ['y' + j, 0], ['s' + j, 0]]
  const sel = (j, a, b, c) => `(${j} == 0 ? ${a} : (${j} == 1 ? ${b} : ${c}))`
  f('algoPuff', [['size', 0.12], ...burstIn(0), ...burstIn(1), ...burstIn(2), ['q0', 1], ['q1', 1], ['q2', 1]], `
   float A = resolution.x / resolution.y;
   vec2 p = vec2((_st.x - 0.5) * A, _st.y);
   float px = 1.0 / resolution.y;
   float yg = 0.84;
   float ground = ${ln('abs(p.y - yg) / px')};
   float band = step(yg, p.y) * step(p.y, yg + 16.0 * px);
   float hd = abs(fract((_st.x * resolution.x - _st.y * resolution.y) / 10.0 + 0.5) - 0.5) * 7.07;
   float hatch = band * ${ln('hd', '0.2', '0.9')} * (1.0 - (p.y - yg) / (16.0 * px));
   vec3 col = ${MID} * (0.6 * ground + 0.3 * hatch);
   for (int k = 0; k < 3; k++) {
     float fk = float(k);
     float bx = ${sel('k', '0.0', '-0.43', '0.41')};
     float bs = ${sel('k', '1.0', '0.6', '0.76')};
     float sq = ${sel('k', 'q0', 'q1', 'q2')};
     float r = size * bs;
     vec2 c1 = vec2(bx, yg - r * 1.02 * sq);
     vec2 e1 = (p - c1) / vec2(r * (1.0 + 0.6 * (1.0 - sq)), r * 0.86 * sq);
     float d1 = (length(e1) - 1.0) * r * 0.86;
     vec2 e2 = (p - vec2(bx, yg - r * 0.42)) / vec2(r * 0.46, r * 0.44);
     float d2 = (length(e2) - 1.0) * r * 0.44;
     float kk = r * 0.3;
     float hm = clamp(0.5 + 0.5 * (d2 - d1) / kk, 0.0, 1.0);
     float d = max(mix(d2, d1, hm) - kk * hm * (1.0 - hm), p.y - yg);
     float inside = step(d, 0.0);
     float edge = ${ln('abs(d) / px', '0.4', '1.4')};
     vec2 wc = floor(_st * resolution / 5.0);
     ${HASH('hw', 'wc + fk * 13.0')}
     vec2 wf = fract(_st * resolution / 5.0) - 0.5 - (hw.yz - 0.5) * 0.4;
     float up = clamp((yg - p.y) / (2.0 * r), 0.0, 1.0);
     float wart = step(hw.x, 0.1 + 0.32 * up) * (1.0 - smoothstep(0.18, 0.32, length(wf)));
     float pore = 1.0 - smoothstep(1.2, 2.4, length(p - vec2(bx, c1.y - r * 0.86 * sq)) / px);
     col = col * (1.0 - inside) + ${MID} * 0.5 * wart * inside;
     col = max(col, ${GREY} * edge);
     col = mix(col, ${BLUE2}, pore);
   }
   for (int j = 0; j < 3; j++) {
     float ag = ${sel('j', 'a0', 'a1', 'a2')};
     float am = ${sel('j', 'm0', 'm1', 'm2')};
     vec2 o = vec2(${sel('j', 'x0', 'x1', 'x2')}, ${sel('j', 'y0', 'y1', 'y2')});
     float sd = ${sel('j', 's0', 's1', 's2')};
     if (am <= 0.0 || ag > 9.0) continue;
     float g1 = 1.0 - exp(-ag * 2.4);
     float g2 = 1.0 - exp(-ag * 0.8);
     vec2 C = vec2(o.x + 0.025 * ag + 0.004 * ag * ag, o.y - (0.06 + 0.26 * am) * g1 - 0.01 * ag);
     float rho = size * (0.12 + (1.0 + 1.4 * am) * g2);
     vec2 rad = vec2(rho * (0.4 + 0.6 * g1), rho * (0.75 + 0.25 * g1));
     vec2 q = (p - C) / rad;
     float env = exp(-dot(q, q) * 1.8);
     // the jet: a column from the pore up into the cloud, narrow at the pore, there only while the puff is fresh
     float v = clamp((o.y - p.y) / max(o.y - C.y, 0.001), 0.0, 1.0);
     float jw = rad.x * (0.1 + 0.55 * v);
     float jx = (p.x - mix(o.x, C.x, v)) / jw;
     env = max(env, exp(-jx * jx * 2.0) * step(p.y, o.y) * step(C.y, p.y) * exp(-ag * 1.1) * 0.8);
     env *= exp(-ag / 2.4) * min(1.0, ag * 14.0);
     if (env < 0.003) continue;
     vec2 cell = floor(q * 8.0);
     ${HASH('hs', 'cell + sd')}
     vec2 off = (hs.xy - 0.5) * 0.66 + 0.1 * vec2(sin(ag * 1.7 + hs.z * 6.28), cos(ag * 1.3 + hs.x * 6.28));
     vec2 sp = C + (cell + 0.5 + off) / 8.0 * rad;
     float speck = ${ln('length(p - sp) / px', '0.5', '1.4')} * step(hs.z, 0.3 + 0.55 * am);
     col += ${GREY} * speck * min(1.0, env * 2.2) + ${BLUE} * env * 0.22 * am;
   }
   return vec4(col, 1.0);`)

  // bracket: a trunk (two wavy edges, bark furrows) with n shelves, alternating sides, seen in section: each shelf a
  // half-ellipse, flat underneath, with growth layers at fixed spacing, so a new layer appears at the margin as it
  // grows; the layer still growing is blue. Each shelf grows over 80 s on its own clock, then falls away.
  f('algoBracket', [['n', 6], ['size', 0.2]], `
   float A = resolution.x / resolution.y;
   vec2 p = vec2((_st.x - 0.5) * A, _st.y);
   float px = 1.0 / resolution.y;
   float tw = 0.055;
   float wob = 0.004 * sin(p.y * 21.0) + 0.003 * sin(p.y * 47.0 + 1.3);
   float tx = p.x - wob;
   float trunk = ${ln('abs(abs(tx) - tw) / px', '0.4', '1.4')};
   float inTrunk = step(abs(tx), tw - px);
   float fx = tx + 0.006 * _noise(vec3(tx * 30.0, p.y * 2.5, 0.0));
   float fur = abs(fract(fx / 0.014 + 0.5) - 0.5) * 0.014 / px;
   float bark = ${ln('fur', '0.3', '1.1')} * inTrunk * smoothstep(-0.2, 0.6, _noise(vec3(tx * 60.0, p.y * 6.0, 1.0)));
   vec3 col = ${GREY} * 0.8 * trunk + ${MID} * 0.3 * bark;
   for (int i = 0; i < 10; i++) {
     float fi = float(i);
     if (fi >= n) break;
     ${HASH('h', 'vec2(fi * 1.7 + 0.3, 5.1)')}
     float side = mod(fi, 2.0) < 0.5 ? 1.0 : -1.0;
     float yi = 0.12 + (fi + 0.5) / n * 0.76 + (h.x - 0.5) * 0.5 / n;
     float full = size * (0.65 + 0.7 * h.y);
     float ph = fract(time / 80.0 + h.z);
     float grown = smoothstep(0.0, 0.8, ph);
     float here = 1.0 - smoothstep(0.92, 1.0, ph);
     float rx = full * (0.2 + 0.8 * grown);
     vec2 d = vec2((p.x - side * tw) * side, p.y - yi);
     float ry = d.y < 0.0 ? rx * 0.4 : rx * 0.14;
     vec2 q = d / vec2(rx, ry);
     float lq = length(q);
     float gl = length(vec2(q.x / rx, q.y / ry)) / max(lq, 0.001);
     float away = step(0.0, d.x);
     float inside = step(lq, 1.0) * away;
     float edge = ${ln('abs(lq - 1.0) / (gl * px)', '0.4', '1.4')} * away;
     float zs = full / (9.0 * rx);
     float zd = abs(fract(lq / zs + 0.5) - 0.5) * zs / (gl * px);
     float zone = ${ln('zd', '0.3', '1.1')} * inside * step(zs * 0.5, lq);
     float newest = inside * step(floor(1.0 / zs) * zs, lq);
     vec3 sc = ${MID} * 0.55 * zone + ${BLUE} * 0.45 * newest;
     col = mix(col, sc, inside * here);
     col = max(col, ${GREY} * edge * here);
   }
   return vec4(col, 1.0);`)

  // =====================================================================================
  // shader looks
  // =====================================================================================
  // grid(cells, tilt, react): a blueprint grid with fine sub-lines, still, like graph paper.
  //   cells 3 to 22 large cells over the height; tilt 0 = flat (default), 1 = a sheet seen at an angle (never a
  //   floor to a horizon); react = the bass bends the lines in a wave, its crest blue (default 0: still).
  const grid = (cells = 0.5, tilt = 0, react = 0) =>
    algoGrid(lin(cells, 3, 22), () => 0.35 * p01(tilt), () => Math.min(1.2, music(react, 1.1)), 0)

  // scan(lines, width, react): a scanner bed: scanlines, a lamp bar sweeping left to right with a blue leading
  //   edge and a fading afterglow, a ruler top and bottom. lines 60 to 300 over the height; width a thin bar to a
  //   quarter of the screen; react = the bass widens the bar and speeds it up.
  const scanPos = drift()
  const scan = (lines = 0.5, width = 0.5, react = 0.5) => {
    const w = () => { const x = pm(width, react, 0.4); return 0.015 + 0.2 * x * x }
    return algoScan(lin(lines, 60, 300), () => scanPos(0.13 + music(react, 0.5)), w)
  }

  // radar(count, speed, react): a radar screen: a blue beam with its afterglow over range rings and bearing ticks;
  //   blips light up where the beam passes and fade. count = how many blips; speed 0 = still, 0.5 = a turn in 4.5 s,
  //   1 = a turn in 1.8 s; react = each kick adds blips (they thin out again over a few seconds), the bass lengthens the glow.
  const radarTurns = drift()
  const radarBoost = { v: 0, kicked: kickWatcher(), react: 0.5 }
  const radarTick = perFrame(dt => {
    const B = radarBoost
    B.v *= Math.exp(-dt / 4)
    if (B.kicked()) B.v = Math.min(0.2, B.v + 0.1 * B.react)
  })
  const radar = (count = 0.5, speed = 0.5, react = 0.5) =>
    algoRadar(() => radarTurns(0.55 * p01(speed) ** 1.3),
      () => { radarBoost.react = p01(react); radarTick(); return 0.015 + 0.16 * p01(count) ** 1.5 + radarBoost.v },
      () => 0.5 + music(react, 0.6))

  // bars(count, hold, react): the spectrum (a.fft) as a technical bar chart: hatched bars, an axis with ticks,
  //   dashed gridlines, blue peak-hold marks that wait, then fall. count 6 to 18 bars (the bins are averaged or
  //   spread to fit); hold 0 = the marks sit on the bars, 1 = they wait 2.5 s; react = the bars' gain (0.5 = a.fft as it is).
  const BARS = { lv: new Float32Array(NB), pk: new Float32Array(NB), held: new Float32Array(NB), n: 12, react: 0.5, hold: 0.5 }
  const barsTick = perFrame(dt => {
    const B = BARS, fft = (window.a && a.fft) || [], m = fft.length, n = B.n
    const wait = 2.5 * B.hold ** 1.5
    for (let i = 0; i < NB; i++) {
      let lv = 0
      if (i < n && m) {
        if (n <= m) {                                    // fewer bars than bins: each bar the mean of its bins
          const j0 = Math.floor((i * m) / n), j1 = Math.max(j0 + 1, Math.floor(((i + 1) * m) / n))
          for (let j = j0; j < j1; j++) lv += fft[j] || 0
          lv /= j1 - j0
        } else {                                         // more bars than bins: spread between them
          const x = ((i + 0.5) * m) / n - 0.5, j = Math.floor(x), fr = x - j
          const a0 = fft[clamp(j, 0, m - 1)] || 0, a1 = fft[clamp(j + 1, 0, m - 1)] || 0
          lv = a0 + (a1 - a0) * fr
        }
        lv *= 2 * B.react
      }
      B.lv[i] = lv
      if (B.hold <= 0 || lv >= B.pk[i]) { B.pk[i] = lv; B.held[i] = 0 } else {
        B.held[i] += dt
        if (B.held[i] > wait) B.pk[i] = Math.max(lv, B.pk[i] - 0.6 * dt)
      }
    }
  })
  const bars = (count = 0.5, hold = 0.5, react = 0.5) => {
    const n = () => Math.round(6 + 12 * p01(count))
    const args = [() => { BARS.n = n(); BARS.react = p01(react); BARS.hold = p01(hold); barsTick(); return BARS.n }]
    for (let i = 0; i < NB; i++) args.push(() => BARS.lv[i])
    for (let i = 0; i < NB; i++) args.push(() => BARS.pk[i])
    return algoBars(...args)
  }

  // puff(size, amount, react): three puffballs on the ground, in a section drawing; each puff sends a cloud of spores
  //   out of the pore on top, which rises, spreads and drifts off; the ball squashes as it puffs.
  //   size = how big the balls are; amount = how many spores a puff carries (0 = none);
  //   react 0 = a puff every 3 s by itself, more = a puff on each kick (at most 3 a second), bigger.
  const PUFF = (() => {
    const BX = [0, -0.43, 0.41], BS = [1, 0.6, 0.76], YG = 0.84
    const bursts = [0, 1, 2].map(() => ({ t0: -1e9, amt: 0, x: 0, y: 0, seed: 0, body: 0 }))
    const sq = [1, 1, 1]
    const kicked = kickWatcher()
    const opts = { size: 0.12, amount: 0.5, react: 0.5 }
    let lastBurst = -1e9, next = 0, count = 0
    function burst (t, amt) {
      const b = bursts[next]
      next = (next + 1) % 3
      b.body = Math.random() < 0.5 ? 0 : Math.random() < 0.5 ? 1 : 2
      b.t0 = t; b.amt = clamp(amt, 0, 1.2); b.seed = Math.floor(Math.random() * 997)
      lastBurst = t; count++
    }
    const tick = perFrame((dt, t) => {
      if (t < lastBurst) { lastBurst = -1e9; for (const b of bursts) b.t0 = -1e9 }   // Hydra's clock went back
      const since = t - lastBurst
      const hit = kicked()
      if (hit && opts.react > 0 && since > 0.33) burst(t, opts.amount * (0.5 + opts.react))
      else if (since > (opts.react > 0 ? 4.5 : 3)) burst(t, opts.amount * 0.8)
      sq[0] = sq[1] = sq[2] = 1
      for (const b of bursts) {
        const r = opts.size * BS[b.body], age = t - b.t0
        b.x = BX[b.body]; b.y = YG - r * 1.88                                         // the pore
        if (age < 1.5) sq[b.body] = Math.min(sq[b.body], 1 - 0.16 * Math.min(1, b.amt) * Math.exp(-age * 7))
      }
    })
    return { bursts, sq, opts, tick, count: () => count }
  })()
  const puff = (size = 0.5, amount = 0.5, react = 0.5) => {
    const sz = () => 0.05 + 0.15 * p01(size)
    const B = PUFF.bursts
    const args = [() => { Object.assign(PUFF.opts, { size: sz(), amount: p01(amount), react: p01(react) }); PUFF.tick(); return PUFF.opts.size }]
    for (let j = 0; j < 3; j++) args.push(() => clamp(window.time - B[j].t0, 0, 99), () => B[j].amt, () => B[j].x, () => B[j].y, () => B[j].seed)
    args.push(() => PUFF.sq[0], () => PUFF.sq[1], () => PUFF.sq[2])
    return algoPuff(...args)
  }

  // bracket(count, size, react): shelf fungi on a trunk, side view in section, each with its growth layers; each
  //   shelf grows on its own slow clock, a new layer appearing at the margin, the growing layer blue.
  //   count 2 to 10 shelves; size small to wide shelves; react = they swell on the bass.
  const bracket = (count = 0.5, size = 0.5, react = 0.5) =>
    algoBracket(() => Math.round(2 + 8 * p01(count)), () => 0.1 + 0.2 * pm(size, react, 0.35))

  // =====================================================================================
  // wave(gain, span, react): an oscilloscope of the sound on s17: the live waveform on a graticule, triggered
  //   on a rising zero crossing so a steady tone stands still; older traces fade through blue.
  //   gain = the height of the trace (soft-clipped, never off screen); span 64 to 512 samples across;
  //   react = the bass raises the gain and thickens the trace.
  // =====================================================================================
  const WAVE = (() => {
    let canvas = null, ctx = null, W = 0, H = 0, params = {}, silent = 0
    function fit () {
      const [hw, hh] = hydraSize()
      const w = Math.max(160, hw >> 1), h = Math.max(90, hh >> 1)        // half size: the trace is soft like phosphor
      if (w === W && h === H) return
      W = canvas.width = w; H = canvas.height = h
      ctx.fillStyle = '#000'; ctx.fillRect(0, 0, W, H)
    }
    function step (dt, now, resting) {
      if (resting) { upload('s17', canvas, false); return false }
      fit()
      // older traces lose their red and green first: they fade through blue
      ctx.globalCompositeOperation = 'multiply'
      ctx.fillStyle = 'rgb(64,64,170)'
      ctx.fillRect(0, 0, W, H)
      ctx.globalCompositeOperation = 'source-over'
      const wf = F.audio && F.audio.waveform ? F.audio.waveform() : null
      const gain = num(params.gain, 2), span = clamp(Math.round(num(params.span, 256)), 16, 512)
      ctx.strokeStyle = '#fff'
      ctx.lineWidth = num(params.width, 1.2)
      ctx.lineJoin = 'round'
      ctx.beginPath()
      const mid = H / 2, amp = H * 0.42
      if (!wf || !wf.length) {
        silent++
        ctx.moveTo(0, mid); ctx.lineTo(W, mid)
      } else {
        const n = wf.length, len = Math.min(n, span)
        let s0 = 0
        for (let i = 1; i < n - len; i++) if (wf[i - 1] < 0 && wf[i] >= 0) { s0 = i; break }
        for (let i = 0; i < len; i++) {
          const x = (i / (len - 1)) * W, y = mid - Math.tanh(wf[s0 + i] * gain) * amp
          if (i) ctx.lineTo(x, y); else ctx.moveTo(x, y)
        }
      }
      ctx.stroke()
      upload('s17', canvas, true)
    }
    const timer = simFrame('wave', step)
    let started = false
    function start () {
      if (started) return
      started = true
      canvas = document.createElement('canvas')
      ctx = canvas.getContext('2d', { alpha: false })
      fit()
      addSim(timer)
    }
    return {
      start, timer, set (p) { params = p }, canvas: () => canvas,
      stats: () => ({ size: [W, H], silentFrames: silent, resting: timer.resting, ms: +timer.ms.toFixed(3), frames: timer.frames })
    }
  })()
  function wave (gain = 0.5, span = 0.5, react = 0.5) {
    WAVE.set({
      gain: () => curve(Math.min(1, pm(gain, react, 0.35)), 0.5, 12),
      span: () => Math.round(64 * 8 ** p01(span)),
      width: () => (1.1 + music(react, 2.4)) * Math.max(0.5, hydraSize()[1] / 1440)
    })
    WAVE.start()
    attach('s17', WAVE.canvas(), 'linear')
    return algoScope(window.s17, WAVE.timer.see)
  }
  Object.defineProperty(wave, 'stats', { get: WAVE.stats, enumerable: true })

  // =====================================================================================
  // life(density, speed, react): Conway's Game of Life on s18, about 200 x 112 cells drawn as small squares;
  //   newborn cells are blue, dead ones leave a faint trace. Keeps its board while you change the code.
  //   density 0 = only what the kicks seed, 1 = a dense soup is sown wherever it thins out;
  //   speed 1.5, 8, 40 generations a second at 0, 0.5, 1;
  //   react = each kick seeds gliders, spaceships and methuselahs (acorn, R-pentomino); the bass speeds it up.
  //   life.reset()   a new board        life.seed('glider', 0.5, 0.5)   a pattern there (0..1 of the screen)
  // =====================================================================================
  const LIFE = (() => {
    const GW = 200
    const PATTERNS = {
      glider: [[1, 0], [2, 1], [0, 2], [1, 2], [2, 2]],
      lwss: [[1, 0], [4, 0], [0, 1], [0, 2], [4, 2], [0, 3], [1, 3], [2, 3], [3, 3]],
      rpentomino: [[1, 0], [2, 0], [0, 1], [1, 1], [1, 2]],
      acorn: [[1, 0], [3, 1], [0, 2], [1, 2], [4, 2], [5, 2], [6, 2]],
      diehard: [[6, 0], [0, 1], [1, 1], [1, 2], [5, 2], [6, 2], [7, 2]]
    }
    const KICK = ['glider', 'glider', 'glider', 'lwss', 'rpentomino', 'acorn', 'diehard']
    const SOW = ['rpentomino', 'acorn', 'rpentomino', 'acorn', 'diehard']      // methuselahs: small seeds, long lives
    let gw = 0, gh = 0, cells = null, next = null, age = null, ghost = null, fresh = null
    let canvas = null, ctx = null, img = null, px = null
    let acc = 0, gens = 0, pop = 0, sowAt = 0, resets = 0, seeded = 0, params = {}
    const kicked = kickWatcher()

    function size () {
      const [w, h] = hydraSize()
      return [GW, clamp(Math.round((GW * h) / w), 40, 240)]
    }
    function alloc () {
      ;[gw, gh] = size()
      const n = gw * gh
      cells = new Uint8Array(n); next = new Uint8Array(n); age = new Uint8Array(n); ghost = new Uint8Array(n); fresh = new Uint8Array(n)
      canvas.width = gw; canvas.height = gh
      img = ctx.createImageData(gw, gh)
      px = new Uint32Array(img.data.buffer)
      pop = 0; acc = 0
    }
    function put (x, y) {
      x = ((x % gw) + gw) % gw; y = ((y % gh) + gh) % gh
      const i = y * gw + x
      if (!cells[i]) { cells[i] = 1; age[i] = 0; pop++ }
    }
    function stamp (name, x, y) {
      const p = PATTERNS[name] || PATTERNS.glider
      const fx = Math.random() < 0.5 ? -1 : 1, fy = Math.random() < 0.5 ? -1 : 1, swap = Math.random() < 0.5
      for (const [u, w] of p) put(x + fx * (swap ? w : u), y + fy * (swap ? u : w))
      seeded++
    }
    // a round patch of random cells, thinning toward its rim
    function sow (cx, cy, r, fill) {
      for (let y = -r; y <= r; y++) {
        for (let x = -r; x <= r; x++) {
          const d = (x * x + y * y) / (r * r)
          if (d <= 1 && Math.random() < fill * (1 - d * 0.6)) put(cx + x, cy + y)
        }
      }
    }
    function soup (n) {
      for (let i = 0; i < n; i++) sow((Math.random() * gw) | 0, (Math.random() * gh) | 0, 5 + ((Math.random() * 6) | 0), 0.45)
    }
    function generation () {
      const w = gw, h = gh, c = cells, nx = next
      let p = 0
      for (let y = 0; y < h; y++) {
        const up = ((y + h - 1) % h) * w, row = y * w, dn = ((y + 1) % h) * w
        for (let x = 0; x < w; x++) {
          const l = x === 0 ? w - 1 : x - 1, r = x === w - 1 ? 0 : x + 1
          const n = c[up + l] + c[up + x] + c[up + r] + c[row + l] + c[row + r] + c[dn + l] + c[dn + x] + c[dn + r]
          const i = row + x
          if (c[i] ? n === 2 || n === 3 : n === 3) {
            nx[i] = 1; p++
            if (c[i]) age[i] = age[i] < 255 ? age[i] + 1 : 255
            else { age[i] = 0; fresh[i] = ghost[i] < 40 ? 1 : 0 }   // born where nothing lived lately: new ground
          } else {
            nx[i] = 0
            ghost[i] = c[i] ? 255 : (ghost[i] * 0.7) | 0
          }
        }
      }
      cells = nx; next = c; pop = p; gens++
    }
    function paint () {
      for (let i = 0; i < px.length; i++) {
        // blue = born on new ground in the last two generations (gliders, growth fronts); blinkers stay grey
        const on = cells[i]
        const young = on && fresh[i] && age[i] < 2 ? 255 - age[i] * 130 : 0
        px[i] = 0xff000000 | (ghost[i] << 16) | (young << 8) | (on ? 255 : 0)
      }
      ctx.putImageData(img, 0, 0)
    }
    function step (dt, now, resting) {
      if (resting) { upload('s18', canvas, false); return false }
      const [w, h] = size()
      let changed = false
      if (w !== gw || h !== gh) { alloc(); soup(14); changed = true }
      if (kicked()) {
        const n = Math.floor(num(params.kick, 0.5) * 3 + Math.random())
        for (let i = 0; i < n; i++) stamp(KICK[(Math.random() * KICK.length) | 0], (Math.random() * gw) | 0, (Math.random() * gh) | 0)
        if (n) changed = true
      }
      // keep it alive: sow a patch of soup when the population falls under the target; never let it go empty
      if (now > sowAt) {
        sowAt = now + 800
        const target = num(params.density, 0.06) * gw * gh
        if (pop < target) {
          if (Math.random() < 0.6) stamp(SOW[(Math.random() * SOW.length) | 0], (Math.random() * gw) | 0, (Math.random() * gh) | 0)
          else soup(1)
          changed = true
        } else if (pop === 0) { stamp('acorn', gw >> 1, gh >> 1); changed = true }
      }
      acc = Math.min(acc + (num(params.rate, 8) * dt) / 60, 3)
      while (acc >= 1) { generation(); acc -= 1; changed = true }
      if (changed) paint()
      upload('s18', canvas, changed)
      return changed
    }
    const timer = simFrame('life', step)
    let started = false
    function start () {
      if (started) return
      started = true
      canvas = document.createElement('canvas')
      ctx = canvas.getContext('2d', { alpha: false })
      alloc(); soup(14); paint()
      addSim(timer)
    }
    function reset () {
      if (!started) { start(); return }
      timer.unbreak()
      resets++
      alloc(); soup(14); paint()
      upload('s18', canvas, true)
    }
    function seed (name = 'glider', fx, fy) {
      start()
      const x = Number.isFinite(fx) ? Math.round(clamp(fx, 0, 1) * (gw - 1)) : (Math.random() * gw) | 0
      const y = Number.isFinite(fy) ? Math.round(clamp(fy, 0, 1) * (gh - 1)) : (Math.random() * gh) | 0
      stamp(PATTERNS[name] ? name : 'glider', x, y)
      paint(); upload('s18', canvas, true)
    }
    return {
      start, reset, seed, timer, set (p) { params = p }, canvas: () => canvas, gw: () => gw, gh: () => gh,
      stats: () => ({ cells: [gw, gh], alive: pop, generations: gens, seeded, resets, resting: timer.resting, ms: +timer.ms.toFixed(3), frames: timer.frames })
    }
  })()
  const lifeChain = () => algoLife(window.s18, () => (LIFE.timer.see(), LIFE.gw()), () => LIFE.gh())
  function life (density = 0.5, speed = 0.5, react = 0.5) {
    LIFE.set({
      density: () => 0.12 * p01(density),                          // share of the board kept alive
      rate: () => curve(Math.min(1, pm(speed, react, 0.3)), 1.5, 12),     // at most 12 a second: less flicker
      kick: () => p01(react)
    })
    LIFE.start()
    attach('s18', LIFE.canvas(), 'nearest')
    return lifeChain()
  }
  life.reset = () => { LIFE.reset(); attach('s18', LIFE.canvas(), 'nearest'); return lifeChain() }
  life.seed = (name, x, y) => { LIFE.seed(name, x, y); attach('s18', LIFE.canvas(), 'nearest'); return lifeChain() }
  Object.defineProperty(life, 'stats', { get: LIFE.stats, enumerable: true })

  // =====================================================================================
  // graph(nodes, links, react): a network diagram on s19, the wood wide web: nodes as small squares, links as
  //   hairlines, laid out by forces and slowly re-arranging as links move. The best-linked node (the hub, in a
  //   hollow square) is the mother tree: each kick sends a blue pulse from it along the links and adds nodes.
  //   nodes 12 to 80; links 0 = a tree, 1 = many loops; react = pulses and new nodes on the kicks (0 = none).
  //   graph.reset()   a new network         graph.pulse()   a pulse by hand
  // =====================================================================================
  const GRAPH = (() => {
    const MAXN = 80
    const PULSE_SPEED = 0.8                    // path length (0..1 of the farthest node) per second
    let canvas = null, ctx = null, W = 0, H = 0
    let nodes = [], edges = [], hub = null, dmax = 1
    let params = {}, odd = false, resets = 0, pulses = 0, nextCount = 0, nextWire = 0
    const kicked = kickWatcher()
    const kicks = [-1e9, -1e9, -1e9], front = [-1, -1, -1]
    let ki = 0

    const unit = () => Math.max(1, H / 720)
    function addNode (x, y) { const n = { x, y, deg: 0, d: 0, fx: 0, fy: 0, adj: null }; nodes.push(n); return n }
    function linked (a, b) { for (const e of edges) if ((e.a === a && e.b === b) || (e.a === b && e.b === a)) return true; return false }
    function link (a, b) { if (!a || !b || a === b || linked(a, b)) return false; edges.push({ a, b }); a.deg++; b.deg++; return true }
    function unlink (i) { const e = edges[i]; edges.splice(i, 1); e.a.deg--; e.b.deg--; return e }
    // a node chosen by its links (the well linked are chosen more): a few hubs, many small nodes
    function pick (not) {
      let total = 0
      for (const n of nodes) if (n !== not) total += n.deg + 1
      let r = Math.random() * total
      for (const n of nodes) if (n !== not) { r -= n.deg + 1; if (r <= 0) return n }
      return nodes[0]
    }
    function sprout (parent) {
      if (nodes.length >= MAXN || !nodes.length) return null
      parent = parent || pick()
      const a = Math.random() * TAU, r = 14 * unit()
      const n = addNode(clamp(parent.x + Math.cos(a) * r, 0, W), clamp(parent.y + Math.sin(a) * r, 0, H))
      link(n, parent)
      return n
    }
    function prune () {
      const leaves = nodes.filter(n => n.deg <= 1 && n !== hub)
      if (!leaves.length) return
      const n = leaves[(Math.random() * leaves.length) | 0]
      for (let i = edges.length - 1; i >= 0; i--) if (edges[i].a === n || edges[i].b === n) unlink(i)
      nodes.splice(nodes.indexOf(n), 1)
    }
    function connected () {
      if (!nodes.length) return true
      for (const n of nodes) n.adj = []
      for (const e of edges) { e.a.adj.push(e.b); e.b.adj.push(e.a) }
      const seen = new Set([nodes[0]]), todo = [nodes[0]]
      while (todo.length) for (const m of todo.pop().adj) if (!seen.has(m)) { seen.add(m); todo.push(m) }
      return seen.size === nodes.length
    }
    // keep the loops near the target: add a link between near nodes, or drop one that leaves the network whole;
    // and now and then a leaf moves to another node: the network keeps re-arranging
    function rewire () {
      const extra = edges.length - (nodes.length - 1)
      const want = Math.round((nodes.length - 1) * 0.8 * num(params.links, 0.5))
      if (extra < want) {
        const a = nodes[(Math.random() * nodes.length) | 0]
        let best = null, bd = Infinity
        for (const b of nodes) {
          if (b === a || linked(a, b)) continue
          const d = (a.x - b.x) ** 2 + (a.y - b.y) ** 2
          if (d < bd) { bd = d; best = b }
        }
        link(a, best)
      } else if (extra > 0 && (extra > want || Math.random() < 0.5)) {
        for (let tries = 0; tries < 6; tries++) {
          const i = (Math.random() * edges.length) | 0
          if (edges[i].a.deg < 2 || edges[i].b.deg < 2) continue
          const e = unlink(i)
          if (connected()) break
          link(e.a, e.b)
        }
      }
      // a leaf moves to another node close by (the better linked are chosen more): local re-arranging, no long crossings
      if (Math.random() < 0.6) {
        const leaves = nodes.filter(n => n.deg === 1 && n !== hub)
        const n = leaves[(Math.random() * leaves.length) | 0]
        if (n) {
          const i = edges.findIndex(e => e.a === n || e.b === n)
          const e = unlink(i), was = e.a === n ? e.b : e.a
          const near = nodes.filter(m => m !== n && m !== was)
            .sort((p, q) => (p.x - n.x) ** 2 + (p.y - n.y) ** 2 - ((q.x - n.x) ** 2 + (q.y - n.y) ** 2)).slice(0, 5)
          let total = 0
          for (const m of near) total += m.deg + 1
          let r = Math.random() * total, to = was
          for (const m of near) { r -= m.deg + 1; if (r <= 0) { to = m; break } }
          if (!link(n, to)) link(n, was)
        }
      }
    }
    function seed () {
      nodes = []; edges = []
      hub = addNode(W / 2, H / 2)
      const target = Math.round(num(params.count, 46) * 0.7)
      for (let i = 1; i < target; i++) sprout()
      for (let i = 0; i < 300; i++) layout(1, 10)        // a quick first layout, so it opens out at once
      for (let i = 0; i < target; i++) rewire()
    }
    // Fruchterman-Reingold forces, the step capped at a slow speed: calm, always settling, never frozen
    function layout (dt, capPx = 0.7) {
      const n = nodes.length
      if (!n) return
      const k = Math.sqrt((W * H * 0.2) / n), k2 = k * k
      for (const a of nodes) { a.fx = 0; a.fy = 0 }
      for (let i = 0; i < n; i++) {
        const a = nodes[i]
        for (let j = i + 1; j < n; j++) {
          const b = nodes[j]
          let dx = a.x - b.x, dy = a.y - b.y, d2 = dx * dx + dy * dy
          if (d2 < 1) { dx = Math.random() - 0.5; dy = Math.random() - 0.5; d2 = 1 }
          const f = k2 / d2
          a.fx += dx * f; a.fy += dy * f; b.fx -= dx * f; b.fy -= dy * f
        }
      }
      for (const e of edges) {
        const dx = e.b.x - e.a.x, dy = e.b.y - e.a.y
        const f = Math.sqrt(dx * dx + dy * dy) / k
        e.a.fx += dx * f; e.a.fy += dy * f; e.b.fx -= dx * f; e.b.fy -= dy * f
      }
      // a pull to the middle, a little stronger across the short side, and soft walls near the edges
      const gx = (k * 1.4) / (W * 0.5), gy = (k * 1.8) / (H * 0.5), cap = capPx * unit() * dt, m = 0.06
      const wx = W * 0.12, wy = H * 0.12
      for (const a of nodes) {
        a.fx += (W / 2 - a.x) * gx; a.fy += (H / 2 - a.y) * gy
        if (a.x < wx) a.fx += (wx - a.x) * k * 0.05; else if (a.x > W - wx) a.fx -= (a.x - W + wx) * k * 0.05
        if (a.y < wy) a.fy += (wy - a.y) * k * 0.05; else if (a.y > H - wy) a.fy -= (a.y - H + wy) * k * 0.05
        const f = Math.hypot(a.fx, a.fy)
        if (f > 0) { const s = Math.min(f, cap) / f; a.x += a.fx * s; a.y += a.fy * s }
        a.x = clamp(a.x, W * m, W * (1 - m)); a.y = clamp(a.y, H * m, H * (1 - m))
      }
    }
    // path length from the hub along the links (Dijkstra; 80 nodes at most)
    function distances () {
      let best = hub && nodes.includes(hub) ? hub : nodes[0]
      for (const n of nodes) if (n.deg >= best.deg + 2) best = n            // the hub changes only for a clearly better one
      hub = best
      for (const n of nodes) { n.d = Infinity; n.done = false; n.adj = [] }
      for (const e of edges) { const l = Math.hypot(e.a.x - e.b.x, e.a.y - e.b.y); e.a.adj.push([e.b, l]); e.b.adj.push([e.a, l]) }
      hub.d = 0
      dmax = 1
      for (;;) {
        let u = null
        for (const n of nodes) if (!n.done && n.d < Infinity && (!u || n.d < u.d)) u = n
        if (!u) break
        u.done = true
        if (u.d > dmax) dmax = u.d
        for (const [m, l] of u.adj) if (u.d + l < m.d) m.d = u.d + l
      }
      for (const n of nodes) if (n.d === Infinity) n.d = dmax
    }
    function draw () {
      distances()
      const s = unit()
      ctx.globalCompositeOperation = 'source-over'
      ctx.fillStyle = '#000'
      ctx.fillRect(0, 0, W, H)
      ctx.lineWidth = s
      for (const e of edges) {
        const g = ctx.createLinearGradient(e.a.x, e.a.y, e.b.x, e.b.y)
        g.addColorStop(0, `rgb(150,${Math.round((150 * e.a.d) / dmax)},0)`)
        g.addColorStop(1, `rgb(150,${Math.round((150 * e.b.d) / dmax)},0)`)
        ctx.strokeStyle = g
        ctx.beginPath(); ctx.moveTo(e.a.x, e.a.y); ctx.lineTo(e.b.x, e.b.y); ctx.stroke()
      }
      for (const n of nodes) {
        const r = (n.deg > 4 ? 3 : n.deg > 1 ? 2 : 1.5) * s
        ctx.fillStyle = `rgb(255,${Math.round((255 * n.d) / dmax)},255)`
        ctx.fillRect(Math.round(n.x - r), Math.round(n.y - r), Math.round(2 * r), Math.round(2 * r))
      }
      ctx.strokeStyle = 'rgb(255,0,255)'
      ctx.strokeRect(Math.round(hub.x - 7 * s) + 0.5, Math.round(hub.y - 7 * s) + 0.5, Math.round(14 * s), Math.round(14 * s))
    }
    function fit () {
      const [w, h] = hydraSize()
      if (w === W && h === H) return
      const sx = W ? w / W : 1, sy = H ? h / H : 1
      for (const n of nodes) { n.x *= sx; n.y *= sy }
      W = canvas.width = w; H = canvas.height = h
    }
    function pulse (now = performance.now(), force = false) {
      const last = kicks[(ki + 2) % 3]
      if (!force && now - last < 450) return               // at most two pulses at a time on a fast beat
      kicks[ki] = now; ki = (ki + 1) % 3; pulses++
    }
    function step (dt, now, resting) {
      if (resting) { upload('s19', canvas, false); return false }
      fit()
      const react = num(params.react, 0.5)
      if (kicked() && react > 0) {
        pulse(now)
        const extra = Math.floor(react * 2 + Math.random())
        for (let i = 0; i < extra; i++) sprout()
      }
      for (let i = 0; i < 3; i++) {
        const f = ((now - kicks[i]) / 1000) * PULSE_SPEED
        front[i] = f >= 0 && f < 1.15 ? f : -1
      }
      if (now > nextCount) {                               // toward the asked number of nodes, one at a time
        nextCount = now + 500
        const target = Math.round(num(params.count, 46))
        if (nodes.length < target) sprout(); else if (nodes.length > target) prune()
      }
      if (now > nextWire) { nextWire = now + 1100; for (let i = 0; i < 3; i++) rewire() }
      layout(dt)
      // the network moves a pixel at most a frame: draw and copy it every other frame (the pulse moves in the shader)
      odd = !odd
      if (odd) draw()
      upload('s19', canvas, odd)
    }
    const timer = simFrame('graph', step)
    let started = false
    function start () {
      if (started) return
      started = true
      canvas = document.createElement('canvas')
      ctx = canvas.getContext('2d', { alpha: false })
      fit(); seed(); draw()
      addSim(timer)
    }
    function reset () {
      if (!started) { start(); return }
      timer.unbreak()
      resets++
      seed(); draw(); upload('s19', canvas, true)
    }
    return {
      start, reset, timer, front, pulse: () => pulse(performance.now(), true), set (p) { params = p }, canvas: () => canvas,
      stats: () => ({ nodes: nodes.length, links: edges.length, hubLinks: hub ? hub.deg : 0, pulses, resets, resting: timer.resting, ms: +timer.ms.toFixed(3), frames: timer.frames })
    }
  })()
  let graphBlue = () => 1
  const graphChain = () => {
    const fr = GRAPH.front
    return algoGraph(window.s19, () => fr[0], () => fr[1], () => fr[2], () => (GRAPH.timer.see(), graphBlue()))
  }
  function graph (nodes = 0.5, links = 0.5, react = 0.5) {
    GRAPH.set({ count: () => Math.round(12 + 68 * p01(nodes)), links: () => p01(links), react: () => p01(react) })
    graphBlue = () => 2 * p01(react)
    GRAPH.start()
    attach('s19', GRAPH.canvas(), 'linear')
    return graphChain()
  }
  graph.reset = () => { GRAPH.reset(); attach('s19', GRAPH.canvas(), 'linear'); return graphChain() }
  graph.pulse = () => { GRAPH.start(); attach('s19', GRAPH.canvas(), 'linear'); GRAPH.pulse(); return graphChain() }
  Object.defineProperty(graph, 'stats', { get: GRAPH.stats, enumerable: true })

  // =====================================================================================
  // glyphs(size, speed, react): the code you are running, as a dense wall of JetBrains Mono characters on s20,
  //   scrolling slowly up; what you just typed or dragged shows blue for a moment, then greys.
  //   size 7 to 26 px characters; speed 0 = still, 0.5 = a line a second, 1 = four; react = the bass lights
  //   more characters, in drifting patches.
  // =====================================================================================
  const GLYPHS = (() => {
    let canvas = null, ctx = null, W = 0, H = 0, Hc = 0, fs = 0, cw = 8, lh = 16, cols = 0, rows = 0
    let params = {}, dirty = true, lastDraw = 0, prev = null, changedAt = -1e9, draws = 0
    function draw () {
      const code = F.cm ? F.cm.getValue() : ''
      const one = code.replace(/\/\/[^\n]*/g, '').replace(/\s+/g, ' ').trim() || 'Hydra 0pent0cl0se'
      // the last edit: what differs from the text before, found from both ends (one insertion, deletion or change).
      // A new scene (most of the text new) is not an edit: nothing turns blue.
      let a = -1, b = -1
      if (prev !== null && prev !== one) {
        const m = Math.min(one.length, prev.length)
        let p = 0, s = 0
        while (p < m && one[p] === prev[p]) p++
        while (s < m - p && one[one.length - 1 - s] === prev[prev.length - 1 - s]) s++
        if (one.length - s - p < Math.max(8, one.length * 0.5)) {
          a = p; b = Math.max(p + 1, one.length - s)
          changedAt = performance.now()
        }
      }
      if (prev === one && draws) { a = -2 }               // a redraw for size only: keep the blue as it was
      prev = one
      ctx.font = `${fs}px "JetBrains Mono", ui-monospace, monospace`
      cw = ctx.measureText('0').width || fs * 0.6
      lh = Math.round(fs * 1.3)
      cols = Math.ceil(W / cw)
      rows = Math.ceil(H / lh)
      if (canvas.height !== rows * lh || canvas.width !== W) { canvas.width = W; canvas.height = rows * lh }
      Hc = canvas.height
      ctx.font = `${fs}px "JetBrains Mono", ui-monospace, monospace`
      ctx.textBaseline = 'top'
      ctx.fillStyle = '#000'
      ctx.fillRect(0, 0, W, Hc)
      const unit = one + '   '
      const total = cols * rows
      const flow = unit.repeat(Math.ceil(total / unit.length) + 1)
      const top = Math.round((lh - fs) / 2)
      ctx.fillStyle = 'rgb(255,0,0)'
      for (let r = 0; r < rows; r++) ctx.fillText(flow.substr(r * cols, cols), 0, r * lh + top)
      if (a === -2) a = mark.a, b = mark.b
      mark.a = a; mark.b = b
      if (a >= 0 && b > a) {
        ctx.fillStyle = 'rgb(255,0,255)'
        for (let off = 0; off < total; off += unit.length) {
          let i = off + a
          const end = Math.min(off + b, total)
          while (i < end) {                                // the edit may run over the end of a row
            const r = Math.floor(i / cols), c = i % cols, n = Math.min(end - i, cols - c)
            ctx.fillText(flow.substr(i, n), c * cw, r * lh + top)
            i += n
          }
        }
      }
      draws++
    }
    const mark = { a: -1, b: -1 }
    function step (dt, now, resting) {
      if (resting) { upload('s20', canvas, false); return false }
      const [w, h] = hydraSize()
      const size = Math.max(6, Math.round((num(params.size, 13) * h) / 720))
      if (w !== W || h !== H || size !== fs) { W = w; H = h; fs = size; dirty = true }
      if (dirty && now - lastDraw > 90) { draw(); lastDraw = now; dirty = false; upload('s20', canvas, true); return true }
      upload('s20', canvas, false)
      return false
    }
    const timer = simFrame('glyphs', step)
    let started = false
    function start () {
      if (started) return
      started = true
      canvas = document.createElement('canvas')
      ctx = canvas.getContext('2d', { alpha: false })
      ;[W, H] = hydraSize()
      fs = Math.max(6, Math.round((num(params.size, 13) * H) / 720))
      draw()
      if (F.cm && F.cm.on) F.cm.on('changes', () => { dirty = true })
      if (document.fonts && document.fonts.load) document.fonts.load('16px "JetBrains Mono"').then(() => { dirty = true }, () => {})
      addSim(timer)
    }
    return {
      start, timer, set (p) { params = p }, canvas: () => canvas,
      cw: () => cw, lh: () => lh, W: () => W, Hc: () => Hc || 1,
      fresh: () => Math.exp(-(performance.now() - changedAt) / 1500),
      stats: () => ({ grid: [cols, rows], font: fs, draws, resting: timer.resting, ms: +timer.ms.toFixed(3), frames: timer.frames })
    }
  })()
  const glyphScroll = drift()
  function glyphs (size = 0.5, speed = 0.5, react = 0.5) {
    GLYPHS.set({ size: () => curve(size, 7, 26) })
    GLYPHS.start()
    attach('s20', GLYPHS.canvas(), 'nearest')
    return algoGlyphs(window.s20, () => GLYPHS.cw(), () => GLYPHS.lh(), () => GLYPHS.W(), () => GLYPHS.Hc(),
      () => Math.floor(glyphScroll(GLYPHS.lh() * 4 * p01(speed) ** 2)) % GLYPHS.Hc(),
      () => 0.5 - music(react, 0.9),
      () => (GLYPHS.timer.see(), GLYPHS.fresh()))
  }
  Object.defineProperty(glyphs, 'stats', { get: GLYPHS.stats, enumerable: true })

  // =====================================================================================
  // coral(branch, height, react): coral fungus (Ramaria) on s21: clumps of upright branches that fork again and
  //   again as they grow, drawn as outlined tubes; what is growing now is blue. When grown it rests, fades, and
  //   new clumps start. branch 0 = few forks, 1 = dense, some in three; height = how tall the clumps grow;
  //   react = the bass makes it fork more, the loudness makes it grow faster.
  //   coral.reset()   new clumps now
  // =====================================================================================
  const CORAL = (() => {
    const CYCLE = 60000                         // ms of growth encoded in green (0..1)
    const MAXTIPS = 700
    let canvas = null, ctx = null, W = 0, H = 0
    let tips = [], params = {}, born = 0, rest = 0, fading = 0, odd = false, pending = false, resets = 0, grown = 0, cycles = 0
    function clear () {
      ctx.globalCompositeOperation = 'source-over'
      ctx.fillStyle = '#000'
      ctx.fillRect(0, 0, W, H)
      tips = []
    }
    function plant () {
      clear()
      born = performance.now(); rest = 0; fading = 0; cycles++
      const s = H / 720
      const ground = Math.round(H * 0.94)
      ctx.fillStyle = 'rgb(150,0,0)'                  // the ground: a hairline, as in a section drawing
      ctx.fillRect(0, ground, W, Math.max(1, Math.round(s)))
      const clumps = W / H > 1.5 ? 3 : 2
      const tall = num(params.height, 0.78) * H         // the length a branch line adds up to, base to tip
      for (let i = 0; i < clumps; i++) {
        const x = W * ((i + 0.5) / clumps + (Math.random() - 0.5) * 0.1)
        const big = i === clumps >> 1 ? 1.1 : 0.85 + Math.random() * 0.1
        const stems = Math.random() < 0.5 ? 3 : 2
        for (let k = 0; k < stems; k++) {
          const o = k - (stems - 1) / 2
          tips.push({ x: x + o * 9 * s, y: ground, a: -Math.PI / 2 + o * 0.22 + (Math.random() - 0.5) * 0.1, len: tall * big * 0.12, unit: tall * big, grown: 0, gen: 0, w: (10 + Math.random() * 3) * s * big })
        }
      }
    }
    function fit () {
      const [w, h] = hydraSize()
      if (w === W && h === H) return false
      W = canvas.width = w; H = canvas.height = h
      return true
    }
    // one frame of growth: every tip moves on, turning upward (the branches end up near parallel, as in Ramaria);
    // at the end of its length it forks in two or three, or ends in a blunt tip
    function growTips (dt, now) {
      const s = H / 720
      const speed = num(params.speed, 0.5) * s * dt
      const br = clamp(num(params.branch, 0.5), 0, 1.5)
      const maxGen = 4 + Math.round(3 * Math.min(1, br))
      const ink = `rgb(255,${1 + Math.round(clamp((now - born) / CYCLE, 0, 1) * 254)},0)`   // green: when it grew
      const buckets = new Map()                 // segments by width, one path each
      const ends = []
      const kept = []
      for (const t of tips) {
        const x0 = t.x, y0 = t.y
        t.a += (-Math.PI / 2 - t.a) * 0.011 * dt + (Math.random() - 0.5) * 0.05 * Math.sqrt(dt)
        t.x += Math.cos(t.a) * speed; t.y += Math.sin(t.a) * speed; t.grown += speed
        const key = Math.round(t.w * 2) / 2
        let list = buckets.get(key)
        if (!list) buckets.set(key, (list = []))
        list.push(x0, y0, t.x, t.y)
        if (t.grown < t.len && t.y > 2) { kept.push(t); continue }
        if (t.gen >= maxGen || t.w < 1.2 * s || t.y <= 2 || tips.length + kept.length > MAXTIPS) { ends.push(t); grown++; continue }
        const n = Math.random() < 0.05 + 0.4 * br ? 3 : 2
        const spread = (0.5 - 0.04 * t.gen) * (0.7 + 0.6 * Math.random())
        const w = Math.max(s, t.w * 0.76)
        const bx = t.x - Math.cos(t.a) * t.w * 0.35, by = t.y - Math.sin(t.a) * t.w * 0.35   // start inside the parent: a closed fork
        for (let c = 0; c < n; c++) {
          const off = n === 2 ? (c ? 1 : -1) * spread : (c - 1) * spread * 1.15
          kept.push({ x: bx, y: by, a: t.a + off + (Math.random() - 0.5) * 0.08, len: t.unit * 0.15 * 0.86 ** (t.gen + 1) * (0.75 + 0.5 * Math.random()) + t.w * 0.35, unit: t.unit, grown: 0, gen: t.gen + 1, w })
        }
      }
      tips = kept
      // outlined tubes: a grey stroke, then a black one inside it; thin branches are a single line. Butt caps,
      // so a new piece never paints over the inside of the piece before it
      ctx.globalCompositeOperation = 'source-over'
      ctx.lineCap = 'butt'
      const lw = 1.3 * s
      for (const pass of [0, 1]) {
        for (const [w, list] of buckets) {
          if (pass === 1 && w < 4 * s) continue
          ctx.lineWidth = pass ? w - 2 * lw : w < 4 * s ? Math.max(s, w * 0.45) : w
          ctx.strokeStyle = pass ? '#000' : ink
          ctx.beginPath()
          for (let i = 0; i < list.length; i += 4) { ctx.moveTo(list[i], list[i + 1]); ctx.lineTo(list[i + 2], list[i + 3]) }
          ctx.stroke()
        }
      }
      // the blunt tips: a round end on each tube, a dot on each thin branch
      ctx.strokeStyle = ink; ctx.fillStyle = ink; ctx.lineWidth = lw
      for (const t of ends) {
        ctx.beginPath()
        if (t.w >= 4 * s) { ctx.arc(t.x, t.y, t.w / 2 - lw / 2, t.a - Math.PI / 2, t.a + Math.PI / 2); ctx.stroke() } else { ctx.arc(t.x, t.y, Math.max(lw, t.w * 0.5) * 0.75, 0, TAU); ctx.fill() }
      }
    }
    function step (dt, now, resting) {
      if (resting) { upload('s21', canvas, false); return false }
      if (fit()) plant()
      let drew = false
      if (fading > 0) {
        ctx.globalCompositeOperation = 'source-over'
        ctx.fillStyle = `rgba(0,0,0,${(1 - Math.pow(0.94, dt)).toFixed(4)})`
        ctx.fillRect(0, 0, W, H)
        fading -= dt
        if (fading <= 0) plant()
        drew = true
      } else if (tips.length) {
        growTips(dt, now)
        drew = true
      } else {
        rest += dt
        if (rest > 360) fading = 100               // grown: rest 6 s, fade 1.7 s, then new clumps
      }
      // copy to the graphics card every other frame while it draws, and once more when it stops
      if (drew) pending = true
      odd = !odd
      const send = pending && (odd || !drew)
      if (send) pending = false
      upload('s21', canvas, send)
      return drew
    }
    const timer = simFrame('coral', step)
    let started = false
    function start () {
      if (started) return
      started = true
      canvas = document.createElement('canvas')
      ctx = canvas.getContext('2d', { alpha: false })
      fit(); plant()
      addSim(timer)
    }
    function reset () {
      if (!started) { start(); return }
      timer.unbreak()
      resets++
      plant(); upload('s21', canvas, true)
    }
    return {
      start, reset, timer, set (p) { params = p }, canvas: () => canvas,
      now: () => clamp((performance.now() - born) / CYCLE, 0, 1.2),
      stats: () => ({ tips: tips.length, ended: grown, cycles, resets, fading: fading > 0, resting: timer.resting, ms: +timer.ms.toFixed(3), frames: timer.frames })
    }
  })()
  const coralChain = () => algoCoral(window.s21, () => (CORAL.timer.see(), CORAL.now()))
  function coral (branch = 0.5, height = 0.5, react = 0.5) {
    CORAL.set({
      branch: () => pm(branch, react, 0.6),
      height: () => 0.45 + 0.65 * p01(height),
      speed: () => 0.5 + (window.mic ? mic.level : 0) * p01(react) * 1.2         // pixels a frame at 720p
    })
    CORAL.start()
    attach('s21', CORAL.canvas(), 'linear')
    return coralChain()
  }
  coral.reset = () => { CORAL.reset(); attach('s21', CORAL.canvas(), 'linear'); return coralChain() }
  Object.defineProperty(coral, 'stats', { get: CORAL.stats, enumerable: true })

  const names = { grid, scan, radar, wave, life, graph, glyphs, bars, coral, puff, bracket }
  Object.assign(window, names)
  const list = Array.isArray(window.fungi) ? window.fungi : []
  window.fungi = list.concat(Object.keys(names).filter(n => !list.includes(n)))   // type fungi to see the list
})()
