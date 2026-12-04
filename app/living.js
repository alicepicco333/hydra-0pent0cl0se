// Hydra 0pent0cl0se living sources: two simulations that keep running while you play, and a glow. Use them like osc():
//   grow()       mycelium: tips wander, branch and fuse into a network; a kick sends a blue pulse along it (s10)
//   physarum()   slime mould (Physarum polycephalum): 12 000 agents build and reroute a network of veins (s11)
//   glow()       bioluminescent caps (Mycena, foxfire) that breathe with the bass (a plain Hydra chain)
//
//   grow().out()      physarum().diff(grow()).out()      glow().add(grow()).out()
//   grow().modulate(noise(3), 0.02).out()
//
// The first call starts a simulation, later calls only change its parameters: the network keeps growing
// while you change the code, also when it is not on screen. grow.reset() and physarum.reset() start again.
// Every parameter takes a number (fixed) or a function (it reacts), as in fungi.js:
//   grow(2)                                   steady growth, no sound
//   physarum(0.5, () => 20 + a.fft[0] * 60)   veins that tighten into small meshes on the bass
// grow.stats, physarum.stats: tips / agents, and the milliseconds each frame costs.
;(() => {
  'use strict'

  const F = window.__fungal = window.__fungal || {}
  const report = msg => (F.report ? F.report(msg) : console.warn(msg))
  const TAU = Math.PI * 2

  // read a number-or-function parameter; a function that throws or gives NaN falls back to `d`
  const v = (x, d) => {
    let r
    try { r = typeof x === 'function' ? x() : x } catch (e) { r = d }
    r = Number(r)
    return Number.isFinite(r) ? r : d
  }
  const clamp = (x, lo, hi) => (x < lo ? lo : x > hi ? hi : x)
  const aspect = () => height / width                         // keeps circles round on a wide screen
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
  // give a canvas to a Hydra source once; again only after hush() or someone else took the source.
  // The texture made the first time is kept and given back, so a hush() does not leave a full-screen
  // texture behind on the graphics card each time.
  const textures = new WeakMap()
  function attach (name, canvas) {
    const s = window[name]
    if (!s) throw new Error(`${name} is missing: Hydra needs numSources: 80 (app/kit.js)`)
    if (s.src === canvas) return
    const kept = textures.get(canvas)
    if (kept && kept.regl === s.regl) {
      s.src = canvas; s.tex = kept.tex; s.dynamic = true
    } else {
      s.init({ src: canvas, dynamic: true }, { min: 'linear', mag: 'linear' })
      textures.set(canvas, { tex: s.tex, regl: s.regl })
    }
  }

  // ---------- one loop for both simulations ----------
  const sims = []
  let looping = false
  function loop (now) {
    requestAnimationFrame(loop)                  // scheduled first: nothing below can stop the loop
    for (const s of sims) s.frame(now)
  }
  function addSim (sim) {
    sims.push(sim)
    if (!looping) { looping = true; requestAnimationFrame(loop) }
  }
  // wraps a simulation step: times it, and turns an error into one message instead of one per frame
  function simFrame (name, step) {
    let last = 0, broken = false
    const t = { ms: 0, frames: 0 }
    t.frame = now => {
      if (broken) return
      const dt = last ? clamp((now - last) / (1000 / 60), 0.25, 3) : 1    // in 60 fps frames
      last = now
      const t0 = performance.now()
      let worked
      try { worked = step(dt, now) } catch (e) { broken = true; report(`${name}: ${e && e.message ? e.message : e} (stopped; ${name}.reset() starts it again)`); return }
      if (worked === false) return                 // nothing to do this frame
      const ms = performance.now() - t0
      t.ms = t.frames ? t.ms * 0.95 + ms * 0.05 : ms
      t.frames++
    }
    t.unbreak = () => { broken = false; last = 0 }
    return t
  }

  // ---------- shaders: the canvases hold data, these turn it into the palette ----------
  // grey #D5D6DB = (0.835, 0.839, 0.859), electric blue #1A1AFF = (0.102, 0.102, 1.0)
  const sf = window.setFunction || (F.hydra && F.hydra.synth && F.hydra.synth.setFunction)
  if (typeof sf !== 'function') { report('living.js: Hydra setFunction is missing, grow() physarum() glow() are off'); return }
  // hyphae canvas: red = thread density, green / red = path length from the spore (0..1).
  // p0..p2 are pulse fronts on that path length (-1 = none); a front lights the threads it passes.
  sf({
    name: 'livingHyphae',
    type: 'color',
    inputs: [
      { type: 'float', name: 'p0', default: -1 },
      { type: 'float', name: 'p1', default: -1 },
      { type: 'float', name: 'p2', default: -1 },
      { type: 'float', name: 'blue', default: 1 },
      { type: 'float', name: 'gain', default: 2.6 }
    ],
    glsl: `
   float r = _c0.r;
   float d = clamp(_c0.g / max(r, 0.004), 0.0, 1.0);
   float lum = 1.0 - exp(-r * gain);
   float q0 = (d - p0) / 0.03; float q1 = (d - p1) / 0.03; float q2 = (d - p2) / 0.03;
   float p = exp(-q0 * q0) * step(0.0, p0) * (1.0 - p0 * 0.8)
           + exp(-q1 * q1) * step(0.0, p1) * (1.0 - p1 * 0.8)
           + exp(-q2 * q2) * step(0.0, p2) * (1.0 - p2 * 0.8);
   p = clamp(p * blue, 0.0, 1.0) * smoothstep(0.015, 0.06, r);   // faint edge pixels carry no reliable length
   vec3 grey = vec3(0.835, 0.839, 0.859) * lum;
   vec3 lit = mix(fsBlue, mix(fsBlue, vec3(1.0), 0.577), lum * lum) * min(1.0, lum * 3.0 + 0.25);
   return vec4(mix(grey, lit, p), 1.0);`
  })
  // slime canvas: red = trail, green = nutrients from food.
  // The texture is enlarged smoothly, then the threshold makes the vein edges sharp again; swell moves it.
  sf({
    name: 'livingSlime',
    type: 'color',
    inputs: [
      { type: 'float', name: 'swell', default: 0.4 },
      { type: 'float', name: 'blue', default: 1 }
    ],
    glsl: `
   float lo = mix(0.66, 0.22, clamp(swell, 0.0, 1.0));
   float vein = smoothstep(lo, lo + 0.2, _c0.r);
   float b = clamp(_c0.g * blue, 0.0, 1.0);
   vec3 col = vec3(0.835, 0.839, 0.859) * vein * (0.55 + 0.45 * _c0.r);
   col = mix(col, fsBlue, b);
   return vec4(col, 1.0);`
  })
  // glow: the raw value of a noise field becomes light. Each peak is a hot core with a soft halo that
  // falls off slowly (exp), so neighbouring caps share a faint glow, as on luminous wood.
  sf({
    name: 'livingGlow',
    type: 'color',
    inputs: [
      { type: 'float', name: 't', default: 0.62 },
      { type: 'float', name: 'soft', default: 7 }
    ],
    glsl: `
   float n = _c0.r;
   float halo = max(exp((n - t) * soft) - exp(-t * soft), 0.0);   // zero where there is nothing: black stays black
   float core = exp((n - t - 0.07) * 18.0);
   vec3 col = fsBlue * (1.0 - exp(-1.6 * halo)) + max(vec3(0.0), vec3(0.842) - fsBlue) * smoothstep(0.35, 1.8, core);
   return vec4(col, 1.0);`
  })

  // =====================================================================================
  // grow(speed, branch, react): mycelium on s10, all 0..1, default 0.5
  //   speed   how fast the tips grow                   (0.05, 0.5, 5 pixels a frame at 0, 0.5, 1; plus loudness * react)
  //   branch  how often a tip branches                 (plus the mids * react)
  //   react   how much the sound drives growth, branching and the blue pulses on kicks (0 = none)
  //   blue    strength of the pulse sent on each kick  default: 1 (0 = no pulse)
  // The tips steer away from crowded places and fuse when they meet another hypha (anastomosis).
  // When the screen is half full the old network dies back and new spores start.
  //   grow.reset()           start again from one spore in the middle
  //   grow.spore(0.3, 0.6)   a new spore there (0..1 of the screen), grow.spore() somewhere empty
  //   grow.pulse()           send a pulse by hand
  // =====================================================================================
  const G = (() => {
    const CELL = 6                       // px per cell of the crowding grid
    const NB = 48                        // path-length steps (for the pulse)
    const CLASSES = 3                    // main hyphae, branches, fine branches
    const ALPHA = [0.5, 0.36, 0.26]
    const WIDTH = [1.2, 0.95, 0.8]
    const CAP = 1024                     // segments kept per stroke before drawing
    const MAXTIPS = 2400
    const FILL = 0.5                     // share of the grid touched before the die-back
    const FUSE = 0.7                     // chance that a tip fuses when it meets another hypha
    const DIEBACK = 180                  // fading time, in 60 fps frames (3 s)
    const PULSE_SPEED = 1.3              // path length (0..1) per second

    let canvas = null, ctx = null, W = 0, H = 0, dmax = 1
    let gw = 0, gh = 0, owner = null, dens = null, filled = 0
    let tips = [], uid = 1, maxTips = MAXTIPS
    let length = 0, dieback = 0, idle = 0, resets = 0
    let params = {}
    const kicked = kickWatcher()
    const kicks = [-1e9, -1e9, -1e9]
    let ki = 0
    const front = [-1, -1, -1]

    const segs = [], segN = new Int32Array(NB * CLASSES), styles = []
    for (let c = 0; c < CLASSES; c++) {
      for (let k = 0; k < NB; k++) {
        segs.push(new Float32Array(CAP * 4))
        styles.push(`rgba(255,${Math.round((255 * (k + 0.5)) / NB)},0,${ALPHA[c]})`)
      }
    }

    function setup () {
      ;[W, H] = hydraSize()
      canvas = document.createElement('canvas')
      canvas.width = W; canvas.height = H
      ctx = canvas.getContext('2d', { alpha: false })
      grids()
      clear()
      spore(0.5, 0.5, 7)
    }
    function grids () {
      dmax = 0.55 * Math.hypot(W, H)
      gw = Math.ceil(W / CELL); gh = Math.ceil(H / CELL)
      owner = new Int32Array(gw * gh)
      dens = new Uint8Array(gw * gh)
      filled = 0
    }
    function styleCtx () {
      ctx.globalCompositeOperation = 'lighter'      // threads add up: dense places get brighter
      ctx.lineCap = 'butt'
    }
    function clear () {
      ctx.globalCompositeOperation = 'source-over'
      ctx.fillStyle = '#000'
      ctx.fillRect(0, 0, W, H)
      styleCtx()
      owner.fill(0); dens.fill(0); filled = 0
      tips = []; length = 0; dieback = 0; idle = 0
      segN.fill(0)
    }
    // the hydra canvas changed size (fullscreen, res()): scale the picture and the tips, keep growing
    function fit () {
      const [nw, nh] = hydraSize()
      if (nw === W && nh === H) return
      const copy = document.createElement('canvas')
      copy.width = W; copy.height = H
      copy.getContext('2d').drawImage(canvas, 0, 0)
      const sx = nw / W, sy = nh / H
      canvas.width = nw; canvas.height = nh
      ctx.fillStyle = '#000'; ctx.fillRect(0, 0, nw, nh)
      ctx.drawImage(copy, 0, 0, nw, nh)
      const oldDmax = dmax
      W = nw; H = nh
      grids()
      for (const t of tips) { t.x *= sx; t.y *= sy; t.d *= dmax / oldDmax; t.cell = -1; t.grace = 2 }
      styleCtx()
    }

    function addTip (x, y, a, d, order) {
      if (tips.length >= maxTips) return
      tips.push({ x, y, a, d, order, id: uid++, cell: -1, grace: 3 })
    }
    // fx, fy: 0..1 of the screen; nothing given: the emptiest of a few random places
    function spore (fx, fy, n = 6) {
      if (!canvas) return
      if (!(Number.isFinite(fx) && Number.isFinite(fy))) {
        let best = Infinity
        for (let i = 0; i < 12; i++) {
          const cx = 0.12 + Math.random() * 0.76, cy = 0.12 + Math.random() * 0.76
          let s = 0
          for (let j = -3; j <= 3; j++) for (let k = -3; k <= 3; k++) s += densAt(cx * W + j * 4 * CELL, cy * H + k * 4 * CELL)
          if (s < best) { best = s; fx = cx; fy = cy }
        }
      }
      const x = clamp(fx, 0, 1) * (W - 1), y = clamp(fy, 0, 1) * (H - 1)
      const a0 = Math.random() * TAU
      n = clamp(Math.round(n) || 6, 1, 40)
      for (let i = 0; i < n; i++) addTip(x, y, a0 + (i * TAU) / n + (Math.random() - 0.5) * 0.5, 0, 0)
    }
    function densAt (x, y) {
      if (x < 0 || y < 0 || x >= W || y >= H) return 0
      return dens[((y / CELL) | 0) * gw + ((x / CELL) | 0)]
    }
    function seg (t, x0, y0, x1, y1) {
      const b = (t.order < CLASSES ? t.order : CLASSES - 1) * NB + Math.min(NB - 1, ((t.d / dmax) * NB) | 0)
      if (segN[b] === CAP) flush(b)
      const arr = segs[b], i = segN[b]++ * 4
      arr[i] = x0; arr[i + 1] = y0; arr[i + 2] = x1; arr[i + 3] = y1
    }
    function flush (b) {
      const n = segN[b]
      if (!n) return
      const arr = segs[b]
      ctx.strokeStyle = styles[b]
      ctx.lineWidth = WIDTH[(b / NB) | 0]
      ctx.beginPath()
      for (let i = 0; i < n * 4; i += 4) { ctx.moveTo(arr[i], arr[i + 1]); ctx.lineTo(arr[i + 2], arr[i + 3]) }
      ctx.stroke()
      segN[b] = 0
    }

    function growTips (dt) {
      const px = clamp(v(params.speed, 1), 0, 12) * dt         // pixels this frame
      if (px <= 0) return
      const br = clamp(v(params.branch, 0.01), 0, 0.5)
      const n = Math.ceil(px / 2), L = px / n                  // sub-steps of at most 2 px
      const wob = 0.22 * Math.sqrt(L), steer = 0.05 * Math.sqrt(L), S = 3 * CELL
      for (let s = 0; s < n; s++) {
        let alive = 0
        const count = tips.length
        for (let i = 0; i < count; i++) {
          const t = tips[i]
          // steer away from the more crowded side, plus a little wander
          const dl = densAt(t.x + Math.cos(t.a - 0.45) * S, t.y + Math.sin(t.a - 0.45) * S)
          const dr = densAt(t.x + Math.cos(t.a + 0.45) * S, t.y + Math.sin(t.a + 0.45) * S)
          t.a += (dl > dr ? steer : dr > dl ? -steer : 0) + (Math.random() - 0.5) * wob
          const x0 = t.x, y0 = t.y
          t.x += Math.cos(t.a) * L; t.y += Math.sin(t.a) * L; t.d += L
          length += L
          seg(t, x0, y0, t.x, t.y)
          if (t.x < 0 || t.y < 0 || t.x >= W || t.y >= H) continue          // left the screen
          const c = ((t.y / CELL) | 0) * gw + ((t.x / CELL) | 0)
          if (c !== t.cell) {
            const o = owner[c]
            if (o !== 0 && o !== t.id && t.grace <= 0 && Math.random() < FUSE) continue   // met another hypha: fused
            owner[c] = t.id
            if (dens[c] === 0) filled++
            if (dens[c] < 255) dens[c]++
            t.cell = c
            if (t.grace > 0) t.grace--
          }
          tips[alive++] = t
          if (Math.random() < br * L) addTip(t.x, t.y, t.a + (Math.random() < 0.5 ? -1 : 1) * (0.45 + Math.random() * 0.5), t.d, t.order + 1)
        }
        // keep the survivors and the branches born in this step
        const born = tips.length - count
        for (let j = 0; j < born; j++) tips[alive + j] = tips[count + j]
        tips.length = alive + born
      }
      for (let b = 0; b < segN.length; b++) flush(b)
    }

    let odd = false
    function step (dt, now) {
      fit()
      // the threads move a pixel or two a frame: Hydra copies this big canvas to the GPU every other frame
      // (the pulse itself moves in the shader, at full frame rate)
      if (window.s10 && s10.src === canvas) { odd = !odd; s10.dynamic = odd }
      if (kicked()) pulse(now)
      for (let i = 0; i < 3; i++) {
        const f = ((now - kicks[i]) / 1000) * PULSE_SPEED
        front[i] = f >= 0 && f < 1.15 ? f : -1
      }
      if (dieback > 0) {                                  // the old network fades over 3 s, then new spores
        ctx.globalCompositeOperation = 'source-over'
        ctx.fillStyle = `rgba(0,0,0,${(1 - Math.pow(0.955, dt)).toFixed(4)})`
        ctx.fillRect(0, 0, W, H)
        styleCtx()
        dieback -= dt
        if (dieback <= 0) { clear(); spore(undefined, undefined, 6 + ((Math.random() * 3) | 0)) }
        return
      }
      if (filled > FILL * gw * gh) { dieback = DIEBACK; tips = []; return }
      if (tips.length === 0 && ++idle > 30) { idle = 0; spore() }   // all tips gone: a new spore
      growTips(dt)
      // stay inside the frame budget on a slow machine
      if (timer.ms > 3.5 && maxTips > 300) maxTips = (maxTips * 0.9) | 0
      else if (timer.ms < 1.5 && maxTips < MAXTIPS) maxTips += 4
    }

    function pulse (now = performance.now(), force = false) {
      const last = kicks[(ki + 2) % 3]
      if (!force && now - last < 450) return            // at most two pulses at a time on a fast beat
      kicks[ki] = now; ki = (ki + 1) % 3
    }

    const timer = simFrame('grow', step)
    let started = false
    function start () {
      if (started) return
      started = true
      setup()
      addSim(timer)
    }
    function reset () {
      if (!started) { start(); return }
      timer.unbreak()
      maxTips = MAXTIPS
      resets++
      clear()
      spore(0.5, 0.5, 7)
    }
    function stats () {
      return {
        tips: tips.length, maxTips, grown: Math.round(length), cover: canvas ? +(filled / (gw * gh)).toFixed(3) : 0,
        dieback: dieback > 0, pulses: front.filter(f => f >= 0).length, resets, ms: +timer.ms.toFixed(3), frames: timer.frames, size: [W, H]
      }
    }
    return {
      start, reset, spore, pulse: () => pulse(performance.now(), true), stats, front,
      set (p) { params = p },
      canvas: () => canvas
    }
  })()

  let growBlue = 1                                  // the last blue setting, so the helpers keep it
  const growChain = () => {
    const f = G.front
    return src(s10).livingHyphae(() => f[0], () => f[1], () => f[2], () => clamp(v(growBlue, 1), 0, 4), 2.6)
  }
  // all parameters 0..1, default 0.5 (see app/fungi.js); react = how much the sound drives growth, branching and pulses
  const p01 = x => { const n = Number(typeof x === 'function' ? x() : x); return n > 0 ? (n < 1 ? n : 1) : 0 }
  const curve = (x, lo, hi) => lo * (hi / lo) ** p01(x)      // 0..1 on a curve: 0.5 sits at the old default
  // a parameter plus the bass's push on it, shown on a slider() as its blue mark (as in app/fungi.js)
  const pm = (x, react, k) => {
    const e = p01(x) + a.fft[0] * p01(react) * k
    if (typeof x === 'function' && x.__live) x.__live(e)
    return e
  }
  function grow (speed = 0.5, branch = 0.5, react = 0.5) {
    const blue = () => 2 * p01(react)
    G.set({
      speed: () => curve(speed, 0.05, 5) + mic.level * p01(react) * 6,           // pixels per frame: 0.05, 0.5, 5
      branch: () => curve(branch, 0.00045, 0.08) + mic.mid * p01(react) * 0.04,  // chance per pixel: 0.0005, 0.006, 0.08
      blue
    })
    growBlue = blue
    G.start()
    attach('s10', G.canvas())
    return growChain()
  }
  // the helpers do their job and return the mycelium with its current settings, so they chain like grow():
  //   grow.spore(0.5, 0.5).out()    grow.reset().melt().out()
  grow.reset = () => { G.reset(); G.start(); attach('s10', G.canvas()); return growChain() }
  grow.spore = (x, y, n) => { G.start(); attach('s10', G.canvas()); G.spore(x, y, n); return growChain() }
  grow.pulse = () => { G.pulse(); return growChain() }
  Object.defineProperty(grow, 'stats', { get: G.stats, enumerable: true })

  // =====================================================================================
  // physarum(swell, angle, react): slime mould on s11 (the Jeff Jones agent model), all 0..1, default 0.5
  //   swell = vein thickness, angle = 0 long straight veins .. 1 fine mesh, react = bass on the veins + food per kick
  //   swell   how thick the veins are, 0..1          default: 0.3 + bass * 0.6 (a.fft[0]): the tubes pump
  //   angle   how far left and right each agent smells, in degrees: small = long straight veins,
  //           large = small round meshes             default: 30
  //   food    on each kick food drops somewhere: the network reaches for it and the nutrients
  //           stream away through the veins in blue  default: 1 (0 = no food)
  // About 12 000 agents, at most one per cell: each smells the trail ahead, ahead-left and ahead-right,
  // turns to the strongest, steps and leaves trail; the trail spreads and fades. The veins are where they agree.
  //   physarum.reset()          scatter the agents again: a new network forms in a second or two
  //   physarum.feed(0.5, 0.5)   drop food by hand (0..1 of the screen)
  // =====================================================================================
  const P = (() => {
    const MW = 480                       // trail map width; the height follows the screen
    const FILL = 0.09                    // agents per cell (Jones: 2-15 %)
    const MAXN = 40000, MINN = 4000
    const SO = 9, SS = 1, DEP = 5        // sensor distance, step, deposit (cells)
    const TAG = 50                       // steps an agent carries nutrients after passing food
    const LUT = 4096, K = LUT / TAU
    const COS = new Float32Array(LUT), SIN = new Float32Array(LUT)
    for (let i = 0; i < LUT; i++) { COS[i] = Math.cos(i / K); SIN[i] = Math.sin(i / K) }
    const xs = new Float32Array(MAXN), ys = new Float32Array(MAXN), hs = new Float32Array(MAXN)
    const tag = new Uint8Array(MAXN)
    const foods = []

    let W = 0, H = 0, trail = null, tmp = null, bmap = null, occ = null
    let canvas = null, ctx = null, img = null, px = null
    let N = 0, NMAX = 0, gain = 20, seed = 0x9e3779b9 | 0, resets = 0, acc = 0
    let params = {}
    const kicked = kickWatcher()

    const rand = () => {
      seed ^= seed << 13; seed ^= seed >>> 17; seed ^= seed << 5
      return (seed >>> 0) / 4294967296
    }
    function size () {
      const [hw, hh] = hydraSize()
      return [MW, clamp(Math.round((MW * hh) / hw), 80, 480)]
    }
    function alloc () {
      ;[W, H] = size()
      trail = new Float32Array(W * H); tmp = new Float32Array(W * H); bmap = new Float32Array(W * H)
      occ = new Uint8Array(W * H)
      canvas.width = W; canvas.height = H
      img = ctx.createImageData(W, H)
      px = new Uint32Array(img.data.buffer)
      px.fill(0xff000000)
      ctx.putImageData(img, 0, 0)
    }
    function setup () {
      canvas = document.createElement('canvas')
      ctx = canvas.getContext('2d', { alpha: false })
      alloc()
    }
    function place (i) {
      let x, y, c, tries = 0
      do { x = rand() * W; y = rand() * H; c = (y | 0) * W + (x | 0) } while (occ[c] && ++tries < 20)
      occ[c] = 1; xs[i] = x; ys[i] = y; hs[i] = rand() * TAU; tag[i] = 0
    }
    // agents scattered at random: the network condenses out of the noise
    function scatter () {
      trail.fill(0); bmap.fill(0); occ.fill(0); foods.length = 0
      NMAX = Math.min(MAXN, Math.round(W * H * FILL))
      N = NMAX
      for (let i = 0; i < N; i++) place(i)
    }
    function setCount (n) {
      n = clamp(n | 0, Math.min(MINN, NMAX), NMAX)
      for (let i = n; i < N; i++) occ[(ys[i] | 0) * W + (xs[i] | 0)] = 0
      for (let i = N; i < n; i++) place(i)
      N = n
    }
    // the screen changed shape: a new map, and the network forms again on it
    function fit () {
      const [nw, nh] = size()
      if (nw !== W || nh !== H) { alloc(); scatter() }
    }

    function feed (fx, fy) {
      const x = Number.isFinite(fx) ? clamp(fx, 0, 1) * (W - 1) : W * (0.1 + 0.8 * rand())
      const y = Number.isFinite(fy) ? clamp(fy, 0, 1) * (H - 1) : H * (0.1 + 0.8 * rand())
      if (foods.length >= 3) foods.shift()
      foods.push({ x, y, r: 5, left: 40 })
    }

    function agents () {
      const sa = clamp(v(params.angle, 30), 5, 90) * (Math.PI / 180)
      const ra = Math.max(sa, Math.PI / 4)                // turning less than it looks would curl into dots
      const isa = (sa * K) | 0
      const w = W, h = H, t = trail, b = bmap, o = occ, nf = foods.length
      let s = seed
      for (let i = 0; i < N; i++) {
        const x = xs[i], y = ys[i]
        let a = hs[i]
        const ia = (a * K) | 0
        // three sensors: ahead, ahead-left, ahead-right
        let j = ia & (LUT - 1)
        let sx = (x + COS[j] * SO) | 0, sy = (y + SIN[j] * SO) | 0
        if (sx < 0) sx += w; else if (sx >= w) sx -= w
        if (sy < 0) sy += h; else if (sy >= h) sy -= h
        const fF = t[sy * w + sx]
        j = (ia - isa) & (LUT - 1)
        sx = (x + COS[j] * SO) | 0; sy = (y + SIN[j] * SO) | 0
        if (sx < 0) sx += w; else if (sx >= w) sx -= w
        if (sy < 0) sy += h; else if (sy >= h) sy -= h
        const fL = t[sy * w + sx]
        j = (ia + isa) & (LUT - 1)
        sx = (x + COS[j] * SO) | 0; sy = (y + SIN[j] * SO) | 0
        if (sx < 0) sx += w; else if (sx >= w) sx -= w
        if (sy < 0) sy += h; else if (sy >= h) sy -= h
        const fR = t[sy * w + sx]
        // turn toward the strongest smell
        if (fF > fL && fF > fR) { /* straight on */ } else if (fF < fL && fF < fR) {
          s ^= s << 13; s ^= s >>> 17; s ^= s << 5
          a += s & 1 ? ra : -ra
        } else if (fL < fR) a += ra
        else if (fR < fL) a -= ra
        if (a >= TAU) a -= TAU; else if (a < 0) a += TAU
        // one step, if the cell ahead is free; blocked: face a random way, no trail
        j = ((a * K) | 0) & (LUT - 1)
        let nx = x + COS[j] * SS, ny = y + SIN[j] * SS
        if (nx < 0) nx += w; else if (nx >= w) nx -= w
        if (ny < 0) ny += h; else if (ny >= h) ny -= h
        const oc = (y | 0) * w + (x | 0), nc = (ny | 0) * w + (nx | 0)
        if (nc !== oc && o[nc]) {
          s ^= s << 13; s ^= s >>> 17; s ^= s << 5
          hs[i] = ((s >>> 0) / 4294967296) * TAU
          continue
        }
        o[oc] = 0; o[nc] = 1
        xs[i] = nx; ys[i] = ny; hs[i] = a
        t[nc] += DEP
        // nutrients: picked up at food, carried along the veins
        for (let f = 0; f < nf; f++) {
          const fd = foods[f], dx = nx - fd.x, dy = ny - fd.y
          if (dx * dx + dy * dy < fd.r * fd.r) tag[i] = TAG
        }
        if (tag[i]) {                                     // a small soft stamp, so the stream reads as a line
          const k = tag[i] / TAG, n = w * h
          b[nc] += k
          if (nc > 0) b[nc - 1] += k * 0.5
          if (nc < n - 1) b[nc + 1] += k * 0.5
          if (nc >= w) b[nc - w] += k * 0.5
          if (nc < n - w) b[nc + w] += k * 0.5
          tag[i]--
        }
      }
      seed = s
      // food smells strongly for a while and shows faintly blue
      for (let f = nf - 1; f >= 0; f--) {
        const fd = foods[f], r = fd.r, k = fd.left / 40
        for (let y = -r; y <= r; y++) {
          for (let x = -r; x <= r; x++) {
            if (x * x + y * y > r * r) continue
            let cx = (fd.x + x) | 0, cy = (fd.y + y) | 0
            if (cx < 0) cx += w; else if (cx >= w) cx -= w
            if (cy < 0) cy += h; else if (cy >= h) cy -= h
            t[cy * w + cx] += 12
            b[cy * w + cx] += 0.25 * k
          }
        }
        if (--fd.left <= 0) foods.splice(f, 1)
      }
    }

    // the trail spreads (3x3 mean) and fades; written straight into the pixels: red = trail, green = nutrients
    function spread () {
      const w = W, h = H, t = trail, m = tmp, b = bmap, p = px
      for (let y = 0; y < h; y++) {
        const r = y * w
        m[r] = t[r + w - 1] + t[r] + t[r + 1]
        for (let x = 1; x < w - 1; x++) m[r + x] = t[r + x - 1] + t[r + x] + t[r + x + 1]
        m[r + w - 1] = t[r + w - 2] + t[r + w - 1] + t[r]
      }
      const keep = 0.9 / 9, g = gain
      let sum = 0
      for (let y = 0; y < h; y++) {
        const r = y * w, up = (y === 0 ? h - 1 : y - 1) * w, dn = (y === h - 1 ? 0 : y + 1) * w
        for (let x = 0; x < w; x++) {
          const val = (m[up + x] + m[r + x] + m[dn + x]) * keep
          t[r + x] = val
          sum += val
          let red = val * g
          red = red > 255 ? 255 : red | 0
          let bv = b[r + x], green = 0
          if (bv > 0.004) { bv *= 0.93; green = bv * 120; green = green > 255 ? 255 : green | 0 } else bv = 0
          b[r + x] = bv
          p[r + x] = 0xff000000 | (green << 8) | red
        }
      }
      // steady brightness whatever the number of agents
      const mean = sum / (w * h)
      if (mean > 1e-4) gain = gain * 0.9 + (255 / (mean * 6)) * 0.1
    }

    // 60 steps a second whatever the screen's frame rate (at most 2 per frame)
    function step (dt) {
      fit()
      if (kicked()) {
        const n = Math.round(clamp(v(params.food, 1), 0, 3))
        for (let i = 0; i < n; i++) feed()
      }
      acc = Math.min(acc + dt, 2)
      if (acc < 1) return false
      while (acc >= 1) { agents(); spread(); acc -= 1 }
      ctx.putImageData(img, 0, 0)
      // stay inside the frame budget on a slow machine
      if (timer.frames > 30) {
        if (timer.ms > 3.6 && N > MINN) setCount(N * 0.85)
        else if (timer.ms < 2 && N < NMAX) setCount(N + 100)
      }
      return true
    }

    const timer = simFrame('physarum', step)
    let started = false
    function start () {
      if (started) return
      started = true
      setup()
      scatter()
      addSim(timer)
    }
    function reset () {
      if (!started) { start(); return }
      timer.unbreak()
      resets++
      scatter()
    }
    function stats () {
      return { agents: N, map: [W, H], foods: foods.length, resets, ms: +timer.ms.toFixed(3), frames: timer.frames }
    }
    return { start, reset, stats, feed, set (p) { params = p }, canvas: () => canvas }
  })()

  let slimeSwell = () => 0.3 + a.fft[0] * 0.6      // the last swell setting, so the helpers keep it
  const slimeChain = () => src(s11).livingSlime(() => clamp(v(slimeSwell, 0.4), 0, 1.5), 1)
  function physarum (swell = 0.5, angle = 0.5, react = 0.5) {
    P.set({
      angle: () => curve(angle, 10, 90),            // degrees each agent smells to the side: 10 long veins, 30, 90 fine mesh
      food: () => 2 * p01(react)                    // food dropped per kick
    })
    slimeSwell = () => 0.1 + 0.4 * pm(swell, react, 3)
    P.start()
    attach('s11', P.canvas())
    return slimeChain()
  }
  // the helpers return the network with its current settings, so they chain like physarum():
  //   physarum.feed(0.5, 0.5).out()    physarum.reset().melt().out()
  physarum.reset = () => { P.reset(); P.start(); attach('s11', P.canvas()); return slimeChain() }
  physarum.feed = (x, y) => { P.start(); attach('s11', P.canvas()); P.feed(x, y); return slimeChain() }
  Object.defineProperty(physarum, 'stats', { get: P.stats, enumerable: true })

  // =====================================================================================
  // glow(size, count, drift, react): bioluminescent fungi, all 0..1, default 0.5 (react = how much the bass swells them)
  //   size    how big and bright the caps are, 0..1   default: 0.4 + bass * 0.4 (a.fft[0]): they swell
  //   count   how many: the scale of the field          default: 7
  //   drift   how fast they wander, appear and fade     default: 0.04
  // Blue light with white-hot centres, in clusters, with a faint glow between them. A plain Hydra chain.
  // =====================================================================================
  const glow = (size = 0.5, count = 0.5, drift = 0.5, react = 0.5) =>
    noise(() => 2 + 10 * p01(count), () => 0.08 * p01(drift)).scale(1, () => aspect() * 1.1, 1)   // caps: peaks of a slow noise
      .mult(noise(0.8, 0.02).thresh(-0.15, 0.4))               // only in some places, as on a log
      .livingGlow(() => 0.8 - 0.4 * clamp(0.15 + 0.5 * pm(size, react, 1.6), 0, 1.5), 7)

  const names = { grow, physarum, glow }
  Object.assign(window, names)
  window.living = Object.keys(names)                // type living to see the list
})()
