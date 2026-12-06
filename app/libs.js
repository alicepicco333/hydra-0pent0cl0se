// Hydra libraries from GitHub (vendor/hydra-libs, GPL-3): hyper-hydra and hydra-antlia by geikha.
// This file is loaded twice, before and after them: a library may add words, never change one that is already there.
;(() => {
  'use strict'
  const F = window.__fungal || {}
  if (!F.hydra) return
  const proto = window.solid().constructor.prototype, synth = F.hydra.synth
  const G = F.libs = F.libs || { words: [], methods: [], kept: [] }
  if (!G.before) {
    G.before = { win: new Map(Object.getOwnPropertyNames(window).map(k => { try { return [k, window[k]] } catch (e) { return [k, undefined] } })), proto: new Map(Object.getOwnPropertyNames(proto).map(k => [k, Object.getOwnPropertyDescriptor(proto, k)])), set: synth.setFunction }
    const known = n => G.before.proto.has(n) || typeof G.before.win.get(n) === 'function'
    synth.setFunction = o => { if (o.name === 'blur') o = { ...o, name: 'blur3' }             // blur belongs to the browser window; .blur() uses this one
      if (known(o.name)) { G.kept.push(o.name); return } return G.before.set.call(synth, o) }
    window._hydra = F.hydra; window._hydraScope = window
    return
  }
  synth.setFunction = G.before.set
  for (const [k, d] of G.before.proto) { const now = Object.getOwnPropertyDescriptor(proto, k); if (!now || now.value !== d.value || now.get !== d.get) { G.kept.push('.' + k); Object.defineProperty(proto, k, d) } }
  for (const [k, v] of G.before.win) if (typeof v === 'function' && window[k] !== v) { G.kept.push(k); window[k] = v }
  delete proto.phoenix                                    // does not compile in the library
  // the filters after an image: heart().edge().out(). The image goes to a hidden output first, then the filter reads it.
  const O = F.hydra.o[0], Output = Object.getPrototypeOf(O).constructor, free = [], live = []
  let ids = 0
  const fresh = () => free.pop() || (() => { const o = new Output({ regl: F.hydra.regl, precision: O.precision, label: 'hidden', width: F.hydra.width, height: F.hydra.height }); if (F.accent) F.accent.teach(o); return o })()
  class Hidden {
    constructor (chain) { this.chain = chain; this.id = ids++; this.out = null; this.wake() }
    wake () {
      this.seen = performance.now()
      if (this.out) return
      const o = fresh()
      if (o.fbos[0].width !== O.fbos[0].width || o.fbos[0].height !== O.fbos[0].height) o.resize(O.fbos[0].width, O.fbos[0].height)
      try { o.render(this.chain.glsl()) } catch (e) { free.push(o); throw e }
      this.out = o; live.push(this); live.sort((a, b) => a.id - b.id)
    }
    getTexture () { this.wake(); return this.out.getCurrent() }
  }
  const tick = O.tick.bind(O), resize = O.resize.bind(O)
  O.tick = props => {
    const now = performance.now()
    for (const h of [...live]) {
      if (now - h.seen > 3000) { live.splice(live.indexOf(h), 1); h.out.draw = () => {}; free.push(h.out); h.out = null; continue }    // no longer shown
      h.out.tick(props)
    }
    return tick(props)
  }
  O.resize = (w, h) => { resize(w, h); for (const o of [...free, ...live.map(x => x.out)]) o.resize(w, h) }
  G.Hidden = Hidden
  G.hidden = () => [live.length, free.length]
  // spare hidden outputs (two full-size images each) are kept for the next filter; trim() gives the extra ones back
  G.trim = (keep = 2) => { let n = 0; while (free.length > keep) { const o = free.shift(); for (const f of o.fbos || []) F.dropFbo(f); n++ } return n }
  const FILTER = /^(sharpen|lineSharpen|emboss|blur|boxBlur|horizontalBlur|verticalBlur|diagonalBlur|lineBlur|sobel|prewitt|edge)/
  for (const n of Object.getOwnPropertyNames(window)) {
    if (!FILTER.test(n) || G.before.win.has(n) || typeof window[n] !== 'function') continue
    const name = n === 'blur3' ? 'blur' : n
    if (!(name in proto)) proto[name] = function (...args) { return window[n](new Hidden(this), ...args) }
  }
  G.methods = Object.getOwnPropertyNames(proto).filter(k => !G.before.proto.has(k))
  G.words = Object.getOwnPropertyNames(window).filter(k => !G.before.win.has(k))
  delete G.before
  // every other function of the libraries, for the F1 tab: the ones with a picture are in docs/library/library.json
  const METHOD = new Set(G.methods), WORD = new Set(G.words)
  const PART = { r: 'red', g: 'green', b: 'blue', a: 'alpha', c: 'cyan', m: 'magenta', y: 'yellow', k: 'black', h: 'hue', s: 'saturation', v: 'brightness', l: 'lightness', u: 'blue colour', i: 'orange-blue', q: 'green-purple' }
  const DOES = { set: ['sets the PART', '(0.5)'], offset: ['adds to the PART', '(0.2)'], mult: ['multiplies the PART', '(1.5)'], invert: ['inverts the PART', '()'], from: ['takes the PART of another image', '(o1)'], offset_from: ["adds another image's PART", '(o1)'], mult_from: ["multiplies by another image's PART", '(o1)'], key: ['keeps only some PART, the rest is see-through', '(0.5, 0.1)'], with: ['changes only the PART with a function', '(x => x.invert())'] }
  const ALL = { color: ['multiplies every part', [1, 1, 1]], offset: ['adds to every part', [0.1, 0, 0]], to: ['shows the parts as red, green, blue', []], from: ['back from the parts', []], invert: ['inverts every part', []] }
  const CS = { rgb: 'rgb', cmyk: 'cmyk', hsv: 'hsv', hsl: 'hsl', yuv: 'yuv', yiq: 'yiq' }
  G.more = done => {
    const out = [], add = (title, items) => { items = items.filter(it => !done.has(it.name) && (it.name[0] === '.' ? METHOD.has(it.name.slice(1)) : WORD.has(it.name))); if (items.length) out.push({ title, items }) }
    const it = (name, args, what) => ({ name, insert: name + args, call: name + args, params: what })
    add('blending', [it('.negate', '(o1)', 'same as .negation'), it('.clamp', '()', 'keeps colours between 0 and 1'), it('.premultiply', '()', 'colours times alpha'), it('.pm', '()', 'same as .premultiply')])
    add('colour from an image', [it('.lookupY', '(o1)', 'like .lookupX, read top to bottom'), it('createGradient', "('black', 'blue', 'white')", 'a gradient to use with src()'), it('createLinearGradient', "(0.8, 'black', 'blue', 'white')", 'the same, with an angle')].map(x => x.name.startsWith('create') ? { ...x, insert: `src(${x.insert})` } : x))
    add('your own code', [it('.glslColor', "('vec4(c0.bgr, 1.0)')", 'c0 is the colour'), it('.glslHsv', "('hsv.x += 0.3;')", 'hsv is hue, saturation, brightness'), it('.glslCoord', "('uv + 0.02 * sin(uv.yx * 30.0)')", 'uv is the place'), it('.glslCombine', "('c0 * c1', o1)", 'c1 is the second image'), it('.glslBlend', "('c0 * c1', o1)", 'same as .glslCombine'), it('.glslCombineCoord', "('uv + c0.rg * 0.1', o1)", 'the second image moves the place'), it('.glslModulate', "('uv + c0.rg * 0.1', o1)", 'same as .glslCombineCoord')])
    add('shapes', [['firstquad', 'upper right'], ['secondquad', 'upper left'], ['thirdquad', 'lower left'], ['fourthquad', 'lower right']].map(([n]) => it(n, '(1, 1, 1, 1)', 'one quarter of the screen, with its colour')))
    const VAR = { Luma: 'on the brightness, in grey', OnY: 'on the brightness, keeps the colours', OnUV: 'on the colours only', OnIQ: 'on the colours only, another way' }
    const base = G.methods.filter(n => FILTER.test(n))
    add('filters', base.filter(n => !/(Luma|OnY|OnUV|OnIQ)$/.test(n)).map(n => it('.' + n, '()', 'after an image')))
    for (const v in VAR) add('filters ' + VAR[v], base.filter(n => n.endsWith(v)).map(n => it('.' + n, '()', VAR[v])))
    for (const cs in CS) {
      const items = cs === 'hsl' ? [] : [it(cs + '_solid', '(0.5, 0.5, 0.5)', 'one flat colour'), it(cs, '(0.5, 0.5, 0.5)', 'same as ' + cs + '_solid')]      // hsl_solid does not compile in the library
      for (const k in ALL) items.push(it(`.${cs}_${k}`, `(${ALL[k][1].join(', ')})`, ALL[k][0]))
      for (const m of G.methods) {
        const x = m.match(new RegExp(`^${cs}_([a-z])(?:_(.+))?$`)); if (!x || !(x[1] in PART)) continue
        const part = cs[0] === 'y' && x[1] === 'y' ? 'brightness' : cs === 'yuv' && x[1] === 'v' ? 'red colour' : PART[x[1]], d = DOES[x[2]]
        if (!x[2]) items.push(it('.' + m, '()', `shows only the ${part}`)); else if (d) items.push(it('.' + m, d[1], d[0].replace('PART', part)))
      }
      add('colour: ' + cs, items)
    }
    add('swap channels (the letters are the new red, green, blue; no brackets; x y z w work like r g b a)', G.methods.filter(m => /^[rgb]{3}$|^[rgba]{4}$/.test(m)).map(m => it('.' + m, '', 'channels become ' + m.split('').map(c => PART[c]).join(', '))))
    return out
  }
})()
