// Hydra 0pent0cl0se named scenes: the nine looks as Hydra functions, ready like osc() or voronoi().
// Each returns a normal Hydra chain, so you can keep chaining it, pass it into modulate/blend/mask,
// or nest one inside another:   gills().modulate(hyphae(), 0.1).out()
// Every parameter goes from 0 to 1 and defaults to 0.5; the last one, react, is how much the music moves it.
// A number fixes it, a function moves it, as in Hydra:
//   gills(0.1)                 coarse gills
//   gills(0.5, 0.3, 0)         a smaller cap that does not move
//   gills(0.5, knob(21), 1)    cap size on a MIDI knob, swelling hard on the bass
// Sources: s1 = camera, s2..s7 = the six clips, s8 s9 = your own clips, s0 = free.
;(() => {
  'use strict'

  const v = x => (typeof x === 'function' ? x() : x)          // read a number-or-function parameter
  const neg = x => (typeof x === 'function' ? () => -x() : -x)
  const bass = k => () => a.fft[0] * k
  const aspect = () => height / width                          // keeps circles round on a wide screen

  // ---------- footage ----------
  const CLIPS = {
    hyphae: 2, slime: 3, 'slime-dish': 4, 'slime-micro': 5, penicillium: 6, mushrooms: 7, 'ink-caps': 12,
    'strawberry-mould': 13, shiitake: 14, 'lichen-micro': 15, 'spore-confocal': 16,
    honey: 22, sponge: 23, antler: 24, maze: 25, fractal: 27
  }
  const spare = [8, 9, 77, 78, 79]
  let nextSpare = 0
  const fileOf = name => (/\.(webm|mp4|m4v|mov)$/i.test(name) ? name : name + '.webm')

  // clip('slime') -> the clip as a Hydra source, loaded once on its own source and looping, muted.
  // Any file in footage/ works: clip('myclip') or clip('myclip.mp4') (your own clips use s8 and s9).
  function clip (name = 'slime') {
    const file = fileOf(String(name))
    const key = file.replace(/\.[^.]+$/, '')
    let i = CLIPS[key]
    if (i === undefined) {
      const loaded = spare.find(n => isLoaded(window['s' + n], file))
      i = loaded !== undefined ? loaded : spare[nextSpare++ % spare.length]
    }
    const s = window['s' + i]
    if (!isLoaded(s, file)) { stopVideo(s); s.initVideo('footage/' + file) }
    return src(s)
  }
  // Hydra's initVideo makes a new <video> and leaves the old one playing and decoding: stop it first
  function stopVideo (s) {
    const v = s && s.src
    if (!v || v.tagName !== 'VIDEO') return
    try { v.pause(); v.removeAttribute('src'); v.load() } catch (e) { /* already gone */ }
  }
  function isLoaded (s, file) {
    return !!(s && s.src && typeof s.src.src === 'string' && decodeURIComponent(s.src.src).endsWith('/footage/' + file))
  }

  // cam() -> the camera as a Hydra source (s1), started once. cam(1) for a second (USB) camera.
  // Own starter instead of Hydra's s1.initCam(): that one hides errors and can stall in Firefox.
  let camIndex = null, camPending = null
  function cam (index = 0) {
    const live = s1.src && s1.src.srcObject && s1.src.srcObject.active
    if (!(live && camIndex === index) && camPending !== index) startCam(index)
    return src(s1)
  }
  async function startCam (index) {
    camPending = index
    const md = navigator.mediaDevices
    try {
      let stream = await md.getUserMedia({ video: true, audio: false })
      if (index > 0) {
        const cams = (await md.enumerateDevices()).filter(d => d.kind === 'videoinput')
        if (cams[index]) {
          stream.getTracks().forEach(t => t.stop())
          stream = await md.getUserMedia({ video: { deviceId: { exact: cams[index].deviceId } }, audio: false })
        } else {
          console.warn(`cam(${index}): only ${cams.length} camera(s) found, using the first`)
        }
      }
      const video = document.createElement('video')
      video.muted = true; video.playsInline = true; video.autoplay = true
      video.srcObject = stream
      await new Promise(resolve => (video.readyState >= 1 ? resolve() : video.addEventListener('loadedmetadata', resolve, { once: true })))
      await video.play().catch(() => {})
      if (s1.src && s1.src.srcObject && s1.src !== video) s1.src.srcObject.getTracks().forEach(t => t.stop())
      s1.init({ src: video, dynamic: true })
      camIndex = index
    } catch (e) {
      const why = e && e.name === 'NotAllowedError' ? 'blocked: allow the camera from the icon in the address bar, then run the code again'
        : e && e.name === 'NotFoundError' ? 'no camera found'
          : e && e.name === 'NotReadableError' ? 'the camera is busy (close OBS, Teams or other apps using it)'
            : (e && (e.message || e.name)) || String(e)
      console.warn('camera ' + why)
    } finally {
      camPending = null
    }
  }

  // ---------- the looks ----------
  // Every parameter goes from 0 to 1 (spores' rise from -1 to 1) and defaults to 0.5, so a knob, slider(0.5),
  // pulse() or a.fft fits any of them. The last one, react, is how much the music moves the look
  // (0 = not at all). Numbers outside the range are clamped. A function works too: gills(() => a.fft[0]).
  const p01 = x => { const n = Number(v(x)); return n > 0 ? (n < 1 ? n : 1) : 0 }        // 0..1
  const p11 = x => { const n = Number(v(x)); return n > -1 ? (n < 1 ? n : 1) : (n <= -1 ? -1 : 0) }   // -1..1
  const lin = (x, lo, hi) => () => lo + (hi - lo) * p01(x)                             // 0..1 -> lo..hi
  const music = (react, k) => a.fft[0] * p01(react) * k                                // the bass's share
  // a parameter plus the music's push on it, in the parameter's own 0..1 terms. When the parameter is a
  // slider(), the slider shows this value as a blue mark: where the music really takes the look.
  const pm = (x, react, k) => {
    const e = p01(x) + music(react, k)
    if (typeof x === 'function' && x.__live) x.__live(e)
    return e
  }

  // spores(amount, rise, react): sparse specks rising in clouds; more amount = more spores. Trails on o0.
  //   rise -1..1: 0 = still, 1 = fast up, -1 = falling
  const spores = (amount = 0.5, rise = 0.5, react = 0.5) =>
    noise(200, 0.05).thresh(() => 0.95 - 0.3 * pm(amount, react, 1), 0.01)
      .mult(noise(1.5, 0.05).thresh(0.1, 0.3))
      .add(src(o0).scrollY(() => -0.004 * p11(rise)).brightness(-0.12))

  // net(cells, wiggle, react): an irregular mycelium net; react = how blue it turns on the bass.
  const net = (cells = 0.5, wiggle = 0.5, react = 0.5) => {
    const k = lin(cells, 2, 18)
    const blue = () => music(react, 1.4)
    return voronoi(k, 0.05, 0).thresh(0.5, 0)
      .diff(voronoi(k, 0.05, 0).thresh(0.5, 0).scroll(0.003, 0.003))
      .modulate(noise(3, 0.05), lin(wiggle, 0, 0.16))
      .color(() => 0.84 - blue() * (1 - window.__fungal.accent.w[0]), () => 0.84 - blue() * (1 - window.__fungal.accent.w[1]), () => 0.84 - blue() * (1 - window.__fungal.accent.w[2]) + 0.06 * window.__fungal.accent.w[2])
  }

  // gills(count, size, react): the underside of a cap; count 10 to 110 gills; react = how much it swells.
  const gills = (count = 0.5, size = 0.5, react = 0.5) =>
    osc(400, 0, 0).rotate(1.57).kaleid(() => Math.round(10 + 100 * p01(count)))
      .mask(shape(99, () => 0.1 + 0.6 * pm(size, react, 1 / 3), 0.01))
      .scale(1, aspect(), 1)
      .color(0.84, 0.84, 0.86)

  // colonies(count, size, react): mould rings in a dish; count 1 to 5 across; react = how much they grow.
  const colonies = (count = 0.5, size = 0.5, react = 0.5) => {
    const cols = () => 1 + Math.round(4 * p01(count))
    return osc(200, -0.1, 0).kaleid(99).thresh(0.6, 0.1)
      .mask(shape(99, () => 0.1 + 0.4 * pm(size, react, 1.5), 0.05))
      .scale(1, aspect(), 1)
      .repeat(cols, () => Math.max(1, Math.round(cols() * 2 / 3)))
      .modulate(noise(2, 0.05), 0.05)
  }

  // fur(amount, hair, react): dense mould fur; more hair = longer hairs. Trails on o0.
  const fur = (amount = 0.5, hair = 0.5, react = 0.5) =>
    noise(120, 0.05).thresh(() => 0.9 - 0.3 * pm(amount, react, 1), 0.02)
      .mult(noise(1.5, 0.05).thresh(0.1, 0.3))
      .add(src(o0).scrollY(-0.002).modulate(noise(2, 0.1), 0.003).brightness(() => -(0.07 - 0.06 * p01(hair))))

  // hyphae(contrast, react): footage, hyphae under a microscope; react = how blue they turn on the bass.
  const hyphae = (contrast = 0.5, react = 0.5) => {
    const blue = () => music(react, 1.6)
    return clip('hyphae').saturate(0).invert().contrast(lin(contrast, 1, 5)).brightness(-0.25)
      .color(() => 1 - blue() * (1 - window.__fungal.accent.w[0]), () => 1 - blue() * (1 - window.__fungal.accent.w[1]), () => 1 - blue() * (1 - window.__fungal.accent.w[2]))
  }

  // slime(contrast, react): footage, slime mould veins (slime mould is not a fungus); react = how much they warp.
  const slime = (contrast = 0.5, react = 0.5) =>
    clip('slime').saturate(0).contrast(lin(contrast, 1, 2.6))
      .modulate(noise(3, 0.1), () => music(react, 0.06))

  // fit(x, lo, hi): any 0..1 value (a knob, a slider, a.fft[0], pulse()) mapped to a Hydra range, read every frame:
  //   osc(fit(knob(21), 1, 100))     .rotate(fit(() => a.fft[0], 0, 3.14))
  const fit = (x, lo = 0, hi = 1) => () => lo + (hi - lo) * p01(x)

  const dish = (contrast = 0.5) => clip('slime-dish').saturate(0).contrast(lin(contrast, 1, 2.2))
  const veins = (contrast = 0.5) => clip('slime-micro').saturate(0).contrast(lin(contrast, 1, 2))

  // the five newer clips, in grey; react moves each in its own way, never by flashing the whole frame
  // berries(contrast, react): grey mould spreads over strawberries; react = it breathes in on the bass
  const berries = (contrast = 0.5, react = 0.5) =>
    clip('strawberry-mould').saturate(0).contrast(lin(contrast, 1, 2))
      .scale(() => 1 + music(react, 0.06))
  // shiitake(contrast, react): shiitake grow from a block on a plain backdrop; react = the caps swell
  const shiitake = (contrast = 0.5, react = 0.5) =>
    clip('shiitake').saturate(0).contrast(lin(contrast, 1, 2.2))
      .modulateScale(shape(99, 0.5, 0.6), () => music(react, 0.25), 1)
  // crust(contrast, react): crustose lichen under a microscope, round view; react = the plates shift
  const crust = (contrast = 0.5, react = 0.5) =>
    clip('lichen-micro').saturate(0).contrast(lin(contrast, 1, 2))
      .modulate(noise(2.5, 0.1), () => music(react, 0.04))
  // nucleus(contrast, react): one spore cut through by a microscope, nuclei as bright dots. The clip is dark,
  // so it is brightened with a gain (contrast alone would push the spore body to black); react = it swells
  const nucleus = (contrast = 0.5, react = 0.5) => {
    const gain = lin(contrast, 1.6, 4.2)
    return clip('spore-confocal').saturate(0).color(gain, gain, gain).contrast(1.15)
      .scale(() => 1.05 + music(react, 0.08))
  }

  // three more fungi (real-time close-ups, not time-lapses) and two algorithms drawing themselves
  // honey(contrast, react): honey fungus at the foot of an oak; react = the caps breathe in
  const honey = (contrast = 0.5, react = 0.5) =>
    clip('honey').saturate(0).contrast(lin(contrast, 1, 2)).scale(() => 1 + music(react, 0.05))
  // sponge(contrast, react): cauliflower fungus, folded like a brain; react = the folds warp
  const sponge = (contrast = 0.5, react = 0.5) =>
    clip('sponge').saturate(0).contrast(lin(contrast, 1, 2)).modulate(noise(3, 0.1), () => music(react, 0.04))
  // antler(contrast, react): coral fungus, upright branches on dark ground; react = the branches sway
  const antler = (contrast = 0.5, react = 0.5) =>
    clip('antler').saturate(0).contrast(lin(contrast, 1, 2.2)).modulateScrollX(noise(2, 0.1), () => music(react, 0.02))
  // maze(contrast, react): a maze generated line by line, white on black; react = it zooms in on the bass
  const maze = (contrast = 0.5, react = 0.5) =>
    clip('maze').saturate(0).contrast(lin(contrast, 1, 1.6)).scale(() => 1 + music(react, 0.1))
  // fractal(contrast, react): a branching cluster growing by diffusion (DLA); react = it breathes
  const fractal = (contrast = 0.5, react = 0.5) =>
    clip('fractal').saturate(0).contrast(lin(contrast, 1, 2)).scale(() => 1 + music(react, 0.08))

  // functions on a chain, like Hydra's .modulate() or .color():
  //   .melt()             short for .blend(o0, () => melt), so new code dissolves in:   gills().melt().out()
  const proto = Object.getPrototypeOf(osc())
  const method = (name, fn) => { if (!proto[name]) Object.defineProperty(proto, name, { value: fn, writable: true, configurable: true }) }
  method('melt', function (output) { return this.blend(output || o0, () => window.melt) })      // .melt(o1): against its own output

  const isChain = x => !!x && typeof x === 'object' && typeof x.out === 'function'

  // ---------- more shapes: rings, pores, caps, lichen ----------
  const TAU = Math.PI * 2
  // fine random offsets in x and y (two noises), for modulate(); unlike scroll() it does not wrap at the edges
  const jitter = (scale, speed) => noise(scale, speed).color(1, 0, 0).add(noise(scale, speed).rotate(1.1).color(0, 1, 0))

  // rings(count, width, react): a fairy ring, thin rings of growth moving slowly out from the centre, broken into arcs;
  //   count 1 to 9 rings from the centre to the corner, width 1 to 16 pixel lines; react = how much they thicken on the bass.
  const rings = (count = 0.5, width = 0.5, react = 0.5) => {
    const f = lin(count, 7, 60)                                                        // the osc frequency of the rings
    const px = () => (1 + 15 * p01(width) * p01(width) + music(react, 8)) * height / 720 // line width in pixels
    const top = () => 0.5 + 0.5 * Math.cos(Math.min(3, Math.PI * px() * f() / (TAU * height)))
    return osc(f, 0, () => (time * 0.025 * f()) % TAU).r().kaleid(99)
      .thresh(top, () => (1 - top()) * 0.3)
      .mult(noise(3, 0.02).thresh(-0.3, 0.02))
      .scale(1, aspect(), 1)
      .modulate(noise(1.2, 0.01), 0.02)
      .color(0.84, 0.84, 0.86)
  }

  // pores(count, size, react): the pore surface under a bolete cap, seen close; count 6 to 50 pores across,
  //   size small holes to thin walls; react = how much the bass bruises it blue, as a bolete does when pressed.
  const pores = (count = 0.5, size = 0.5, react = 0.5) => {
    const n = lin(count, 6, 50)
    return shape(99, () => 0.3 + 0.45 * pm(size, react, 0.06 / 0.45), 0.25)
      .repeat(n, () => n() * aspect(), 0.5, 0)
      .modulate(jitter(() => n() * 0.25, 0.01), () => 0.3 / n())
      .invert()
      .mult(noise(1.5, 0.02).color(0.25, 0.25, 0.25).brightness(0.6))
      .color(0.84, 0.84, 0.86)
      .mult(noise(1.3, 0.03).thresh(() => 0.95 - music(react, 0.7), 0.2).color(() => 0.88 * (1 - window.__fungal.accent.w[0]), () => 0.88 * (1 - window.__fungal.accent.w[1]), () => 0.88 * (1 - window.__fungal.accent.w[2])).invert())
  }

  // one row of mushrooms seen from the side: n across, cap width w (share of a column), cap centres at base +- amp
  // (Hydra's y runs from 0 at the top to 1 at the bottom)
  const capRow = (n, w, base, amp, seed, grey, blue) => {
    const flat = k => () => k * w() / (n() * aspect())                     // a height that keeps the cap's proportions
    const tall = () => noise(9, 0.05).scrollX(seed).pixelate(n, 1)          // one height per column, slowly changing
    const dome = shape(99, 1, 0.02).scale(1, w, flat(0.6)).mult(gradient(0).g().thresh(0.5, 0).invert())
    const gill = shape(99, 1, 0.02).scale(1, () => 0.94 * w(), flat(0.1)).mult(gradient(0).g().thresh(0.5, 0))
    const stem = shape(4, 1, 0).scale(1, 0.07, 2).repeat(n, 1)
      .mult(gradient(0).g().sub(tall(), amp).thresh(() => base + flat(0.05)(), 0))
    return dome.color(grey, grey, grey * 1.02).add(gill.color(window.__fungal.accent.ch(0, blue), window.__fungal.accent.ch(1, blue), window.__fungal.accent.ch(2, blue)))
      .repeat(n, 1).scrollY(0.5 - base).modulateScrollY(tall(), -amp)
      .add(stem.color(grey * 0.72, grey * 0.72, grey * 0.76))
  }
  // caps(count, size, react): a troop of mushrooms seen from the side, a smaller row behind, each at its own height;
  //   count 3 to 16 across, size buttons to wide parasols; react = how much the caps swell on the bass.
  const caps = (count = 0.5, size = 0.5, react = 0.5) => {
    const n = () => Math.round(3 + 13 * p01(count))
    const w = () => Math.min(1, 0.45 + 0.5 * pm(size, react, 0.3))
    return capRow(() => Math.round(n() * 1.6), () => 0.8 * w(), 0.6, 0.1, 0.3, 0.45, 0.55)
      .layer(capRow(n, w, 0.74, 0.12, 0, 0.84, 1).luma(0.02, 0.01))
  }

  // lichen(spread, crust, react): crusty patches over a surface, cracked into small plates, with a blue growing rim;
  //   spread 0 = a few spots, 1 = almost covered; crust coarse to fine plates; react = how much they spread on the bass.
  const lichen = (spread = 0.5, crust = 0.5, react = 0.5) => {
    const edge = () => 0.55 - 0.8 * pm(spread, react, 0.375)
    const k = lin(crust, 10, 50)
    const cracks = voronoi(k, 0, 0).diff(voronoi(k, 0, 0).modulate(solid(1, 1.45), 0.0013)).thresh(0.01, 0)
    return voronoi(k, 0, 0).color(0.55, 0.55, 0.57).brightness(0.28)
      .mult(cracks.invert())
      .mult(noise(2, 0.01).thresh(() => edge() + 0.025, 0.003))
      .add(noise(2, 0.01).brightness(() => -edge()).diff(solid()).thresh(0.01, 0.003).invert().color(window.__fungal.accent.ch(0), window.__fungal.accent.ch(1), window.__fungal.accent.ch(2)))
  }

  const names = { spores, net, gills, colonies, fur, hyphae, slime, dish, veins, cam, clip, fit,
    rings, pores, caps, lichen, berries, shiitake, crust, nucleus,
    honey, sponge, antler, maze, fractal }
  Object.assign(window, names)
  // _ keeps a parameter's default while you set a later one:  gills(_, _, 1)  hyphae(_, 0)
  window._ = undefined
  window.fungi = Object.keys(names)                 // type fungi to see the list
  // the helpers, for the looks in app/algo.js
  ;(window.__fungal = window.__fungal || {}).looks = { p01, p11, lin, music, pm, aspect, isChain, clip }
})()
